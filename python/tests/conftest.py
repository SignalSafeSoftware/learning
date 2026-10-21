"""Standalone learning schema on an explicitly disposable PostgreSQL database."""

import os
from collections.abc import Iterator

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from learning_core.models import defaults
from learning_core.models.base import LearnerBase


@pytest.fixture
def session() -> Iterator[Session]:
    assert defaults.Course.metadata is LearnerBase.metadata
    url = os.environ.get("DOMAIN_DATABASE_URL")
    if not url:
        pytest.skip("Set DOMAIN_DATABASE_URL to a disposable PostgreSQL database")
    engine = create_engine(url.replace("postgresql://", "postgresql+psycopg2://", 1))
    LearnerBase.metadata.create_all(engine)
    try:
        with Session(engine) as current:
            yield current
            current.rollback()
    finally:
        engine.dispose()


@pytest.fixture
def profile() -> int:
    """Opaque learner reference owned and validated by the host."""
    return 501
