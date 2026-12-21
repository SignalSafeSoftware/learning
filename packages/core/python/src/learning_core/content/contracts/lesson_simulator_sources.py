"""Saved simulator attribution for detached slide snapshots and legacy lesson data."""

import re
from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StrictStr

from learning_core.content.contracts.identities import WIRE_END, WireIntId
from learning_core.content.contracts.scenario_simulator import (
    SnapshotDigest,
    SourceUUID,
)


def _calendar_revision(value: str) -> str:
    # Keep exact revision text: parsing validates the calendar without normalization.
    datetime.fromisoformat(value)
    return value


# Source revisions preserve the existing staff UTC and workspace offset formats.
# They are attribution, not timestamps used to resolve a live source during playback.
StaffSourceRevision = Annotated[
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
    AfterValidator(_calendar_revision),
]
WorkspaceSourceRevision = Annotated[
    StrictStr,
    Field(
        pattern=re.compile(
            r"^(?:[1-9][0-9]{3}|0[1-9][0-9]{2}|00[1-9][0-9]|000[1-9])-"
            r"(?:0[1-9]|1[0-2])-(?:0[1-9]|[12][0-9]|3[01])T"
            r"(?:[01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]{1,6})?"
            r"(Z|[+-](?:[01][0-9]|2[0-3]):[0-5][0-9])" + WIRE_END
        ),
        json_schema_extra={"format": "date-time"},
    ),
    AfterValidator(_calendar_revision),
]
SourceName = Annotated[StrictStr, Field(max_length=200)]
SourceKey = Annotated[StrictStr, Field(min_length=1, max_length=64)]


class LessonSimulatorSourceModel(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", hide_input_in_errors=True)


class LessonSimulatorStaffReleaseSource(LessonSimulatorSourceModel):
    kind: Literal["staff-release"]
    release_id: SourceUUID
    template_id: SourceUUID
    version: Annotated[int, Field(ge=1, le=2147483647)]
    digest: SnapshotDigest
    name: SourceName


class LessonSimulatorStaffDraftSource(LessonSimulatorSourceModel):
    kind: Literal["staff-draft"]
    draft_id: SourceUUID
    template_id: SourceUUID
    updated_at: StaffSourceRevision
    name: SourceName


class LessonSimulatorWorkspaceTemplateSource(LessonSimulatorSourceModel):
    kind: Literal["workspace-template"]
    tenant_id: SourceUUID
    template_id: WireIntId
    key: SourceKey
    updated_on: WorkspaceSourceRevision
    name: SourceName


type LessonSimulatorSource = Annotated[
    LessonSimulatorStaffReleaseSource
    | LessonSimulatorStaffDraftSource
    | LessonSimulatorWorkspaceTemplateSource,
    Field(discriminator="kind"),
]
