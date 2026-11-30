"""Immutable course relationship snapshots, independent of either ORM registry.

This is publication data, never a grant, enrollment or permission to run a course.
Simulation steps bind exact versioned template releases, never mutable template keys.
"""

import re
from collections.abc import Sequence
from dataclasses import dataclass, field, replace
from datetime import UTC, datetime
from uuid import UUID

from learning_core.content.hashing import content_hash, require_timestamp
from learning_core.enums import CourseStepType

COURSE_RELEASE_FORMAT = "course-release-v1"
MAX_COURSE_STEPS = 1000
MAX_COURSE_STEP_DESCRIPTION = 16000
_DIGEST = re.compile(r"[0-9a-f]{64}")


class CourseAccessDenied(PermissionError):
    """The current actor cannot access this course or its training history."""


class CoursePublicationConflict(ValueError):
    """A retained course identity or complete immutable snapshot disagrees."""


def require_assessment_sequence(kinds: Sequence[str], required: Sequence[bool]) -> None:
    "New paired assessments bracket required learning; retained courses stay readable."
    if "baseline_test" not in kinds:
        return
    if (
        kinds.count("baseline_test") != 1
        or kinds.count("final_test") != 1
        or kinds[0] != "baseline_test"
        or kinds[-1] != "final_test"
        or any(kind not in {"lesson", "practice_scenario"} for kind in kinds[1:-1])
        or not required[0]
        or not required[-1]
    ):
        raise CoursePublicationConflict(
            "A baseline course requires one required baseline scenario first, "
            "lessons or practice scenarios in between, and one required "
            "final-test scenario last"
        )


def _require_category(value: str) -> None:
    if type(value) is not str or len(value) > 64 or (value and not value.strip()):
        raise ValueError("Course category exceeds its publication bounds")


def require_course_timestamp(value: datetime) -> None:
    if not isinstance(value, datetime):
        raise ValueError("An explicit course timestamp is required")
    require_timestamp(value)


@dataclass(frozen=True, slots=True)
class CourseContentReference:
    """Exact logical identity, release identity, version and digest of one dependency."""

    content_id: UUID
    release_id: UUID
    version: int
    digest: str

    def __post_init__(self) -> None:
        self.verify()

    def verify(self) -> None:
        if not isinstance(self.content_id, UUID) or not isinstance(self.release_id, UUID):
            raise ValueError("Explicit dependency UUIDs are required")
        if type(self.version) is not int or not 1 <= self.version <= 2**31 - 1:
            raise ValueError(
                "An exact positive signed-32-bit dependency version is required"
            )
        if type(self.digest) is not str or _DIGEST.fullmatch(self.digest) is None:
            raise ValueError(
                "A canonical lowercase SHA-256 dependency digest is required"
            )

    def hash_fields(self) -> list[str | int]:
        self.verify()
        return [self.content_id.hex, self.release_id.hex, self.version, self.digest]


@dataclass(frozen=True, slots=True)
class CourseStepSnapshot:
    step_id: UUID
    order: int
    step_type: CourseStepType
    required: bool
    completion_mode: str
    name: str
    description: str
    content: CourseContentReference

    def __post_init__(self) -> None:
        self.verify()

    def verify(self) -> None:
        if not isinstance(self.step_id, UUID):
            raise ValueError("An explicit course step UUID is required")
        if type(self.order) is not int or not 0 <= self.order <= 32767:
            raise ValueError("An exact nonnegative signed-16-bit step order is required")
        if type(self.required) is not bool:
            raise ValueError("An explicit required-step boolean is required")
        if not isinstance(self.step_type, CourseStepType) or self.step_type not in (
            CourseStepType.LESSON,
            CourseStepType.BASELINE_TEST,
            CourseStepType.PRACTICE,
            CourseStepType.FINAL_TEST,
            CourseStepType.BASELINE,
            CourseStepType.POST,
        ):
            raise ValueError(
                "Course publication requires an exact versioned content step"
            )
        for value, maximum, required in (
            (self.completion_mode, 16, True),
            (self.name, 200, True),
            (self.description, MAX_COURSE_STEP_DESCRIPTION, False),
        ):
            if (
                type(value) is not str
                or len(value) > maximum
                or (required and not value.strip())
            ):
                raise ValueError("Course step text exceeds its publication bounds")
        if not isinstance(self.content, CourseContentReference):
            raise ValueError("An explicit immutable course content reference is required")
        self.content.verify()

    @property
    def content_kind(self) -> str:
        if self.step_type in (CourseStepType.BASELINE, CourseStepType.POST):
            return "template"
        if self.step_type in (CourseStepType.BASELINE_TEST, CourseStepType.PRACTICE):
            return "final_test"
        return self.step_type.value

    def hash_fields(self) -> list[object]:
        self.verify()
        return [
            self.step_id.hex,
            self.order,
            self.step_type.value,
            self.required,
            self.completion_mode,
            self.name,
            self.description,
            self.content.hash_fields(),
        ]


@dataclass(frozen=True, slots=True)
class CourseReleaseData:
    release_id: UUID
    course_id: UUID
    version: int
    name: str
    published_at: datetime
    steps: tuple[CourseStepSnapshot, ...]
    category: str = ""
    categories: tuple[str, ...] = ()
    description: str = ""
    baseline_scenario: CourseStepSnapshot | None = None
    final_scenario: CourseStepSnapshot | None = None
    digest: str = field(init=False)

    def __post_init__(self) -> None:
        self._validate()
        object.__setattr__(self, "published_at", self.published_at.astimezone(UTC))
        object.__setattr__(self, "digest", self._digest())

    def _validate(self) -> None:
        if not isinstance(self.release_id, UUID) or not isinstance(self.course_id, UUID):
            raise ValueError("Explicit course and release UUIDs are required")
        if type(self.version) is not int or not 1 <= self.version <= 2**31 - 1:
            raise ValueError("An exact positive signed-32-bit course version is required")
        if type(self.name) is not str or not self.name.strip() or len(self.name) > 200:
            raise ValueError("Course name exceeds its publication bounds")
        _require_category(self.category)
        self._validate_categories()
        self._validate_description()
        require_course_timestamp(self.published_at)
        if type(self.steps) is not tuple or not 1 <= len(self.steps) <= MAX_COURSE_STEPS:
            raise ValueError("A nonempty bounded immutable course step tuple is required")
        self._validate_assessment_fields()
        previous = -1
        identities: set[UUID] = set()
        references: dict[tuple[str, UUID], CourseContentReference] = {}
        versions: dict[tuple[str, UUID, int], CourseContentReference] = {}
        for step in self.execution_steps:
            step.verify()
            if step.step_id in identities or step.order <= previous:
                raise CoursePublicationConflict(
                    "Course step identities and ascending orders must be unique"
                )
            identities.add(step.step_id)
            previous = step.order
            key = (step.content_kind, step.content.release_id)
            version_key = (
                step.content_kind,
                step.content.content_id,
                step.content.version,
            )
            for existing in (references.get(key), versions.get(version_key)):
                if existing is not None and existing != step.content:
                    raise CoursePublicationConflict(
                        "A course dependency has conflicting immutable identities"
                    )
            references[key] = step.content
            versions[version_key] = step.content
        require_assessment_sequence(
            [step.step_type.value for step in self.steps],
            [step.required for step in self.steps],
        )

    def _validate_description(self) -> None:
        if type(self.description) is not str or len(self.description) > 16000:
            raise ValueError("Course description exceeds its publication bounds")

    def _validate_categories(self) -> None:
        if type(self.categories) is not tuple or len(self.categories) > 100:
            raise ValueError("Course categories require a bounded immutable tuple")
        for category in self.categories:
            _require_category(category)
            if not category:
                raise ValueError("Course categories cannot contain empty values")
        if len(set(self.categories)) != len(self.categories):
            raise ValueError("Course categories must be unique")

    def _validate_assessment_fields(self) -> None:
        if any(not isinstance(step, CourseStepSnapshot) for step in self.steps):
            raise ValueError("Explicit immutable course step snapshots are required")
        orders = [step.order for step in self.steps]
        if orders != sorted(set(orders)):
            raise CoursePublicationConflict(
                "Learning step orders must be unique and ascending"
            )
        for assessment, kind in (
            (self.baseline_scenario, CourseStepType.BASELINE_TEST),
            (self.final_scenario, CourseStepType.FINAL_TEST),
        ):
            if assessment is not None:
                if not isinstance(assessment, CourseStepSnapshot):
                    raise ValueError(
                        "Explicit immutable assessment snapshots are required"
                    )
                assessment.verify()
                if assessment.step_type != kind or assessment.required:
                    raise CoursePublicationConflict(
                        "Separate assessments must be optional scenarios"
                    )
        if (
            self.baseline_scenario is not None or self.final_scenario is not None
        ) and any(
            step.step_type not in (CourseStepType.LESSON, CourseStepType.PRACTICE)
            for step in self.steps
        ):
            raise CoursePublicationConflict(
                "Assessment fields cannot also appear in learning steps"
            )

    @property
    def learning_steps(self) -> tuple[CourseStepSnapshot, ...]:
        return tuple(
            step
            for step in self.steps
            if step.step_type
            not in (CourseStepType.BASELINE_TEST, CourseStepType.FINAL_TEST)
        )

    @property
    def baseline_assessment(self) -> CourseStepSnapshot | None:
        return self.baseline_scenario or next(
            (
                step
                for step in self.steps
                if step.step_type == CourseStepType.BASELINE_TEST
            ),
            None,
        )

    @property
    def final_assessment(self) -> CourseStepSnapshot | None:
        return self.final_scenario or next(
            (step for step in self.steps if step.step_type == CourseStepType.FINAL_TEST),
            None,
        )

    @property
    def execution_steps(self) -> tuple[CourseStepSnapshot, ...]:
        if self.baseline_scenario is None and self.final_scenario is None:
            return self.steps
        ordered = (
            *((self.baseline_scenario,) if self.baseline_scenario is not None else ()),
            *self.steps,
            *((self.final_scenario,) if self.final_scenario is not None else ()),
        )
        return tuple(replace(step, order=index) for index, step in enumerate(ordered))

    def _digest(self) -> str:
        return content_hash(
            [
                COURSE_RELEASE_FORMAT,
                self.release_id.hex,
                self.course_id.hex,
                self.version,
                self.name,
                self.published_at.isoformat(),
                [step.hash_fields() for step in self.steps],
            ]
            + ([self.category] if self.category else [])
            + ([{"categories": list(self.categories)}] if self.categories else [])
            + ([{"description": self.description}] if self.description else [])
            + (
                [
                    {
                        "baseline_scenario": (
                            self.baseline_scenario.hash_fields()
                            if self.baseline_scenario
                            else None
                        ),
                        "final_scenario": (
                            self.final_scenario.hash_fields()
                            if self.final_scenario
                            else None
                        ),
                    }
                ]
                if self.baseline_scenario is not None or self.final_scenario is not None
                else []
            )
        )

    def verify(self) -> None:
        self._validate()
        if self._digest() != self.digest:
            raise CoursePublicationConflict("Course release changed after construction")
