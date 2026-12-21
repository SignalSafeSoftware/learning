"""Validate canonical device JSON using generated simulator-core owner rules."""

from hashlib import sha256
from pathlib import Path
from typing import Annotated, Literal

from jsonschema import Draft202012Validator
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictStr, TypeAdapter

from learning_core.content.contracts.json_boundary import (
    JsonObject,
    JsonValue,
    require_json_object,
)

Digest = Annotated[StrictStr, Field(pattern=r"^[0-9a-f]{64}$")]


class DeviceSchemaProvenance(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    format: Literal["simulator-device-schema-v1"]
    owner: Literal["@signalsafe/simulator-core"]
    source_version: Annotated[StrictStr, Field(max_length=32)]
    source_commit: Annotated[StrictStr, Field(pattern=r"^[0-9a-f]{40}$")]
    source_files: dict[StrictStr, Digest]
    schema_sha256: Digest
    fixtures_sha256: Digest
    published: StrictBool


def _load_schema() -> tuple[JsonObject, str]:
    resources = Path(__file__).with_name("resources")
    provenance = DeviceSchemaProvenance.model_validate_json(
        (resources / "simulator-device.provenance.json").read_bytes()
    )
    encoded = (resources / "simulator-device.schema.json").read_bytes()
    if sha256(encoded).hexdigest() != provenance.schema_sha256:
        raise RuntimeError("Installed simulator schema provenance differs")
    adapter: TypeAdapter[JsonObject] = TypeAdapter(dict[str, JsonValue])
    schema = adapter.validate_json(encoded, strict=True)
    Draft202012Validator.check_schema(schema)
    return schema, provenance.schema_sha256


_SCHEMA, _CONTRACT_DIGEST = _load_schema()
_VALIDATOR = Draft202012Validator(_SCHEMA)
LEGACY_DEVICE_CONTRACT = (
    "9d0550020cf0318f4f098cdf56ae655436d573a622bda4ceeeb596afdd4d0bda"
)
_LEGACY_ENCODED = (
    Path(__file__)
    .with_name("resources")
    .joinpath("simulator-device-0.7.1.schema.json")
    .read_bytes()
)
if sha256(_LEGACY_ENCODED).hexdigest() != LEGACY_DEVICE_CONTRACT:
    raise RuntimeError("Published simulator contract archive differs")
_LEGACY_ADAPTER: TypeAdapter[JsonObject] = TypeAdapter(dict[str, JsonValue])
_LEGACY_SCHEMA = _LEGACY_ADAPTER.validate_json(_LEGACY_ENCODED, strict=True)
_LEGACY_VALIDATOR = Draft202012Validator(_LEGACY_SCHEMA)


PREVIOUS_DEVICE_CONTRACT = (
    "3bdde3cd0944ca8ba8408c90f7f901b31ae076ff92100b01e06cfc434735d13b"
)
_PREVIOUS_ENCODED = (
    Path(__file__)
    .with_name("resources")
    .joinpath("simulator-device-before-starting-position.schema.json")
    .read_bytes()
)
if sha256(_PREVIOUS_ENCODED).hexdigest() != PREVIOUS_DEVICE_CONTRACT:
    raise RuntimeError("Archived simulator starting-position contract differs")
_PREVIOUS_SCHEMA = _LEGACY_ADAPTER.validate_json(_PREVIOUS_ENCODED, strict=True)
_PREVIOUS_VALIDATOR = Draft202012Validator(_PREVIOUS_SCHEMA)


def supported_device_contracts() -> tuple[str, ...]:
    """Known immutable read contracts; new publications still use the current contract."""
    return (_CONTRACT_DIGEST, PREVIOUS_DEVICE_CONTRACT, LEGACY_DEVICE_CONTRACT)


def validate_device_contract_payload(value: object, contract: str) -> JsonObject:
    if contract == _CONTRACT_DIGEST:
        return validate_device_json(value)
    if contract == PREVIOUS_DEVICE_CONTRACT:
        data = require_json_object(value)
        if next(_PREVIOUS_VALIDATOR.iter_errors(data), None) is not None:
            raise ValueError("Payload does not satisfy its archived device contract")
        _unique_ids(_PREVIOUS_SCHEMA, data)
        return data
    if contract != LEGACY_DEVICE_CONTRACT:
        raise ValueError("Unknown device contract")
    data = require_json_object(value)
    phone = data.get("phone")
    if isinstance(phone, dict) and "calls" in phone:
        raise ValueError("Unified calls require the current device contract")
    if next(_LEGACY_VALIDATOR.iter_errors(data), None) is not None:
        raise ValueError("Payload does not satisfy its published device contract")
    _unique_ids(_LEGACY_SCHEMA, data)
    return data


def _unique_ids(schema: JsonValue, value: JsonValue) -> None:
    """Implement the owner's explicit array-identity extension without payload rules."""
    if not isinstance(schema, dict):
        return
    alternatives = schema.get("anyOf")
    if isinstance(alternatives, list):
        for alternative in alternatives:
            _unique_ids(alternative, value)
    properties = schema.get("properties")
    if isinstance(value, dict) and isinstance(properties, dict):
        for name, child in properties.items():
            if name in value:
                _unique_ids(child, value[name])
    if isinstance(value, list):
        _array_ids(schema, value)


def _array_ids(schema: JsonObject, value: list[JsonValue]) -> None:
    if schema.get("x-simulator-unique-id") is True:
        _require_array_identities(value)
    child = schema.get("items")
    if child is not None:
        for item in value:
            _unique_ids(child, item)


def validate_device_json(value: object) -> JsonObject:
    "Validate detached JSON without migrating or normalizing authored content."
    data = require_json_object(value)
    if next(_VALIDATOR.iter_errors(data), None) is not None:
        raise ValueError("Device payload does not satisfy the simulator-core schema")
    _unique_ids(_SCHEMA, data)
    return data


def device_contract_digest() -> str:
    "Select the pinned immutable device contract."
    return _CONTRACT_DIGEST


def _wire_schema(value: JsonValue) -> JsonValue:
    if isinstance(value, dict):
        return {
            key: _wire_schema(child)
            for key, child in value.items()
            if key not in {"$schema", "x-simulator-unique-id"}
        }
    if isinstance(value, list):
        return [_wire_schema(child) for child in value]
    return value


def device_contract_json_schema() -> dict[str, object]:
    """Export standard schema; unique IDs remain an explicit owner executable refinement.

    Both Pydantic and host clients run the full owner rules in addition to generated
    transport validation. No rule is removed from the backend validator's schema.
    """
    return {
        key: _wire_schema(value) for key, value in _SCHEMA.items() if key != "$schema"
    }


def _require_array_identities(value: list[JsonValue]) -> None:
    identities: set[str] = set()
    for item in value:
        identity = item.get("id") if isinstance(item, dict) else None
        if isinstance(identity, str):
            if not identity or identity in identities:
                raise ValueError("Simulator array identities must be unique and nonempty")
            identities.add(identity)
