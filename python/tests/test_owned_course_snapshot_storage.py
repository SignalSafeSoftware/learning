"""Closed persistence decoding never guesses identities, versions, flags or defaults."""

import json
from copy import deepcopy
from uuid import UUID

import pytest
from owned_content_fixtures import course

from learning_core.content.course_snapshots import (
    course_snapshot_row,
    stored_course_snapshot,
)
from learning_core.content.courses import CoursePublicationConflict


def test_json_roundtrip_preserves_all_exact_snapshot_fields_and_digest() -> None:
    original = course()
    row = course_snapshot_row(original)
    restored = stored_course_snapshot(json.loads(json.dumps(row)))
    assert restored == original
    assert restored.digest == original.digest
    restored.verify()
    assert course_snapshot_row(restored) == row


@pytest.mark.parametrize(
    "field",
    [
        "format",
        "release_id",
        "course_id",
        "version",
        "name",
        "published_at",
        "digest",
        "steps",
    ],
)
def test_top_level_fields_cannot_be_missing_null_or_implicitly_defaulted(
    field: str,
) -> None:
    row = course_snapshot_row(course())
    del row[field]
    with pytest.raises(ValueError):
        stored_course_snapshot(row)
    row = course_snapshot_row(course())
    row[field] = None
    with pytest.raises(ValueError):
        stored_course_snapshot(row)


@pytest.mark.parametrize("path", ["root", "step", "content"])
def test_unknown_fields_are_refused_at_every_level(path: str) -> None:
    row = json.loads(json.dumps(course_snapshot_row(course())))
    target = (
        row
        if path == "root"
        else row["steps"][0]
        if path == "step"
        else row["steps"][0]["content"]
    )
    target["company_id"] = 99
    with pytest.raises(ValueError, match="closed format"):
        stored_course_snapshot(row)


@pytest.mark.parametrize(
    "field",
    [
        "step_id",
        "order",
        "step_type",
        "required",
        "completion_mode",
        "name",
        "description",
        "content",
    ],
)
def test_step_fields_are_required_and_nonnullable(field: str) -> None:
    row = json.loads(json.dumps(course_snapshot_row(course())))
    del row["steps"][0][field]
    with pytest.raises(ValueError):
        stored_course_snapshot(row)
    row = json.loads(json.dumps(course_snapshot_row(course())))
    row["steps"][0][field] = None
    with pytest.raises(ValueError):
        stored_course_snapshot(row)


@pytest.mark.parametrize("field", ["content_id", "release_id", "version", "digest"])
def test_dependency_fields_are_required_and_nonnullable(field: str) -> None:
    row = json.loads(json.dumps(course_snapshot_row(course())))
    del row["steps"][0]["content"][field]
    with pytest.raises(ValueError):
        stored_course_snapshot(row)
    row = json.loads(json.dumps(course_snapshot_row(course())))
    row["steps"][0]["content"][field] = None
    with pytest.raises(ValueError):
        stored_course_snapshot(row)


@pytest.mark.parametrize("number", [True, "1", 1.0])
def test_stored_versions_and_order_never_coerce_scalars(number: object) -> None:
    for level, key in (("root", "version"), ("step", "order"), ("content", "version")):
        row = json.loads(json.dumps(course_snapshot_row(course())))
        target = (
            row
            if level == "root"
            else row["steps"][0]
            if level == "step"
            else row["steps"][0]["content"]
        )
        target[key] = number
        with pytest.raises(ValueError, match="exact integers"):
            stored_course_snapshot(row)


@pytest.mark.parametrize("value", [0, 1, "true", "false"])
def test_required_flag_never_coerces(value: object) -> None:
    row = json.loads(json.dumps(course_snapshot_row(course())))
    row["steps"][0]["required"] = value
    with pytest.raises(ValueError, match="boolean"):
        stored_course_snapshot(row)


@pytest.mark.parametrize(
    "value",
    ["2026-01-01T00:00:00", "2026-01-01T00:00:00Z", "2025-12-31T17:00:00-07:00"],
)
def test_stored_timestamp_requires_canonical_utc_without_silent_normalization(
    value: str,
) -> None:
    row = course_snapshot_row(course())
    row["published_at"] = value
    with pytest.raises(ValueError):
        stored_course_snapshot(row)


@pytest.mark.parametrize(
    "value",
    [
        "0000000000000000000000000000001e",
        "{00000000-0000-0000-0000-00000000001e}",
        "not-a-uuid",
    ],
)
def test_stored_identity_requires_canonical_uuid(value: str) -> None:
    row = course_snapshot_row(course())
    row["release_id"] = value
    with pytest.raises(ValueError):
        stored_course_snapshot(row)


def test_changed_payload_or_digest_is_not_accepted_as_retained_content() -> None:
    row = course_snapshot_row(course())
    row["name"] = "Different name"
    with pytest.raises(CoursePublicationConflict, match="digest disagrees"):
        stored_course_snapshot(row)
    row = course_snapshot_row(course())
    row["digest"] = "a" * 64
    with pytest.raises(CoursePublicationConflict, match="digest disagrees"):
        stored_course_snapshot(row)


def test_encoder_and_decoder_do_not_share_mutable_arrays_or_objects() -> None:
    original = course()
    row = json.loads(json.dumps(course_snapshot_row(original)))
    baseline = deepcopy(row)
    restored = stored_course_snapshot(row)
    row["steps"][0]["content"]["content_id"] = str(UUID(int=1000))
    row["steps"].clear()
    assert restored == original
    assert course_snapshot_row(restored) == baseline


def test_unsupported_format_and_unbounded_or_empty_steps_fail_closed() -> None:
    row = course_snapshot_row(course())
    row["format"] = "course-release-v2"
    with pytest.raises(ValueError, match="Unsupported"):
        stored_course_snapshot(row)
    invalid_values: tuple[object, ...] = ([], {}, (), [None] * 1001)
    for invalid in invalid_values:
        row = course_snapshot_row(course())
        row["steps"] = invalid
        with pytest.raises(ValueError, match="bounded array"):
            stored_course_snapshot(row)


def test_baseline_scenario_roundtrip_uses_scenario_dependency_identity() -> None:
    from dataclasses import replace

    from learning_core.enums import CourseStepType

    original = course()
    final = original.steps[-1]
    baseline = replace(
        final,
        step_id=UUID(int=999),
        order=0,
        step_type=CourseStepType.BASELINE_TEST,
        required=True,
    )
    paired = replace(
        original,
        steps=(baseline, replace(final, order=10, required=True)),
    )
    assert paired.steps[0].content_kind == "final_test"
    assert stored_course_snapshot(course_snapshot_row(paired)) == paired


@pytest.mark.parametrize(
    "invalid",
    ["missing_final", "optional_baseline", "baseline_last", "duplicate_baseline"],
)
def test_paired_assessments_require_one_required_baseline_first_and_final_last(
    invalid: str,
) -> None:
    from dataclasses import replace

    from learning_core.enums import CourseStepType

    original = course()
    final = replace(original.steps[-1], required=True, order=20)
    baseline = replace(
        final, step_id=UUID(int=999), order=0, step_type=CourseStepType.BASELINE_TEST
    )
    cases = {
        "missing_final": (baseline,),
        "optional_baseline": (replace(baseline, required=False), final),
        "baseline_last": (replace(final, order=0), replace(baseline, order=20)),
        "duplicate_baseline": (
            baseline,
            replace(baseline, step_id=UUID(int=998), order=10),
            final,
        ),
    }
    with pytest.raises(CoursePublicationConflict, match="baseline scenario first"):
        replace(original, steps=cases[invalid])


def test_new_assessment_fields_preserve_retained_read() -> None:
    from pydantic import ValidationError

    from learning_core.content.models.course import (
        StaffCourseContent,
        StaffCoursePublish,
    )

    retained = course_snapshot_row(course())
    payload = {
        key: value for key, value in retained.items() if key not in {"format", "digest"}
    }
    payload["published_at"] = course().published_at.isoformat().replace("+00:00", "Z")
    assert StaffCourseContent.model_validate(payload).steps
    with pytest.raises(ValidationError, match="Learning steps contain only"):
        StaffCoursePublish.model_validate(payload)
    wire_steps = payload["steps"]
    assert isinstance(wire_steps, list)
    final = wire_steps.pop()
    assert isinstance(final, dict)
    payload["final_scenario"] = {**final, "order": 0, "required": False}
    published = StaffCoursePublish.model_validate(payload)
    assert published.baseline_scenario is None
    assert published.final_scenario is not None
    payload["final_scenario"] = None
    assert StaffCoursePublish.model_validate(payload).final_scenario is None


def test_category_roundtrip_preserves_old_digest() -> None:
    from dataclasses import replace

    original = course()
    old_row = course_snapshot_row(original)
    assert "category" not in old_row
    assert replace(original, category="").digest == original.digest
    categorized = replace(original, category="security")
    assert categorized.digest != original.digest
    row = course_snapshot_row(categorized)
    assert row["category"] == "security"
    assert stored_course_snapshot(row) == categorized
    row["category"] = "different"
    with pytest.raises(CoursePublicationConflict, match="digest"):
        stored_course_snapshot(row)


def test_multiple_categories_preserve_legacy_release() -> None:
    from dataclasses import replace

    original = course()
    categorized = replace(original, categories=("security", "payments"))
    assert categorized.digest != original.digest
    assert stored_course_snapshot(course_snapshot_row(categorized)) == categorized
    assert "categories" not in course_snapshot_row(original)
    tampered = course_snapshot_row(categorized)
    tampered["categories"] = ["security", "identity"]
    with pytest.raises(CoursePublicationConflict):
        stored_course_snapshot(tampered)


@pytest.mark.parametrize("categories", [("",), ("security", "security"), ("x" * 65,)])
def test_invalid_category_arrays_are_rejected(categories: tuple[str, ...]) -> None:
    from dataclasses import replace

    with pytest.raises(ValueError):
        replace(course(), categories=categories)


@pytest.mark.parametrize("value", [None, [], "snapshot", 1, True])
def test_stored_snapshot_requires_an_object_before_decoding_optional_fields(
    value: object,
) -> None:
    with pytest.raises(ValueError, match="closed format"):
        stored_course_snapshot(value)
