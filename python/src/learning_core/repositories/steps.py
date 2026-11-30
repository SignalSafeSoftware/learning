"""Portable steps persistence bound to host models and columns; no commits."""

from datetime import UTC, datetime

from sqlalchemy import func, literal
from sqlalchemy.sql import SQLColumnExpression
from sqlphilosophy.sql import row_mapping
from sqlphilosophy.sync.protocols import RepositoryFactory
from sqlphilosophy.sync.repository import BaseRepository
from sqlphilosophy.types import RowMapping

from learning_core.models.contracts import CourseStepModel


class CoursestepRepository[T: CourseStepModel](BaseRepository[T, RepositoryFactory]):
    def now(self) -> datetime:
        return datetime.now(UTC)

    def list_rows_for_course(self, course_id: int) -> list[RowMapping]:
        rows = (
            self.apply_scope(self.statement().select_columns(*self.step_columns))
            .where(self.model.course_id == course_id)
            .order_by(self.model.order.asc(), self.model.id.asc())
            .mappings()
            .all()
        )
        return [row_mapping(row) for row in rows]

    def get_max_order(self, course_id: int) -> int | None:
        value = (
            self.statement()
            .select_columns(func.max(self.model.order).label("max_order"))
            .where(self.model.course_id == course_id)
            .scalar()
        )
        return int(value) if value is not None else None

    def step_exists_for_course_order(self, *, course_id: int, order: int) -> bool:
        return (
            self.statement()
            .select_columns(literal(1))
            .where(
                self.model.course_id == course_id,
                self.model.order == order,
            )
            .limit(1)
            .mappings()
            .first()
            is not None
        )

    def get_row_by_id(self, step_id: int) -> RowMapping | None:
        row = (
            self.statement()
            .select_columns(*self.step_columns)
            .where(self.model.id == step_id)
            .limit(1)
            .mappings()
            .first()
        )
        if row is None:
            return None
        return row_mapping(row)

    def count_required_for_course(self, course_id: int) -> int:
        return (
            self.statement()
            .select_entity()
            .where(self.model.course_id == course_id, self.model.required.is_(True))
            .count()
        )

    @property
    def step_columns(self) -> tuple[SQLColumnExpression[object], ...]:
        return (
            self.model.id,
            self.model.course_id.label("course_id"),
            self.model.order,
            self.model.step_type,
            self.model.required,
            self.model.completion_mode,
            self.model.name,
            self.model.description,
            self.model.simulation_run_id,
            self.model.lesson_id,
            self.model.scenario_version_id,
            self.model.template_key,
            self.model.created_on,
            self.model.updated_on,
        )
