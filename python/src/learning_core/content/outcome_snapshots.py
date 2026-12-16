"""Capture portable outcome presentation independently of host persistence and policy."""

from collections.abc import Sequence
from copy import deepcopy

from sqlphilosophy.types import JSONObject

from learning_core.content.models.outcomes import OutcomeValues


def authored_outcomes(tree_spec: JSONObject) -> list[JSONObject]:
    meta = tree_spec.get("_meta")
    assessment = meta.get("scenario_assessment") if isinstance(meta, dict) else None
    values = assessment.get("outcomes") if isinstance(assessment, dict) else None
    return (
        [value for value in values if isinstance(value, dict)]
        if isinstance(values, list)
        else []
    )


def capture_outcomes(
    tree_spec: JSONObject, catalog: Sequence[OutcomeValues]
) -> list[JSONObject]:
    values = {
        value["key"]: deepcopy(value)
        for value in authored_outcomes(tree_spec)
        if isinstance(value.get("key"), str)
    }
    for row in catalog:
        values[row.key] = row.model_dump(mode="json")
    return list(values.values())
