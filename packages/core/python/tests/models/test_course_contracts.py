"""Strict course JSON authority covers every nested field and response shape."""

from copy import deepcopy
from dataclasses import replace

import pytest
from pydantic import ValidationError

from learning_core.content.course_snapshots import course_snapshot_row
from learning_core.content.models.course import (
    MAX_COURSE_WIRE_TEXT,
    StaffCoursePreview,
    StaffCoursePublish,
    StaffCourseReceipt,
)
from models.publication_fixtures import course

OPERATION_ID = "00000000-0000-0000-0000-000000000099"


def body() -> dict[str, object]:
    source = course()
    result = course_snapshot_row(replace(source, steps=(source.steps[0],)))
    result.pop("format")
    result.pop("digest")
    result["published_at"] = "2026-01-01T00:00:00Z"
    return result


def test_publication_preserves_server_owned_operation_identity() -> None:
    StaffCoursePublish.model_validate(body())
    invalid_input_1 = {**body(), "operation_id": OPERATION_ID}
    with pytest.raises(ValidationError, match="operation_id"):
        StaffCoursePublish.model_validate(invalid_input_1)


@pytest.mark.parametrize(
    "field", ["release_id", "course_id", "version", "name", "published_at", "steps"]
)
def test_every_command_field_is_required_and_nonnullable(field: str) -> None:
    missing = body()
    del missing[field]
    with pytest.raises(ValidationError):
        StaffCoursePublish.model_validate(missing)
    null = body()
    null[field] = None
    with pytest.raises(ValidationError):
        StaffCoursePublish.model_validate(null)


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
def test_every_step_field_is_required_and_nonnullable(field: str) -> None:
    import json

    from learning_core.content.models.course import StaffCourseStep

    rows = json.loads(StaffCoursePublish.model_validate(body()).model_dump_json())[
        "steps"
    ]
    missing = deepcopy(rows[0])
    del missing[field]
    with pytest.raises(ValidationError):
        StaffCourseStep.model_validate(missing)
    null = deepcopy(rows[0])
    null[field] = None
    with pytest.raises(ValidationError):
        StaffCourseStep.model_validate(null)


@pytest.mark.parametrize("field", ["content_id", "release_id", "version", "digest"])
def test_every_dependency_field_is_required_and_nonnullable(field: str) -> None:
    from learning_core.content.models.course import StaffCourseReference

    row = StaffCoursePublish.model_validate(body()).steps[0].content.model_dump()
    missing = deepcopy(row)
    del missing[field]
    with pytest.raises(ValidationError):
        StaffCourseReference.model_validate(missing)
    null = deepcopy(row)
    null[field] = None
    with pytest.raises(ValidationError):
        StaffCourseReference.model_validate(null)


@pytest.mark.parametrize("value", [True, "1", 0, -1, 2**31, 1.0])
def test_versions_never_coerce(value: object) -> None:
    payload = body()
    payload["version"] = value
    with pytest.raises(ValidationError):
        StaffCoursePublish.model_validate(payload)


def test_aggregate_http_text_bound_counts_codepoints_without_trimming() -> None:
    original = StaffCoursePublish.model_validate(body())
    step = original.steps[0]
    values = [
        step.model_copy(
            update={
                "step_id": f"{index:08x}-0000-0000-0000-000000000000",
                "order": index,
                "description": "😀" * 15000,
                "step_type": ("lesson"),
                "completion_mode": "manual",
            }
        )
        for index in range(63)
    ]
    payload = original.model_dump()
    payload["steps"] = [value.model_dump() for value in values]
    assert StaffCoursePublish.model_validate(payload).steps[0].description == "😀" * 15000
    assert MAX_COURSE_WIRE_TEXT == 1_000_000
    payload["steps"] = [value.model_dump() for value in (*values, *values)]
    with pytest.raises(ValidationError, match="aggregate HTTP bound"):
        StaffCoursePublish.model_validate(payload)


def test_preview_and_receipt_responses_are_closed_and_exact() -> None:
    result = body()
    result.update(
        {
            "digest": course().digest,
            "withdrawn_at": None,
            "dependencies_available": True,
        }
    )
    assert StaffCoursePreview.model_validate(result).digest == course().digest
    result["company_id"] = 1
    with pytest.raises(ValidationError):
        StaffCoursePreview.model_validate(result)
    receipt = {
        "operation_id": OPERATION_ID,
        "actor_id": "9223372036854775807",
        "release_id": str(course().release_id),
        "course_id": str(course().course_id),
        "version": 1,
        "action": "publish",
        "digest": course().digest,
        "created_at": "2026-01-01T00:00:00Z",
    }
    assert StaffCourseReceipt.model_validate(receipt).actor_id == "9223372036854775807"
    for value in (1, True, "01", "9223372036854775808"):
        with pytest.raises(ValidationError):
            StaffCourseReceipt.model_validate({**receipt, "actor_id": value})


def test_exact_aggregate_boundary_matches_frontend_codepoint_semantics() -> None:
    original = StaffCoursePublish.model_validate(body())
    step = original.steps[0]
    remaining = MAX_COURSE_WIRE_TEXT - 1 - 63 * 7
    rows = []
    for index in range(63):
        size = min(remaining, 16000)
        rows.append(
            step.model_copy(
                update={
                    "step_id": f"{index:08x}-0000-0000-0000-000000000000",
                    "order": index,
                    "name": "N",
                    "completion_mode": "manual",
                    "step_type": ("lesson"),
                    "description": "😀" * size,
                }
            ).model_dump()
        )
        remaining -= size
    assert remaining == 0
    payload = original.model_dump()
    payload.update({"name": "X", "steps": rows})
    StaffCoursePublish.model_validate(payload)
    rows[-1]["description"] += "😀"
    with pytest.raises(ValidationError, match="aggregate HTTP bound"):
        StaffCoursePublish.model_validate(payload)


@pytest.mark.parametrize(
    "category", [None, True, 3, " " * 4, "\n", "\r\n", "\u0085", "a" * 65]
)
def test_course_category_rejects_invalid_wire_values(category: object) -> None:
    invalid_input_2 = {**body(), "category": category}
    with pytest.raises(ValidationError):
        StaffCoursePublish.model_validate(invalid_input_2)


def test_course_category_is_saved_in_drafts_and_closed_publication_contracts() -> None:
    from learning_core.content.models.authoring import StaffCourseDraft

    payload = {**body(), "category": "security"}
    assert StaffCoursePublish.model_validate(payload).category == "security"
    assert "category" not in StaffCoursePublish.model_validate(body()).model_dump(
        mode="json"
    )
    draft = StaffCourseDraft.model_validate(
        {
            "kind": "course",
            "source_release_id": None,
            "course_id": payload["course_id"],
            "version": "1",
            "name": payload["name"],
            "steps": payload["steps"],
            "category": "security",
        }
    )
    assert draft.model_dump(mode="json")["category"] == "security"


def test_category_array_is_strict_and_preserved_by_publication_authority() -> None:
    publication = StaffCoursePublish.model_validate(
        {**body(), "categories": ["security", "payments"]}
    )
    assert publication.to_data().categories == ("security", "payments")
    assert publication.model_dump(mode="json")["categories"] == ["security", "payments"]


@pytest.mark.parametrize(
    "categories", [None, "security", [1], [""], ["security", "security"], ["x" * 65]]
)
def test_category_array_rejects_malformed_duplicate_or_unbounded_values(
    categories: object,
) -> None:
    invalid_input_3 = {**body(), "categories": categories}
    with pytest.raises(ValidationError):
        StaffCoursePublish.model_validate(invalid_input_3)
