"""Immutable lesson publications independent of realm ownership."""

from dataclasses import dataclass, field
from datetime import UTC, datetime
from uuid import UUID

from learning_core.content.categories import validate_content_categories
from learning_core.content.contracts.json_boundary import JsonObject
from learning_core.content.contracts.lesson_slides import LessonSlideDocument
from learning_core.content.hashing import content_hash, require_timestamp
from learning_core.content.topics import (
    LessonTopicSnapshot,
    topic_rows,
    validate_topics,
)


class LessonPublicationConflict(ValueError):
    """A publication identity, immutable payload or retained command disagrees."""


@dataclass(frozen=True, slots=True)
class LessonReleaseData:
    release_id: UUID
    lesson_id: UUID
    version: int
    key: str
    title: str
    short_takeaway: str
    description: str
    category: str
    summary: str
    content_markdown: str = field(repr=False)
    estimated_minutes: int | None
    content_updated_at: datetime | None
    published_at: datetime
    topics: tuple[LessonTopicSnapshot, ...] = ()
    content_json: JsonObject | None = field(default=None, repr=False)
    categories: tuple[str, ...] = ()
    digest: str = field(init=False)

    def __post_init__(self) -> None:
        validate_content_categories(self.categories)
        if not isinstance(self.release_id, UUID) or not isinstance(self.lesson_id, UUID):
            raise ValueError("Explicit lesson and release UUIDs are required")
        if type(self.version) is not int or not 1 <= self.version <= 2**31 - 1:
            raise ValueError(
                "A positive signed-32-bit lesson release version is required"
            )
        self._validate_text_bounds()
        if self.estimated_minutes is not None and (
            type(self.estimated_minutes) is not int
            or not 0 <= self.estimated_minutes <= 32767
        ):
            raise ValueError(
                "Lesson estimated minutes must be a nonnegative exact integer"
            )
        require_timestamp(self.published_at)
        object.__setattr__(self, "published_at", self.published_at.astimezone(UTC))
        if self.content_updated_at is not None:
            require_timestamp(self.content_updated_at)
            if self.content_updated_at > self.published_at:
                raise ValueError("Lesson content cannot be updated after its publication")
            object.__setattr__(
                self, "content_updated_at", self.content_updated_at.astimezone(UTC)
            )
        if self.content_json is not None:
            LessonSlideDocument.model_validate(self.content_json)
        validate_topics(self.topics)
        object.__setattr__(self, "digest", self._digest())

    def _validate_text_bounds(self) -> None:
        for value, maximum, required in (
            (self.key, 50, True),
            (self.title, 200, True),
            (self.short_takeaway, 200, False),
            (self.description, 16000, False),
            (self.category, 64, False),
            (self.summary, 32000, False),
            (self.content_markdown, 1000000, False),
        ):
            if (
                not isinstance(value, str)
                or len(value) > maximum
                or (required and not value.strip())
            ):
                raise ValueError("Lesson text exceeds its explicit publication bounds")

    def _digest(self) -> str:
        payload: list[object] = [
            self.release_id.hex,
            self.lesson_id.hex,
            self.version,
            self.key,
            self.title,
            self.short_takeaway,
            self.description,
            self.category,
            self.summary,
            self.content_markdown,
            self.estimated_minutes,
            (
                self.content_updated_at.isoformat()
                if self.content_updated_at is not None
                else None
            ),
            self.published_at.isoformat(),
        ]
        # Empty snapshots retain the original digest algorithm and old command receipts.
        if self.topics:
            payload.extend(["lesson-topics-v1", topic_rows(self.topics)])
        if self.content_json is not None:
            payload.extend(["lesson-slides-v1", self.content_json])
        if self.categories:
            payload.extend(["content-categories-v1", list(self.categories)])
        return content_hash(payload)

    def verify(self) -> None:
        validate_content_categories(self.categories)
        validate_topics(self.topics)
        if self._digest() != self.digest:
            raise LessonPublicationConflict("Lesson release changed after construction")
