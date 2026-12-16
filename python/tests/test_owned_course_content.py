"""Publication closure is exact without tenant or ORM authority."""

from dataclasses import fields, replace
from uuid import UUID

import pytest
from owned_content_fixtures import course, lesson, scenario

from learning_core.content.closure import (
    CourseContentMissing,
    CourseReleaseBundle,
    verify_course_content,
)
from learning_core.content.courses import CoursePublicationConflict
from learning_core.content.lessons import LessonPublicationConflict


def bundle() -> CourseReleaseBundle:
    return CourseReleaseBundle(course(), (lesson(),), (scenario(),))


def test_bundle_verifies_all_content_without_company_or_customer_authority() -> None:
    value = bundle()
    value.verify()
    assert {field.name for field in fields(value)} == {
        "course",
        "lessons",
        "scenarios",
        "templates",
    }
    assert value.lessons[0].release_id == value.course.steps[0].content.release_id
    assert value.scenarios[0].version_id == value.course.steps[1].content.release_id


@pytest.mark.parametrize("kind", ["lesson", "scenario"])
def test_incomplete_bundle_is_refused(kind: str) -> None:
    value = bundle()
    if kind == "lesson":
        with pytest.raises(CourseContentMissing):
            replace(value, lessons=())
    else:
        with pytest.raises(CourseContentMissing):
            replace(value, scenarios=())


@pytest.mark.parametrize("kind", ["lesson", "scenario"])
def test_bundle_refuses_duplicate_payloads_even_when_identical(kind: str) -> None:
    value = bundle()
    if kind == "lesson":
        with pytest.raises(CoursePublicationConflict, match="Duplicate"):
            replace(value, lessons=(*value.lessons, *value.lessons))
    else:
        with pytest.raises(CoursePublicationConflict, match="Duplicate"):
            replace(value, scenarios=(*value.scenarios, *value.scenarios))


@pytest.mark.parametrize("kind", ["lesson", "scenario"])
def test_closed_bundle_does_not_accidentally_distribute_unreferenced_content(
    kind: str,
) -> None:
    value = bundle()
    if kind == "lesson":
        extra_lesson = replace(lesson(), release_id=UUID(int=888))
        with pytest.raises(CoursePublicationConflict, match="unreferenced"):
            replace(value, lessons=(*value.lessons, extra_lesson))
    else:
        extra_scenario = replace(scenario(), version_id=UUID(int=888))
        with pytest.raises(CoursePublicationConflict, match="unreferenced"):
            replace(value, scenarios=(*value.scenarios, extra_scenario))


def test_extra_available_publications_do_not_join_plan() -> None:
    value = bundle()
    references = verify_course_content(
        value.course,
        (*value.lessons, replace(lesson(), release_id=UUID(int=888))),
        value.scenarios,
    )
    assert references.lessons == (value.course.steps[0].content,)
    assert references.scenarios == (value.course.steps[1].content,)


def test_multiple_versions_remain_separate_and_resolve_in_authored_order() -> None:
    value = bundle()
    second = replace(lesson(), release_id=UUID(int=888), version=2)
    step = replace(
        value.course.steps[0],
        step_id=UUID(int=889),
        order=30,
        content=replace(
            value.course.steps[0].content,
            release_id=second.release_id,
            version=2,
            digest=second.digest,
        ),
    )
    value = replace(
        value,
        course=replace(value.course, steps=(*value.course.steps, step)),
        lessons=(second, *value.lessons),
    )
    value.verify()
    references = verify_course_content(value.course, value.lessons, value.scenarios)
    assert tuple(ref.release_id for ref in references.lessons) == (
        lesson().release_id,
        second.release_id,
    )


def test_repeated_step_dependency_needs_only_one_payload() -> None:
    value = bundle()
    step = replace(value.course.steps[0], step_id=UUID(int=999), order=20)
    replace(
        value, course=replace(value.course, steps=(*value.course.steps, step))
    ).verify()


def test_changed_lesson_and_mutable_scenario_payload_are_rechecked() -> None:
    value = bundle()
    object.__setattr__(value.lessons[0], "summary", "changed")
    with pytest.raises(LessonPublicationConflict):
        value.verify()
    value = bundle()
    value.scenarios[0].tree_spec["start_node"] = "missing"
    with pytest.raises(ValueError):
        value.verify()


def test_pinned_digest_refuses_valid_rehashed_replacement_payload() -> None:
    value = bundle()
    invalid_input_1 = (replace(value.lessons[0], title="Updated title"),)
    with pytest.raises(CoursePublicationConflict, match="pinned"):
        replace(value, lessons=invalid_input_1)
    invalid_input_2 = (replace(value.scenarios[0], title="Updated title"),)
    with pytest.raises(CoursePublicationConflict, match="pinned"):
        replace(value, scenarios=invalid_input_2)


def test_bundle_supports_one_dependency_kind_without_inventing_other_payloads() -> None:
    value = bundle()
    replace(
        value,
        course=replace(value.course, steps=(value.course.steps[0],)),
        scenarios=(),
    ).verify()
    replace(
        value, course=replace(value.course, steps=(value.course.steps[1],)), lessons=()
    ).verify()


def test_bundle_rechecks_tuple_shape_after_construction() -> None:
    value = bundle()
    object.__setattr__(value, "lessons", list(value.lessons))
    with pytest.raises(ValueError, match="bounded immutable tuples"):
        value.verify()
