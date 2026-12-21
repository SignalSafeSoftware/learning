"""Ready-to-use domain models on the default package registry."""

from sqlalchemy.orm import Mapped, relationship

from learning_core.models.base import LearnerBase
from learning_core.models.contracts import (
    CourseAttemptModel,
    CourseBatchModel,
    CourseCertificateModel,
    CourseEnrollmentModel,
    CourseMetricsModel,
    CourseModel,
    CourseProgressModel,
    CourseRunStepProgressModel,
    CourseStepModel,
    CourseStepRunModel,
    DailyCourseMetricsModel,
    LessonModel,
)


class Course(LearnerBase, CourseModel):
    __tablename__ = "content_course"

    steps: Mapped[list["CourseStep"]] = relationship(
        "CourseStep",
        back_populates="course",
        foreign_keys="[CourseStep.course_id]",
        order_by="CourseStep.order",
    )

    attempts: Mapped[list["CourseAttempt"]] = relationship(
        "CourseAttempt",
        back_populates="course",
        foreign_keys="[CourseAttempt.course_id]",
    )

    batches: Mapped[list["CourseBatch"]] = relationship(
        "CourseBatch", back_populates="course", foreign_keys="[CourseBatch.course_id]"
    )

    certificates: Mapped[list["CourseCertificate"]] = relationship(
        "CourseCertificate",
        back_populates="course",
        foreign_keys="[CourseCertificate.course_id]",
    )

    enrollments: Mapped[list["CourseEnrollment"]] = relationship(
        "CourseEnrollment",
        back_populates="course",
        foreign_keys="[CourseEnrollment.course_id]",
    )

    metrics: Mapped[list["CourseMetrics"]] = relationship(
        "CourseMetrics",
        back_populates="course",
        foreign_keys="[CourseMetrics.course_id]",
    )

    progress_records: Mapped[list["CourseProgress"]] = relationship(
        "CourseProgress",
        back_populates="course",
        foreign_keys="[CourseProgress.course_id]",
    )

    daily_metrics: Mapped[list["DailyCourseMetrics"]] = relationship(
        "DailyCourseMetrics",
        back_populates="course",
        foreign_keys="[DailyCourseMetrics.course_id]",
    )


class CourseAttempt(LearnerBase, CourseAttemptModel):
    __tablename__ = "content_courseattempt"

    enrollments: Mapped[list["CourseEnrollment"]] = relationship(
        "CourseEnrollment",
        back_populates="attempt",
        foreign_keys="[CourseEnrollment.attempt_id]",
    )

    run_step_progress: Mapped[list["CourseRunStepProgress"]] = relationship(
        "CourseRunStepProgress",
        back_populates="course_run",
        foreign_keys="[CourseRunStepProgress.course_run_id]",
    )

    course: Mapped["Course"] = relationship(
        "Course", back_populates="attempts", foreign_keys="[CourseAttempt.course_id]"
    )


class CourseBatch(LearnerBase, CourseBatchModel):
    __tablename__ = "content_coursebatch"

    enrollments: Mapped[list["CourseEnrollment"]] = relationship(
        "CourseEnrollment",
        back_populates="batch",
        foreign_keys="[CourseEnrollment.batch_id]",
    )

    course: Mapped["Course"] = relationship(
        "Course", back_populates="batches", foreign_keys="[CourseBatch.course_id]"
    )


class CourseCertificate(LearnerBase, CourseCertificateModel):
    __tablename__ = "content_coursecertificate"

    course: Mapped["Course"] = relationship(
        "Course",
        back_populates="certificates",
        foreign_keys="[CourseCertificate.course_id]",
    )


class CourseEnrollment(LearnerBase, CourseEnrollmentModel):
    __tablename__ = "content_courseenrollment"

    course: Mapped["Course"] = relationship(
        "Course",
        back_populates="enrollments",
        foreign_keys="[CourseEnrollment.course_id]",
    )

    batch: Mapped["CourseBatch | None"] = relationship(
        "CourseBatch",
        back_populates="enrollments",
        foreign_keys="[CourseEnrollment.batch_id]",
    )

    attempt: Mapped["CourseAttempt | None"] = relationship(
        "CourseAttempt",
        back_populates="enrollments",
        foreign_keys="[CourseEnrollment.attempt_id]",
    )


class CourseMetrics(LearnerBase, CourseMetricsModel):
    __tablename__ = "content_coursemetrics"

    course: Mapped["Course"] = relationship(
        "Course", back_populates="metrics", foreign_keys="[CourseMetrics.course_id]"
    )


class CourseProgress(LearnerBase, CourseProgressModel):
    __tablename__ = "content_courseprogress"

    course: Mapped["Course"] = relationship(
        "Course",
        back_populates="progress_records",
        foreign_keys="[CourseProgress.course_id]",
    )


class CourseStep(LearnerBase, CourseStepModel):
    __tablename__ = "content_coursestep"

    runs: Mapped[list["CourseStepRun"]] = relationship(
        "CourseStepRun",
        back_populates="step",
        foreign_keys="[CourseStepRun.course_step_id]",
    )

    run_step_progress: Mapped[list["CourseRunStepProgress"]] = relationship(
        "CourseRunStepProgress",
        back_populates="step",
        foreign_keys="[CourseRunStepProgress.course_step_id]",
    )

    lesson: Mapped["Lesson | None"] = relationship(
        "Lesson", foreign_keys="[CourseStep.lesson_id]"
    )

    course: Mapped["Course"] = relationship(
        "Course", back_populates="steps", foreign_keys="[CourseStep.course_id]"
    )


class CourseStepRun(LearnerBase, CourseStepRunModel):
    __tablename__ = "content_coursesteprun"

    step: Mapped["CourseStep"] = relationship(
        "CourseStep",
        back_populates="runs",
        foreign_keys="[CourseStepRun.course_step_id]",
    )


class DailyCourseMetrics(LearnerBase, DailyCourseMetricsModel):
    __tablename__ = "content_dailycoursemetrics"

    course: Mapped["Course"] = relationship(
        "Course",
        back_populates="daily_metrics",
        foreign_keys="[DailyCourseMetrics.course_id]",
    )


class Lesson(LearnerBase, LessonModel):
    __tablename__ = "content_lesson"


class CourseRunStepProgress(LearnerBase, CourseRunStepProgressModel):
    __tablename__ = "content_courserunstepprogress"

    course_run: Mapped["CourseAttempt"] = relationship(
        "CourseAttempt",
        back_populates="run_step_progress",
        foreign_keys="[CourseRunStepProgress.course_run_id]",
    )

    step: Mapped["CourseStep"] = relationship(
        "CourseStep",
        back_populates="run_step_progress",
        foreign_keys="[CourseRunStepProgress.course_step_id]",
    )
