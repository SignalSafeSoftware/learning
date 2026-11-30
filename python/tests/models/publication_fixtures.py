"""Portable course fixtures; no ORM registry or database is loaded."""

from datetime import UTC, datetime
from uuid import UUID

from tree_spec import END_NODE_ID

from learning_core.content.courses import (
    CourseContentReference,
    CourseReleaseData,
    CourseStepSnapshot,
)
from learning_core.content.lessons import LessonReleaseData
from learning_core.content.scenarios import ScenarioReleaseData
from learning_core.enums import CourseStepType

NOW = datetime(2026, 1, 1, tzinfo=UTC)
TENANT = UUID(int=900)


def lesson() -> LessonReleaseData:
    return LessonReleaseData(
        UUID(int=10),
        UUID(int=11),
        1,
        "verify",
        "Verify requests",
        "Check",
        "",
        "security",
        "",
        "# Verify",
        0,
        None,
        NOW,
    )


def scenario() -> ScenarioReleaseData:
    return ScenarioReleaseData(
        UUID(int=20),
        UUID(int=21),
        "verify",
        "Verify sender",
        "security",
        1,
        1,
        {
            "start_node": "s",
            "nodes": {
                "s": {"prompt": "Verify", "choices": [{"id": "v", "label": "Verify"}]}
            },
            "transitions": [{"from": ["s", "v"], "to": END_NODE_ID, "outcome": "safe"}],
        },
        NOW,
    )


def course() -> CourseReleaseData:
    text = lesson()
    test = scenario()
    return CourseReleaseData(
        UUID(int=30),
        UUID(int=31),
        1,
        "Security course",
        NOW,
        (
            CourseStepSnapshot(
                UUID(int=40),
                0,
                CourseStepType.LESSON,
                True,
                "manual",
                "Read",
                "Exact description",
                CourseContentReference(
                    text.lesson_id, text.release_id, text.version, text.digest
                ),
            ),
            CourseStepSnapshot(
                UUID(int=41),
                10,
                CourseStepType.FINAL_TEST,
                False,
                "manual",
                "Practice",
                "",
                CourseContentReference(
                    test.scenario_id, test.version_id, test.version, test.digest
                ),
            ),
        ),
    )
