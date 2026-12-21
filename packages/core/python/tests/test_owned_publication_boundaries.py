"""Malformed publication values fail before hashes or dependency use."""

from dataclasses import replace
from datetime import UTC, datetime
from uuid import UUID

import pytest
from owned_content_fixtures import course, lesson, scenario
from owned_runtime_boundary import invoke_untyped
from owned_template_fixtures import template
from sqlalchemy.orm import DeclarativeBase, Session

from learning_core.content.categories import validate_content_categories
from learning_core.content.closure import CourseReleaseBundle
from learning_core.content.scenarios import (
    publication_timestamp,
    validate_scenario_definition,
)
from learning_core.models.defaults import Course, Lesson
from learning_core.models.publications import ContentPublicationFields
from learning_core.repositories.courses import CourseRepository
from learning_core.repositories.lessons import LessonRepository


@pytest.mark.parametrize(
    "values",
    [
        [],
        ("same", "same"),
        ("",),
        (" ",),
        ("x" * 65,),
        tuple(str(i) for i in range(101)),
    ],
)
def test_invalid_categories(values: object) -> None:
    with pytest.raises(ValueError):
        invoke_untyped(validate_content_categories, values)


@pytest.mark.parametrize(
    "field,value",
    [
        ("content_id", None),
        ("release_id", "id"),
        ("version", True),
        ("version", 0),
        ("digest", "A" * 64),
        ("digest", "bad"),
    ],
)
def test_reference_boundaries(field: str, value: object) -> None:
    invalid_input_1 = course().steps[0].content
    with pytest.raises(ValueError):
        invoke_untyped(replace, invalid_input_1, **{field: value})


@pytest.mark.parametrize(
    "field,value",
    [
        ("step_id", "id"),
        ("order", True),
        ("order", -1),
        ("order", 32768),
        ("required", 1),
        ("step_type", "lesson"),
        ("completion_mode", ""),
        ("name", ""),
        ("description", "x" * 16001),
        ("content", None),
    ],
)
def test_step_boundaries(field: str, value: object) -> None:
    invalid_input_2 = course().steps[0]
    with pytest.raises(ValueError):
        invoke_untyped(replace, invalid_input_2, **{field: value})


@pytest.mark.parametrize(
    "field,value",
    [
        ("release_id", "id"),
        ("course_id", None),
        ("version", True),
        ("version", 0),
        ("name", ""),
        ("category", " "),
        ("category", "x" * 65),
        ("categories", []),
        ("categories", ("",)),
        ("categories", ("a", "a")),
        ("categories", tuple(str(i) for i in range(101))),
        ("description", "x" * 16001),
        ("published_at", None),
        ("steps", []),
        ("steps", ()),
        ("steps", (None,)),
        ("baseline_scenario", "bad"),
    ],
)
def test_course_boundaries(field: str, value: object) -> None:
    with pytest.raises(ValueError):
        invoke_untyped(replace, course(), **{field: value})


def test_course_conflicting_references_and_tampering() -> None:
    value = course()
    step = value.steps[0]
    conflict = replace(
        step,
        step_id=UUID(int=700),
        order=1,
        content=replace(step.content, digest="b" * 64),
    )
    with pytest.raises(ValueError):
        replace(value, steps=(step, conflict))
    invalid_input_3 = (step, replace(step, order=1))
    with pytest.raises(ValueError):
        replace(value, steps=invalid_input_3)
    with pytest.raises(ValueError):
        replace(value, baseline_scenario=replace(value.steps[-1], order=0, required=True))
    object.__setattr__(value, "digest", "b" * 64)
    with pytest.raises(ValueError):
        value.verify()


@pytest.mark.parametrize(
    "field,value",
    [
        ("course", None),
        ("lessons", (None,)),
        ("scenarios", (None,)),
        ("templates", (None,)),
    ],
)
def test_bundle_type_boundaries(field: str, value: object) -> None:
    invalid_input_4 = CourseReleaseBundle(course(), (lesson(),), (scenario(),))
    with pytest.raises(ValueError):
        invoke_untyped(
            replace,
            invalid_input_4,
            **{field: value},
        )


def test_duplicate_template_release_is_rejected() -> None:
    value = template()
    invalid_input_5 = course()
    invalid_input_6 = (lesson(),)
    invalid_input_7 = (scenario(),)
    with pytest.raises(ValueError):
        CourseReleaseBundle(
            invalid_input_5, invalid_input_6, invalid_input_7, (value, value)
        )


@pytest.mark.parametrize(
    "field,value",
    [
        ("version", 0),
        ("difficulty", -1),
        ("slug", ""),
        ("title", ""),
        ("description", "x" * 16001),
    ],
)
def test_scenario_boundaries(field: str, value: object) -> None:
    with pytest.raises(ValueError):
        invoke_untyped(replace, scenario(), **{field: value})


def test_scenario_structure_and_timestamp_normalization() -> None:
    with pytest.raises(ValueError):
        validate_scenario_definition({})
    value = scenario()
    object.__setattr__(value, "description", "x" * 16001)
    with pytest.raises(ValueError):
        value.verify()
    value = scenario()
    object.__setattr__(value, "digest", "b" * 64)
    with pytest.raises(ValueError):
        value.verify()
    assert (
        publication_timestamp(datetime(2026, 1, 1, tzinfo=UTC))
        == "2026-01-01T00:00:00+00:00"
    )
    assert publication_timestamp(
        datetime(2026, 1, 1, microsecond=12000, tzinfo=UTC)
    ).endswith(".012+00:00")


def test_publication_fields_do_not_own_native_identity() -> None:
    class Base(DeclarativeBase):
        pass

    class Publication(Base, ContentPublicationFields):
        __tablename__ = "test_publication_fields"

    assert set(Publication.__table__.c.keys()) == {
        "release_id",
        "kind",
        "logical_id",
        "version",
        "digest",
        "snapshot",
        "published_at",
        "withdrawn_at",
    }
    with Session() as session:
        assert CourseRepository(Course, session).now().tzinfo is UTC
        assert LessonRepository(Lesson, session).now().tzinfo is UTC
