"""Host scope survives projections on actual domain repositories."""

import pytest
from sqlalchemy.orm import Session
from sqlphilosophy.sync.query import StatementQueryBuilder
from sqlphilosophy.sync.repository import LoadRelations
from sqlphilosophy.types import PrimaryKey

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
from learning_core.services.lessons import LessonService
from learning_core.services.lifecycle import CourseLifecycleService


class ScopedCourses(CourseRepository[Course]):
    def __init__(self, session: Session, course_id: int) -> None:
        super().__init__(Course, session)
        self.course_id = course_id

    def apply_scope(
        self, query: StatementQueryBuilder[Course]
    ) -> StatementQueryBuilder[Course]:
        return query.where(Course.id == self.course_id)


class ScopedLessons(LessonRepository[Lesson]):
    def __init__(self, session: Session, key: str) -> None:
        super().__init__(Lesson, session)
        self.key = key

    def apply_scope(
        self, query: StatementQueryBuilder[Lesson]
    ) -> StatementQueryBuilder[Lesson]:
        return query.where(Lesson.key == self.key)


class ScopedSteps(CoursestepRepository[CourseStep]):
    def __init__(self, session: Session, course_id: int) -> None:
        super().__init__(CourseStep, session)
        self.course_id = course_id

    def apply_scope(
        self, query: StatementQueryBuilder[CourseStep]
    ) -> StatementQueryBuilder[CourseStep]:
        return query.where(
            CourseStep.course_id.in_(
                CourseRepository(Course, self.session)
                .statement()
                .select_columns(Course.id)
                .where(Course.id == self.course_id)
                .build_select()
            )
        )


def test_host_scope_and_ordering_survive_domain_projections(session: Session) -> None:
    courses = CourseRepository[Course](Course, session)
    own_id = courses.create_draft("Own")
    foreign_id = courses.create_draft("Foreign")
    scoped = ScopedCourses(session, own_id)
    own = scoped.get_row(course_id=own_id)
    assert own is not None
    assert own["name"] == "Own"
    assert scoped.get_row(course_id=foreign_id) is None

    steps = CoursestepRepository[CourseStep](CourseStep, session)
    for course_id, order, name in [
        (own_id, 2, "Second"),
        (own_id, 1, "First"),
        (own_id, 1, "Tie"),
        (foreign_id, 1, "Foreign"),
    ]:
        now = steps.now()
        steps.create(
            course_id=course_id,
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
            created_on=now,
            updated_on=now,
        )
    scoped_steps = ScopedSteps(session, own_id)
    assert [row["name"] for row in scoped_steps.list_rows_for_course(own_id)] == [
        "First",
        "Tie",
        "Second",
    ]
    assert scoped_steps.list_rows_for_course(foreign_id) == []

    lessons = LessonRepository[Lesson](Lesson, session)
    service = LessonService(lessons)
    own_lesson = service.create_lesson({"key": "own", "title": "Own"})
    foreign_lesson = service.create_lesson({"key": "foreign"})
    scoped_lessons = ScopedLessons(session, "own")
    assert scoped_lessons.get_key_by_id(own_lesson.id) == "own"
    assert scoped_lessons.get_key_by_id(foreign_lesson.id) is None
    own_lesson.key = ""
    session.flush()
    assert scoped_lessons.get_key_by_id(own_lesson.id) is None
    session.rollback()
    assert courses.count() == steps.count() == lessons.count() == 0


def test_scoped_hosts_reject_invisible_write_readback(session: Session) -> None:
    courses = ScopedCourses(session, 999999)
    lifecycle = CourseLifecycleService(
        courses,
        CoursestepRepository(CourseStep, session),
        CourseAttemptRepository(CourseAttempt, session),
        CourseEnrollmentRepository(CourseEnrollment, session),
    )
    with pytest.raises(RuntimeError, match="course row missing"):
        lifecycle.create_course(name="Outside scope")


class ScopedLessonReadback(ScopedLessons):
    """A host also applies its ownership policy to primary-key readback."""

    def get_by_id(
        self, obj_id: PrimaryKey, load_relations: LoadRelations | None = None
    ) -> Lesson | None:
        del load_relations
        return self.find_entity(criteria=(self.model.id == str(obj_id),))


def test_host_scoped_lesson_readback_reports_unavailable_creation(
    session: Session,
) -> None:
    service = LessonService(ScopedLessonReadback(session, "visible"))
    with pytest.raises(RuntimeError, match="not persisted"):
        service.create_lesson({"key": "outside"})
