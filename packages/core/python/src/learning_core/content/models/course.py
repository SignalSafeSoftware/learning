"""Portable course authority without mapped registries or inferred dependencies."""

from datetime import datetime
from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import AfterValidator, ConfigDict, Field, StrictStr, model_validator

from learning_core.common.text import NONBLANK_PATTERN
from learning_core.content.contracts.identities import WIRE_END, WireIntId
from learning_core.content.courses import (
    CourseContentReference,
    CourseReleaseData,
    CourseStepSnapshot,
)
from learning_core.content.models.common import ClosedModel, ContentDigest, WireUUID
from learning_core.content.models.lesson import StaffLessonTime
from learning_core.enums import CourseStepType

MAX_COURSE_WIRE_TEXT = 1_000_000

# Empty/missing categories preserve existing uncategorized releases and commands.
CourseCategory = Annotated[
    StrictStr, Field(max_length=64, pattern="^" + WIRE_END + "|" + NONBLANK_PATTERN)
]


def _unique_categories(values: list[str]) -> list[str]:
    if any(not value for value in values) or len(set(values)) != len(values):
        raise ValueError("Course categories must be nonempty and unique")
    return values


CourseCategories = Annotated[
    list[CourseCategory], Field(max_length=100), AfterValidator(_unique_categories)
]


class StaffCourseReference(ClosedModel):
    content_id: WireUUID
    release_id: WireUUID
    version: Annotated[int, Field(ge=1, le=2**31 - 1)]
    digest: ContentDigest


class StaffCourseStep(ClosedModel):
    step_id: WireUUID
    order: Annotated[int, Field(ge=0, le=32767)]
    step_type: Literal[
        "lesson",
        "baseline_test",
        "practice_scenario",
        "final_test",
        "baseline_sim",
        "post_sim",
    ]
    required: bool
    completion_mode: Annotated[
        StrictStr,
        Field(min_length=1, max_length=16, pattern=NONBLANK_PATTERN, examples=["manual"]),
    ]
    name: Annotated[
        StrictStr, Field(min_length=1, max_length=200, pattern=NONBLANK_PATTERN)
    ]
    description: Annotated[StrictStr, Field(max_length=16000)]
    content: StaffCourseReference


class StaffCourseContent(ClosedModel):
    description: Annotated[StrictStr, Field(max_length=16000)] = Field(
        default_factory=str, exclude_if=lambda value: value == ""
    )
    release_id: WireUUID
    course_id: WireUUID
    version: Annotated[int, Field(ge=1, le=2**31 - 1)]
    name: Annotated[
        StrictStr, Field(min_length=1, max_length=200, pattern=NONBLANK_PATTERN)
    ]
    category: CourseCategory = Field(
        default_factory=str, exclude_if=lambda value: value == ""
    )
    categories: CourseCategories = Field(
        default_factory=list, exclude_if=lambda value: not value
    )
    published_at: StaffLessonTime
    steps: Annotated[list[StaffCourseStep], Field(max_length=1000)]

    baseline_scenario: StaffCourseStep | None = None
    final_scenario: StaffCourseStep | None = None

    def to_data(self) -> CourseReleaseData:
        return CourseReleaseData(
            UUID(self.release_id),
            UUID(self.course_id),
            self.version,
            self.name,
            datetime.fromisoformat(self.published_at),
            tuple(course_step_data(step) for step in self.steps),
            category=self.category,
            categories=tuple(self.categories),
            description=self.description,
            baseline_scenario=(
                course_step_data(self.baseline_scenario)
                if self.baseline_scenario
                else None
            ),
            final_scenario=course_step_data(self.final_scenario)
            if self.final_scenario
            else None,
        )

    @model_validator(mode="after")
    def bounded_text(self) -> Self:
        if (
            len(self.name)
            + len(self.description)
            + len(self.category)
            + sum(len(category) for category in self.categories)
            + sum(
                len(step.name) + len(step.description) + len(step.completion_mode)
                for step in (
                    *self.steps,
                    *((self.baseline_scenario,) if self.baseline_scenario else ()),
                    *((self.final_scenario,) if self.final_scenario else ()),
                )
            )
            > MAX_COURSE_WIRE_TEXT
        ):
            raise ValueError("Course publication text exceeds the aggregate HTTP bound")
        return self


class StaffCoursePublish(StaffCourseContent):
    """Values for a new immutable publication."""

    steps: Annotated[list[StaffCourseStep], Field(min_length=1, max_length=1000)]

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "release_id": "123e4567-e89b-12d3-a456-426614174001",
                    "course_id": "123e4567-e89b-12d3-a456-426614174002",
                    "version": 1,
                    "name": "Verification skills",
                    "published_at": "2026-01-01T00:00:00Z",
                    "steps": [
                        {
                            "step_id": "123e4567-e89b-12d3-a456-426614174003",
                            "order": 0,
                            "step_type": "lesson",
                            "required": True,
                            "completion_mode": "manual",
                            "name": "Verification lesson",
                            "description": "",
                            "content": {
                                "content_id": "123e4567-e89b-12d3-a456-426614174004",
                                "release_id": "123e4567-e89b-12d3-a456-426614174005",
                                "version": 1,
                                "digest": "a" * 64,
                            },
                        }
                    ],
                }
            ]
        }
    )

    @model_validator(mode="after")
    def separate_optional_assessments(self) -> Self:
        if not self.steps:
            raise ValueError("A new course requires at least one learning step")
        if any(
            step.step_type not in {"lesson", "practice_scenario"} for step in self.steps
        ):
            raise ValueError("Learning steps contain only lessons and practice scenarios")
        identities = [step.step_id for step in self.steps]
        for assessment, kind in (
            (self.baseline_scenario, "baseline_test"),
            (self.final_scenario, "final_test"),
        ):
            if assessment is not None:
                if assessment.step_type != kind or assessment.required:
                    raise ValueError(
                        "Baseline and final scenario fields must be optional"
                    )
                identities.append(assessment.step_id)
        if len(set(identities)) != len(identities):
            raise ValueError("Course activity identities must be unique")
        return self


class StaffCoursePreview(StaffCourseContent):
    digest: ContentDigest
    withdrawn_at: StaffLessonTime | None
    dependencies_available: bool


class StaffCourseEntry(ClosedModel):
    description: Annotated[StrictStr, Field(max_length=16000)] = Field(
        default_factory=str, exclude_if=lambda value: value == ""
    )
    release_id: WireUUID
    course_id: WireUUID
    version: Annotated[int, Field(ge=1, le=2**31 - 1)]
    name: Annotated[
        StrictStr, Field(min_length=1, max_length=200, pattern=NONBLANK_PATTERN)
    ]
    category: CourseCategory = Field(
        default_factory=str, exclude_if=lambda value: value == ""
    )
    categories: CourseCategories = Field(
        default_factory=list, exclude_if=lambda value: not value
    )
    published_at: StaffLessonTime
    withdrawn_at: StaffLessonTime | None
    digest: ContentDigest
    step_count: Annotated[int, Field(ge=1, le=1000)]
    dependencies_available: bool


class StaffCourseReceipt(ClosedModel):
    operation_id: WireUUID
    actor_id: WireIntId
    release_id: WireUUID
    course_id: WireUUID
    version: Annotated[int, Field(ge=1, le=2**31 - 1)]
    action: Literal["publish", "withdraw"]
    digest: ContentDigest
    created_at: StaffLessonTime


class StaffCourseDependency(ClosedModel):
    step_type: Literal[
        "lesson",
        "baseline_test",
        "practice_scenario",
        "final_test",
        "baseline_sim",
        "post_sim",
    ]
    content: StaffCourseReference
    name: Annotated[StrictStr, Field(min_length=1, max_length=200)]
    categories: CourseCategories = Field(
        default_factory=list, exclude_if=lambda value: not value
    )
    published_at: StaffLessonTime
    withdrawn_at: StaffLessonTime | None


def course_step_data(step: StaffCourseStep) -> CourseStepSnapshot:
    return CourseStepSnapshot(
        UUID(step.step_id),
        step.order,
        CourseStepType(step.step_type),
        step.required,
        step.completion_mode,
        step.name,
        step.description,
        CourseContentReference(
            UUID(step.content.content_id),
            UUID(step.content.release_id),
            step.content.version,
            step.content.digest,
        ),
    )
