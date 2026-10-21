"""Course ordering rules belong to the standalone learning package."""

import pytest

from learning_core.enums import CourseStepType
from learning_core.validation import validate_course_steps_order


def test_validate_course_steps_order_valid() -> None:
    validate_course_steps_order(
        [
            CourseStepType.BASELINE.value,
            CourseStepType.LESSON.value,
            CourseStepType.FINAL_TEST.value,
            CourseStepType.POST.value,
        ],
        step_order=CourseStepType.ordered(),
    )


def test_validate_course_steps_order_wrong_order_raises() -> None:
    with pytest.raises(
        ValueError,
        match=(
            "Steps must follow order: Baseline simulation -> Lesson -> "
            r"Final test -> Post simulation\."
        ),
    ):
        validate_course_steps_order(
            [CourseStepType.LESSON.value, CourseStepType.BASELINE.value],
            step_order=CourseStepType.ordered(),
        )


def test_validate_course_steps_order_unknown_type_raises() -> None:
    with pytest.raises(ValueError, match="Unknown step type: bogus"):
        validate_course_steps_order(
            [CourseStepType.BASELINE.value, "bogus"], step_order=CourseStepType.ordered()
        )
