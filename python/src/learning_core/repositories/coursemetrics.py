"""Owned CourseMetrics persistence; transactions remain caller-owned."""

from datetime import UTC, datetime

from sqlphilosophy.sync.protocols import RepositoryFactory
from sqlphilosophy.sync.repository import BaseRepository
from sqlphilosophy.types import RowMapping

from learning_core.models.contracts import CourseMetricsModel


class CourseMetricsRepository[T: CourseMetricsModel](
    BaseRepository[T, RepositoryFactory]
):
    def now(self) -> datetime:
        return datetime.now(UTC)

    def list_metrics(self) -> list[RowMapping]:
        return (
            self.statement()
            .select_columns(
                self.model.course_id.label("course_id"),
                self.model.baseline_fail_rate,
                self.model.post_fail_rate,
                self.model.improvement_delta,
            )
            .mappings()
            .all()
        )
