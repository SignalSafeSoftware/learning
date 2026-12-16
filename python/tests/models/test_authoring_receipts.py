"""Publication receipts bind the exact retained draft, actor and content identity."""

from dataclasses import asdict
from datetime import datetime
from typing import Literal
from uuid import UUID

import pytest
from owned_template_fixtures import template
from pydantic import ValidationError

from learning_core.content.models.authoring import StaffDraftRecord
from learning_core.content.models.lesson import StaffLessonPublishWithCategories
from learning_core.content.models.scenario import StaffScenarioPublish
from learning_core.content.models.simulator import StaffSimulatorPublish
from models.test_course_contracts import body as course_body

Kind = Literal["lesson", "course", "scenario", "template"]
KINDS: tuple[Kind, ...] = ("lesson", "course", "scenario", "template")
STAMP = "2026-01-01T00:00:00Z"
RELEASE = str(UUID(int=1001))
LOGICAL = str(UUID(int=1002))


def wire(value: object) -> object:
    if isinstance(value, UUID):
        return str(value)
    if isinstance(value, datetime):
        return value.isoformat().replace("+00:00", "Z")
    if isinstance(value, (tuple, list)):
        return [wire(item) for item in value]
    if isinstance(value, dict):
        return {str(key): wire(item) for key, item in value.items()}
    return value


def publication(kind: Kind) -> dict[str, object]:
    if kind == "course":
        return course_body()
    if kind == "lesson":
        return StaffLessonPublishWithCategories.model_validate(
            {
                "release_id": RELEASE,
                "lesson_id": LOGICAL,
                "version": 1,
                "key": "verify",
                "title": "Verify",
                "short_takeaway": "Check",
                "description": "",
                "summary": "",
                "content_markdown": "# Read",
                "estimated_minutes": 1,
                "content_updated_at": None,
                "published_at": STAMP,
                "category_snapshots": [],
            }
        ).model_dump(mode="json")
    if kind == "scenario":
        tree = {
            "start_node": "s",
            "nodes": {
                "s": {"prompt": "Verify", "choices": [{"id": "v", "label": "Verify"}]}
            },
            "transitions": [{"from": ["s", "v"], "to": "END", "outcome": "safe"}],
        }
        return StaffScenarioPublish.model_validate(
            {
                "release_id": RELEASE,
                "scenario_id": LOGICAL,
                "version": 1,
                "slug": "verify",
                "title": "Verify",
                "difficulty": 1,
                "tree_spec": tree,
                "published_at": STAMP,
            }
        ).model_dump(mode="json")
    row = {
        key: wire(value)
        for key, value in asdict(template()).items()
        if key not in {"digest", "snapshot_integrity"}
    }
    return StaffSimulatorPublish.model_validate(row).model_dump(mode="json")


def draft(kind: Kind, body: dict[str, object]) -> dict[str, object]:
    shared: dict[str, object] = {"kind": kind, "source_release_id": None}
    if kind == "course":
        return {
            **shared,
            "course_id": body["course_id"],
            "version": "1",
            "name": "Course",
            "steps": body["steps"],
        }
    if kind == "template":
        return {
            **shared,
            "template_id": body["template_id"],
            "name": "Device",
            "content_json_text": "{}",
        }
    if kind == "scenario":
        return {
            **shared,
            "scenario_id": body["scenario_id"],
            "slug": "verify",
            "title": "Verify",
            "difficulty": "1",
            "version": "1",
            "tree_spec_json_text": "{}",
        }
    return {
        **shared,
        "key": "verify",
        "title": "Verify",
        "short_takeaway": "Check",
        "description": "",
        "summary": "",
        "content_markdown": "# Read",
        "version": "1",
        "minutes": "1",
        "category_snapshots": [],
    }


def record(kind: Kind, action: str = "publish") -> dict[str, object]:
    body = publication(kind)
    command: dict[str, object] = {"kind": f"{kind}_{action}"}
    if action == "publish":
        command["body"] = body
    else:
        command.update(release_id=body["release_id"], body={})
    receipt: dict[str, object] = {
        "operation_id": str(UUID(int=1003)),
        "actor_id": "1",
        "release_id": body["release_id"],
        "version": 1,
        "action": action,
        "digest": "a" * 64,
        "created_at": STAMP,
    }
    identity = "template_id" if kind == "template" else f"{kind}_id"
    receipt[identity] = body[identity]
    receipt["version"] = body["version"]
    if kind == "scenario":
        receipt["digest"] = StaffScenarioPublish.model_validate(body).to_data().digest
    return {
        "draft_id": str(UUID(int=1004)),
        "actor_id": "1",
        "state": "resolved",
        "document": draft(kind, body),
        "command": command,
        "receipt": receipt,
        "created_at": STAMP,
        "updated_at": STAMP,
    }


@pytest.mark.parametrize("kind", KINDS)
@pytest.mark.parametrize("action", ["publish", "withdraw"])
def test_resolved_receipts_round_trip_exact_command(kind: Kind, action: str) -> None:
    value = record(kind, action)
    parsed = StaffDraftRecord.model_validate(value)
    assert StaffDraftRecord.model_validate_json(parsed.model_dump_json()) == parsed
    assert parsed.receipt is not None
    assert parsed.receipt.release_id == publication(kind)["release_id"]


@pytest.mark.parametrize("kind", KINDS)
@pytest.mark.parametrize(
    "field,value",
    [("actor_id", "2"), ("release_id", str(UUID(int=99))), ("action", "withdraw")],
)
def test_receipt_cannot_acknowledge_another_command(
    kind: Kind, field: str, value: str
) -> None:
    data = record(kind)
    receipt = data["receipt"]
    assert isinstance(receipt, dict)
    receipt[field] = value
    with pytest.raises(ValidationError, match="Receipt does not acknowledge"):
        StaffDraftRecord.model_validate(data)


@pytest.mark.parametrize("kind", KINDS)
@pytest.mark.parametrize("action", ["publish", "withdraw"])
def test_wrong_receipt_kind_is_rejected(kind: Kind, action: str) -> None:
    data = record(kind, action)
    wrong = record("course" if kind != "course" else "lesson", action)["receipt"]
    command = data["command"]
    assert isinstance(wrong, dict)
    assert isinstance(command, dict)
    wrong["release_id"] = publication(kind)["release_id"]
    data["receipt"] = wrong
    with pytest.raises(ValidationError):
        StaffDraftRecord.model_validate(data)


@pytest.mark.parametrize("kind", KINDS)
def test_publication_receipt_preserves_logical_identity_and_version(kind: Kind) -> None:
    for field in ["version", "template_id" if kind == "template" else f"{kind}_id"]:
        data = record(kind)
        receipt = data["receipt"]
        assert isinstance(receipt, dict)
        receipt[field] = 2 if field == "version" else str(UUID(int=999))
        with pytest.raises(ValidationError):
            StaffDraftRecord.model_validate(data)


def test_editing_pending_and_invalid_cross_content_states() -> None:
    value = record("course")
    value.update(state="editing", command=None, receipt=None)
    assert StaffDraftRecord.model_validate(value).command is None
    value = record("course")
    value.update(state="pending", receipt=None)
    assert StaffDraftRecord.model_validate(value).receipt is None
    changes_list: list[dict[str, object]] = [
        {"state": "editing"},
        {"state": "pending"},
        {"receipt": None},
    ]
    for changes in changes_list:
        invalid_input_1 = {**record("course"), **changes}
        with pytest.raises(ValidationError):
            StaffDraftRecord.model_validate(invalid_input_1)
    value = record("course")
    value["document"] = record("lesson")["document"]
    with pytest.raises(ValidationError, match="Command does not belong"):
        StaffDraftRecord.model_validate(value)
