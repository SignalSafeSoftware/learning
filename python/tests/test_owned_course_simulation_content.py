"""Baseline/post steps require exact immutable templates and their complete closure."""

from dataclasses import replace
from datetime import timedelta
from uuid import UUID

import pytest
from owned_content_fixtures import NOW, course, lesson, scenario
from owned_template_fixtures import template

from learning_core.content.closure import (
    CourseContentMissing,
    CourseReleaseBundle,
    verify_course_content,
)
from learning_core.content.course_snapshots import (
    course_snapshot_row,
    stored_course_snapshot,
)
from learning_core.content.courses import (
    CourseContentReference,
    CoursePublicationConflict,
)
from learning_core.content.templates import TemplateReleaseReference
from learning_core.enums import CourseStepType


def simulation_bundle() -> CourseReleaseBundle:
    content = template()
    base = course()
    reference = CourseContentReference(
        content.template_id, content.release_id, content.version, content.digest
    )
    baseline = replace(
        base.steps[0],
        step_id=UUID(int=700),
        order=0,
        step_type=CourseStepType.BASELINE,
        content=reference,
    )
    read = replace(base.steps[0], order=1)
    post = replace(
        baseline, step_id=UUID(int=701), order=3, step_type=CourseStepType.POST
    )
    test = replace(base.steps[1], order=2)
    return CourseReleaseBundle(
        replace(base, steps=(baseline, read, test, post)),
        (lesson(),),
        (scenario(),),
        (content,),
    )


def test_legacy_simulation_snapshot_roundtrip_preserves_template() -> None:
    bundle = simulation_bundle()
    assert (
        stored_course_snapshot(course_snapshot_row(bundle.course)).digest
        == bundle.course.digest
    )
    refs = verify_course_content(
        bundle.course, bundle.lessons, bundle.scenarios, bundle.templates
    )
    assert refs.templates == (bundle.course.steps[0].content,)
    for index in (0, 3):
        assert bundle.course.steps[index].content == refs.templates[0]
        assert refs.templates[0].release_id == bundle.templates[0].release_id


def test_missing_changed_and_extra_course_templates_are_rejected() -> None:
    bundle = simulation_bundle()
    with pytest.raises(CourseContentMissing):
        replace(bundle, templates=())
    invalid_input_1 = (replace(bundle.templates[0], name="Changed"),)
    with pytest.raises(CoursePublicationConflict):
        replace(bundle, templates=invalid_input_1)
    invalid_input_2 = (
        *bundle.templates,
        replace(template(), release_id=UUID(int=800), template_id=UUID(int=801)),
    )
    with pytest.raises(CoursePublicationConflict, match="unreferenced"):
        replace(
            bundle,
            templates=invalid_input_2,
        )


def test_course_template_dependency_closure_is_exact_and_temporally_valid() -> None:
    bundle = simulation_bundle()
    leaf = replace(template(), release_id=UUID(int=810), template_id=UUID(int=811))
    reference = TemplateReleaseReference(
        leaf.release_id, leaf.template_id, leaf.version, leaf.digest
    )
    root = replace(bundle.templates[0], reply_to=reference, thread_id="retained")
    steps = tuple(
        (
            replace(
                step,
                content=CourseContentReference(
                    root.template_id, root.release_id, root.version, root.digest
                ),
            )
            if step.step_type in (CourseStepType.BASELINE, CourseStepType.POST)
            else step
        )
        for step in bundle.course.steps
    )
    updated = replace(bundle.course, steps=steps)
    verified = CourseReleaseBundle(
        updated, bundle.lessons, bundle.scenarios, (root, leaf)
    )
    verified.verify()
    with pytest.raises(CoursePublicationConflict):
        replace(verified, templates=(root,))
    invalid_input_3 = replace(updated, published_at=NOW - timedelta(seconds=1))
    with pytest.raises(CoursePublicationConflict):
        replace(verified, course=invalid_input_3)
