"""A portable catalog capture does not depend on ORM rows or mutable future settings."""

import pytest
from sqlphilosophy.types import JSONObject

from learning_core.content.models.outcomes import OutcomeValues
from learning_core.content.outcome_snapshots import authored_outcomes, capture_outcomes


@pytest.mark.parametrize(
    "tree_spec",
    [
        {},
        {"_meta": None},
        {"_meta": {"scenario_assessment": []}},
        {"_meta": {"scenario_assessment": {"outcomes": None}}},
    ],
)
def test_missing_authored_outcomes_are_empty(tree_spec: JSONObject) -> None:
    assert authored_outcomes(tree_spec) == []
    assert capture_outcomes(tree_spec, []) == []


def test_catalog_replaces_matches_and_preserves_custom_outcomes() -> None:
    details: JSONObject = {"detail": "Original authored metadata"}
    custom: JSONObject = {"key": "custom", "name": "Custom authored", "details": details}
    authored: JSONObject = {
        "_meta": {
            "scenario_assessment": {
                "outcomes": [
                    {"key": "safe", "name": "Old safe"},
                    custom,
                    {"name": "No identity"},
                    None,
                ]
            }
        }
    }
    row = OutcomeValues(
        key="safe", name="Safe", color="success", text_color="light", position=0
    )
    assert authored_outcomes(authored) == [
        {"key": "safe", "name": "Old safe"},
        custom,
        {"name": "No identity"},
    ]
    snapshot = capture_outcomes(authored, [row])
    assert snapshot == [row.model_dump(mode="json"), custom]
    details["detail"] = "Changed authored metadata"
    custom["name"] = "Changed authored name"
    assert snapshot[1] == {
        "key": "custom",
        "name": "Custom authored",
        "details": {"detail": "Original authored metadata"},
    }
    row.color = "#123456"
    row.text_color = "#fedcba"
    assert snapshot[0]["color"] == "success"
    assert snapshot[0]["text_color"] == "light"
    assert capture_outcomes(authored, [row])[0]["color"] == "#123456"
