"""Strict category evidence, independent of either mapped registry."""

from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StrictStr

from learning_core.content.contracts.identities import WireIntId


class CategorySnapshotWire(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", hide_input_in_errors=True)
    source_id: WireIntId = Field(
        description="Identity in the source publication, not a managed category ID."
    )
    key: Annotated[StrictStr, Field(min_length=1, max_length=64)]
    name: Annotated[StrictStr, Field(min_length=1, max_length=120)]
    description: Annotated[StrictStr, Field(max_length=16000)]
