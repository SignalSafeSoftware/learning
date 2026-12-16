"""One draft state machine preserves frozen command identity and receipts."""

from dataclasses import dataclass
from datetime import UTC, datetime
from uuid import UUID

import pytest

from learning_core.content.authoring import (
    DraftConflict,
    draft_record,
    freeze_command,
    resolve_command,
    save_document,
)
from learning_core.content.contracts.json_boundary import (
    JsonObject,
    require_json_object,
)
from learning_core.content.models.authoring import (
    StaffCourseDraft,
    StaffDraftFreeze,
    StaffDraftSave,
)

NOW = datetime(2026, 1, 1, tzinfo=UTC)
ID = str(UUID(int=1))


@dataclass
class Row:
    id: UUID
    actor_id: int
    revision: int
    state: str
    document: JsonObject
    command: JsonObject | None
    receipt: JsonObject | None
    created_at: datetime
    updated_at: datetime


def payload(name: str = "Course") -> StaffDraftSave:
    return StaffDraftSave.model_validate(
        {
            "document": {
                "kind": "course",
                "source_release_id": None,
                "course_id": ID,
                "version": "1",
                "name": name,
                "steps": [],
            }
        }
    )


def row() -> Row:
    return Row(
        UUID(int=2),
        1,
        1,
        "editing",
        require_json_object(payload().document.model_dump(mode="json")),
        None,
        None,
        NOW,
        NOW,
    )


def command(kind: str = "course_withdraw", identity: str = ID) -> StaffDraftFreeze:
    return StaffDraftFreeze.model_validate(
        {"command": {"kind": kind, "release_id": identity, "body": {}}}
    )


def test_save_idempotence_and_changed_document() -> None:
    value = row()
    assert draft_record(value).document.kind == "course"
    save_document(value, payload())
    assert value.revision == 1
    save_document(value, payload("Changed"))
    assert value.revision == 2
    document = draft_record(value).document
    assert isinstance(document, StaffCourseDraft)
    assert document.name == "Changed"
    assert value.updated_at >= NOW


def test_freeze_retries_and_receipt_resolution() -> None:
    value = row()
    retained = command()
    freeze_command(value, retained)
    assert value.state == "pending"
    assert value.revision == 2
    freeze_command(value, retained)
    assert value.revision == 2
    invalid_input_1 = command(identity=str(UUID(int=9)))
    with pytest.raises(DraftConflict):
        freeze_command(value, invalid_input_1)
    receipt: JsonObject = {
        "operation_id": str(UUID(int=3)),
        "actor_id": "1",
        "release_id": ID,
        "course_id": ID,
        "version": 1,
        "action": "withdraw",
        "digest": "a" * 64,
        "created_at": "2026-01-01T00:00:00Z",
    }
    resolve_command(value, receipt)
    assert value.state == "resolved"
    assert value.revision == 3
    assert draft_record(value).receipt is not None
    with pytest.raises(DraftConflict):
        resolve_command(value, receipt)
    invalid_input_2 = payload()
    with pytest.raises(DraftConflict):
        save_document(value, invalid_input_2)


def test_wrong_kind_and_unfrozen_receipt_are_rejected() -> None:
    value = row()
    invalid_input_3 = command("lesson_withdraw")
    with pytest.raises(DraftConflict):
        freeze_command(value, invalid_input_3)
    with pytest.raises(DraftConflict):
        resolve_command(value, {})
    assert value.revision == 1
    assert value.state == "editing"
