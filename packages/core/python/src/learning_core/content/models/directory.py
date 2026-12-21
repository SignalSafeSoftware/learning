"""Unified private-draft and immutable-release directory contracts."""

from typing import Literal

from pydantic import Field, StrictInt, StrictStr

from learning_core.content.models.common import ClosedModel, WireUUID
from learning_core.content.models.lesson import StaffLessonTime

MAX_CATEGORY_DISPLAY_LENGTH = 100 * 64 + 99 * 2

ContentKind = Literal["scenario", "lesson", "course", "template"]


class StaffContentEntry(ClosedModel):
    record_type: Literal["draft", "release"]
    record_id: WireUUID
    kind: ContentKind
    title: StrictStr = Field(max_length=400)
    category: StrictStr = Field(max_length=MAX_CATEGORY_DISPLAY_LENGTH)
    version: StrictInt | None = Field(ge=1, le=2147483647)
    status: Literal[
        "Draft",
        "Publication pending",
        "Withdrawal pending",
        "Publication recorded",
        "Published",
        "Withdrawn",
    ]
    updated_at: StaffLessonTime
