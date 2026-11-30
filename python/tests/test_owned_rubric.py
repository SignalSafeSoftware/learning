"""Scenario variants share scoring rules without sharing their authored content."""

from copy import deepcopy
from dataclasses import replace
from uuid import uuid4

from owned_content_fixtures import scenario

from learning_core.content.rubric import scenario_rubric


def test_rubric_ignores_prompts_and_identity_but_detects_score_changes() -> None:
    original = scenario()
    changed = deepcopy(original.tree_spec)
    nodes = changed["nodes"]
    assert isinstance(nodes, dict)
    node = next(iter(nodes.values()))
    assert isinstance(node, dict)
    node["prompt"] = "A different situation requiring the same judgement"
    variant = replace(
        original, scenario_id=uuid4(), version_id=uuid4(), tree_spec=changed
    )
    assert original.digest != variant.digest
    assert scenario_rubric(original.tree_spec) == scenario_rubric(variant.tree_spec)
    transitions = changed["transitions"]
    assert isinstance(transitions, list)
    edge = transitions[0]
    assert isinstance(edge, dict)
    delta = {
        "total": 0,
        "awareness": 0,
        "verification": 0,
        "impulse_control": 0,
        "damage_containment": 0,
    }
    edge["delta"] = dict(reversed(list(delta.items())))
    assert scenario_rubric(original.tree_spec) == scenario_rubric(changed)
    edge["delta"] = {"total": 99}
    assert scenario_rubric(original.tree_spec) != scenario_rubric(changed)
