"""Closed persistence representation of course snapshots; not an HTTP contract.

No ORM imports, fallback values, inferred versions, local IDs, or legacy row migration.
Digest readback is required before a stored snapshot can be used by its future owner.
"""

from datetime import datetime
from uuid import UUID

from learning_core.content.courses import (
    COURSE_RELEASE_FORMAT,
    MAX_COURSE_STEPS,
    CourseContentReference,
    CoursePublicationConflict,
    CourseReleaseData,
    CourseStepSnapshot,
)
from learning_core.enums import CourseStepType


def course_snapshot_row(course: CourseReleaseData) -> dict[str, object]:
    course.verify()
    return {
        "format": COURSE_RELEASE_FORMAT,
        "release_id": str(course.release_id),
        "course_id": str(course.course_id),
        "version": course.version,
        "name": course.name,
        **({"category": course.category} if course.category else {}),
        **({"description": course.description} if course.description else {}),
        **({"categories": list(course.categories)} if course.categories else {}),
        "published_at": course.published_at.isoformat(),
        "digest": course.digest,
        "steps": [course_step_row(step) for step in course.steps],
        **(
            {"baseline_scenario": course_step_row(course.baseline_scenario)}
            if course.baseline_scenario is not None
            else {}
        ),
        **(
            {"final_scenario": course_step_row(course.final_scenario)}
            if course.final_scenario is not None
            else {}
        ),
    }


def course_step_row(step: CourseStepSnapshot) -> dict[str, object]:
    return {
        "step_id": str(step.step_id),
        "order": step.order,
        "step_type": step.step_type.value,
        "required": step.required,
        "completion_mode": step.completion_mode,
        "name": step.name,
        "description": step.description,
        "content": {
            "content_id": str(step.content.content_id),
            "release_id": str(step.content.release_id),
            "version": step.content.version,
            "digest": step.content.digest,
        },
    }


def _row(value: object, fields: set[str]) -> dict[str, object]:
    if not isinstance(value, dict) or set(value) != fields:
        raise ValueError("Stored course snapshot fields disagree with the closed format")
    return {key: value[key] for key in fields}


def _text(value: object) -> str:
    if type(value) is not str:
        raise ValueError("Stored course text must be explicit strings")
    return value


def _integer(value: object) -> int:
    if type(value) is not int:
        raise ValueError("Stored course numbers must be exact integers")
    return value


def _identity(value: object) -> UUID:
    text = _text(value)
    identity = UUID(text)
    if str(identity) != text:
        raise ValueError("Stored course UUIDs must be canonical strings")
    return identity


def _reference(value: object) -> CourseContentReference:
    row = _row(value, {"content_id", "release_id", "version", "digest"})
    return CourseContentReference(
        _identity(row["content_id"]),
        _identity(row["release_id"]),
        _integer(row["version"]),
        _text(row["digest"]),
    )


def _step(value: object) -> CourseStepSnapshot:
    row = _row(
        value,
        {
            "step_id",
            "order",
            "step_type",
            "required",
            "completion_mode",
            "name",
            "description",
            "content",
        },
    )
    required = row["required"]
    if type(required) is not bool:
        raise ValueError("Stored required-step policy must be an explicit boolean")
    return CourseStepSnapshot(
        _identity(row["step_id"]),
        _integer(row["order"]),
        CourseStepType(_text(row["step_type"])),
        required,
        _text(row["completion_mode"]),
        _text(row["name"]),
        _text(row["description"]),
        _reference(row["content"]),
    )


def stored_course_snapshot(value: object) -> CourseReleaseData:
    optional_fields = _stored_course_optional_fields(value)
    category_fields = optional_fields & {"category"}
    categories_fields = optional_fields & {"categories"}
    description_fields = optional_fields & {"description"}
    assessment_fields = optional_fields & {"baseline_scenario", "final_scenario"}
    row = _row(
        value,
        {
            "format",
            "release_id",
            "course_id",
            "version",
            "name",
            "published_at",
            "digest",
            "steps",
        }
        | category_fields
        | categories_fields
        | description_fields
        | assessment_fields,
    )
    if row["format"] != COURSE_RELEASE_FORMAT:
        raise ValueError("Unsupported stored course snapshot format")
    steps = row["steps"]
    if type(steps) is not list or not 1 <= len(steps) <= MAX_COURSE_STEPS:
        raise ValueError("Stored course steps require a nonempty bounded array")
    timestamp = _text(row["published_at"])
    course = CourseReleaseData(
        _identity(row["release_id"]),
        _identity(row["course_id"]),
        _integer(row["version"]),
        _text(row["name"]),
        datetime.fromisoformat(timestamp),
        tuple(_step(step) for step in steps),
        category=_text(row["category"]) if category_fields else "",
        categories=_categories(row["categories"]) if categories_fields else (),
        description=_text(row["description"]) if description_fields else "",
        baseline_scenario=(
            _step(row["baseline_scenario"])
            if "baseline_scenario" in assessment_fields
            else None
        ),
        final_scenario=(
            _step(row["final_scenario"])
            if "final_scenario" in assessment_fields
            else None
        ),
    )
    if course.published_at.isoformat() != timestamp:
        raise ValueError(
            "Stored course timestamps must use the canonical UTC representation"
        )
    if _text(row["digest"]) != course.digest:
        raise CoursePublicationConflict(
            "Stored course snapshot digest disagrees with its content"
        )
    return course


def course_assessment_fields(course: CourseReleaseData) -> dict[str, object]:
    """Expose retained and current publications through one separated HTTP projection."""
    baseline, final = course.baseline_assessment, course.final_assessment
    return {
        "steps": [course_step_row(step) for step in course.learning_steps],
        "baseline_scenario": course_step_row(baseline) if baseline is not None else None,
        "final_scenario": course_step_row(final) if final is not None else None,
    }


def _categories(value: object) -> tuple[str, ...]:
    if type(value) is not list:
        raise ValueError("Stored course categories require an array")
    return tuple(_text(category) for category in value)


def _stored_course_optional_fields(value: object) -> set[str]:
    if not isinstance(value, dict):
        return set()
    return {
        key
        for key in (
            "category",
            "categories",
            "description",
            "baseline_scenario",
            "final_scenario",
        )
        if key in value
    }
