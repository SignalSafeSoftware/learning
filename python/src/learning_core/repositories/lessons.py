"""Portable lessons persistence bound to host models and columns; no commits."""

from datetime import UTC, datetime
from uuid import UUID

from sqlphilosophy.sql import row_str
from sqlphilosophy.sync.protocols import RepositoryFactory
from sqlphilosophy.sync.repository import BaseRepository
from sqlphilosophy.types import RowMapping, SqlFilter

from learning_core.models.contracts import LessonModel


class LessonRepository[T: LessonModel](BaseRepository[T, RepositoryFactory]):
    def now(self) -> datetime:
        return datetime.now(UTC)

    def delete_local(self, *, lesson_id: UUID | str) -> bool:
        return (
            self.delete_where(
                criteria=[
                    self.model.id == str(lesson_id),
                    self.model.is_master.is_(False),
                ],
            )
            > 0
        )

    def get_id_by_key(self, key: str) -> str | None:
        row = (
            self.statement()
            .select_columns(self.model.id)
            .where(self.model.key == key)
            .limit(1)
            .mappings()
            .first()
        )
        return str(row["id"]) if row else None

    def get_first_active_master_id(self) -> str | None:
        row = (
            self.statement()
            .select_columns(self.model.id)
            .where(
                self.model.is_master.is_(True),
                self.model.is_active.is_(True),
            )
            .order_by(self.model.key)
            .limit(1)
            .mappings()
            .first()
        )
        return str(row["id"]) if row else None

    def get_key_by_id(self, lesson_id: object) -> str | None:
        row = self.find_row(
            criteria=(self.model.id == str(lesson_id),),
            columns=(self.model.key,),
        )
        return row_str(row, "key") if row is not None and row.get("key") else None

    def list_visible_rows(self) -> list[RowMapping]:
        return (
            self.statement()
            .select_table()
            .where(self._visible())
            .order_by(self.model.key)
            .mappings()
            .all()
        )

    def _visible(self) -> SqlFilter:
        return self.model.is_active.is_(True)

    def get_owned_entity(self, *, lesson_id: UUID | str) -> T | None:
        return self.find_entity(
            criteria=(
                self.model.id == str(lesson_id),
                self.model.is_master.is_(False),
            )
        )

    def get_visible_entity(self, *, lesson_id: UUID | str) -> T | None:
        return self.find_entity(
            criteria=(self.model.id == str(lesson_id), self._visible())
        )

    def flush_pending_writes(self) -> None:
        self._session.flush()
