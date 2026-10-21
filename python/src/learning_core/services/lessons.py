"""Lesson write rules over the owned model repository."""

from collections.abc import Callable
from datetime import UTC, datetime
from uuid import UUID, uuid4

from sqlphilosophy.sync.protocols import RepositoryFactory
from sqlphilosophy.types import RowMapping, RowValue

from learning_core.models.contracts import LessonModel
from learning_core.repositories.lessons import LessonRepository
from learning_core.services.base import LearningService

LESSON_WRITABLE_FIELDS = frozenset(
    {
        "key",
        "title",
        "short_takeaway",
        "description",
        "category",
        "is_active",
        "summary",
        "content_markdown",
        "estimated_minutes",
    }
)


def current_time() -> datetime:
    return datetime.now(UTC)


class LessonService[T: LessonModel](LearningService[RepositoryFactory]):
    def __init__(
        self,
        repository: LessonRepository[T],
        *,
        clock: Callable[[], datetime] = current_time,
        new_id: Callable[[], UUID] = uuid4,
    ) -> None:
        super().__init__(repository.maybe_factory)
        self.repository = repository
        self.clock = clock
        self.new_id = new_id

    def create_lesson(self, fields: RowMapping, *, is_master: bool = False) -> T:
        new_id = str(self.new_id())
        now = self.clock()
        content_markdown = fields.get("content_markdown") or ""
        values: dict[str, RowValue] = {
            "id": new_id,
            "key": fields.get("key", ""),
            "title": fields.get("title", ""),
            "short_takeaway": fields.get("short_takeaway", ""),
            "description": fields.get("description", ""),
            "category": fields.get("category", ""),
            "is_active": bool(fields.get("is_active", True)),
            "is_master": is_master,
            "summary": fields.get("summary", "") or "",
            "content_markdown": content_markdown,
            "estimated_minutes": fields.get("estimated_minutes"),
            "content_updated_at": now if content_markdown else None,
            "created_on": now,
            "updated_on": now,
        }
        self.repository.create(**values)
        self.repository.flush_pending_writes()
        lesson = self.repository.get_by_id(new_id)
        if lesson is None:
            raise RuntimeError("lesson was not persisted")
        return lesson

    def update_lesson(
        self, lesson_id: UUID | str, fields: RowMapping, *, allow_master: bool = False
    ) -> T | None:
        if (
            not allow_master
            and self.repository.get_owned_entity(lesson_id=lesson_id) is None
        ):
            return None
        updates = {
            key: value for key, value in fields.items() if key in LESSON_WRITABLE_FIELDS
        }
        if not updates:
            return self.repository.get_by_id(str(lesson_id))
        writable = frozenset(updates)
        if "content_markdown" in updates:
            updates["content_updated_at"] = self.clock()
            writable = writable | {"content_updated_at"}
        if self.repository.update_partial(str(lesson_id), updates, writable) == 0:
            return None
        self.repository.flush_pending_writes()
        return self.repository.get_by_id(str(lesson_id))
