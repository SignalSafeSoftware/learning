"""Removing Company scope must keep every learner read bound to its profile."""

from datetime import UTC, datetime

from sqlalchemy.orm import Session

from learning_core.models.defaults import (
    Course,
    CourseAttempt,
    CourseCertificate,
    CourseEnrollment,
    CourseProgress,
)
from learning_core.repositories.courseattempt import CourseAttemptRepository
from learning_core.repositories.coursecertificate import CourseCertificateRepository
from learning_core.repositories.courseenrollment import CourseEnrollmentRepository
from learning_core.repositories.courseprogress import CourseProgressRepository
from learning_core.repositories.courses import CourseRepository


def test_other_profile_cannot_read_local_learning_records(session: Session) -> None:
    own, other = 11, 22
    course_id = CourseRepository(Course, session).create_draft("Owned learning")
    courses = CourseRepository(Course, session)
    courses.update_partial(
        course_id,
        {"state": "running", "started_at": datetime.now(UTC)},
        frozenset({"state", "started_at"}),
    )
    attempts = CourseAttemptRepository(CourseAttempt, session)
    run = attempts.create_new(course_id=course_id, profile_id=own, status="in_progress")
    assert attempts.get_run_with_course(run_id=run, profile_id=own) is not None
    assert attempts.get_run_for_profile(run_id=run, profile_id=own) is not None
    assert attempts.get_run_with_course(run_id=run, profile_id=other) is None
    assert attempts.get_run_for_profile(run_id=run, profile_id=other) is None
    enrollments = CourseEnrollmentRepository(CourseEnrollment, session)
    enrollments.insert_if_missing(
        course_id=course_id, profile_id=own, attempt_id=run, status="enrolled"
    )
    assert (
        enrollments.get_running_enrollment_row(profile_id=own, course_state="running")
        is not None
    )
    assert (
        enrollments.get_running_enrollment_row(profile_id=other, course_state="running")
        is None
    )
    assert len(enrollments.list_enrollment_detail_rows_for_profile(profile_id=own)) == 1
    assert enrollments.list_enrollment_detail_rows_for_profile(profile_id=other) == []
    certificates = CourseCertificateRepository(CourseCertificate, session)
    now = datetime.now(UTC)
    certificates.issue_if_missing(profile_id=own, course_id=course_id, issued_at=now)
    certificates.issue_if_missing(profile_id=own, course_id=course_id, issued_at=now)
    assert len(certificates.list_rows_for_profile(profile_id=own)) == 1
    assert certificates.list_rows_for_profile(profile_id=other) == []
    assert certificates.get_stored_row(profile_id=own, course_id=course_id) is not None
    assert certificates.get_stored_row(profile_id=other, course_id=course_id) is None
    progress = CourseProgressRepository(CourseProgress, session)
    progress.reset_for_enrollment(
        course_id=course_id, profile_id=own, total_steps=2, now=now
    )
    assert len(progress.list_progress_rows_for_profile(profile_id=own)) == 1
    assert progress.list_progress_rows_for_profile(profile_id=other) == []
