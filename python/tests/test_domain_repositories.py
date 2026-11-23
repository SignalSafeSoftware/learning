"""The shipped models enforce domain query scope and write rules."""

from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from sqlalchemy.orm import Session

from learning_core.models.defaults import Course, CourseStep, Lesson
from learning_core.repositories.courses import CourseRepository
from learning_core.repositories.lessons import LessonRepository
from learning_core.repositories.steps import CoursestepRepository
from learning_core.services.lessons import LessonService

NOW = datetime(2026, 10, 14, tzinfo=UTC)


def lessons(session: Session) -> LessonService[Lesson]:
    return LessonService(LessonRepository[Lesson](Lesson, session), clock=lambda: NOW)


def test_course_drafts_and_ordered_steps_preserve_scopes_and_write_guards(
    session: Session,
) -> None:
    courses = CourseRepository[Course](Course, session)
    own_id = courses.create_draft("Own")
    other_id = courses.create_draft("Other")
    assert courses.update_name_if_draft(999999, "Denied") == 0
    assert courses.update_name_if_draft(own_id, "Updated") == 1
    courses.start_draft_course(own_id, started_at=NOW)
    assert courses.update_name_if_draft(own_id, "Denied") == 0
    assert courses.list_compliance_course_rows() == [{"id": own_id, "name": "Updated"}]
    steps = CoursestepRepository[CourseStep](CourseStep, session)
    for order, name in [(2, "Second"), (1, "First")]:
        steps.create(
            course_id=own_id,
            order=order,
            step_type="lesson",
            required=True,
            completion_mode="manual",
            name=name,
            description="",
            simulation_run_id=None,
            lesson_id=None,
            scenario_version_id=None,
            template_key=None,
            created_on=NOW,
            updated_on=NOW,
        )
    rows = steps.list_rows_for_course(own_id)
    assert [row["name"] for row in rows] == ["First", "Second"]
    assert steps.list_rows_for_course(other_id) == []
    steps.copy_steps_from_course(own_id, other_id)
    assert [row["name"] for row in steps.list_rows_for_course(other_id)] == [
        "First",
        "Second",
    ]


def test_lesson_visibility_and_imported_content_write_protection(
    session: Session,
) -> None:
    service = lessons(session)
    master = service.create_lesson({"key": "master", "title": "Master"}, is_master=True)
    own = service.create_lesson({"key": "own", "title": "Own"})
    hidden = service.create_lesson({"key": "hidden", "is_active": False})
    repository = service.repository
    assert repository.get_key_by_id(master.id) == "master"
    assert repository.get_id_by_key("own") == str(own.id)
    assert repository.get_owned_entity(lesson_id=master.id) is None
    assert repository.get_visible_entity(lesson_id=hidden.id) is None
    assert repository.get_visible_entity(lesson_id=master.id) is master
    assert {str(row["id"]) for row in repository.list_visible_rows()} == {
        str(master.id),
        str(own.id),
    }
    assert service.update_lesson(master.id, {"title": "Denied"}) is None
    assert master.title == "Master"
    assert not repository.delete_local(lesson_id=master.id)
    assert repository.delete_local(lesson_id=own.id)
    assert not repository.delete_local(lesson_id=own.id)


def test_lesson_creation_owns_provenance_and_timestamp_fields(session: Session) -> None:
    repository = LessonRepository[Lesson](Lesson, session)
    master_id = uuid4()
    service = LessonService(repository, clock=lambda: NOW, new_id=lambda: master_id)
    master = service.create_lesson({"key": "master", "is_master": False}, is_master=True)
    assert master.id == master_id
    assert master.is_master
    assert master.content_updated_at is None
    assert master.summary == master.content_markdown == ""
    assert master.created_on == NOW
    assert master.updated_on == NOW
    local_id = uuid4()
    service.new_id = lambda: local_id
    own = service.create_lesson(
        {"key": "own", "content_markdown": "Body", "is_master": True}
    )
    assert own.id == local_id
    assert not own.is_master
    assert own.content_updated_at == NOW
    assert own.content_markdown == "Body"


def test_lesson_update_allowlist_and_content_timestamp(session: Session) -> None:
    service = lessons(session)
    created = service.create_lesson({"key": "own", "content_markdown": "Body"})
    later = NOW + timedelta(days=1)
    service.clock = lambda: later
    assert service.update_lesson(created.id, {"ignored": True}) is created
    assert created.content_updated_at == NOW
    assert service.update_lesson(created.id, {"title": "New"}) is created
    assert created.title == "New"
    assert created.content_updated_at == NOW
    assert (
        service.update_lesson(created.id, {"is_master": True, "content_markdown": ""})
        is created
    )
    assert not created.is_master
    assert created.content_updated_at == later
    assert service.update_lesson(UUID(int=0), {"ignored": True}) is None
    master = service.create_lesson({"key": "master"}, is_master=True)
    assert (
        service.update_lesson(master.id, {"title": "Catalog edit"}, allow_master=True)
        is master
    )
    assert master.title == "Catalog edit"
    assert master.is_master
