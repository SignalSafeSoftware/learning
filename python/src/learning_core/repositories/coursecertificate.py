"""Owned CourseCertificate persistence; transactions remain caller-owned."""

from datetime import UTC, datetime

from sqlalchemy import desc
from sqlalchemy.orm import join as orm_join
from sqlphilosophy.sql import row_mapping_opt
from sqlphilosophy.sync.protocols import RepositoryFactory
from sqlphilosophy.sync.repository import BaseRepository
from sqlphilosophy.types import RowMapping

from learning_core.models.contracts import CourseCertificateModel, CourseModel
from learning_core.models.defaults import Course


class CourseCertificateRepository[T: CourseCertificateModel](
    BaseRepository[T, RepositoryFactory]
):
    course_model: type[CourseModel] = Course

    def now(self) -> datetime:
        return datetime.now(UTC)

    def list_rows_for_profile(self, *, profile_id: int) -> list[RowMapping]:
        return list(
            self.statement()
            .select_columns(
                self.model.profile_id,
                self.model.course_id.label("course_id"),
                self.model.issued_at,
                self.model.score,
                self.course_model.name.label("course_name"),
            )
            .select_from(
                orm_join(
                    self.model,
                    self.course_model,
                    self.course_model.id == self.model.course_id,
                    isouter=True,
                )
            )
            .where(self.model.profile_id == profile_id)
            .order_by(desc(self.model.issued_at))
            .mappings()
            .all()
        )

    def get_stored_row(self, *, profile_id: int, course_id: int) -> RowMapping | None:
        return row_mapping_opt(
            self.statement()
            .select_columns(self.model.issued_at, self.model.score)
            .where(
                self.model.profile_id == profile_id,
                self.model.course_id == course_id,
            )
            .limit(1)
            .mappings()
            .first()
        )

    def issue_if_missing(
        self, *, profile_id: int, course_id: int, issued_at: datetime
    ) -> None:
        if self.first(profile_id=profile_id, course_id=course_id) is not None:
            return
        now = self.now()
        self.create(
            profile_id=profile_id,
            course_id=course_id,
            issued_at=issued_at,
            score=None,
            created_on=now,
            updated_on=now,
        )
