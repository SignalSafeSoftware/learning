"""Empty, missing and stateful repository operations use the actual schema."""

from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy.orm import Session

from learning_core.models.defaults import Course, CourseProgress, CourseStep, Lesson
from learning_core.repositories.courseprogress import CourseProgressRepository
from learning_core.repositories.courses import CourseRepository
from learning_core.repositories.lessons import LessonRepository
from learning_core.repositories.steps import CoursestepRepository
from learning_core.services.lessons import LessonService

NOW = datetime(2026, 11, 23, tzinfo=UTC)


def test_course_lookup_counts_and_empty_mutations(session: Session) -> None:
    courses = CourseRepository(Course, session)
    assert courses.get_id_and_state_by_name(name="Missing") is None
    assert courses.count_courses() == 0
    assert courses.count_courses("missing") == 0
    course_id = courses.create_draft("Security Essentials")
    assert courses.count_courses("SECURITY") == 1
    assert courses.count_courses("other") == 0
    assert courses.get_id_and_state_by_name(name="Security Essentials") == {
        "id": course_id,
        "state": "draft",
    }


def test_step_queries_and_progress_reset(session: Session) -> None:
    courses = CourseRepository(Course, session)
    course = courses.create_draft("Own")
    other = courses.create_draft("Other")
    steps = CoursestepRepository(CourseStep, session)
    assert steps.get_max_order(course) is None
    assert steps.get_row_by_id(999999) is None
    assert not steps.step_exists_for_course_order(course_id=course, order=1)
    for order, required in [(1, True), (2, False)]:
        created = steps.create(
            course_id=course,
            order=order,
            step_type="lesson",
            required=required,
            completion_mode="manual",
            name="Step",
            description="",
            created_on=NOW,
            updated_on=NOW,
        )
    assert steps.get_max_order(course) == 2
    assert steps.step_exists_for_course_order(course_id=course, order=1)
    assert not steps.step_exists_for_course_order(course_id=other, order=1)
    assert steps.count_required_for_course(course) == 1
    result = steps.get_row_by_id(created.id)
    assert result is not None
    assert result["required"] is False
    progress = CourseProgressRepository(CourseProgress, session)
    assert progress.now().tzinfo is UTC
    progress.reset_for_enrollment(
        course_id=course, profile_id=501, total_steps=2, now=NOW
    )
    row = progress.first(course_id=course, profile_id=501)
    assert row is not None
    row.completed_steps_count = 1
    row.percent_complete = 50
    session.flush()
    progress.reset_for_enrollment(
        course_id=course, profile_id=501, total_steps=3, now=NOW
    )
    session.refresh(row)
    assert row.completed_steps_count == 0
    assert row.total_steps == 3
    assert row.percent_complete == 0


def test_missing_lesson_update_does_not_create(session: Session) -> None:
    service = LessonService(LessonRepository(Lesson, session))
    assert service.update_lesson(uuid4(), {"title": "Missing"}) is None


def test_running_course_projection_orders_and_filters(session: Session) -> None:
    courses = CourseRepository(Course, session)
    first = courses.create_draft("Earlier")
    second = courses.create_draft("Later")
    courses.create_draft("Unstarted draft")
    courses.update_partial(
        first,
        {"state": "running", "started_at": NOW},
        frozenset({"state", "started_at"}),
    )
    from datetime import timedelta

    courses.update_partial(
        second,
        {"state": "running", "started_at": NOW + timedelta(days=1)},
        frozenset({"state", "started_at"}),
    )
    rows = courses.list_running_course_rows(course_state="running")
    assert [row["id"] for row in rows] == [second, first]
    assert [row["name"] for row in rows] == ["Later", "Earlier"]
