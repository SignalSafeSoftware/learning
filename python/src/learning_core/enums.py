"""Owned persisted domain values; wire values remain stable."""

from enum import Enum, StrEnum


class StringEnum(StrEnum):
    """Preserve established display formatting independently of identity packages."""

    def __str__(self) -> str:
        return Enum.__str__(self)

    def __format__(self, format_spec: str) -> str:
        return Enum.__format__(self, format_spec)


class CourseState(StringEnum):
    DRAFT = "draft"
    RUNNING = "running"
    COMPLETED = "completed"
    ARCHIVED = "archived"


class CourseStepType(StringEnum):
    BASELINE = "baseline_sim"
    BASELINE_TEST = "baseline_test"
    LESSON = "lesson"
    PRACTICE = "practice_scenario"
    FINAL_TEST = "final_test"
    POST = "post_sim"

    @classmethod
    def ordered(cls) -> tuple[str, ...]:
        return (
            cls.BASELINE.value,
            cls.BASELINE_TEST.value,
            cls.LESSON.value,
            cls.PRACTICE.value,
            cls.FINAL_TEST.value,
            cls.POST.value,
        )


class EnrollmentStatus(StringEnum):
    ENROLLED = "enrolled"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"


class CourseRunStatus(StringEnum):
    NOT_STARTED = "not_started"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"


class StepProgressStatus(StringEnum):
    COMPLETED = "completed"


class CourseAssignmentType(StringEnum):
    COURSE = "course"  # compatibility value for course-linked assignments


class CourseAssignmentStatus(StringEnum):
    ASSIGNED = "assigned"
    COMPLETED = "completed"


class CourseStepAvailability(StringEnum):
    LOCKED = "locked"
    READY = "ready"
    COMPLETED = "completed"


DEFAULT_COURSE_COMPLETION_MODE = "manual"
