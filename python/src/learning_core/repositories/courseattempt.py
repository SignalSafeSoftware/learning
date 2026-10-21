"""Owned CourseAttempt persistence; transactions remain caller-owned."""

from collections.abc import Sequence
from datetime import UTC, datetime

from sqlalchemy import desc
from sqlalchemy.orm import join as orm_join
from sqlphilosophy.sql import row_int
from sqlphilosophy.sync.protocols import RepositoryFactory
from sqlphilosophy.sync.repository import BaseRepository
from sqlphilosophy.types import RowMapping

from learning_core.enums import CourseRunStatus
from learning_core.models.contracts import CourseAttemptModel, CourseModel
from learning_core.models.defaults import Course


class CourseAttemptRepository[T: CourseAttemptModel](
    BaseRepository[T, RepositoryFactory]
):
    course_model: type[CourseModel] = Course

    def now(self) -> datetime:
        return datetime.now(UTC)

    def create_or_get_id(
        self, *, course_id: int, profile_id: int, in_progress_status: str
    ) -> int:
        existing = (
            self.statement()
            .select_columns(self.model.id)
            .where(self.model.course_id == course_id, self.model.profile_id == profile_id)
            .order_by(desc(self.model.id))
            .limit(1)
            .mappings()
            .first()
        )
        if existing:
            return row_int(existing, "id")
        now = self.now()
        attempt = self.create(
            course_id=course_id,
            profile_id=profile_id,
            status=in_progress_status,
            started_at=now,
            created_on=now,
            updated_on=now,
        )
        return int(attempt.id)

    def create_new(
        self, *, course_id: int, profile_id: int, status: str, now: datetime | None = None
    ) -> int:
        started_at = now or self.now()
        attempt = self.create(
            course_id=course_id,
            profile_id=profile_id,
            status=status,
            started_at=started_at,
            completed_at=None,
            created_on=started_at,
            updated_on=started_at,
        )
        return int(attempt.id)

    def get_run_with_course(self, *, run_id: int, profile_id: int) -> RowMapping | None:
        return (
            self.statement()
            .select_columns(
                self.model.id,
                self.model.course_id.label("course_id"),
                self.model.profile_id,
                self.course_model.name,
                self.course_model.state,
                self.course_model.started_at,
            )
            .select_from(
                orm_join(
                    self.model,
                    self.course_model,
                    self.course_model.id == self.model.course_id,
                )
            )
            .where(
                self.model.id == run_id,
                self.model.profile_id == profile_id,
            )
            .limit(1)
            .mappings()
            .first()
        )

    def get_run_row_by_id(self, run_id: int) -> RowMapping | None:
        return (
            self.statement()
            .select_columns(
                self.model.id, self.model.course_id.label("course_id"), self.model.status
            )
            .where(self.model.id == run_id)
            .limit(1)
            .mappings()
            .first()
        )

    def get_run_for_profile(self, *, run_id: int, profile_id: int) -> RowMapping | None:
        return (
            self.statement()
            .select_columns(
                self.model.id, self.model.course_id.label("course_id"), self.model.status
            )
            .select_from(
                orm_join(
                    self.model,
                    self.course_model,
                    self.course_model.id == self.model.course_id,
                )
            )
            .where(
                self.model.id == run_id,
                self.model.profile_id == profile_id,
            )
            .limit(1)
            .mappings()
            .first()
        )

    def mark_completed(self, *, run_id: int, status: str) -> None:
        now = self.now()
        self.update_partial(
            run_id,
            {"status": status, "completed_at": now, "updated_on": now},
            frozenset({"status", "completed_at", "updated_on"}),
        )

    def count_active_for_course(self, course_id: int) -> int:
        return (
            self.statement()
            .select_entity()
            .where(
                self.model.course_id == course_id,
                self.model.status.in_(
                    [CourseRunStatus.NOT_STARTED, CourseRunStatus.IN_PROGRESS]
                ),
            )
            .count()
        )

    def create_for_profiles(
        self, *, course_id: int, profile_ids: Sequence[int], now: datetime
    ) -> list[RowMapping]:
        """Create attempts for an explicit, host-authorized audience."""
        results: list[RowMapping] = []
        for profile_id in dict.fromkeys(profile_ids):
            attempt = self.create_new(
                course_id=course_id,
                profile_id=profile_id,
                status=CourseRunStatus.IN_PROGRESS.value,
                now=now,
            )
            results.append({"id": attempt, "profile_id": profile_id})
        return results
