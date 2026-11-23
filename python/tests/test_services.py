"""Published course snapshot parity and overridable service behavior."""

import hashlib
import json
from collections.abc import Sequence
from uuid import NAMESPACE_OID, uuid5

from learning_core.services.base import CourseSnapshotStep, LearningService


class CustomService(LearningService[str]):
    @staticmethod
    def course_snapshot_hash(
        steps: Sequence[CourseSnapshotStep], *, default_completion_mode: str
    ) -> str:
        return "host:" + LearningService[None].course_snapshot_hash(
            steps, default_completion_mode=default_completion_mode
        )


def test_snapshot_matches_established_host_serialization() -> None:
    steps = [CourseSnapshotStep(1, "lesson", True, None, {"lesson_id": "résumé"})]
    original = {
        "steps": [
            {
                "order": 1,
                "type": "lesson",
                "required": True,
                "completion_mode": "view",
                "refs": {"lesson_id": "résumé"},
            }
        ]
    }
    expected = hashlib.sha256(
        json.dumps(original, sort_keys=True).encode("utf-8")
    ).hexdigest()
    service = LearningService[str]("host factory")
    assert service.factory == "host factory"
    assert service.course_snapshot_hash(steps, default_completion_mode="view") == expected
    assert (
        CustomService("host factory").course_snapshot_hash(
            steps, default_completion_mode="view"
        )
        == "host:" + expected
    )


def test_certificate_identity_is_stable_and_profile_scoped() -> None:
    expected = str(uuid5(NAMESPACE_OID, "program-certificate:42:501"))
    assert LearningService[None]._certificate_id(42, 501) == expected
    assert LearningService[None]._certificate_id(42, 502) != expected
