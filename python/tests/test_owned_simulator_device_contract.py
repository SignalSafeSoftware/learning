"""Actual simulator-core runtime decisions match the generated backend schema."""

from copy import deepcopy
from hashlib import sha256
from pathlib import Path
from typing import Literal

import pytest
from pydantic import BaseModel, ConfigDict, StrictBool, StrictInt, StrictStr

from learning_core.content.contracts import device_contract
from learning_core.content.contracts.device_contract import (
    LEGACY_DEVICE_CONTRACT,
    DeviceSchemaProvenance,
    device_contract_digest,
    validate_device_contract_payload,
    validate_device_json,
)
from learning_core.content.contracts.json_boundary import JsonObject, JsonValue


class Case(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    name: StrictStr
    path: list[StrictStr | StrictInt]
    operation: Literal["set", "delete"]
    value: JsonValue
    accepted: StrictBool
    phone_format: Literal["legacy", "calls"]


class ContractCases(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    base: JsonObject
    calls_base: JsonObject
    cases: list[Case]


ROOT = Path(device_contract.__file__).parent
ENCODED = (
    Path(__file__).with_name("fixtures") / "simulator-device-contract.json"
).read_bytes()
CASES = ContractCases.model_validate_json(ENCODED)


def mutate(case: Case) -> JsonValue:
    value: JsonValue = deepcopy(
        CASES.calls_base if case.phone_format == "calls" else CASES.base
    )
    if not case.path:
        return deepcopy(case.value)
    parent = value
    for part in case.path[:-1]:
        if isinstance(parent, dict) and isinstance(part, str):
            parent = parent[part]
        elif isinstance(parent, list) and type(part) is int:
            assert 0 <= part < len(parent)
            parent = parent[part]
        else:
            raise AssertionError("Invalid owning-package fixture path")
    last = case.path[-1]
    if isinstance(parent, dict) and isinstance(last, str):
        if case.operation == "delete":
            del parent[last]
        else:
            parent[last] = deepcopy(case.value)
    elif isinstance(parent, list) and type(last) is int:
        parent[last] = deepcopy(case.value)
    else:
        raise AssertionError("Invalid owning-package fixture target")
    return value


@pytest.mark.parametrize(
    "case",
    CASES.cases,
    ids=lambda case: case.name + ":" + ".".join(map(str, case.path)),
)
def test_actual_package_decisions_are_preserved(case: Case) -> None:
    value = mutate(case)
    if case.accepted:
        assert validate_device_json(value) == value
    else:
        with pytest.raises(ValueError):
            validate_device_json(value)


def test_fixture_schema_and_source_provenance_are_exact() -> None:
    resources = ROOT / "resources"
    provenance = DeviceSchemaProvenance.model_validate_json(
        (resources / "simulator-device.provenance.json").read_bytes()
    )
    assert provenance.owner == "@signalsafe/simulator-core"
    assert sha256(ENCODED).hexdigest() == provenance.fixtures_sha256
    assert device_contract_digest() == provenance.schema_sha256
    assert len(CASES.cases) == 335
    assert provenance.published
    assert provenance.source_version == "0.7.4"
    assert provenance.source_commit == "b570fd4de398088ce3a4a14489793e2660981686"


def test_validated_payload_does_not_share_mutable_input() -> None:
    source = deepcopy(CASES.base)
    result = validate_device_json(source)
    source["entry_point"] = {"app": "changed", "screen": "changed"}
    assert result == CASES.base


@pytest.mark.parametrize("number", [float("inf"), float("-inf"), float("nan")])
def test_nonfinite_values_fail_before_schema_use(number: float) -> None:
    source = deepcopy(CASES.base)
    source["future_number"] = number
    with pytest.raises(ValueError):
        validate_device_json(source)


def test_immutable_legacy_contracts_remain_readable_without_accepting_new_calls() -> None:

    legacy: JsonObject = {
        "entry_point": {"app": "phone", "screen": "history"},
        "phone": {"history": [{"id": "old", "direction": "in"}]},
    }
    assert validate_device_contract_payload(legacy, LEGACY_DEVICE_CONTRACT) == legacy
    with pytest.raises(ValueError, match="current device contract"):
        validate_device_contract_payload(
            {
                "entry_point": {"app": "phone", "screen": "history"},
                "phone": {"calls": []},
            },
            LEGACY_DEVICE_CONTRACT,
        )
    with pytest.raises(ValueError, match="Unknown device contract"):
        validate_device_contract_payload(legacy, "f" * 64)
