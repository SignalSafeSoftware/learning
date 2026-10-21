"""Portable courses persistence bound to host models and columns; no commits."""

from datetime import UTC, datetime

from sqlalchemy import desc, func
from sqlphilosophy.sql import row_opt_str
from sqlphilosophy.sync.protocols import RepositoryFactory
from sqlphilosophy.sync.repository import BaseRepository
from sqlphilosophy.types import RowMapping

from learning_core.enums import CourseState
from learning_core.models.contracts import CourseModel

WRITABLE_COURSE_FIELDS = frozenset(
    {"name", "state", "started_at", "completed_at", "snapshot_hash"}
)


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

    def start_draft_course(self, course_id: int, *, started_at: datetime) -> None:
        self.set_state(
            course_id,
            {
                "state": CourseState.RUNNING.value,
                "started_at": started_at,
                "updated_on": started_at,
            },
        )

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

    def set_state(self, course_id: int, values: RowMapping) -> None:
        writable_values = {k: v for k, v in values.items() if k in WRITABLE_COURSE_FIELDS}
        if "updated_on" in values:
            writable_values["updated_on"] = values["updated_on"]
        if not writable_values:
            return
        self.update_partial(
            course_id,
            writable_values,
            frozenset(writable_values.keys()),
            touch_updated_on=False,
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

    def mark_completed(self, course_id: int) -> None:
        course = self.get_by_id(course_id)
        if course is None:
            return
        course.state = CourseState.COMPLETED.value
        course.completed_at = func.now()
        course.updated_on = func.now()
        self._session.flush()

    def mark_archived(self, course_id: int) -> None:
        course = self.get_by_id(course_id)
        if course is None:
            return
        course.state = CourseState.ARCHIVED.value
        course.updated_on = func.now()
        self._session.flush()

    def reset_to_draft(self, course_id: int) -> None:
        course = self.get_by_id(course_id)
        if course is None:
            return
        course.state = CourseState.DRAFT.value
        course.started_at = None
        course.completed_at = None
        course.snapshot_hash = None
        course.updated_on = func.now()
        self._session.flush()

    def duplicate_as_draft(self, source_row: RowMapping) -> int:
        mapping = source_row._mapping if hasattr(source_row, "_mapping") else source_row
        now = self.now()
        course = self.create(
            is_master=False,
            name=f"{row_opt_str(mapping, 'name') or ''} (Copy)",
            state=CourseState.DRAFT.value,
            started_at=None,
            completed_at=None,
            snapshot_hash=None,
            created_on=now,
            updated_on=now,
        )
        return int(course.id)
