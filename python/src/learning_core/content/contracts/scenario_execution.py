"""New scenario nodes must fit the existing native decision storage contract."""

from learning_core.content.contracts.json_boundary import JsonObject

# ScenarioAttempt.current_node_id and ScenarioEvent.node_id are VARCHAR(80).
# The TreeSpec owner already enforces this bound for authored choice identities.
MAX_SCENARIO_EXECUTION_ID_LENGTH = 80


def require_scenario_execution_ids(tree: JsonObject) -> None:
    nodes = tree.get("nodes")
    if not isinstance(nodes, dict) or any(
        not 1 <= len(node_id) <= MAX_SCENARIO_EXECUTION_ID_LENGTH for node_id in nodes
    ):
        raise ValueError(
            "Scenario execution identities exceed the native storage contract"
        )
