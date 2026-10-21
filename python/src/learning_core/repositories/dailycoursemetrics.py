"""Owned DailyCourseMetrics persistence; transactions remain caller-owned."""

from datetime import UTC, datetime

from sqlalchemy import func
from sqlphilosophy.sql import row_mapping
from sqlphilosophy.sync.protocols import RepositoryFactory
from sqlphilosophy.sync.repository import BaseRepository
from sqlphilosophy.types import RowMapping

from learning_core.models.contracts import CourseModel, DailyCourseMetricsModel
from learning_core.models.defaults import Course


class DailyCourseMetricsRepository[T: DailyCourseMetricsModel](
    BaseRepository[T, RepositoryFactory]
):
    course_model: type[CourseModel] = Course

    def now(self) -> datetime:
        return datetime.now(UTC)

    def get_max_date(self) -> object | None:
        row = (
            self.statement()
            .select_columns(func.max(self.model.date_).label("max_date"))
            .mappings()
            .one()
        )
        return row["max_date"]

    def list_metrics_rows_for_date(self, *, metrics_date: object) -> list[RowMapping]:
        rows = (
            self.statement()
            .select_columns(
                self.model.course_id.label("course_id"),
                self.course_model.name.label("course_name"),
                self.model.enrolled_count,
                self.model.completed_count,
            )
            .select_from(self.model)
            .outerjoin(self.course_model, self.course_model.id == self.model.course_id)
            .where(self.model.date_ == metrics_date)
            .order_by(self.model.course_id)
            .mappings()
            .all()
        )
        return [row_mapping(row) for row in rows]
