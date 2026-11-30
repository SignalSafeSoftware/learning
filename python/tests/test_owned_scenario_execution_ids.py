"""New publications fit native storage; retained wire snapshots remain readable."""

from dataclasses import replace
from datetime import UTC, datetime
from uuid import UUID

import pytest
from tree_spec import END_NODE_ID

from learning_core.content.contracts.json_boundary import JsonObject
from learning_core.content.contracts.scenario_execution import (
    require_scenario_execution_ids,
)
from learning_core.content.scenarios import ScenarioReleaseData

NOW = datetime(2026, 1, 1, tzinfo=UTC)


def scenario() -> ScenarioReleaseData:
    return ScenarioReleaseData(
        UUID(int=20),
        UUID(int=21),
        "verify",
        "Verify sender",
        "security",
        1,
        1,
        {
            "start_node": "s",
            "nodes": {
                "s": {"prompt": "Verify", "choices": [{"id": "v", "label": "Verify"}]}
            },
            "transitions": [{"from": ["s", "v"], "to": END_NODE_ID, "outcome": "safe"}],
        },
        NOW,
    )


def spec(node_id: str, choice_id: str) -> JsonObject:
    return {
        "start_node": node_id,
        "nodes": {
            node_id: {
                "prompt": "Verify",
                "choices": [{"id": choice_id, "label": "Verify"}],
            }
        },
        "transitions": [{"from": [node_id, choice_id], "to": "END", "outcome": "safe"}],
    }


@pytest.mark.parametrize("node_id,choice_id", [("n" * 80, "v"), ("😀" * 80, "v")])
def test_existing_storage_width_is_available(node_id: str, choice_id: str) -> None:
    require_scenario_execution_ids(spec(node_id, choice_id))


@pytest.mark.parametrize("node_id,choice_id", [("n" * 81, "v"), ("😀" * 81, "v")])
def test_historical_wire_verifies_but_new_publication_cannot_overflow_native_columns(
    node_id: str,
    choice_id: str,
) -> None:
    value = spec(node_id, choice_id)
    replace(scenario(), tree_spec=value).verify()
    with pytest.raises(ValueError, match="native storage contract"):
        require_scenario_execution_ids(value)
