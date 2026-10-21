"""Course lifecycle with owned persistence and caller-owned transactions."""

from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlphilosophy.sql import row_bool, row_int, row_opt_int, row_opt_str, row_str
from sqlphilosophy.sync.protocols import RepositoryFactory

from learning_core.enums import (
    DEFAULT_COURSE_COMPLETION_MODE,
    CourseState,
    CourseStepType,
    EnrollmentStatus,
)
from learning_core.models.contracts import (
    CourseAttemptModel,
    CourseEnrollmentModel,
    CourseModel,
    CourseStepModel,
)
from learning_core.repositories.courseattempt import CourseAttemptRepository
from learning_core.repositories.courseenrollment import CourseEnrollmentRepository
from learning_core.repositories.courses import CourseRepository
from learning_core.repositories.steps import CoursestepRepository
from learning_core.services.base import CourseSnapshotStep, LearningService
from learning_core.validation import validate_course_steps_order


def current_time() -> datetime:
    return datetime.now(UTC)


@dataclass(frozen=True, slots=True)
class CourseStart[T: CourseModel]:
    course: T
    run_id: int | None = None


class CourseLifecycleService[
    T: CourseModel,
    S: CourseStepModel,
    A: CourseAttemptModel,
    E: CourseEnrollmentModel,
](LearningService[RepositoryFactory]):
    def __init__(
        self,
        repository: CourseRepository[T],
        steps: CoursestepRepository[S],
        attempts: CourseAttemptRepository[A],
        enrollments: CourseEnrollmentRepository[E],
        *,
        clock: Callable[[], datetime] = current_time,
    ) -> None:
        session = repository.session
        if any(repo.session is not session for repo in (steps, attempts, enrollments)):
            raise ValueError("Course repositories must share the same session")
        super().__init__(repository.maybe_factory)
        self.repository = repository
        self.steps = steps
        self.attempts = attempts
        self.enrollments = enrollments
        self.clock = clock

    def now(self) -> datetime:
        return self.clock()

    def get_course(self, *, course_id: int) -> T | None:
        return self.repository.find_entity(
            criteria=(self.repository.model.id == course_id,)
        )

    def create_course(self, *, name: str) -> T:
        new_id = self.repository.create_draft(name)
        result = self.get_course(course_id=new_id)
        if result is None:
            raise RuntimeError("course row missing after create")
        return result

    def update_draft(self, *, course_id: int, payload: Mapping[str, object]) -> T | None:
        course = self.get_course(course_id=course_id)
        if course is None:
            return None
        if course.state != CourseState.DRAFT.value:
            raise ValueError("Only draft courses can be edited.")
        name = payload.get("name")
        if name is not None:
            self.repository.update_name_if_draft(course_id, str(name))
        return self.get_course(course_id=course_id)

    def snapshot_hash(self, course_id: int) -> str:
        steps: list[CourseSnapshotStep] = []
        for step in self.steps.list_rows_for_course(course_id):
            refs: dict[str, str | int] = {}
            if step["simulation_run_id"] is not None:
                refs["simulation_run_id"] = row_int(step, "simulation_run_id")
            if step["lesson_id"] is not None:
                refs["lesson_id"] = row_str(step, "lesson_id")
            if step["scenario_version_id"] is not None:
                refs["scenario_version_id"] = row_str(step, "scenario_version_id")
            if step["template_key"]:
                refs["template_key"] = row_str(step, "template_key")
            steps.append(
                CourseSnapshotStep(
                    order=row_int(step, "order"),
                    step_type=row_str(step, "step_type"),
                    required=row_bool(step, "required"),
                    completion_mode=row_opt_str(step, "completion_mode"),
                    references=refs,
                )
            )
        return self.course_snapshot_hash(
            steps, default_completion_mode=DEFAULT_COURSE_COMPLETION_MODE
        )

    def start_course(
        self,
        *,
        course_id: int,
        profile_id: int,
        step_order: Sequence[str] = tuple(CourseStepType.ordered()),
        recipient_profile_ids: Sequence[int] | None = None,
    ) -> CourseStart[T] | None:
        course = self.get_course(course_id=course_id)
        if course is None:
            return None
        if course.state == CourseState.DRAFT.value:
            rows = self.steps.list_rows_for_course(course_id)
            validate_course_steps_order(
                [row_str(row, "step_type") for row in rows], step_order=step_order
            )
            if recipient_profile_ids is None:
                raise ValueError(
                    "Draft publication requires explicit recipient profile IDs."
                )
            if any(
                type(value) is not int or value <= 0 for value in recipient_profile_ids
            ):
                raise ValueError("Recipient profile IDs must be positive integers.")
            snapshot = self.snapshot_hash(course_id)
            now = self.now()
            self.repository.set_state(
                course_id,
                {
                    "state": CourseState.RUNNING.value,
                    "started_at": now,
                    "snapshot_hash": snapshot,
                    "updated_on": now,
                },
            )
            for attempt in self.attempts.create_for_profiles(
                course_id=course_id, profile_ids=recipient_profile_ids, now=now
            ):
                self.enrollments.insert_if_missing(
                    course_id=course_id,
                    profile_id=row_int(attempt, "profile_id"),
                    attempt_id=row_int(attempt, "id"),
                    status=EnrollmentStatus.ENROLLED.value,
                )
            return CourseStart(course)
        if course.state == CourseState.RUNNING.value:
            enrollment = self.enrollments.get_attempt_id_row(
                profile_id=profile_id, course_id=course_id
            )
            if enrollment is None:
                raise ValueError("Not enrolled in this course.")
            run_id = row_opt_int(enrollment, "attempt_id")
            if run_id is None:
                raise ValueError("Course run not available.")
            return CourseStart(course, run_id)
        raise ValueError("Course cannot be started in its current state.")

    def complete_course(self, *, course_id: int) -> T | None:
        course = self.get_course(course_id=course_id)
        if course is None:
            return None
        if course.state != CourseState.RUNNING.value:
            raise ValueError("Only running courses can be completed.")
        self.repository.mark_completed(course_id)
        return course

    def archive_course(self, *, course_id: int) -> T | None:
        course = self.get_course(course_id=course_id)
        if course is None:
            return None
        if course.state != CourseState.COMPLETED.value:
            raise ValueError("Only completed courses can be archived.")
        self.repository.mark_archived(course_id)
        return course

    def revert_course(self, *, course_id: int) -> T | None:
        course = self.get_course(course_id=course_id)
        if course is None:
            return None
        if course.state != CourseState.RUNNING.value:
            raise ValueError("Only running courses can be reverted to draft.")
        if self.attempts.count_active_for_course(course_id) > 0:
            raise ValueError(
                "Cannot revert: course has active runs. "
                "Complete or remove all runs first."
            )
        self.repository.reset_to_draft(course_id)
        return course

    def duplicate_course(self, *, course_id: int) -> T | None:
        course = self.get_course(course_id=course_id)
        if course is None:
            return None
        if course.state == CourseState.DRAFT.value:
            raise ValueError(
                "Duplicate is for running, completed, or archived courses. "
                "Edit the draft directly."
            )
        new_id = self.repository.duplicate_as_draft({"name": course.name})
        self.steps.copy_steps_from_course(course_id, new_id)
        return self.get_course(course_id=new_id)
