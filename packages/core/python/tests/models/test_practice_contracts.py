"""Practice uses exact scenario dependencies within the learning phase."""

from dataclasses import replace
from uuid import UUID

import pytest
from pydantic import ValidationError

from learning_core.content.closure import CourseReleaseBundle
from learning_core.content.course_snapshots import (
    course_assessment_fields,
    course_snapshot_row,
    stored_course_snapshot,
)
from learning_core.content.courses import (
    CourseContentReference,
    CoursePublicationConflict,
)
from learning_core.content.models.course import StaffCoursePublish
from learning_core.enums import CourseStepType
from models.publication_fixtures import course, lesson, scenario


def test_practice_closure_roundtrip_and_different_rubric() -> None:
    source = course()
    final = scenario()
    baseline = replace(final, version_id=UUID(int=50), scenario_id=UUID(int=51))
    practice = replace(
        final,
        version_id=UUID(int=52),
        scenario_id=UUID(int=53),
        tree_spec={
            "start_node": "s",
            "nodes": {
                "s": {"prompt": "Practice", "choices": [{"id": "v", "label": "Verify"}]}
            },
            "transitions": [
                {
                    "from": ["s", "v"],
                    "to": "END",
                    "outcome": "safe",
                    "delta": {"total": 20},
                }
            ],
        },
    )
    first = replace(
        source.steps[-1],
        step_id=UUID(int=60),
        order=0,
        step_type=CourseStepType.BASELINE_TEST,
        required=True,
        content=CourseContentReference(
            baseline.scenario_id, baseline.version_id, baseline.version, baseline.digest
        ),
    )
    middle = replace(
        source.steps[-1],
        step_id=UUID(int=61),
        order=2,
        step_type=CourseStepType.PRACTICE,
        required=False,
        content=CourseContentReference(
            practice.scenario_id, practice.version_id, practice.version, practice.digest
        ),
    )
    measured = replace(
        source,
        steps=(
            first,
            replace(source.steps[0], order=1),
            middle,
            replace(source.steps[-1], order=3, required=True),
        ),
    )
    bundle = CourseReleaseBundle(measured, (lesson(),), (baseline, practice, final))
    assert len(bundle.scenarios) == 3
    assert stored_course_snapshot(course_snapshot_row(measured)) == measured
    payload = course_snapshot_row(measured)
    payload["published_at"] = measured.published_at.isoformat().replace("+00:00", "Z")
    del payload["format"]
    del payload["digest"]
    payload.update(course_assessment_fields(measured))
    for field in ("baseline_scenario", "final_scenario"):
        assessment = payload[field]
        assert isinstance(assessment, dict)
        assessment["required"] = False
    assert (
        StaffCoursePublish.model_validate(payload).steps[1].step_type
        == "practice_scenario"
    )
    rows = payload["steps"]
    assert isinstance(rows, list)
    assert all(isinstance(row, dict) for row in rows)
    for invalid in ("baseline_test", "final_test", "baseline_sim"):
        changed = dict(payload)
        changed["steps"] = [
            {**row, "step_type": invalid} if index == 1 else row
            for index, row in enumerate(rows)
        ]
        with pytest.raises((ValidationError, CoursePublicationConflict)):
            StaffCoursePublish.model_validate(changed)
