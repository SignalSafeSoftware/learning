"""Portable outcome definitions do not depend on a host database or assessment policy."""

import pytest
from pydantic import ValidationError
from sqlalchemy import String
from sqlalchemy.orm import DeclarativeBase

from learning_core.content.models.outcomes import (
    DEFAULT_OUTCOMES,
    OutcomeColumns,
    OutcomeValues,
)


def test_outcome_defaults_and_model_columns() -> None:
    class HostBase(DeclarativeBase):
        pass

    class HostOutcome(OutcomeColumns, HostBase):
        __tablename__ = "test_outcome"

    assert [row.key for row in DEFAULT_OUTCOMES] == ["safe", "at_risk", "compromised"]
    color_type = HostOutcome.__table__.c.color.type
    assert isinstance(color_type, String)
    assert color_type.length == 9
    assert (
        OutcomeValues(
            key="needs_review", name="Needs review", color="#9933cc", position=3
        ).key
        == "needs_review"
    )


@pytest.mark.parametrize(
    "patch",
    [
        {"key": "safe\n"},
        {"key": "Bad key"},
        {"color": "red"},
        {"position": "1"},
        {"name": "  "},
        {"extra": True},
    ],
)
def test_outcome_values_reject_invalid_inputs(patch: dict[str, object]) -> None:
    values: dict[str, object] = {
        "key": "safe",
        "name": "Safe",
        "color": "#198754",
        "position": 0,
    }
    with pytest.raises(ValidationError):
        OutcomeValues.model_validate({**values, **patch})
