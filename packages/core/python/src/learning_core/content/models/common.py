"""Strict portable content primitives independent of authentication and persistence."""

import re
from datetime import UTC, datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StrictStr

from learning_core.content.contracts.identities import WIRE_END

ContentDigest = Annotated[
    StrictStr,
    Field(
        min_length=64,
        max_length=64,
        examples=["a" * 64],
        pattern=re.compile(r"^[0-9a-f]{64}" + WIRE_END),
    ),
]


WireUUID = Annotated[
    StrictStr,
    Field(
        pattern=re.compile(
            r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}" + WIRE_END
        ),
        min_length=36,
        max_length=36,
        json_schema_extra={"format": "uuid"},
    ),
]


class ClosedModel(BaseModel):
    model_config = ConfigDict(
        strict=True, extra="forbid", hide_input_in_errors=True, regex_engine="python-re"
    )


class EmptyContentRequest(ClosedModel):
    pass


def content_timestamp(value: datetime) -> str:
    """Serialize content publication instants with the shared UTC wire spelling."""
    return value.astimezone(UTC).isoformat().replace("+00:00", "Z")
