"""Completion reconciliation over owned learning repositories."""

from collections.abc import Callable
from datetime import UTC, datetime

from sqlphilosophy.sql import row_int, row_opt_bool, row_str
from sqlphilosophy.sync.protocols import RepositoryFactory
from sqlphilosophy.types import RowMapping

from learning_core.enums import (
    CourseRunStatus,
    CourseStepAvailability,
    EnrollmentStatus,
    StepProgressStatus,
)
from learning_core.models.contracts import (
    CourseAttemptModel,
    CourseCertificateModel,
    CourseEnrollmentModel,
    CourseRunStepProgressModel,
    CourseStepModel,
)
from learning_core.repositories.courseattempt import CourseAttemptRepository
from learning_core.repositories.coursecertificate import CourseCertificateRepository
from learning_core.repositories.courseenrollment import CourseEnrollmentRepository
from learning_core.repositories.courserunstepprogress import (
    CourseRunStepProgressRepository,
)
from learning_core.repositories.steps import CoursestepRepository
from learning_core.services.base import LearningService

type ActivityCompletion = Callable[[int, RowMapping, int], tuple[bool, datetime | None]]
type CompletionState = Callable[[int, int, int], tuple[bool, datetime | None]]


def current_time() -> datetime:
    return datetime.now(UTC)


def no_activity(
    profile_id: int, step: RowMapping, run_id: int
) -> tuple[bool, datetime | None]:
    del profile_id, step, run_id
    return False, None


class CourseProgressService[
    S: CourseStepModel,
    R: CourseRunStepProgressModel,
    A: CourseAttemptModel,
](LearningService[RepositoryFactory]):
    def __init__(
        self,
        steps: CoursestepRepository[S],
        progress: CourseRunStepProgressRepository[R],
        attempts: CourseAttemptRepository[A],
        *,
        activity: ActivityCompletion = no_activity,
        clock: Callable[[], datetime] = current_time,
    ) -> None:
        session = steps.session
        if progress.session is not session or attempts.session is not session:
            raise ValueError("Progress repositories must share the same session")
        super().__init__(steps.maybe_factory)
        self.steps = steps
        self.progress = progress
        self.attempts = attempts
        self.activity = activity
        self.clock = clock

    @staticmethod
    def _step_progress_status(completed: bool, prerequisites_met: bool) -> str:
        if completed:
            return CourseStepAvailability.COMPLETED.value
        if prerequisites_met:
            return CourseStepAvailability.READY.value
        return CourseStepAvailability.LOCKED.value

    def required_steps(self, course_id: int) -> list[RowMapping]:
        return [
            row
            for row in self.steps.list_rows_for_course(course_id)
            if row_opt_bool(row, "required") or False is True
        ]

    def completed_dates(self, run_id: int) -> dict[int, datetime | None]:
        return {
            row_int(row, "step_id"): when
            if isinstance(when := row["completed_at"], datetime)
            else None
            for row in self.progress.list_completed_with_dates(
                run_id=run_id, completed_status=StepProgressStatus.COMPLETED.value
            )
        }

    def completion_state(
        self, *, course_id: int, run_id: int, profile_id: int | None = None
    ) -> tuple[bool, datetime | None]:
        required = self.required_steps(course_id)
        if not required:
            return True, self.clock()
        completed = self.completed_dates(run_id)
        dates: list[datetime] = []
        for step in required:
            step_id = row_int(step, "id")
            when = completed.get(step_id)
            if step_id not in completed:
                if profile_id is None:
                    return False, None
                finished, when = self.activity(profile_id, step, run_id)
                if not finished:
                    return False, None
            dates.append(when if when is not None else self.clock())
        return True, max(dates) if dates else self.clock()

    def reconcile_progress(self, *, course_id: int, run_id: int, profile_id: int) -> bool:
        completed = self.completed_dates(run_id)
        for step in self.required_steps(course_id):
            step_id = row_int(step, "id")
            if step_id in completed:
                continue
            finished, when = self.activity(profile_id, step, run_id)
            if finished:
                self.progress.mark_step_completed(
                    run_id=run_id,
                    step_id=step_id,
                    status=StepProgressStatus.COMPLETED.value,
                    completed_at=when or self.clock(),
                )
        complete, _ = self.completion_state(
            course_id=course_id, run_id=run_id, profile_id=profile_id
        )
        if not complete or not self.required_steps(course_id):
            return False
        attempt = self.attempts.get_run_row_by_id(run_id)
        if attempt is not None and attempt["status"] != CourseRunStatus.COMPLETED.value:
            self.attempts.mark_completed(
                run_id=run_id, status=CourseRunStatus.COMPLETED.value
            )
        return True


class EnrollmentCompletionService[
    E: CourseEnrollmentModel,
    C: CourseCertificateModel,
](LearningService[RepositoryFactory]):
    def __init__(
        self,
        repository: CourseEnrollmentRepository[E],
        certificates: CourseCertificateRepository[C],
        *,
        completion: CompletionState,
        clock: Callable[[], datetime] = current_time,
    ) -> None:
        if repository.session is not certificates.session:
            raise ValueError("Enrollment repositories must share the same session")
        super().__init__(repository.maybe_factory)
        self.repository = repository
        self.certificates = certificates
        self.completion = completion
        self.clock = clock

    def synchronize(
        self,
        *,
        course_id: int,
        profile_id: int,
        run_id: int,
        enrolled_status: str = EnrollmentStatus.ENROLLED.value,
    ) -> None:
        complete, completion_date = self.completion(course_id, run_id, profile_id)
        row = self.repository.get_status_row(course_id=course_id, profile_id=profile_id)
        if row is None:
            return
        enrollment_id = row_int(row, "id")
        status = row_str(row, "status")
        if not complete:
            if status == enrolled_status:
                self.repository.mark_in_progress(enrollment_id)
            return
        when = completion_date or self.clock()
        self.repository.mark_completed(enrollment_id, completed_at=when)
        self.certificates.issue_if_missing(
            profile_id=profile_id,
            course_id=course_id,
            issued_at=when,
        )
