"""Immutable scenario publications independent of realm ownership."""

from copy import deepcopy
from dataclasses import dataclass, field
from datetime import UTC, datetime
from uuid import UUID

from sqlphilosophy.types import JSONObject
from tree_spec import TreeSpecError, lint_tree_spec
from tree_spec.builder import TreeSpecBuilder

from learning_core.content.categories import validate_content_categories
from learning_core.content.contracts.scenario_simulator import scenario_simulators
from learning_core.content.hashing import content_hash, require_timestamp


class ScenarioPublicationConflict(ValueError):
    """An immutable scenario publication identity or payload disagrees."""


class ScenarioAccessDenied(PermissionError):
    """The current actor cannot access the requested scenario or history."""


def validate_scenario_definition(tree_spec: JSONObject) -> None:

    scenario_simulators(tree_spec)
    content_hash(tree_spec)
    try:
        builder = TreeSpecBuilder.from_raw(tree_spec)
    except TreeSpecError as error:
        raise ValueError("Published scenario TreeSpec is invalid") from error
    if any(issue.level == "error" for issue in lint_tree_spec(builder)):
        raise ValueError("Published scenario release must pass TreeSpec lint")


@dataclass(frozen=True, slots=True)
class ScenarioReleaseData:
    version_id: UUID
    scenario_id: UUID
    slug: str
    title: str
    category: str
    difficulty: int
    version: int
    tree_spec: JSONObject = field(repr=False)
    published_at: datetime
    categories: tuple[str, ...] = ()
    description: str = ""
    digest: str = field(init=False)

    def __post_init__(self) -> None:
        validate_content_categories(self.categories)
        if type(self.description) is not str or len(self.description) > 16000:
            raise ValueError("Scenario description exceeds its publication bounds")
        if (
            type(self.version) is not int
            or self.version < 1
            or type(self.difficulty) is not int
            or not 0 <= self.difficulty <= 32767
        ):
            raise ValueError(
                "An explicit positive release version and valid difficulty are required"
            )
        for value, maximum, required in (
            (self.slug, 50, True),
            (self.title, 200, True),
            (self.category, 32, False),
        ):
            if (
                not isinstance(value, str)
                or (required and not value.strip())
                or len(value) > maximum
            ):
                raise ValueError(
                    "Scenario release identity fields exceed their existing contracts"
                )
        require_timestamp(self.published_at)
        object.__setattr__(self, "published_at", self.published_at.astimezone(UTC))
        object.__setattr__(self, "tree_spec", deepcopy(self.tree_spec))
        validate_scenario_definition(self.tree_spec)
        object.__setattr__(self, "digest", self._digest())

    @property
    def spec_hash(self) -> str:
        return content_hash(self.tree_spec)

    def _digest(self) -> str:
        payload: list[object] = [
            self.version_id.hex,
            self.scenario_id.hex,
            self.slug,
            self.title,
            self.category,
            self.difficulty,
            self.version,
            self.tree_spec,
            self.published_at.isoformat(),
        ]
        if self.categories:
            payload.extend(["content-categories-v1", list(self.categories)])
        if self.description:
            payload.extend(["content-description-v1", self.description])
        return content_hash(payload)

    def verify(self) -> None:
        validate_content_categories(self.categories)
        if type(self.description) is not str or len(self.description) > 16000:
            raise ValueError("Scenario description exceeds its publication bounds")
        validate_scenario_definition(self.tree_spec)
        if self._digest() != self.digest:
            raise ScenarioPublicationConflict(
                "Scenario release changed after snapshot construction"
            )


def publication_timestamp(at: datetime) -> str:
    require_timestamp(at)
    value = at.astimezone(UTC).isoformat()
    if "." in value:
        head, tail = value.split(".", 1)
        fraction, offset = tail.split("+", 1)
        value = head + "." + fraction.rstrip("0") + "+" + offset
    return value
