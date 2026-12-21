"""Course snapshot services; hosts own completion and assignment policy."""

import hashlib
import json
from collections.abc import Sequence
from dataclasses import dataclass

from servicephilosophy import ServiceRepository


@dataclass(frozen=True, slots=True)
class CourseSnapshotStep:
    order: int
    step_type: str
    required: bool
    completion_mode: str | None
    references: dict[str, str | int]


class LearningService[FactoryT](ServiceRepository[FactoryT]):
    """Overridable learning rules with existing snapshot serialization preserved."""

    @staticmethod
    def course_snapshot_hash(
        steps: Sequence[CourseSnapshotStep], *, default_completion_mode: str
    ) -> str:
        payload = {
            "steps": [
                {
                    "order": s.order,
                    "type": s.step_type,
                    "required": s.required,
                    "completion_mode": s.completion_mode or default_completion_mode,
                    "refs": s.references,
                }
                for s in steps
            ]
        }
        return hashlib.sha256(
            json.dumps(payload, sort_keys=True).encode("utf-8")
        ).hexdigest()
