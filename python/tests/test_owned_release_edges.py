"""Publication histories, rubric comparability, and validated dependency helpers."""

from copy import deepcopy
from dataclasses import replace
from datetime import timedelta
from uuid import UUID

import pytest
from owned_content_fixtures import course, lesson, scenario
from owned_runtime_boundary import invoke_untyped
from owned_template_fixtures import template
from tree_spec import END_NODE_ID
from tree_spec.builder import TreeSpecBuilder
from tree_spec.models import Transition

from learning_core.content.classification_snapshots import validate_category_snapshots
from learning_core.content.contracts import (
    device_contract,
    json_boundary,
    template_payload,
)
from learning_core.content.contracts.json_boundary import JsonObject
from learning_core.content.course_snapshots import (
    course_snapshot_row,
    stored_course_snapshot,
)
from learning_core.content.courses import CourseContentReference
from learning_core.content.hashing import content_hash
from learning_core.content.rubric import (
    _graph_rubric,
    require_paired_scenario_rubric,
    scenario_rubric,
)
from learning_core.content.templates import _acyclic
from learning_core.enums import CourseStepType


@pytest.mark.parametrize(
    "field,value",
    [
        ("release_id", None),
        ("content_updated_at", lesson().published_at + timedelta(seconds=1)),
    ],
)
def test_lesson_exact_identity_and_content_clock(field: str, value: object) -> None:
    with pytest.raises(ValueError):
        invoke_untyped(replace, lesson(), **{field: value})


def test_lesson_categories_and_slide_digest_are_distinct() -> None:
    from test_owned_lesson_slide_bootstrap import document

    first = lesson()
    assert replace(first, categories=("security",)).digest != first.digest
    assert replace(first, content_json=document([])).digest != first.digest


def test_scenario_content_metadata_retains_legacy_digest_shape() -> None:
    first = scenario()
    assert first.spec_hash == content_hash(first.tree_spec)
    assert replace(first, categories=("security",)).digest != first.digest
    assert replace(first, description="Exact authored description").digest != first.digest
    with pytest.raises(ValueError):
        invoke_untyped(validate_category_snapshots, (None,))
    row = course_snapshot_row(course())
    row["categories"] = "security"
    with pytest.raises(ValueError, match="array"):
        stored_course_snapshot(row)


def test_course_steps_must_be_sorted_and_assessments_separated() -> None:
    first = course()
    with pytest.raises(ValueError, match="unique and ascending"):
        replace(first, steps=tuple(reversed(first.steps)))
    final = replace(first.steps[-1], order=99)
    with pytest.raises(ValueError, match="cannot also appear"):
        replace(first, final_scenario=final)


def paired_course() -> tuple[object, object]:
    first = scenario()
    last = replace(first, scenario_id=UUID(int=800), version_id=UUID(int=801))
    source = course()
    baseline = replace(
        source.steps[-1],
        step_id=UUID(int=700),
        order=0,
        step_type=CourseStepType.BASELINE_TEST,
        required=False,
        content=CourseContentReference(
            first.scenario_id, first.version_id, first.version, first.digest
        ),
    )
    final = replace(
        baseline,
        step_id=UUID(int=701),
        order=2,
        step_type=CourseStepType.FINAL_TEST,
        content=CourseContentReference(
            last.scenario_id, last.version_id, last.version, last.digest
        ),
    )
    return replace(
        source,
        steps=(replace(source.steps[0], order=1),),
        baseline_scenario=baseline,
        final_scenario=final,
    ), last


def test_paired_rubric_requires_distinct_exact_versions() -> None:
    from learning_core.content.courses import CourseReleaseData
    from learning_core.content.scenarios import ScenarioReleaseData

    paired, last = paired_course()
    assert isinstance(paired, CourseReleaseData)
    assert isinstance(last, ScenarioReleaseData)
    require_paired_scenario_rubric(paired, (scenario(), last))
    invalid_input_1 = (scenario(),)
    with pytest.raises(ValueError, match="Both assessment"):
        require_paired_scenario_rubric(paired, invalid_input_1)
    final = paired.final_scenario
    baseline = paired.baseline_scenario
    assert final is not None
    assert baseline is not None
    same = replace(paired, final_scenario=replace(final, content=baseline.content))
    invalid_input_2 = (scenario(),)
    with pytest.raises(ValueError, match="different scenarios"):
        require_paired_scenario_rubric(same, invalid_input_2)
    changed = deepcopy(last.tree_spec)
    transitions = changed["transitions"]
    assert isinstance(transitions, list)
    edge = transitions[0]
    assert isinstance(edge, dict)
    edge["delta"] = {"total": 99}
    different = replace(last, tree_spec=changed)
    invalid_input_3 = (scenario(), different)
    with pytest.raises(ValueError, match="same scoring rubric"):
        require_paired_scenario_rubric(paired, invalid_input_3)
    require_paired_scenario_rubric(course(), ())


def test_rubric_handles_bad_cyclic_and_shared_graphs(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import learning_core.content.rubric as owner

    assert scenario_rubric({}) is None
    first = scenario()
    builder = TreeSpecBuilder.from_raw(first.tree_spec)
    builder.spec.transitions[0].to = "s"
    assert _graph_rubric(builder) is None
    builder.spec.transitions = []
    assert _graph_rubric(builder) is None
    builder.spec.transitions = [
        Transition.model_validate({"from": ["s", "v"], "to": "missing"})
    ]
    assert _graph_rubric(builder) is None
    monkeypatch.setattr(owner, "MAX_RUBRIC_NODES", 0)
    assert scenario_rubric(first.tree_spec) is None


def test_rubric_shared_child_nodes_have_one_canonical_digest() -> None:
    raw = scenario().tree_spec
    raw["nodes"] = {
        "s": {
            "prompt": "Start",
            "choices": [{"id": "a", "label": "A"}, {"id": "b", "label": "B"}],
        },
        "child": {"prompt": "Child", "choices": [{"id": "end", "label": "End"}]},
    }
    raw["transitions"] = [
        {"from": ["s", "a"], "to": "child"},
        {"from": ["s", "b"], "to": "child"},
        {"from": ["child", "end"], "to": END_NODE_ID, "outcome": "safe"},
    ]
    assert scenario_rubric(raw) is not None


def test_exact_schema_extensions_and_json_children() -> None:
    device_contract._unique_ids(True, {})
    device_contract._unique_ids({"type": "array"}, [None])
    device_contract._unique_ids({"x-simulator-unique-id": True}, [None, {}, {"id": 1}])
    assert list(json_boundary._children("scalar", ())) == []
    value = template()
    assert _acyclic(value, {}, (), {}) == 1
    with pytest.raises(ValueError, match="Cyclic"):
        _acyclic(value, {}, (value.release_id,), {})


def test_reference_validator_handles_optional_and_sparse_legacy_fields() -> None:
    values: list[JsonObject] = [
        {
            "internet": {
                "pages": [{"id": "present"}],
                "forms": [None, {}, {"page_id": "present"}],
            }
        },
        {"phone": {"contacts": [None, "present"]}, "contacts": [{"id": "present"}]},
        {
            "messages": {
                "threads": [None, {}, {"id": "present"}],
                "thread_detail": {"id": "present"},
            }
        },
        {"messages": {"threads": [{"id": "present"}], "thread_detail": {}}},
        {"device": {"secondary_defaults": {"internet": "page"}}},
    ]
    for value in values:
        assert template_payload.validate_simulator_payload(value) == []
    assert template_payload._internet_pages({}) == set()
    assert template_payload._secondary_default_error("home", "home", {}) is None
