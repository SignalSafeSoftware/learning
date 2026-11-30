"""Portable courses persistence bound to host models and columns; no commits."""

from datetime import UTC, datetime

from sqlalchemy import desc, func
from sqlphilosophy.sync.protocols import RepositoryFactory
from sqlphilosophy.sync.repository import BaseRepository
from sqlphilosophy.types import RowMapping

from learning_core.enums import CourseState
from learning_core.models.contracts import CourseModel


class CourseRepository[T: CourseModel](BaseRepository[T, RepositoryFactory]):
    def now(self) -> datetime:
        return datetime.now(UTC)

    def list_running_course_rows(self, *, course_state: str) -> list[RowMapping]:
        return (
            self.statement()
            .select_columns(self.model.id, self.model.name)
            .where(self.model.state == course_state)
            .order_by(desc(self.model.started_at).nulls_last())
            .mappings()
            .all()
        )

    def list_compliance_course_rows(self) -> list[RowMapping]:
        return (
            self.statement()
            .select_columns(self.model.id, self.model.name)
            .where(
                self.model.state == CourseState.RUNNING.value,
            )
            .order_by(self.model.id)
            .mappings()
            .all()
        )

    def get_id_and_state_by_name(self, *, name: str) -> RowMapping | None:
        row = (
            self.statement()
            .select_columns(self.model.id, self.model.state)
            .where(self.model.name == name)
            .limit(1)
            .mappings()
            .first()
        )
        return dict(row) if row else None

    def count_courses(self, q: str | None = None) -> int:
        builder = self.statement().select_entity()
        if q:
            builder = builder.where(func.lower(self.model.name).like(f"%{q.lower()}%"))
        return builder.count()

    def create_draft(self, name: str) -> int:
        now = self.now()
        course = self.create(
            is_master=False,
            name=name,
            state=CourseState.DRAFT.value,
            started_at=None,
            completed_at=None,
            snapshot_hash=None,
            created_on=now,
            updated_on=now,
        )
        return int(course.id)

    def update_name_if_draft(self, course_id: int, name: str) -> int:
        exists = (
            self.statement()
            .select_columns(self.model.id)
            .where(
                self.model.id == course_id,
                self.model.state == CourseState.DRAFT.value,
            )
            .limit(1)
            .mappings()
            .first()
        )
        if exists is None:
            return 0
        return self.update_partial(
            course_id,
            {"name": str(name)},
            frozenset({"name"}),
            touch_updated_on=True,
        )

    def get_row(self, *, course_id: int) -> RowMapping | None:
        return self.find_row(
            criteria=(self.model.id == course_id,),
            columns=(
                self.model.id,
                self.model.name,
                self.model.state,
                self.model.started_at,
                self.model.completed_at,
                self.model.snapshot_hash,
                self.model.created_on,
                self.model.updated_on,
            ),
        )
