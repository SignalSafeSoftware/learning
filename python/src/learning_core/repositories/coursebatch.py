"""Owned CourseBatch persistence; transactions remain caller-owned."""

from datetime import UTC, datetime

from sqlalchemy import desc
from sqlphilosophy.sql import row_mapping
from sqlphilosophy.sync.protocols import RepositoryFactory
from sqlphilosophy.sync.repository import BaseRepository
from sqlphilosophy.types import RowMapping

from learning_core.models.contracts import CourseBatchModel


class CourseBatchRepository[T: CourseBatchModel](BaseRepository[T, RepositoryFactory]):
    def now(self) -> datetime:
        return datetime.now(UTC)

    def create_batch(
        self,
        *,
        course_id: int,
        name: str,
        key: str,
        assigned_by_id: int | None,
        due_at: datetime | None,
        selection_type: str,
        selection_definition_json: object,
        now: datetime,
    ) -> RowMapping:
        row = self.add(
            self.model(
                course_id=course_id,
                name=name,
                key=key,
                assigned_by_id=assigned_by_id,
                assigned_at=now,
                starts_at=None,
                due_at=due_at,
                ends_at=None,
                state="active",
                selection_type=selection_type,
                selection_definition_json=selection_definition_json,
                notes="",
                created_on=now,
                updated_on=now,
            )
        )
        return row_mapping({"id": row.id, "key": row.key})

    def list_rows_for_course(self, *, course_id: int) -> list[RowMapping]:
        rows = (
            self.statement()
            .select_columns(
                self.model.id, self.model.key, self.model.name, self.model.state
            )
            .where(self.model.course_id == course_id)
            .order_by(desc(self.model.created_on))
            .mappings()
            .all()
        )
        return [row_mapping(row) for row in rows]
