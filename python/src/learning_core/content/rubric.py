"""Comparable scenario scoring graphs, independent of wording and content identities.

A rubric fixes the decision structure, additive score dimensions, and terminal
outcomes. Equivalent scenario variants can change prompts and choices, but not
those scoring rules. Cyclic or oversized graphs cannot establish comparability.
"""

from collections import defaultdict
from collections.abc import Sequence
from typing import TYPE_CHECKING

from sqlphilosophy.types import JSONObject
from tree_spec import END_NODE_ID
from tree_spec.builder import TreeSpecBuilder, TreeSpecError
from tree_spec.models import Transition
from tree_spec_assessment.tree_spec import integer_delta

from learning_core.content.hashing import content_hash
from learning_core.content.scenarios import ScenarioReleaseData

if TYPE_CHECKING:
    from learning_core.content.courses import CourseReleaseData

RUBRIC_VERSION = "scenario-decision-scoring-v1"
MAX_RUBRIC_NODES = 10000


def scenario_rubric(tree_spec: JSONObject) -> str | None:
    try:
        builder = TreeSpecBuilder.from_raw(tree_spec)
    except TreeSpecError:
        return None
    return _graph_rubric(builder)


def _graph_rubric(builder: TreeSpecBuilder) -> str | None:
    if len(builder.spec.nodes) > MAX_RUBRIC_NODES:
        return None
    edges: dict[str, list[Transition]] = defaultdict(list)
    for transition in builder.spec.transitions:
        edges[transition.from_[0]].append(transition)
    root = builder.get_start_node_id()
    stack: list[tuple[str, bool]] = [(root, False)]
    visiting: set[str] = set()
    digests: dict[str, str] = {}
    while stack:
        node, expanded = stack.pop()
        if node in digests:
            continue
        if expanded:
            branches = edges[node]
            if not branches:
                return None
            digests[node] = _branch_digest(branches, digests)
            visiting.remove(node)
            continue
        if node in visiting or node not in builder.spec.nodes:
            return None
        visiting.add(node)
        stack.append((node, True))
        stack.extend(_rubric_children(edges[node]))
    return digests.get(root)


def _branch_digest(branches: Sequence[Transition], digests: dict[str, str]) -> str:
    values = [
        content_hash(
            [
                list(integer_delta(transition.delta).items()),
                transition.outcome,
                digests[transition.to] if transition.to != END_NODE_ID else None,
            ]
        )
        for transition in branches
    ]
    return content_hash([RUBRIC_VERSION, sorted(values)])


def require_paired_scenario_rubric(
    course: "CourseReleaseData", scenarios: Sequence[ScenarioReleaseData]
) -> None:
    baseline = course.baseline_assessment
    final = course.final_assessment
    if baseline is None or final is None:
        return
    if (
        baseline.content.content_id == final.content.content_id
        or baseline.content.release_id == final.content.release_id
    ):
        raise ValueError("Baseline and final assessments require different scenarios")
    by_id = {scenario.version_id: scenario for scenario in scenarios}
    first = by_id.get(baseline.content.release_id)
    last = by_id.get(final.content.release_id)
    if first is None or last is None:
        raise ValueError("Both assessment scenario versions must be supplied")
    rubric = scenario_rubric(first.tree_spec)
    if rubric is None or rubric != scenario_rubric(last.tree_spec):
        raise ValueError("Baseline and final scenarios must use the same scoring rubric")


def _rubric_children(transitions: Sequence[Transition]) -> list[tuple[str, bool]]:
    return [
        (transition.to, False)
        for transition in transitions
        if transition.to != END_NODE_ID
    ]
