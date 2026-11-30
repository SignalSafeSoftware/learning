"""Verify the immutable content closure of a course before publication.

A content bundle contains no tenant, user or grant authority. Native Course, CourseStep,
enrollment, attempt and progress records cannot be replaced by these publication values.
"""

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from learning_core.content.courses import (
    MAX_COURSE_STEPS,
    CourseContentReference,
    CoursePublicationConflict,
    CourseReleaseData,
)
from learning_core.content.lessons import LessonReleaseData
from learning_core.content.rubric import require_paired_scenario_rubric
from learning_core.content.scenarios import ScenarioReleaseData
from learning_core.content.template_closure import verify_course_template_closure
from learning_core.content.templates import TemplateReleaseData


class CourseContentMissing(ValueError):
    """The supplied content set does not contain an exact pinned dependency."""


@dataclass(frozen=True, slots=True)
class CourseDependencyReferences:
    lessons: tuple[CourseContentReference, ...]
    scenarios: tuple[CourseContentReference, ...]
    templates: tuple[CourseContentReference, ...] = ()


def verify_course_content(
    course: CourseReleaseData,
    lessons: tuple[LessonReleaseData, ...],
    scenarios: tuple[ScenarioReleaseData, ...],
    templates: tuple[TemplateReleaseData, ...] = (),
) -> CourseDependencyReferences:
    "Resolve exact dependencies in first-step order without granting access."
    course.verify()
    lesson_index: dict[UUID, tuple[UUID, int, str, datetime]] = {}
    scenario_index: dict[UUID, tuple[UUID, int, str, datetime]] = {}
    for item in lessons:
        item.verify()
        if item.release_id in lesson_index:
            raise CoursePublicationConflict("Duplicate lesson release in course content")
        lesson_index[item.release_id] = (
            item.lesson_id,
            item.version,
            item.digest,
            item.published_at,
        )
    for scenario in scenarios:
        scenario.verify()
        if scenario.version_id in scenario_index:
            raise CoursePublicationConflict(
                "Duplicate scenario release in course content"
            )
        scenario_index[scenario.version_id] = (
            scenario.scenario_id,
            scenario.version,
            scenario.digest,
            scenario.published_at,
        )
    template_index = _template_index(templates)
    template_refs: dict[UUID, CourseContentReference] = {}
    lesson_refs: dict[UUID, CourseContentReference] = {}
    scenario_refs: dict[UUID, CourseContentReference] = {}
    indexes = {
        "lesson": lesson_index,
        "final_test": scenario_index,
        "template": template_index,
    }
    targets = {
        "lesson": lesson_refs,
        "final_test": scenario_refs,
        "template": template_refs,
    }
    for step in course.execution_steps:
        reference = step.content
        index = indexes[step.content_kind]
        target = targets[step.content_kind]
        found = index.get(reference.release_id)
        if found is None:
            raise CourseContentMissing("An exact course dependency is missing")
        content_id, version, digest, published_at = found
        if (content_id, version, digest) != (
            reference.content_id,
            reference.version,
            reference.digest,
        ):
            raise CoursePublicationConflict(
                "Available content disagrees with the pinned course dependency"
            )
        if published_at > course.published_at:
            raise CoursePublicationConflict(
                "A course cannot reference content published after its publication"
            )
        target[reference.release_id] = reference
    require_paired_scenario_rubric(course, scenarios)
    return CourseDependencyReferences(
        tuple(lesson_refs.values()),
        tuple(scenario_refs.values()),
        tuple(template_refs.values()),
    )


@dataclass(frozen=True, slots=True)
class CourseReleaseBundle:
    "Complete exact publication closure without inferred dependencies."

    course: CourseReleaseData
    lessons: tuple[LessonReleaseData, ...]
    scenarios: tuple[ScenarioReleaseData, ...]
    templates: tuple[TemplateReleaseData, ...] = ()

    def __post_init__(self) -> None:
        self.verify()

    def verify(self) -> None:
        if not isinstance(self.course, CourseReleaseData):
            raise ValueError("An explicit immutable course release is required")
        for items in (self.lessons, self.scenarios, self.templates):
            if type(items) is not tuple or len(items) > MAX_COURSE_STEPS:
                raise ValueError(
                    "Course bundle content requires bounded immutable tuples"
                )
        if any(not isinstance(item, LessonReleaseData) for item in self.lessons) or any(
            not isinstance(item, ScenarioReleaseData) for item in self.scenarios
        ):
            raise ValueError("Explicit immutable course dependency payloads are required")
        if any(not isinstance(item, TemplateReleaseData) for item in self.templates):
            raise ValueError(
                "Explicit immutable template dependency payloads are required"
            )
        references = verify_course_content(
            self.course, self.lessons, self.scenarios, self.templates
        )
        verify_course_template_closure(
            self.templates, references.templates, self.course.published_at
        )
        if {item.release_id for item in self.lessons} != {
            ref.release_id for ref in references.lessons
        } or {item.version_id for item in self.scenarios} != {
            ref.release_id for ref in references.scenarios
        }:
            raise CoursePublicationConflict(
                "A course bundle cannot include unreferenced content"
            )


def _template_index(
    templates: tuple[TemplateReleaseData, ...],
) -> dict[UUID, tuple[UUID, int, str, datetime]]:
    template_index: dict[UUID, tuple[UUID, int, str, datetime]] = {}
    for template in templates:
        template.verify()
        if template.release_id in template_index:
            raise CoursePublicationConflict(
                "Duplicate template release in course content"
            )
        template_index[template.release_id] = (
            template.template_id,
            template.version,
            template.digest,
            template.published_at,
        )
    return template_index
