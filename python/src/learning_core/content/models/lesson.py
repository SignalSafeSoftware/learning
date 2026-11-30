"""Shared lesson publication and preview contracts."""

import re
from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, Field, StrictStr

from learning_core.content.contracts.identities import WIRE_END, WireIntId
from learning_core.content.models.categories import ContentCategories
from learning_core.content.models.common import ClosedModel, ContentDigest, WireUUID
from learning_core.content.models.lesson_fields import PublishedLessonContentFields
from learning_core.content.models.topics import LessonTopicSnapshotWire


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


class StaffLessonPublishWithTopics(StaffLessonPublish):
    topics: Annotated[list[LessonTopicSnapshotWire], Field(max_length=100)]


class StaffLessonTopics(ClosedModel):
    release_id: WireUUID
    lesson_id: WireUUID
    version: Annotated[int, Field(ge=1, le=2**31 - 1)]
    digest: ContentDigest
    topics: Annotated[list[LessonTopicSnapshotWire], Field(max_length=100)]
