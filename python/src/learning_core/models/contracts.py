"""Package-owned scalar model definitions; hosts add integration relationships."""

from datetime import date, datetime
from uuid import UUID

from sqlalchemy import (
    BigInteger,
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, declared_attr, mapped_column
from sqlphilosophy.audit.model import (
    TimestampModel,
)
from sqlphilosophy.types import JSONObject

from learning_core.models.base import LearnerContract

COURSE_FOREIGN_KEY = "content_course.id"


class CourseModel(TimestampModel, LearnerContract):
    __abstract__ = True

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)

    is_master: Mapped[bool] = mapped_column(Boolean)

    name: Mapped[str] = mapped_column(String(200))

    state: Mapped[str] = mapped_column(String(16))

    started_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    snapshot_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)


class CourseAttemptModel(TimestampModel, LearnerContract):
    __abstract__ = True

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)

    course_id: Mapped[int] = mapped_column(BigInteger, ForeignKey(COURSE_FOREIGN_KEY))

    profile_id: Mapped[int] = mapped_column(BigInteger)

    status: Mapped[str] = mapped_column(String(16))

    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


class CourseBatchModel(TimestampModel, LearnerContract):
    __abstract__ = True

    @declared_attr.directive
    def __table_args__(cls) -> tuple[UniqueConstraint, ...]:
        return (UniqueConstraint("key"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)

    course_id: Mapped[int] = mapped_column(BigInteger, ForeignKey(COURSE_FOREIGN_KEY))

    name: Mapped[str] = mapped_column(String(200))

    key: Mapped[str] = mapped_column(String(64))

    assigned_by_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)

    assigned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    starts_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    due_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    ends_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    state: Mapped[str] = mapped_column(String(16))

    selection_type: Mapped[str | None] = mapped_column(String(24), nullable=True)

    selection_definition_json: Mapped[JSONObject | None] = mapped_column(
        JSONB, nullable=True
    )

    notes: Mapped[str] = mapped_column(Text)


class CourseCertificateModel(TimestampModel, LearnerContract):
    __abstract__ = True

    @declared_attr.directive
    def __table_args__(cls) -> tuple[UniqueConstraint, ...]:
        return (UniqueConstraint("profile_id", "course_id"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)

    profile_id: Mapped[int] = mapped_column(BigInteger)

    course_id: Mapped[int] = mapped_column(BigInteger, ForeignKey(COURSE_FOREIGN_KEY))

    issued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    score: Mapped[float | None] = mapped_column(Float, nullable=True)


class CourseEnrollmentModel(TimestampModel, LearnerContract):
    __abstract__ = True

    @declared_attr.directive
    def __table_args__(cls) -> tuple[UniqueConstraint, ...]:
        return (UniqueConstraint("profile_id", "course_id"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)

    course_id: Mapped[int] = mapped_column(BigInteger, ForeignKey(COURSE_FOREIGN_KEY))

    profile_id: Mapped[int] = mapped_column(BigInteger)

    attempt_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("content_courseattempt.id"), nullable=True
    )

    batch_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("content_coursebatch.id"), nullable=True
    )

    enrolled_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    due_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    assigned_by_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)

    status: Mapped[str] = mapped_column(String(16))


class CourseMetricsModel(LearnerContract):
    __abstract__ = True

    @declared_attr.directive
    def __table_args__(cls) -> tuple[UniqueConstraint, ...]:
        return (UniqueConstraint("course_id"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)

    course_id: Mapped[int] = mapped_column(BigInteger, ForeignKey(COURSE_FOREIGN_KEY))

    baseline_fail_rate: Mapped[float] = mapped_column(Float)

    post_fail_rate: Mapped[float] = mapped_column(Float)

    improvement_delta: Mapped[float] = mapped_column(Float)

    last_calculated_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


class CourseProgressModel(TimestampModel, LearnerContract):
    __abstract__ = True

    @declared_attr.directive
    def __table_args__(cls) -> tuple[UniqueConstraint, ...]:
        return (UniqueConstraint("profile_id", "course_id"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)

    course_id: Mapped[int] = mapped_column(BigInteger, ForeignKey(COURSE_FOREIGN_KEY))

    profile_id: Mapped[int] = mapped_column(BigInteger)

    current_step: Mapped[int | None] = mapped_column(SmallInteger, nullable=True)

    completed_steps_count: Mapped[int] = mapped_column(SmallInteger)

    total_steps: Mapped[int] = mapped_column(SmallInteger)

    percent_complete: Mapped[float] = mapped_column(Float)


class CourseStepModel(TimestampModel, LearnerContract):
    __abstract__ = True

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)

    course_id: Mapped[int] = mapped_column(BigInteger, ForeignKey(COURSE_FOREIGN_KEY))

    order: Mapped[int] = mapped_column(SmallInteger)

    step_type: Mapped[str] = mapped_column(String(24))

    required: Mapped[bool] = mapped_column(Boolean)

    completion_mode: Mapped[str] = mapped_column(String(16))

    name: Mapped[str] = mapped_column(String(200))

    description: Mapped[str] = mapped_column(Text)

    simulation_run_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)

    lesson_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("content_lesson.id"), nullable=True
    )

    scenario_version_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), nullable=True
    )

    template_key: Mapped[str | None] = mapped_column(String(128), nullable=True)


class CourseStepRunModel(TimestampModel, LearnerContract):
    __abstract__ = True

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)

    course_step_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("content_coursestep.id")
    )

    profile_id: Mapped[int] = mapped_column(BigInteger)

    simulation_run_id: Mapped[int] = mapped_column(BigInteger)

    status: Mapped[str] = mapped_column(String(16))

    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    clicked_link: Mapped[bool] = mapped_column(Boolean)

    reported: Mapped[bool] = mapped_column(Boolean)

    verified: Mapped[bool] = mapped_column(Boolean)

    entered_credentials: Mapped[bool] = mapped_column(Boolean)

    time_to_action: Mapped[int | None] = mapped_column(Integer, nullable=True)


class DailyCourseMetricsModel(LearnerContract):
    __abstract__ = True

    @declared_attr.directive
    def __table_args__(cls) -> tuple[UniqueConstraint, ...]:
        return (UniqueConstraint("course_id", "date"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)

    course_id: Mapped[int] = mapped_column(BigInteger, ForeignKey(COURSE_FOREIGN_KEY))

    date_: Mapped[date] = mapped_column("date", Date)

    enrolled_count: Mapped[int] = mapped_column(Integer)

    completed_count: Mapped[int] = mapped_column(Integer)

    avg_completion_time: Mapped[float | None] = mapped_column(Float, nullable=True)


class LessonModel(TimestampModel, LearnerContract):
    __abstract__ = True

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True)

    key: Mapped[str] = mapped_column(String(50))

    title: Mapped[str] = mapped_column(String(200))

    short_takeaway: Mapped[str] = mapped_column(String(200))

    description: Mapped[str] = mapped_column(Text)

    category: Mapped[str] = mapped_column(String(64))

    is_active: Mapped[bool] = mapped_column(Boolean)

    is_master: Mapped[bool] = mapped_column(Boolean)

    summary: Mapped[str] = mapped_column(Text)

    content_markdown: Mapped[str] = mapped_column(Text)

    estimated_minutes: Mapped[int | None] = mapped_column(SmallInteger, nullable=True)

    content_updated_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


class CourseRunStepProgressModel(TimestampModel, LearnerContract):
    __abstract__ = True

    @declared_attr.directive
    def __table_args__(cls) -> tuple[UniqueConstraint, ...]:
        return (UniqueConstraint("course_run_id", "course_step_id"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)

    course_run_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("content_courseattempt.id")
    )

    course_step_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("content_coursestep.id")
    )

    status: Mapped[str] = mapped_column(String(16))

    started_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
