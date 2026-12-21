from sqlphilosophy.types import JSONObject

from learning_core.content.scenarios import validate_scenario_definition


def test_current_editor_wire_versions() -> None:
    for version in (2, 3):
        graph: JSONObject = {
            "wire_version": version,
            "start_node": "intro" if version == 3 else "question",
            "nodes": {
                "question": {
                    "type": "prompt",
                    "prompt": "Choose",
                    "response": {
                        "type": "multiple",
                        "options": [
                            {"id": "a", "label": "A"},
                            {"id": "b", "label": "B"},
                        ],
                    },
                    "choices": [
                        {"id": "pass", "label": "Pass", "match": {"selected": ["a"]}},
                        {"id": "retry", "label": "Retry", "match": {"otherwise": True}},
                    ],
                }
            },
            "transitions": [
                {"from": ["question", "pass"], "to": "END", "outcome": "safe"},
                {"from": ["question", "retry"], "to": "END", "outcome": "at_risk"},
            ],
        }
        if version == 3:
            nodes = graph["nodes"]
            assert isinstance(nodes, dict)
            nodes["intro"] = {
                "type": "node",
                "prompt": "Welcome",
                "choices": [],
                "next": "question",
            }
        validate_scenario_definition(graph)
