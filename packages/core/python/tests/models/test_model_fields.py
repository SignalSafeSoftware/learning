"""Portable field, publication and counted-window boundary regressions."""

from copy import deepcopy
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta, timezone

import pytest
from owned_runtime_boundary import invoke_untyped
from pydantic import TypeAdapter, ValidationError

from learning_core.common.collections import coherent_page, counted_page_size
from learning_core.content.models.categories import ContentCategories
from learning_core.content.models.common import content_timestamp
from learning_core.content.models.course import StaffCoursePublish
from learning_core.content.models.directory import StaffContentEntry
from learning_core.content.models.scenario import (
    StaffScenarioPreview,
    StaffScenarioPublish,
)
from learning_core.content.models.simulator import (
    StaffSimulatorPublish,
    StaffSimulatorReference,
)
from models.test_authoring_receipts import LOGICAL, RELEASE, STAMP, publication
from models.test_course_contracts import body


@dataclass
class Window:
    total: int
    page: int
    limit: int


def test_counted_windows_preserve_exact_size_unique_rows_and_bounds() -> None:
    assert counted_page_size(4, 3, 2) == 1
    assert counted_page_size(4, 5, 2) == 0
    coherent_page([1], Window(4, 3, 1))
    coherent_page([], 0, 0, 1)
    coherent_page([1, 2], 2, 0, 2, max_position=0)
    with pytest.raises(TypeError):
        invoke_untyped(coherent_page, [], 0)
    with pytest.raises(ValueError, match="Counted page exceeds"):
        coherent_page([], 0, 2, 1, max_position=1)
    with pytest.raises(ValueError, match="explicit bound"):
        coherent_page([], 0, 2, 1, max_position=1, message="explicit bound")
    with pytest.raises(ValueError, match="counted page disagrees"):
        coherent_page([1, 1], 2, 0, 2)
    with pytest.raises(ValueError, match="wrong cohort"):
        coherent_page([], 1, 0, 1, message="wrong cohort")


def test_categories_are_unique_and_preserve_authored_unicode() -> None:
    adapter = TypeAdapter(ContentCategories)
    assert adapter.validate_python(["Security", "😀"]) == ["Security", "😀"]
    for invalid in [["Security", "Security"], ["\u0085"], [""], [42]]:
        with pytest.raises(ValidationError):
            adapter.validate_python(invalid)
    assert (
        content_timestamp(datetime(2026, 1, 1, 2, tzinfo=timezone(timedelta(hours=2))))
        == STAMP
    )
    assert content_timestamp(datetime(2026, 1, 1, tzinfo=UTC)) == STAMP


def test_new_course_requires_learning_and_distinct_optional_assessments() -> None:
    base = body()
    no_steps = {**base, "steps": []}
    with pytest.raises(ValidationError):
        StaffCoursePublish.model_validate(no_steps)
    original = StaffCoursePublish.model_validate(base).steps[0].model_dump(mode="json")
    for invalid in [
        {**original, "step_type": "lesson"},
        {**original, "step_type": "baseline_test", "required": True},
    ]:
        with pytest.raises(ValidationError):
            StaffCoursePublish.model_validate({**base, "baseline_scenario": invalid})
    duplicate = {**original, "step_type": "baseline_test", "required": False}
    with pytest.raises(ValidationError, match="identities must be unique"):
        StaffCoursePublish.model_validate({**base, "baseline_scenario": duplicate})


def test_directory_rows_distinguish_release_and_draft_metadata() -> None:
    value: dict[str, object] = {
        "record_type": "draft",
        "record_id": RELEASE,
        "kind": "course",
        "title": "Course",
        "category": "Security",
        "version": None,
        "status": "Draft",
        "updated_at": STAMP,
    }
    assert StaffContentEntry.model_validate(value).version is None
    value.update(record_type="release", version=1, status="Published")
    assert StaffContentEntry.model_validate(value).version == 1
    for invalid in [True, "1", 0]:
        with pytest.raises(ValidationError):
            StaffContentEntry.model_validate({**value, "version": invalid})


def test_publication_snapshots_roundtrip_and_reject_invalid_graphs() -> None:
    scenario = StaffScenarioPublish.model_validate(publication("scenario"))
    data = scenario.to_data()
    preview = StaffScenarioPreview.model_validate(
        {
            **scenario.model_dump(mode="json"),
            "digest": data.digest,
            "withdrawn_at": None,
        }
    )
    assert preview.digest == data.digest
    malformed = deepcopy(scenario.model_dump(mode="json"))
    malformed["tree_spec"] = {"nodes": {}}
    with pytest.raises(ValidationError):
        StaffScenarioPublish.model_validate(malformed)
    simulator = StaffSimulatorPublish.model_validate(publication("template"))
    retained = simulator.to_data()
    retained.verify()
    reference = StaffSimulatorReference.model_validate(
        {
            "template_id": LOGICAL,
            "release_id": RELEASE,
            "version": 1,
            "digest": retained.digest,
        }
    )
    assert str(reference.to_data().release_id) == RELEASE


def test_mutated_publication_instance_is_revalidated_before_reuse() -> None:
    value = StaffCoursePublish.model_validate(body())
    value.steps.clear()
    with pytest.raises(ValidationError, match="at least one learning step"):
        StaffCoursePublish.model_validate(value)


def test_scenario_publication_bounds_utf8_payload_before_graph_processing() -> None:
    value = publication("scenario")
    value["tree_spec"] = {"large": "😀" * 1000001}
    with pytest.raises(ValidationError, match="exceeds its transport bound"):
        StaffScenarioPublish.model_validate(value)
