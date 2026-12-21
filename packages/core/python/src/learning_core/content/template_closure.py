"""Closed exact template dependency graph for baseline/post course publications."""

from datetime import datetime
from uuid import UUID

from learning_core.content.courses import (
    CourseContentReference,
    CoursePublicationConflict,
)
from learning_core.content.template_json import TemplatePublicationConflict
from learning_core.content.templates import (
    TemplateReleaseData,
    require_template_content_budget,
    require_template_dependencies,
    template_dependencies,
)


def verify_course_template_closure(
    templates: tuple[TemplateReleaseData, ...],
    roots: tuple[CourseContentReference, ...],
    published_at: datetime,
) -> None:
    "Include only pinned roots and their verified transitive reply/group dependencies."
    try:
        require_template_dependencies(templates)
        require_template_content_budget(templates)
    except TemplatePublicationConflict as error:
        raise CoursePublicationConflict(str(error)) from error
    by_id = {item.release_id: item for item in templates}
    expected: set[UUID] = set()
    pending = [item.release_id for item in roots]
    while pending:
        identity = pending.pop()
        if identity in expected:
            continue
        item = by_id.get(identity)
        if item is None:
            raise CoursePublicationConflict("Exact course template closure is incomplete")
        expected.add(identity)
        if item.published_at > published_at:
            raise CoursePublicationConflict(
                "Course template dependency was published later"
            )
        pending.extend(reference.release_id for reference in template_dependencies(item))
    if expected != set(by_id):
        raise CoursePublicationConflict(
            "Course template closure contains unreferenced content"
        )
