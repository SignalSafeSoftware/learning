"""Completion boundaries and persistence run on the shipped domain schema."""

from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy.orm import Session

from learning_core.models.defaults import (
    Course,
    CourseAttempt,
    CourseCertificate,
    CourseEnrollment,
    CourseRunStepProgress,
    CourseStep,
)
from learning_core.repositories.courseattempt import CourseAttemptRepository
from learning_core.repositories.coursecertificate import CourseCertificateRepository
from learning_core.repositories.courseenrollment import CourseEnrollmentRepository
from learning_core.repositories.courserunstepprogress import (
    CourseRunStepProgressRepository,
)
from learning_core.repositories.courses import CourseRepository
from learning_core.repositories.steps import CoursestepRepository
from learning_core.services.progress import (
    CourseProgressService,
    EnrollmentCompletionService,
    current_time,
    no_activity,
)

NOW = datetime(2026, 10, 14, tzinfo=UTC)


def progress(
    session: Session,
) -> CourseProgressService[CourseStep, CourseRunStepProgress, CourseAttempt]:
    return CourseProgressService(
        CoursestepRepository(CourseStep, session),
        CourseRunStepProgressRepository(CourseRunStepProgress, session),
        CourseAttemptRepository(CourseAttempt, session),
        clock=lambda: NOW,
    )


def step(
    service: CourseProgressService[CourseStep, CourseRunStepProgress, CourseAttempt],
    course_id: int,
    order: int,
) -> CourseStep:
    return service.steps.create(
        course_id=course_id,
        order=order,
        step_type="lesson",
        required=True,
        completion_mode="manual",
        name="Step",
        description="",
        simulation_run_id=None,
        lesson_id=None,
        scenario_version_id=None,
        template_key=None,
        created_on=NOW,
        updated_on=NOW,
    )


def test_completion_dates_missing_and_activity_fallback(
    session: Session, profile: int
) -> None:
    course_id = CourseRepository(Course, session).create_draft("Course")
    service = progress(session)
    first, second = step(service, course_id, 1), step(service, course_id, 2)
    run_id = service.attempts.create_new(
        course_id=course_id, profile_id=profile, status="in_progress"
    )
    assert service.completion_state(course_id=course_id, run_id=run_id) == (False, None)
    service.progress.mark_step_completed(
        run_id=run_id,
        step_id=first.id,
        status="completed",
        completed_at=NOW - timedelta(days=1),
    )
    service.activity = lambda member, row, run: (
        member == profile and row["id"] == second.id and run == run_id,
        None,
    )
    assert service.completion_state(
        course_id=course_id, run_id=run_id, profile_id=profile
    ) == (True, NOW)
    assert service.progress.count() == 1
    assert service.reconcile_progress(
        course_id=course_id, run_id=run_id, profile_id=profile
    )
    assert service.progress.count() == 2
    assert service.reconcile_progress(
        course_id=course_id, run_id=run_id, profile_id=profile
    )
    assert service.progress.count() == 2
    row = service.attempts.get_run_row_by_id(run_id)
    assert row is not None
    assert row["status"] == "completed"


def test_no_required_steps_reconcile_completion(session: Session, profile: int) -> None:
    service = progress(session)
    course_id = CourseRepository(Course, session).create_draft("Empty")
    run_id = service.attempts.create_new(
        course_id=course_id, profile_id=profile, status="in_progress"
    )
    assert service.completion_state(course_id=course_id, run_id=run_id) == (True, NOW)
    optional = step(service, course_id, 1)
    optional.required = False
    session.flush()
    assert service.required_steps(course_id) == []
    assert service.reconcile_progress(
        course_id=course_id, run_id=run_id, profile_id=profile
    )
    assert service.progress.count() == 0
    row = service.attempts.get_run_row_by_id(run_id)
    assert row is not None
    assert row["status"] == "completed"
    enrollments = CourseEnrollmentRepository(CourseEnrollment, session)
    certificates = CourseCertificateRepository(CourseCertificate, session)
    enrollments.insert_if_missing(
        course_id=course_id, profile_id=profile, attempt_id=run_id, status="enrolled"
    )
    completion = EnrollmentCompletionService(
        enrollments,
        certificates,
        completion=lambda course, run, member: service.completion_state(
            course_id=course, run_id=run, profile_id=member
        ),
        clock=lambda: NOW,
    )
    completion.synchronize(course_id=course_id, profile_id=profile, run_id=run_id)
    completion.synchronize(course_id=course_id, profile_id=profile, run_id=run_id)
    assert certificates.count() == 1
    enrollment = enrollments.get_status_row(course_id=course_id, profile_id=profile)
    assert enrollment is not None
    assert enrollment["status"] == "completed"


def test_enrollment_missing_incomplete_and_certificate_order(
    session: Session, profile: int
) -> None:
    course_id = CourseRepository(Course, session).create_draft("Course")
    enrollments = CourseEnrollmentRepository(CourseEnrollment, session)

    class OrderedCertificates(CourseCertificateRepository[CourseCertificate]):
        def issue_if_missing(
            self, *, profile_id: int, course_id: int, issued_at: datetime
        ) -> None:
            row = enrollments.get_status_row(profile_id=profile_id, course_id=course_id)
            assert row is not None
            assert row["status"] == "completed"
            super().issue_if_missing(
                profile_id=profile_id,
                course_id=course_id,
                issued_at=issued_at,
            )

    certificates = OrderedCertificates(CourseCertificate, session)
    service = EnrollmentCompletionService(
        enrollments,
        certificates,
        completion=lambda _course, _run, _member: (False, None),
        clock=lambda: NOW,
    )
    service.synchronize(course_id=course_id, profile_id=profile, run_id=99999)
    assert certificates.count() == enrollments.count() == 0
    run_id = CourseAttemptRepository(CourseAttempt, session).create_new(
        course_id=course_id, profile_id=profile, status="in_progress"
    )
    enrollments.insert_if_missing(
        course_id=course_id,
        profile_id=profile,
        attempt_id=run_id,
        status="enrolled",
    )
    service.synchronize(course_id=course_id, profile_id=profile, run_id=run_id)
    row = enrollments.get_status_row(course_id=course_id, profile_id=profile)
    assert row is not None
    assert row["status"] == "in_progress"
    assert certificates.count() == 0
    service.synchronize(course_id=course_id, profile_id=profile, run_id=run_id)
    assert certificates.count() == 0
    service.completion = lambda _course, _run, _member: (True, None)
    service.synchronize(course_id=course_id, profile_id=profile, run_id=run_id)
    service.synchronize(course_id=course_id, profile_id=profile, run_id=run_id)
    stored = certificates.get_stored_row(course_id=course_id, profile_id=profile)
    assert stored is not None
    assert stored["issued_at"] == NOW
    assert certificates.count() == 1
    session.rollback()
    assert certificates.count() == enrollments.count() == 0


def test_activity_completion_is_isolated_to_its_course_run(
    session: Session, profile: int
) -> None:
    course_id = CourseRepository(Course, session).create_draft("Course")
    service = progress(session)
    step(service, course_id, 1)
    first = service.attempts.create_new(
        course_id=course_id, profile_id=profile, status="in_progress"
    )
    second = service.attempts.create_new(
        course_id=course_id, profile_id=profile, status="in_progress"
    )
    service.activity = lambda member, _row, run: (
        member == profile and run == first,
        NOW,
    )
    assert service.reconcile_progress(
        course_id=course_id, run_id=first, profile_id=profile
    )
    assert not service.reconcile_progress(
        course_id=course_id, run_id=second, profile_id=profile
    )
    assert service.completed_dates(first)
    assert not service.completed_dates(second)
    second_row = service.attempts.get_run_row_by_id(second)
    assert second_row is not None
    assert second_row["status"] == "in_progress"


def test_default_activity_and_prerequisite_states(session: Session) -> None:
    service = CourseProgressService(
        CoursestepRepository(CourseStep, session),
        CourseRunStepProgressRepository(CourseRunStepProgress, session),
        CourseAttemptRepository(CourseAttempt, session),
    )
    assert current_time().tzinfo is UTC
    assert service.clock().tzinfo is UTC
    assert no_activity(501, {}, 1) == (False, None)
    course = CourseRepository(Course, session).create_draft("Mixed")
    assert service.required_steps(course) == []
    required = step(service, course, 1)
    optional = step(service, course, 2)
    optional.required = False
    session.flush()
    assert [row["id"] for row in service.required_steps(course)] == [required.id]


def test_enrollment_completion_requires_one_transaction() -> None:
    with Session() as own, Session() as foreign:
        enrollments = CourseEnrollmentRepository(CourseEnrollment, own)
        certificates = CourseCertificateRepository(CourseCertificate, foreign)
        with pytest.raises(ValueError, match="same session"):
            EnrollmentCompletionService(
                enrollments,
                certificates,
                completion=lambda _course, _run, _profile: (False, None),
            )


def test_progress_repositories_require_one_transaction() -> None:
    with Session() as own, Session() as foreign:
        steps = CoursestepRepository(CourseStep, own)
        progress_repository = CourseRunStepProgressRepository(
            CourseRunStepProgress, foreign
        )
        attempts = CourseAttemptRepository(CourseAttempt, own)
        with pytest.raises(ValueError, match="same session"):
            CourseProgressService(steps, progress_repository, attempts)
