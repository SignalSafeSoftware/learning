"""Draft service operations preserve scopes and reject state changes."""

from datetime import UTC, datetime

import pytest
from sqlalchemy.orm import Session

from learning_core.models.defaults import Course
from learning_core.repositories.courses import CourseRepository
from learning_core.services.lifecycle import CourseLifecycleService, current_time

NOW = datetime(2026, 11, 29, tzinfo=UTC)


def test_draft_service_and_denials(session: Session) -> None:
    repository = CourseRepository(Course, session)
    service = CourseLifecycleService(repository, clock=lambda: NOW)
    assert service.now() == NOW
    assert current_time().tzinfo is UTC
    assert service.get_course(course_id=999999) is None
    assert service.update_draft(course_id=999999, payload={"name": "Missing"}) is None
    course = service.create_course(name="Draft")
    assert service.update_draft(course_id=course.id, payload={}) is course
    assert (
        service.update_draft(course_id=course.id, payload={"name": "Updated"}) is course
    )
    assert course.name == "Updated"
    repository.update_partial(course.id, {"state": "running"}, frozenset({"state"}))
    with pytest.raises(ValueError, match="Only draft"):
        service.update_draft(course_id=course.id, payload={"name": "Denied"})
    assert course.name == "Updated"
    session.rollback()
    assert repository.count() == 0
