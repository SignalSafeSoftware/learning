"""Portable managed outcome definitions, independent of assessment policy."""

from typing import Annotated

from pydantic import Field, StrictStr
from sqlalchemy import BigInteger, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from learning_core.content.contracts.identities import WIRE_END
from learning_core.content.models.common import ClosedModel


class OutcomeValues(ClosedModel):
    key: Annotated[
        StrictStr,
        Field(
            min_length=1,
            max_length=64,
            examples=["safe"],
            pattern=r"^[a-z][a-z0-9_]*" + WIRE_END,
        ),
    ]
    name: Annotated[StrictStr, Field(min_length=1, max_length=120, pattern=r"\S")]
    color: Annotated[
        StrictStr,
        Field(
            pattern=r"^(?:primary|secondary|success|danger|warning|info|light|dark|#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?)"
            + WIRE_END,
            min_length=3,
            max_length=9,
            examples=["#198754"],
        ),
    ]
    text_color: Annotated[
        StrictStr | None,
        Field(
            pattern=r"^(?:primary|secondary|success|danger|warning|info|light|dark|#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?)"
            + WIRE_END,
            min_length=3,
            max_length=9,
            examples=["#198754"],
        ),
    ] = None
    position: Annotated[int, Field(ge=0, le=10000)]


class OutcomeColumns:
    """Hosts choose registry, table identity, tenant binding and authorization."""

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    key: Mapped[str] = mapped_column(String(64))
    name: Mapped[str] = mapped_column(String(120))
    color: Mapped[str] = mapped_column(String(9))
    text_color: Mapped[str | None] = mapped_column(String(9), nullable=True)
    position: Mapped[int] = mapped_column(Integer)


DEFAULT_OUTCOMES: tuple[OutcomeValues, ...] = (
    OutcomeValues(key="safe", name="Safe", color="#198754", position=0),
    OutcomeValues(key="at_risk", name="At risk", color="#fd7e14", position=1),
    OutcomeValues(key="compromised", name="Compromised", color="#dc3545", position=2),
)


class OutcomeCatalogConflict(Exception):
    """A catalog mutation would invalidate stable outcome references."""
