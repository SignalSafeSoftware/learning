"""Owned CourseEnrollment persistence; transactions remain caller-owned."""

from collections.abc import Sequence
from datetime import UTC, datetime

from sqlalchemy import desc, func
from sqlalchemy.orm import join as orm_join
from sqlphilosophy.sql import combine_and, row_int
from sqlphilosophy.sync.protocols import RepositoryFactory
from sqlphilosophy.sync.repository import BaseRepository
from sqlphilosophy.types import RowMapping, SqlFilters, SqlSelect

from learning_core.enums import EnrollmentStatus
from learning_core.models.contracts import (
    CourseEnrollmentModel,
    CourseModel,
    CourseProgressModel,
)
from learning_core.models.defaults import Course, CourseProgress

_WRITABLE = frozenset({"status", "completed_at", "attempt_id", "assigned_by_id"})


class CourseEnrollmentRepository[T: CourseEnrollmentModel](
    BaseRepository[T, RepositoryFactory]
):
    course_model: type[CourseModel] = Course
    course_progress_model: type[CourseProgressModel] = CourseProgress

    def now(self) -> datetime:
        return datetime.now(UTC)

    def enrollment_attempt_select(self, *, profile_id: int, course_id: int) -> SqlSelect:
        """Core ``Select`` for embedding enrollment attempt_id in larger queries."""
        return (
            self.statement()
            .select_columns(self.model.attempt_id)
            .where(self.model.profile_id == profile_id, self.model.course_id == course_id)
            .limit(1)
            .build_select()
        )

    def insert_if_missing(
        self,
        *,
        course_id: int,
        profile_id: int,
        attempt_id: int,
        status: str,
    ) -> None:
        if self.first(course_id=course_id, profile_id=profile_id) is not None:
            return
        now = self.now()
        self.create(
            course_id=course_id,
            profile_id=profile_id,
            attempt_id=attempt_id,
            enrolled_at=now,
            completed_at=None,
            due_at=None,
            assigned_by_id=None,
            status=status,
            batch_id=None,
            created_on=now,
            updated_on=now,
        )

    def get_status_row(self, *, course_id: int, profile_id: int) -> RowMapping | None:
        return (
            self.statement()
            .select_columns(self.model.id, self.model.status)
            .where(
                self.model.course_id == course_id,
                self.model.profile_id == profile_id,
            )
            .limit(1)
            .mappings()
            .first()
        )

    def get_running_enrollment_row(
        self, *, profile_id: int, course_state: str
    ) -> RowMapping | None:
        return (
            self.statement()
            .select_columns(
                self.model.id,
                self.model.attempt_id,
                self.course_model.id.label("course_id"),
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
                self.model.profile_id == profile_id,
                self.course_model.state == course_state,
            )
            .order_by(
                desc(self.course_model.started_at).nulls_last(), desc(self.model.id)
            )
            .limit(1)
            .mappings()
            .first()
        )

    def list_enrollment_detail_rows_for_profile(
        self, *, profile_id: int
    ) -> list[RowMapping]:
        return (
            self.statement()
            .select_columns(
                self.model.id,
                self.model.course_id.label("course_id"),
                self.course_model.name.label("course_name"),
                self.model.status,
                self.model.due_at,
                self.model.completed_at,
                self.model.attempt_id.label("run_id"),
                self.course_progress_model.percent_complete,
            )
            .select_from(
                orm_join(
                    orm_join(
                        self.model,
                        self.course_model,
                        self.course_model.id == self.model.course_id,
                    ),
                    self.course_progress_model,
                    (self.course_progress_model.course_id == self.model.course_id)
                    & (self.course_progress_model.profile_id == self.model.profile_id),
                    isouter=True,
                )
            )
            .where(
                self.model.profile_id == profile_id,
            )
            .order_by(
                desc(self.course_model.started_at).nulls_last(), desc(self.model.id)
            )
            .mappings()
            .all()
        )

    def get_attempt_id_row(self, *, profile_id: int, course_id: int) -> RowMapping | None:
        return (
            self.statement()
            .select_columns(self.model.attempt_id)
            .where(self.model.profile_id == profile_id, self.model.course_id == course_id)
            .limit(1)
            .mappings()
            .first()
        )

    def get_id_attempt_row(self, *, course_id: int, profile_id: int) -> RowMapping | None:
        return (
            self.statement()
            .select_columns(self.model.id, self.model.attempt_id)
            .where(self.model.course_id == course_id, self.model.profile_id == profile_id)
            .limit(1)
            .mappings()
            .first()
        )

    def restart_after_completion(
        self, *, enrollment_id: int, attempt_id: int, status: str
    ) -> None:
        self.update_partial(
            enrollment_id,
            {"attempt_id": attempt_id, "completed_at": None, "status": status},
            _WRITABLE,
        )

    def upsert_for_batch(
        self,
        *,
        course_id: int,
        profile_id: int,
        attempt_id: int,
        batch_id: int,
        due_at: datetime | None,
        assigned_by_id: int | None,
        status: str,
        now: datetime,
    ) -> bool:
        existing = self.first(course_id=course_id, profile_id=profile_id)
        if existing is None:
            self.create(
                course_id=course_id,
                profile_id=profile_id,
                attempt_id=attempt_id,
                batch_id=batch_id,
                enrolled_at=now,
                completed_at=None,
                due_at=due_at,
                assigned_by_id=assigned_by_id,
                status=status,
                created_on=now,
                updated_on=now,
            )
            return True
        self.update_partial(
            existing.id,
            {
                "batch_id": batch_id,
                "due_at": due_at,
                "assigned_by_id": assigned_by_id,
                "attempt_id": attempt_id,
                "status": status,
            },
            _WRITABLE | frozenset({"batch_id"}),
        )
        return False

    def mark_in_progress(self, enrollment_id: int) -> None:
        self.update_partial(
            enrollment_id, {"status": EnrollmentStatus.IN_PROGRESS.value}, _WRITABLE
        )

    def mark_completed(self, enrollment_id: int, *, completed_at: datetime) -> None:
        self.update_partial(
            enrollment_id,
            {"status": EnrollmentStatus.COMPLETED.value, "completed_at": completed_at},
            _WRITABLE,
        )

    def mark_completed_for_profile(
        self,
        *,
        course_id: int,
        profile_id: int,
        completed_at: datetime | None = None,
    ) -> None:
        row = self.get_status_row(course_id=course_id, profile_id=profile_id)
        if row is None:
            raise ValueError("No course enrollment for profile")
        self.mark_completed(row_int(row, "id"), completed_at=completed_at or self.now())

    def count_for_course_batch(self, *, course_id: int, batch_id: int) -> int:
        return (
            self.statement()
            .where(
                self.model.course_id == course_id,
                self.model.batch_id == batch_id,
            )
            .count()
        )

    def enrollment_report_summary(
        self, *, course_id: int, batch_id: int | None
    ) -> RowMapping:
        criteria: SqlFilters = [
            self.model.course_id == course_id,
        ]
        if batch_id is not None:
            criteria.append(self.model.batch_id == batch_id)
        builder = self.statement().select_columns(
            func.count().label("enrolled"),
            func.count()
            .filter(self.model.status == EnrollmentStatus.COMPLETED.value)
            .label("completed"),
            func.array_agg(self.model.profile_id).label("profile_ids"),
        )
        combined = combine_and(*criteria)
        if combined is not None:
            builder = builder.where(combined)
        return dict(builder.mappings().one())

    def nullify_assigned_by(self, profile_ids: Sequence[int]) -> None:
        if not profile_ids:
            return
        self.update_where(
            criteria=[self.model.assigned_by_id.in_(profile_ids)],
            values={"assigned_by_id": None},
        )
