"""Shared lesson publication and preview contracts."""

import re
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AfterValidator, Field, StrictStr

from learning_core.content.classification_snapshots import CategorySnapshot
from learning_core.content.contracts.identities import WIRE_END, WireIntId
from learning_core.content.lessons import LessonReleaseData
from learning_core.content.models.categories import ContentCategories
from learning_core.content.models.category_snapshots import CategorySnapshotWire
from learning_core.content.models.common import ClosedModel, ContentDigest, WireUUID
from learning_core.content.models.lesson_fields import PublishedLessonContentFields


def _calendar_time(value: str) -> str:
    datetime.fromisoformat(value)
    return value


type StaffLessonTime = Annotated[
    StrictStr,
    Field(
        min_length=20,
        max_length=27,
        pattern=re.compile(
            r"^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]{1,6})?Z"
            + WIRE_END
        ),
        json_schema_extra={"format": "date-time"},
    ),
    AfterValidator(_calendar_time),
]


class StaffLessonPublicationEntry(ClosedModel):
    release_id: WireUUID
    lesson_id: WireUUID
    version: Annotated[int, Field(ge=1, le=2**31 - 1)]
    key: Annotated[StrictStr, Field(min_length=1, max_length=50)]
    title: Annotated[StrictStr, Field(min_length=1, max_length=200)]
    category: Annotated[StrictStr, Field(max_length=64)] = Field(default_factory=str)
    categories: ContentCategories = Field(
        default_factory=list, exclude_if=lambda value: not value
    )
    estimated_minutes: Annotated[int, Field(ge=0, le=32767)] | None
    published_at: StaffLessonTime
    withdrawn_at: StaffLessonTime | None
    digest: ContentDigest


class StaffLessonPreview(PublishedLessonContentFields, ClosedModel):
    release_id: WireUUID
    lesson_id: WireUUID
    version: Annotated[int, Field(ge=1, le=2**31 - 1)]
    key: Annotated[StrictStr, Field(min_length=1, max_length=50)]
    title: Annotated[StrictStr, Field(min_length=1, max_length=200)]
    category: Annotated[StrictStr, Field(max_length=64)] = Field(default_factory=str)
    categories: ContentCategories = Field(
        default_factory=list, exclude_if=lambda value: not value
    )
    estimated_minutes: Annotated[int, Field(ge=0, le=32767)] | None
    published_at: StaffLessonTime
    withdrawn_at: StaffLessonTime | None
    content_updated_at: StaffLessonTime | None
    digest: ContentDigest


class StaffLessonPublish(PublishedLessonContentFields, ClosedModel):
    release_id: WireUUID
    lesson_id: WireUUID
    version: Annotated[int, Field(ge=1, le=2**31 - 1)]
    key: Annotated[StrictStr, Field(min_length=1, max_length=50)]
    title: Annotated[StrictStr, Field(min_length=1, max_length=200)]
    category: Annotated[StrictStr, Field(max_length=64)] = Field(default_factory=str)
    categories: ContentCategories = Field(
        default_factory=list, exclude_if=lambda value: not value
    )
    estimated_minutes: Annotated[int, Field(ge=0, le=32767)] | None
    content_updated_at: StaffLessonTime | None
    published_at: StaffLessonTime


class StaffLessonPublicationReceipt(ClosedModel):
    operation_id: WireUUID
    actor_id: WireIntId
    release_id: WireUUID
    lesson_id: WireUUID
    version: Annotated[int, Field(ge=1, le=2**31 - 1)]
    action: Literal["publish", "withdraw"]
    digest: ContentDigest
    created_at: StaffLessonTime


class StaffLessonPublishWithCategories(StaffLessonPublish):
    category_snapshots: Annotated[list[CategorySnapshotWire], Field(max_length=100)]

    def to_data(self) -> LessonReleaseData:
        return LessonReleaseData(
            release_id=UUID(self.release_id),
            lesson_id=UUID(self.lesson_id),
            version=self.version,
            key=self.key,
            title=self.title,
            short_takeaway=self.short_takeaway,
            description=self.description,
            category=self.category,
            categories=tuple(self.categories),
            summary=self.summary,
            content_markdown=self.content_markdown,
            content_json=(
                None
                if self.content_json is None
                else self.content_json.model_dump(mode="json")
            ),
            estimated_minutes=self.estimated_minutes,
            content_updated_at=(
                None
                if self.content_updated_at is None
                else datetime.fromisoformat(self.content_updated_at)
            ),
            published_at=datetime.fromisoformat(self.published_at),
            category_snapshots=tuple(
                CategorySnapshot(
                    int(snapshot.source_id),
                    snapshot.key,
                    snapshot.name,
                    snapshot.description,
                )
                for snapshot in self.category_snapshots
            ),
        )


class StaffLessonCategories(ClosedModel):
    release_id: WireUUID
    lesson_id: WireUUID
    version: Annotated[int, Field(ge=1, le=2**31 - 1)]
    digest: ContentDigest
    category_snapshots: Annotated[list[CategorySnapshotWire], Field(max_length=100)]
