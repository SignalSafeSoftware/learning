"""Strict slide timeline wire actions; semantic targets remain host/package-owned."""

import re
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator
from pydantic.config import JsonDict
from pydantic.json_schema import SkipJsonSchema

from learning_core.content.contracts.identities import WIRE_END

Identity = Annotated[str, Field(min_length=1, max_length=100)]
RecordIdentity = Annotated[str, Field(min_length=1, max_length=1000)]
CURSOR_CLICK_DURATION_MS = 500


class TimelineModel(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", hide_input_in_errors=True)


class SlideSimulatorRecordTarget(TimelineModel):
    kind: Literal["conversation", "email", "contact", "call", "photo", "vault-entry"]
    id: RecordIdentity


class SlideSimulatorVaultFolderTarget(TimelineModel):
    kind: Literal["vault-folder"]
    folder: RecordIdentity | None


type SlideSimulatorDestinationTarget = Annotated[
    SlideSimulatorRecordTarget | SlideSimulatorVaultFolderTarget,
    Field(discriminator="kind"),
]


def _omit_absent_default(schema: JsonDict) -> None:
    schema.pop("default", None)


class SlideSimulatorDestination(TimelineModel):
    app: Literal["home", "phone", "messages", "email", "internet"]
    screen: RecordIdentity
    target: SlideSimulatorDestinationTarget | SkipJsonSchema[None] = Field(
        default=None,
        exclude_if=lambda value: value is None,
        json_schema_extra=_omit_absent_default,
    )

    @model_validator(mode="after")
    def target_is_not_null(self) -> Self:
        if "target" in self.model_fields_set and self.target is None:
            raise ValueError("A destination target must be omitted or identify a record")
        return self


class SlideCursorComponentAnchor(TimelineModel):
    kind: Literal["component"]
    componentId: Identity


class SlideCursorScreenAnchor(TimelineModel):
    kind: Literal["simulator"]
    anchor: Literal["screen", "home-control"]


class SlideCursorRecordAnchor(TimelineModel):
    kind: Literal["simulator"]
    anchor: Literal[
        "email-row",
        "email-body",
        "conversation-row",
        "conversation-body",
        "contact-row",
        "contact-detail",
        "browser-page",
    ]
    recordId: RecordIdentity


type SlideCursorAnchor = (
    SlideCursorComponentAnchor | SlideCursorScreenAnchor | SlideCursorRecordAnchor
)


class SlideTimedEvent(TimelineModel):
    id: Identity
    atMs: Annotated[int, Field(ge=0, le=120000)]


class SlideNavigateEvent(SlideTimedEvent):
    command: Literal["navigate"]
    destination: SlideSimulatorDestination


class SlideCursorEvent(SlideTimedEvent):
    model_config = ConfigDict(serialize_by_alias=True)
    command: Literal["cursor"]
    from_: SlideCursorAnchor = Field(alias="from")
    to: SlideCursorAnchor
    durationMs: Annotated[int, Field(ge=100, le=120000)]
    color: Annotated[
        str,
        Field(
            min_length=7,
            max_length=7,
            pattern=re.compile(r"^#[0-9a-fA-F]{6}" + WIRE_END),
        ),
    ]
    rotationDegrees: Annotated[int, Field(ge=-180, le=180)]
    click: bool

    @property
    def end_ms(self) -> int:
        return (
            self.atMs + self.durationMs + (CURSOR_CLICK_DURATION_MS if self.click else 0)
        )


type SlideTimelineEvent = Annotated[
    SlideNavigateEvent | SlideCursorEvent,
    Field(discriminator="command"),
]
