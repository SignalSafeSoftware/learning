"""Owned CourseRunStepProgress persistence; transactions remain caller-owned."""

from collections.abc import Sequence
from datetime import UTC, datetime

from sqlphilosophy.sql import row_int, row_mapping
from sqlphilosophy.sync.protocols import RepositoryFactory
from sqlphilosophy.sync.repository import BaseRepository
from sqlphilosophy.types import RowMapping

from learning_core.models.contracts import CourseRunStepProgressModel


class CourseRunStepProgressRepository[
    T: CourseRunStepProgressModel,
](BaseRepository[T, RepositoryFactory]):
    def now(self) -> datetime:
        return datetime.now(UTC)

    def completed_step_ids_for_run(
        self, *, run_id: int, completed_status: str
    ) -> set[int]:
        rows = (
            self.statement()
            .select_columns(self.model.course_step_id.label("step_id"))
            .where(
                self.model.course_run_id == run_id,
                self.model.status == completed_status,
            )
            .mappings()
            .all()
        )
        return {row_int(row, "step_id") for row in rows}

    def list_completed_with_dates(
        self, *, run_id: int, completed_status: str
    ) -> list[RowMapping]:
        rows = (
            self.statement()
            .select_columns(
                self.model.course_step_id.label("step_id"), self.model.completed_at
            )
            .where(
                self.model.course_run_id == run_id,
                self.model.status == completed_status,
            )
            .mappings()
            .all()
        )
        return [row_mapping(row) for row in rows]

    def mark_step_completed(
        self, *, run_id: int, step_id: int, status: str, completed_at: datetime
    ) -> None:
        now = completed_at
        existing = self.first(course_run_id=run_id, course_step_id=step_id)
        if existing is None:
            self.create(
                course_run_id=run_id,
                course_step_id=step_id,
                status=status,
                started_at=None,
                completed_at=completed_at,
                created_on=now,
                updated_on=now,
            )
            return
        self.update_partial(
            existing.id,
            {"status": status, "completed_at": completed_at},
            frozenset({"status", "completed_at"}),
        )

    def delete_for_course_run_ids(self, course_run_ids: Sequence[int]) -> None:
        if not course_run_ids:
            return
        self.delete_where(criteria=[self.model.course_run_id.in_(course_run_ids)])
