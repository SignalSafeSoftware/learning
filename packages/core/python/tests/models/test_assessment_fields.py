"""Optional assessment fields remain independent of ordered learning content."""

from dataclasses import replace
from uuid import UUID

import pytest
from pydantic import ValidationError

from learning_core.content.course_snapshots import (
    course_assessment_fields,
    course_snapshot_row,
    stored_course_snapshot,
)
from learning_core.content.courses import CourseContentReference
from learning_core.content.models.course import StaffCoursePublish
from learning_core.enums import CourseStepType
from models.publication_fixtures import course


@pytest.mark.parametrize(
    "baseline,final", [(False, False), (True, False), (False, True), (True, True)]
)
def test_optional_assessments_roundtrip_and_execution(
    baseline: bool, final: bool
) -> None:
    retained = course()
    assessment = replace(retained.steps[-1], required=False)
    first = replace(
        assessment,
        step_id=UUID(int=90),
        step_type=CourseStepType.BASELINE_TEST,
        content=CourseContentReference(UUID(int=91), UUID(int=92), 1, "b" * 64),
    )
    current = replace(
        retained,
        steps=(replace(retained.steps[0], order=0),),
        baseline_scenario=first if baseline else None,
        final_scenario=assessment if final else None,
    )
    assert stored_course_snapshot(course_snapshot_row(current)) == current
    assert len(current.learning_steps) == 1
    assert len(current.execution_steps) == 1 + baseline + final
    assert [step.order for step in current.execution_steps] == list(
        range(1 + baseline + final)
    )
    payload = course_snapshot_row(current)
    del payload["format"]
    del payload["digest"]
    payload["published_at"] = current.published_at.isoformat().replace("+00:00", "Z")
    assert StaffCoursePublish.model_validate(payload).to_data() == current


def test_assessments_cannot_be_published_as_learning_steps() -> None:
    retained = course()
    payload = course_snapshot_row(retained)
    del payload["format"]
    del payload["digest"]
    payload["published_at"] = retained.published_at.isoformat().replace("+00:00", "Z")
    with pytest.raises(ValidationError, match="Learning steps"):
        StaffCoursePublish.model_validate(payload)
    projected = course_assessment_fields(retained)
    projected_steps = projected["steps"]
    assert isinstance(projected_steps, list)
    assert len(projected_steps) == 1
    assert projected["final_scenario"] is not None
    assert stored_course_snapshot(course_snapshot_row(retained)) == retained
