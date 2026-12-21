"""Course lifecycle with owned persistence and caller-owned transactions."""

from collections.abc import Callable, Mapping
from datetime import UTC, datetime

from sqlphilosophy.sync.protocols import RepositoryFactory

from learning_core.enums import (
    CourseState,
)
from learning_core.models.contracts import (
    CourseModel,
)
from learning_core.repositories.courses import CourseRepository
from learning_core.services.base import LearningService


def current_time() -> datetime:
    return datetime.now(UTC)


class CourseLifecycleService[T: CourseModel](LearningService[RepositoryFactory]):
    """Draft creation and name updates; hosts own publication and activity commands."""

    def __init__(
        self,
        repository: CourseRepository[T],
        *,
        clock: Callable[[], datetime] = current_time,
    ) -> None:
        super().__init__(repository.maybe_factory)
        self.repository = repository
        self.clock = clock

    def now(self) -> datetime:
        return self.clock()

    def get_course(self, *, course_id: int) -> T | None:
        return self.repository.find_entity(
            criteria=(self.repository.model.id == course_id,)
        )

    def create_course(self, *, name: str) -> T:
        new_id = self.repository.create_draft(name)
        result = self.get_course(course_id=new_id)
        if result is None:
            raise RuntimeError("course row missing after create")
        return result

    def update_draft(self, *, course_id: int, payload: Mapping[str, object]) -> T | None:
        course = self.get_course(course_id=course_id)
        if course is None:
            return None
        if course.state != CourseState.DRAFT.value:
            raise ValueError("Only draft courses can be edited.")
        name = payload.get("name")
        if name is not None:
            self.repository.update_name_if_draft(course_id, str(name))
        return self.get_course(course_id=course_id)
