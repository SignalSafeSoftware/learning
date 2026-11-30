"""Exact immutable device stimuli embedded in authored scenario snapshots."""

import re
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, StrictStr, model_validator

from learning_core.content.contracts.device_contract import (
    device_contract_digest,
    supported_device_contracts,
    validate_device_contract_payload,
)
from learning_core.content.contracts.identities import WIRE_END
from learning_core.content.contracts.json_boundary import JsonObject
from learning_core.content.contracts.simulator_device import DeviceJson
from learning_core.content.template_json import require_portable_template_keys

SourceUUID = Annotated[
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
SnapshotDigest = Annotated[
    StrictStr,
    Field(pattern=re.compile(r"^[0-9a-f]{64}" + WIRE_END), min_length=64, max_length=64),
]


class ScenarioSimulatorSnapshot(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    snapshot_format: Literal["scenario-template-v1"]
    template_release_id: SourceUUID
    template_id: SourceUUID
    version: Annotated[int, Field(ge=1, le=2147483647)]
    digest: SnapshotDigest
    variant_key: Annotated[StrictStr, Field(min_length=1, max_length=64)] | None
    channel: Literal["email", "sms", "phone", "browser"]
    device_contract: Annotated[
        StrictStr,
        Field(
            pattern=re.compile(
                "^(?:" + "|".join(supported_device_contracts()) + ")" + WIRE_END
            ),
            min_length=64,
            max_length=64,
            examples=[device_contract_digest()],
        ),
    ]
    payload: DeviceJson

    @model_validator(mode="after")
    def exact_device_contract(self) -> Self:
        validate_device_contract_payload(self.payload, self.device_contract)
        return self

    @model_validator(mode="before")
    @classmethod
    def portable_payload(cls, value: object) -> object:
        require_portable_template_keys(value)
        return value


def simulator_snapshot(
    hints: JsonObject, *, exact: bool = False
) -> ScenarioSimulatorSnapshot | None:
    if "simulator" not in hints:
        return None
    value = hints["simulator"]
    if not exact and (
        not isinstance(value, dict)
        or value.get("snapshot_format") != "scenario-template-v1"
    ):
        # Retained legacy key hints stay readable, but never become executable
        # exact releases through a key lookup or an inferred latest version.
        return None
    return ScenarioSimulatorSnapshot.model_validate(value)


def scenario_simulators(
    tree: JsonObject, *, exact: bool = False
) -> tuple[tuple[str, ScenarioSimulatorSnapshot], ...]:
    nodes = tree.get("nodes")
    if not isinstance(nodes, dict):
        return ()
    result: list[tuple[str, ScenarioSimulatorSnapshot]] = []
    for node_id, node in nodes.items():
        if not isinstance(node, dict):
            continue
        hints = node.get("render_hints")
        if not isinstance(hints, dict):
            continue
        snapshot = simulator_snapshot(hints, exact=exact)
        if snapshot is not None:
            result.append((node_id, snapshot))
    return tuple(result)
