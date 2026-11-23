"""Lifecycle validation precedes persistence on the default schema."""

from datetime import UTC, datetime
from uuid import UUID

import pytest
from sqlalchemy.orm import Session

from learning_core.models.defaults import (
    Course,
    CourseAttempt,
    CourseEnrollment,
    CourseStep,
    Lesson,
)
from learning_core.repositories.courseattempt import CourseAttemptRepository
from learning_core.repositories.courseenrollment import CourseEnrollmentRepository
from learning_core.repositories.courses import CourseRepository
from learning_core.repositories.lessons import LessonRepository
from learning_core.repositories.steps import CoursestepRepository
from learning_core.services.base import CourseSnapshotStep, LearningService
from learning_core.services.lessons import LessonService
from learning_core.services.lifecycle import CourseLifecycleService, current_time

NOW = datetime(2026, 10, 14, tzinfo=UTC)


def lifecycle(
    session: Session,
) -> CourseLifecycleService[Course, CourseStep, CourseAttempt, CourseEnrollment]:
    return CourseLifecycleService(
        CourseRepository[Course](Course, session),
        CoursestepRepository[CourseStep](CourseStep, session),
        CourseAttemptRepository[CourseAttempt](CourseAttempt, session),
        CourseEnrollmentRepository[CourseEnrollment](CourseEnrollment, session),
        clock=lambda: NOW,
    )


def add_step(
    service: CourseLifecycleService[Course, CourseStep, CourseAttempt, CourseEnrollment],
    course_id: int,
    order: int,
    kind: str,
) -> None:
    service.steps.create(
        course_id=course_id,
        order=order,
        step_type=kind,
        required=True,
        completion_mode="manual",
        name=kind,
        description="",
        simulation_run_id=None,
        lesson_id=None,
        scenario_version_id=None,
        template_key=None,
        created_on=NOW,
        updated_on=NOW,
    )


def test_lifecycle_normal_and_denial(session: Session, profile: int) -> None:
    service = lifecycle(session)
    course = service.create_course(name="Course")
    add_step(service, course.id, 1, "lesson")
    add_step(service, course.id, 2, "final_test")
    assert (
        service.update_draft(course_id=course.id + 10000, payload={"name": "Denied"})
        is None
    )
    assert course.name == "Course"
    assert service.update_draft(course_id=course.id, payload={"name": "New"}) is course
    first = service.start_course(
        course_id=course.id,
        profile_id=profile,
        recipient_profile_ids=[profile, profile],
    )
    assert first is not None
    assert first.run_id is None
    assert course.state == "running"
    assert course.started_at == NOW
    assert service.attempts.count_active_for_course(course.id) == 1
    assert course.snapshot_hash == service.snapshot_hash(course.id)
    result = service.start_course(
        course_id=course.id,
        profile_id=profile,
        recipient_profile_ids=[profile],
    )
    assert result is not None
    assert result.run_id is not None
    with pytest.raises(ValueError, match="Only draft"):
        service.update_draft(course_id=course.id, payload={"name": "Denied"})
    with pytest.raises(ValueError, match="active runs"):
        service.revert_course(course_id=course.id)
    assert service.complete_course(course_id=course.id) is course
    assert course.state == "completed"
    assert service.archive_course(course_id=course.id) is course
    assert course.state == "archived"
    duplicate = service.duplicate_course(course_id=course.id)
    assert duplicate is not None
    assert duplicate.state == "draft"
    assert duplicate.name == "New (Copy)"
    assert len(service.steps.list_rows_for_course(duplicate.id)) == 2
    session.rollback()
    assert (
        service.repository.count()
        == service.attempts.count()
        == service.enrollments.count()
        == service.steps.count()
        == 0
    )


@pytest.mark.parametrize("state", [None, "draft", "completed", "archived"])
def test_completion_rejects_missing_or_wrong_state_without_writes(
    session: Session, state: str | None
) -> None:
    service = lifecycle(session)
    if state is None:
        assert service.complete_course(course_id=999999) is None
        assert service.repository.count() == 0
    else:
        course = service.create_course(name="Course")
        service.repository.set_state(course.id, {"state": state})
        with pytest.raises(ValueError, match="Only running"):
            service.complete_course(course_id=course.id)
        assert course.state == state
        assert course.completed_at is None
    assert service.attempts.count() == service.enrollments.count() == 0


def test_invalid_step_order_precedes_start_writes(session: Session, profile: int) -> None:
    service = lifecycle(session)
    course = service.create_course(name="Course")
    add_step(service, course.id, 1, "lesson")
    add_step(service, course.id, 2, "baseline_sim")
    with pytest.raises(ValueError, match="Steps must follow order"):
        service.start_course(
            course_id=course.id,
            profile_id=profile,
            recipient_profile_ids=[profile],
        )
    assert course.state == "draft"
    assert course.started_at is None
    assert course.snapshot_hash is None
    assert service.attempts.count() == service.enrollments.count() == 0


def test_repository_transaction_mismatch_rejected() -> None:
    with Session() as own, Session() as foreign:
        courses = CourseRepository[Course](Course, own)
        steps = CoursestepRepository[CourseStep](CourseStep, foreign)
        attempts = CourseAttemptRepository[CourseAttempt](CourseAttempt, own)
        enrollments = CourseEnrollmentRepository[CourseEnrollment](CourseEnrollment, own)
        with pytest.raises(ValueError, match="same session"):
            CourseLifecycleService(courses, steps, attempts, enrollments)


def test_publication_requires_explicit_audience_before_writes(
    session: Session, profile: int
) -> None:
    service = lifecycle(session)
    course = service.create_course(name="Explicit audience")
    add_step(service, course.id, 1, "lesson")
    add_step(service, course.id, 2, "final_test")
    for audience in (None, [0], [-1]):
        with pytest.raises(
            ValueError, match=r"recipient profile IDs|Recipient profile IDs"
        ):
            service.start_course(
                course_id=course.id,
                profile_id=profile,
                recipient_profile_ids=audience,
            )
        assert course.state == "draft"
        assert course.started_at is None
    published = service.start_course(
        course_id=course.id,
        profile_id=profile,
        recipient_profile_ids=[],
    )
    assert published is not None
    assert course.state == "running"
    assert service.attempts.count_active_for_course(course.id) == 0


def test_missing_and_invalid_lifecycle_transitions_do_not_write(
    session: Session, profile: int
) -> None:
    service = lifecycle(session)
    assert current_time().tzinfo is UTC
    assert service.start_course(course_id=999999, profile_id=profile) is None
    assert service.archive_course(course_id=999999) is None
    assert service.revert_course(course_id=999999) is None
    assert service.duplicate_course(course_id=999999) is None
    course = service.create_course(name="Draft")
    assert service.update_draft(course_id=course.id, payload={}) is course
    with pytest.raises(ValueError, match="Only completed"):
        service.archive_course(course_id=course.id)
    with pytest.raises(ValueError, match="Only running"):
        service.revert_course(course_id=course.id)
    with pytest.raises(ValueError, match="Duplicate is for"):
        service.duplicate_course(course_id=course.id)
    service.repository.start_draft_course(course.id, started_at=NOW)
    with pytest.raises(ValueError, match="Not enrolled"):
        service.start_course(course_id=course.id, profile_id=profile)
    service.enrollments.create(
        course_id=course.id,
        profile_id=profile,
        status="enrolled",
        enrolled_at=NOW,
        attempt_id=None,
        created_on=NOW,
        updated_on=NOW,
    )
    with pytest.raises(ValueError, match="run not available"):
        service.start_course(course_id=course.id, profile_id=profile)
    assert service.revert_course(course_id=course.id) is course
    assert course.state == "draft"
    assert course.started_at is None
    assert course.snapshot_hash is None
    service.repository.set_state(course.id, {"state": "archived"})
    with pytest.raises(ValueError, match="current state"):
        service.start_course(course_id=course.id, profile_id=profile)


def test_snapshot_preserves_each_supported_reference(session: Session) -> None:
    service = lifecycle(session)
    course = service.create_course(name="References")
    lesson_id = UUID(int=1)
    scenario_id = UUID(int=2)
    LessonService(
        LessonRepository(Lesson, session), new_id=lambda: lesson_id
    ).create_lesson({"key": "reference"})
    service.steps.create(
        course_id=course.id,
        order=1,
        step_type="lesson",
        required=True,
        completion_mode="manual",
        name="References",
        description="",
        simulation_run_id=72,
        lesson_id=lesson_id,
        scenario_version_id=scenario_id,
        template_key="example",
        created_on=NOW,
        updated_on=NOW,
    )
    expected = LearningService[None].course_snapshot_hash(
        [
            CourseSnapshotStep(
                1,
                "lesson",
                True,
                "manual",
                {
                    "simulation_run_id": 72,
                    "lesson_id": str(lesson_id),
                    "scenario_version_id": str(scenario_id),
                    "template_key": "example",
                },
            )
        ],
        default_completion_mode="view",
    )
    assert service.snapshot_hash(course.id) == expected
