"""Owned CourseProgress persistence; transactions remain caller-owned."""

from datetime import UTC, datetime

from sqlalchemy import desc
from sqlalchemy.orm import join as orm_join
from sqlphilosophy.sql import row_mapping
from sqlphilosophy.sync.protocols import RepositoryFactory
from sqlphilosophy.sync.repository import BaseRepository
from sqlphilosophy.types import RowMapping

from learning_core.models.contracts import CourseModel, CourseProgressModel
from learning_core.models.defaults import Course


class CourseProgressRepository[T: CourseProgressModel](
    BaseRepository[T, RepositoryFactory]
):
    course_model: type[CourseModel] = Course

    def now(self) -> datetime:
        return datetime.now(UTC)

    def list_progress_rows_for_profile(self, *, profile_id: int) -> list[RowMapping]:
        rows = (
            self.statement()
            .select_columns(
                self.model.course_id.label("course_id"),
                self.course_model.name.label("course_name"),
                self.model.current_step,
                self.model.completed_steps_count,
                self.model.total_steps,
                self.model.percent_complete,
            )
            .select_from(
                orm_join(
                    self.model,
                    self.course_model,
                    self.course_model.id == self.model.course_id,
                )
            )
            .where(self.model.profile_id == profile_id)
            .order_by(desc(self.model.updated_on))
            .mappings()
            .all()
        )
        return [row_mapping(row) for row in rows]

    def reset_for_enrollment(
        self,
        *,
        course_id: int,
        profile_id: int,
        total_steps: int,
        now: datetime,
    ) -> None:
        existing = self.first(course_id=course_id, profile_id=profile_id)
        reset_fields = {
            "current_step": 0,
            "completed_steps_count": 0,
            "total_steps": total_steps,
            "percent_complete": 0.0,
        }
        if existing is None:
            self.create(
                course_id=course_id,
                profile_id=profile_id,
                created_on=now,
                updated_on=now,
                **reset_fields,
            )
            return
        self.update_partial(existing.id, reset_fields, frozenset(reset_fields.keys()))
