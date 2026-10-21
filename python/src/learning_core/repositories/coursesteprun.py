"""Owned CourseStepRun persistence; transactions remain caller-owned."""

from datetime import UTC, datetime

from sqlphilosophy.sql import row_int
from sqlphilosophy.sync.protocols import RepositoryFactory
from sqlphilosophy.sync.repository import BaseRepository

from learning_core.models.contracts import CourseStepRunModel


class CourseStepRunRepository[T: CourseStepRunModel](
    BaseRepository[T, RepositoryFactory]
):
    def now(self) -> datetime:
        return datetime.now(UTC)

    def get_simulation_run_id(self, *, step_id: int, profile_id: int) -> int | None:
        row = (
            self.statement()
            .select_columns(self.model.simulation_run_id)
            .where(
                self.model.course_step_id == step_id, self.model.profile_id == profile_id
            )
            .limit(1)
            .mappings()
            .first()
        )
        if row is None or row["simulation_run_id"] is None:
            return None
        return row_int(row, "simulation_run_id")

    def link_step_to_run(
        self, *, step_id: int, profile_id: int, run_id: int, in_progress_status: str
    ) -> None:
        if self.first(course_step_id=step_id, profile_id=profile_id) is not None:
            return
        now = self.now()
        self.create(
            course_step_id=step_id,
            profile_id=profile_id,
            simulation_run_id=run_id,
            status=in_progress_status,
            completed_at=None,
            clicked_link=False,
            reported=False,
            verified=False,
            entered_credentials=False,
            time_to_action=None,
            created_on=now,
            updated_on=now,
        )
