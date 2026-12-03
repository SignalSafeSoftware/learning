"""Exact JSON and simulator schema receipts fail closed across runtime boundaries."""

import importlib.util
import json
from pathlib import Path

import pytest
from owned_template_fixtures import template
from pydantic import TypeAdapter

from learning_core.content.contracts import device_contract
from learning_core.content.contracts.json_boundary import (
    JsonObject,
    nonfinite_path,
    require_json_object,
)
from learning_core.content.contracts.lesson_simulator_sources import StaffSourceRevision
from learning_core.content.contracts.scenario_simulator import (
    scenario_simulators,
    simulator_snapshot,
)
from learning_core.content.template_json import (
    TemplatePublicationConflict,
    bounded_template_json,
    require_native_text,
    require_portable_template_keys,
)


@pytest.mark.parametrize("value", [float("nan"), float("inf"), 10**1000])
def test_nonfinite_diagnostic(value: object) -> None:
    assert nonfinite_path({"outer": (value,)}) == ("outer", 0)
    with pytest.raises(ValueError):
        require_json_object({"outer": value})


def test_cycles_and_shared_json_are_distinct() -> None:
    cycle: list[object] = []
    cycle.append(cycle)
    with pytest.raises(ValueError, match="Cyclic"):
        nonfinite_path({"items": cycle})
    shared = {"ok": True}
    assert nonfinite_path({"a": shared, "b": shared}) is None
    assert nonfinite_path("safe") is None


@pytest.mark.parametrize(
    "value",
    [
        {"__proto__": {}},
        {"bad": float("inf")},
        {"bad": -0.0},
        {"bad": 2**53},
        {"bad": float(2**53)},
        {"bad": object()},
        {"bad": "\x00"},
        {"bad": "\ud800"},
    ],
)
def test_portable_template_json_is_exact(value: object) -> None:
    with pytest.raises(TemplatePublicationConflict):
        require_portable_template_keys(value)
    with pytest.raises(TemplatePublicationConflict):
        bounded_template_json(value)


def test_raw_json_limits_apply_before_payload_work() -> None:
    value: object = {"value": "ok"}
    for _ in range(34):
        value = {"nested": value}
    for validator in [bounded_template_json, require_portable_template_keys]:
        with pytest.raises(TemplatePublicationConflict):
            validator(value)
        with pytest.raises(TemplatePublicationConflict):
            validator({"items": [None] * 100010})
    with pytest.raises(TemplatePublicationConflict):
        bounded_template_json({"text": "x" * 4000001})
    bounded_template_json({"items": [1, 2.5, True, None, "safe"]})
    require_portable_template_keys({"items": (1, 2.5, True, None, "safe")})
    require_native_text("safe")


def test_encoder_error_does_not_escape_as_a_storage_failure(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def fail_encode(*args: object, **kwargs: object) -> str:
        del args, kwargs
        raise ValueError("encoding unavailable")

    monkeypatch.setattr(json, "dumps", fail_encode)
    with pytest.raises(TemplatePublicationConflict, match="encoded"):
        bounded_template_json({"ok": True})


@pytest.mark.parametrize(
    "name,message",
    [
        ("simulator-device.schema.json", "Installed"),
        ("simulator-device-0.7.1.schema.json", "Published"),
        ("simulator-device-before-starting-position.schema.json", "Archived"),
    ],
)
def test_changed_schema_resource_receipts_are_rejected(
    name: str, message: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    original = Path.read_bytes

    def changed(path: Path) -> bytes:
        data = original(path)
        return data + b" " if path.name == name else data

    monkeypatch.setattr(Path, "read_bytes", changed)
    spec = importlib.util.spec_from_file_location(
        "tampered_schema_probe", device_contract.__file__
    )
    assert spec is not None
    assert spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    with pytest.raises(RuntimeError, match=message):
        spec.loader.exec_module(module)


@pytest.mark.parametrize(
    "contract",
    [device_contract.PREVIOUS_DEVICE_CONTRACT, device_contract.LEGACY_DEVICE_CONTRACT],
)
def test_archived_contracts_retain_exact_payload_rules(contract: str) -> None:
    payload = {"entry_point": {"app": "home", "screen": "home"}}
    assert device_contract.validate_device_contract_payload(payload, contract) == payload
    with pytest.raises(ValueError):
        device_contract.validate_device_contract_payload(
            {"entry_point": {"app": "invalid", "screen": "bad"}}, contract
        )


def test_scenario_stimulus_selection_preserves_legacy_hints() -> None:
    assert simulator_snapshot({}) is None
    assert simulator_snapshot({"simulator": "legacy-key"}) is None
    assert scenario_simulators({}) == ()
    assert (
        scenario_simulators(
            {
                "nodes": {
                    "a": None,
                    "b": {},
                    "c": {"render_hints": None},
                    "d": {"render_hints": {"simulator": "old"}},
                }
            }
        )
        == ()
    )
    with pytest.raises(ValueError):
        simulator_snapshot({"simulator": "legacy-key"}, exact=True)
    assert (
        TypeAdapter(StaffSourceRevision).validate_python("2026-11-29T00:00:00Z")
        == "2026-11-29T00:00:00Z"
    )


def test_exact_scenario_stimulus_is_detached_and_resolved() -> None:
    value = template()
    snapshot: JsonObject = {
        "snapshot_format": "scenario-template-v1",
        "template_release_id": str(value.release_id),
        "template_id": str(value.template_id),
        "version": value.version,
        "digest": value.digest,
        "variant_key": None,
        "channel": value.channel,
        "device_contract": value.device_contract,
        "payload": value.simulator_json,
    }
    result = simulator_snapshot({"simulator": snapshot}, exact=True)
    assert result is not None
    assert result.template_id == str(value.template_id)
    pairs = scenario_simulators(
        {"nodes": {"node": {"render_hints": {"simulator": snapshot}}}}, exact=True
    )
    assert len(pairs) == 1
    assert pairs[0][0] == "node"
