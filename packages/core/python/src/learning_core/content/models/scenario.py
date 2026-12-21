"""Explicit immutable scenario publication and audit transports."""

import json
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, StrictStr, model_validator

from learning_core.content.contracts.identities import WireIntId
from learning_core.content.contracts.json_boundary import JsonObject
from learning_core.content.models.categories import ContentCategories
from learning_core.content.models.common import ClosedModel, ContentDigest, WireUUID
from learning_core.content.models.lesson import StaffLessonTime
from learning_core.content.scenarios import ScenarioReleaseData
from learning_core.content.template_json import require_portable_template_keys


class StaffScenarioContent(ClosedModel):
    description: Annotated[StrictStr, Field(max_length=16000)] = Field(
        default_factory=str, exclude_if=lambda value: value == ""
    )
    release_id: WireUUID
    scenario_id: WireUUID
    slug: Annotated[StrictStr, Field(min_length=1, max_length=50)]
    title: Annotated[StrictStr, Field(min_length=1, max_length=200)]
    category: Annotated[StrictStr, Field(max_length=32)] = Field(default_factory=str)
    categories: ContentCategories = Field(
        default_factory=list, exclude_if=lambda value: not value
    )
    difficulty: Annotated[int, Field(ge=0, le=32767)]
    version: Annotated[int, Field(ge=1, le=2147483647)]
    tree_spec: JsonObject = Field(
        description=(
            "Raw frozen TreeSpec. Native omitted node type means prompt; "
            "editor adapters may materialize that default without rewriting "
            "this field. New node and choice identities must fit the native "
            "80-Unicode-character execution limit."
        ),
        examples=[
            {
                "start_node": "start",
                "nodes": {
                    "start": {
                        "prompt": "Verify the sender",
                        "choices": [{"id": "verify", "label": "Verify"}],
                    }
                },
                "transitions": [
                    {"from": ["start", "verify"], "to": "END", "outcome": "safe"}
                ],
            }
        ],
    )
    published_at: StaffLessonTime

    @model_validator(mode="before")
    @classmethod
    def portable_spec(cls, value: object) -> object:
        require_portable_template_keys(value)
        if (
            isinstance(value, dict)
            and len(
                json.dumps(
                    value.get("tree_spec"),
                    ensure_ascii=False,
                    allow_nan=False,
                    separators=(",", ":"),
                ).encode()
            )
            > 4000000
        ):
            raise ValueError("Scenario publication exceeds its transport bound")
        return value

    @model_validator(mode="after")
    def publishable_spec(self) -> "StaffScenarioContent":
        self.to_data().verify()
        from learning_core.content.contracts.scenario_execution import (
            require_scenario_execution_ids,
        )

        require_scenario_execution_ids(self.tree_spec)
        from learning_core.content.contracts.scenario_simulator import (
            scenario_simulators,
        )

        scenario_simulators(self.tree_spec, exact=True)
        return self

    def to_data(self) -> ScenarioReleaseData:
        return ScenarioReleaseData(
            UUID(self.release_id),
            UUID(self.scenario_id),
            self.slug,
            self.title,
            self.category,
            self.difficulty,
            self.version,
            self.tree_spec,
            datetime.fromisoformat(self.published_at),
            categories=tuple(self.categories),
            description=self.description,
        )


class StaffScenarioPublish(StaffScenarioContent):
    """Values for a new immutable publication."""


class StaffScenarioEntry(ClosedModel):
    description: Annotated[StrictStr, Field(max_length=16000)] = Field(
        default_factory=str, exclude_if=lambda value: value == ""
    )
    release_id: WireUUID
    scenario_id: WireUUID
    slug: Annotated[StrictStr, Field(min_length=1, max_length=50)]
    title: Annotated[StrictStr, Field(min_length=1, max_length=200)]
    category: Annotated[StrictStr, Field(max_length=32)] = Field(default_factory=str)
    categories: ContentCategories = Field(
        default_factory=list, exclude_if=lambda value: not value
    )
    difficulty: Annotated[int, Field(ge=0, le=32767)]
    version: Annotated[int, Field(ge=1, le=2147483647)]
    digest: ContentDigest
    published_at: StaffLessonTime
    withdrawn_at: StaffLessonTime | None


class StaffScenarioPreview(StaffScenarioEntry):
    tree_spec: JsonObject


class StaffScenarioReceipt(ClosedModel):
    operation_id: WireUUID
    actor_id: WireIntId
    release_id: WireUUID
    scenario_id: WireUUID
    version: Annotated[int, Field(ge=1, le=2147483647)]
    action: Literal["publish", "withdraw"]
    digest: ContentDigest
    created_at: StaffLessonTime
