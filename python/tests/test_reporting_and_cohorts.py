"""Cohort/report repositories preserve real counts, ordering and course scope."""

from datetime import UTC, date, datetime, timedelta

import pytest
from sqlalchemy.orm import Session
from sqlphilosophy.sql import row_int

from learning_core.models.defaults import (
    Course,
    CourseAttempt,
    CourseBatch,
    CourseEnrollment,
    CourseMetrics,
    CourseRunStepProgress,
    CourseStep,
    CourseStepRun,
    DailyCourseMetrics,
)
from learning_core.repositories.courseattempt import CourseAttemptRepository
from learning_core.repositories.coursebatch import CourseBatchRepository
from learning_core.repositories.courseenrollment import CourseEnrollmentRepository
from learning_core.repositories.coursemetrics import CourseMetricsRepository
from learning_core.repositories.courserunstepprogress import (
    CourseRunStepProgressRepository,
)
from learning_core.repositories.courses import CourseRepository
from learning_core.repositories.coursesteprun import CourseStepRunRepository
from learning_core.repositories.dailycoursemetrics import DailyCourseMetricsRepository
from learning_core.repositories.steps import CoursestepRepository

NOW = datetime(2026, 11, 23, tzinfo=UTC)


def test_batches_and_metrics_keep_course_scope_and_order(session: Session) -> None:
    courses = CourseRepository[Course](Course, session)
    own = courses.create_draft("Own")
    other = courses.create_draft("Other")
    batches = CourseBatchRepository[CourseBatch](CourseBatch, session)
    assert batches.now().tzinfo is UTC
    for name, time in [("First", NOW), ("Second", NOW + timedelta(seconds=1))]:
        batches.create_batch(
            course_id=own,
            name=name,
            key=name,
            assigned_by_id=None,
            due_at=None,
            selection_type="people",
            selection_definition_json={"ids": [501]},
            now=time,
        )
    assert [row["name"] for row in batches.list_rows_for_course(course_id=own)] == [
        "Second",
        "First",
    ]
    assert batches.list_rows_for_course(course_id=other) == []
    metrics = CourseMetricsRepository[CourseMetrics](CourseMetrics, session)
    assert metrics.now().tzinfo is UTC
    metrics.create(
        course_id=own,
        baseline_fail_rate=0.5,
        post_fail_rate=0.2,
        improvement_delta=0.3,
        last_calculated_at=NOW,
    )
    assert metrics.list_metrics() == [
        {
            "course_id": own,
            "baseline_fail_rate": 0.5,
            "post_fail_rate": 0.2,
            "improvement_delta": 0.3,
        }
    ]
    daily = DailyCourseMetricsRepository[DailyCourseMetrics](DailyCourseMetrics, session)
    assert daily.now().tzinfo is UTC
    assert daily.get_max_date() is None
    for course_id, day, count in [
        (own, date(2026, 11, 22), 1),
        (own, date(2026, 11, 23), 2),
        (other, date(2026, 11, 23), 0),
    ]:
        daily.create(
            course_id=course_id,
            date_=day,
            enrolled_count=3,
            completed_count=count,
            avg_completion_time=None,
        )
    assert daily.get_max_date() == date(2026, 11, 23)
    assert daily.list_metrics_rows_for_date(metrics_date=date(2026, 11, 23)) == [
        {
            "course_id": own,
            "course_name": "Own",
            "enrolled_count": 3,
            "completed_count": 2,
        },
        {
            "course_id": other,
            "course_name": "Other",
            "enrolled_count": 3,
            "completed_count": 0,
        },
    ]


def test_attempt_and_step_linking_is_idempotent_and_profile_scoped(
    session: Session,
) -> None:
    course = CourseRepository[Course](Course, session).create_draft("Own")
    step = CoursestepRepository[CourseStep](CourseStep, session).create(
        course_id=course,
        order=1,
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
    attempts = CourseAttemptRepository[CourseAttempt](CourseAttempt, session)
    run = attempts.create_or_get_id(
        course_id=course, profile_id=501, in_progress_status="in_progress"
    )
    assert (
        attempts.create_or_get_id(
            course_id=course, profile_id=501, in_progress_status="in_progress"
        )
        == run
    )
    steps = CourseStepRunRepository[CourseStepRun](CourseStepRun, session)
    assert steps.get_simulation_run_id(step_id=step.id, profile_id=501) is None
    for run_id in [81, 82]:
        steps.link_step_to_run(
            step_id=step.id,
            profile_id=501,
            run_id=run_id,
            in_progress_status="in_progress",
        )
    assert steps.get_simulation_run_id(step_id=step.id, profile_id=501) == 81
    assert steps.get_simulation_run_id(step_id=step.id, profile_id=502) is None
    progress = CourseRunStepProgressRepository[CourseRunStepProgress](
        CourseRunStepProgress, session
    )
    assert progress.now().tzinfo is UTC
    assert (
        progress.completed_step_ids_for_run(run_id=run, completed_status="completed")
        == set()
    )
    for time in [NOW, NOW + timedelta(seconds=1)]:
        progress.mark_step_completed(
            run_id=run, step_id=step.id, status="completed", completed_at=time
        )
    assert progress.completed_step_ids_for_run(
        run_id=run, completed_status="completed"
    ) == {step.id}
    assert progress.list_completed_with_dates(
        run_id=run, completed_status="completed"
    ) == [{"step_id": step.id, "completed_at": NOW + timedelta(seconds=1)}]
    progress.delete_for_course_run_ids([])
    assert progress.count() == 1
    progress.delete_for_course_run_ids([run])
    assert progress.count() == 0


def test_batch_reassignment_updates_due_date_and_scoped_summary(session: Session) -> None:
    courses = CourseRepository[Course](Course, session)
    course = courses.create_draft("Own")
    other = courses.create_draft("Other")
    attempt = CourseAttemptRepository[CourseAttempt](CourseAttempt, session).create_new(
        course_id=course, profile_id=501, status="in_progress"
    )
    batch = CourseBatchRepository[CourseBatch](CourseBatch, session).create_batch(
        course_id=course,
        name="Cohort",
        key="Cohort",
        assigned_by_id=502,
        due_at=NOW,
        selection_type="people",
        selection_definition_json={},
        now=NOW,
    )
    batch_id = row_int(batch, "id")
    enrollments = CourseEnrollmentRepository[CourseEnrollment](CourseEnrollment, session)
    assert enrollments.upsert_for_batch(
        course_id=course,
        profile_id=501,
        attempt_id=attempt,
        batch_id=batch_id,
        due_at=NOW,
        assigned_by_id=502,
        status="enrolled",
        now=NOW,
    )
    later = NOW + timedelta(days=7)
    assert not enrollments.upsert_for_batch(
        course_id=course,
        profile_id=501,
        attempt_id=attempt,
        batch_id=batch_id,
        due_at=later,
        assigned_by_id=502,
        status="enrolled",
        now=NOW,
    )
    enrollment = enrollments.first(course_id=course, profile_id=501)
    assert enrollment is not None
    session.refresh(enrollment)
    assert enrollment.due_at == later
    assert enrollments.count_for_course_batch(course_id=course, batch_id=batch_id) == 1
    assert enrollments.count_for_course_batch(course_id=other, batch_id=batch_id) == 0
    assert enrollments.get_id_attempt_row(course_id=course, profile_id=501) == {
        "id": enrollment.id,
        "attempt_id": attempt,
    }
    assert enrollments.get_attempt_id_row(course_id=course, profile_id=501) == {
        "attempt_id": attempt
    }
    assert (
        enrollments.enrollment_attempt_select(profile_id=501, course_id=course)
        is not None
    )
    enrollments.insert_if_missing(
        course_id=course, profile_id=501, attempt_id=attempt, status="ignored"
    )
    enrollments.restart_after_completion(
        enrollment_id=enrollment.id, attempt_id=attempt, status="enrolled"
    )
    session.refresh(enrollment)
    assert enrollment.attempt_id == attempt
    assert enrollment.completed_at is None
    enrollments.mark_in_progress(enrollment.id)
    enrollments.mark_completed_for_profile(course_id=course, profile_id=501)
    for batch_filter in [None, batch_id]:
        summary = enrollments.enrollment_report_summary(
            course_id=course, batch_id=batch_filter
        )
        assert summary["enrolled"] == 1
        assert summary["completed"] == 1
        assert summary["profile_ids"] == [501]
    assert not enrollments.upsert_for_batch(
        course_id=course,
        profile_id=501,
        attempt_id=attempt,
        batch_id=batch_id,
        due_at=None,
        assigned_by_id=502,
        status="completed",
        now=NOW,
    )
    session.refresh(enrollment)
    assert enrollment.due_at is None
    other_attempt = CourseAttemptRepository(CourseAttempt, session).create_new(
        course_id=other, profile_id=502, status="in_progress"
    )
    enrollments.insert_if_missing(
        course_id=other, profile_id=502, attempt_id=other_attempt, status="enrolled"
    )
    own_summary = enrollments.enrollment_report_summary(course_id=course, batch_id=None)
    assert own_summary["enrolled"] == 1
    assert own_summary["profile_ids"] == [501]
    assert enrollments.enrollment_report_summary(course_id=other, batch_id=None)[
        "profile_ids"
    ] == [502]
    enrollments.nullify_assigned_by([])
    enrollments.nullify_assigned_by([502])
    session.refresh(enrollment)
    assert enrollment.assigned_by_id is None
    with pytest.raises(ValueError, match="No course enrollment"):
        enrollments.mark_completed_for_profile(course_id=course, profile_id=999)
