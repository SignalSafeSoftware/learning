"""Independent learning model contracts and default persistence registry."""

from sqlalchemy import MetaData
from sqlalchemy.orm import DeclarativeBase


class LearnerContract(DeclarativeBase):
    """Unmapped fields; hosts choose their own concrete registry and relationships."""


class LearnerBase(DeclarativeBase):
    """Default learning registry; no organization or identity tables are registered."""

    metadata = MetaData(
        naming_convention={
            "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s"
        }
    )
