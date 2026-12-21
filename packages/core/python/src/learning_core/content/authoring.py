"""One retained draft state machine for every content library and authentication realm."""

from datetime import UTC, datetime
from typing import Protocol
from uuid import UUID

from learning_core.content.contracts.json_boundary import (
    JsonObject,
    require_json_object,
)
from learning_core.content.hashing import content_hash
from learning_core.content.models.authoring import (
    StaffDraftFreeze,
    StaffDraftRecord,
    StaffDraftSave,
)


class DraftRow(Protocol):
    id: UUID
    actor_id: int
    revision: int
    state: str
    document: JsonObject
    command: JsonObject | None
    receipt: JsonObject | None
    created_at: datetime
    updated_at: datetime


class DraftConflict(ValueError):
    """A frozen command cannot be replaced or executed with different content."""


def draft_record(row: DraftRow) -> StaffDraftRecord:
    return StaffDraftRecord.model_validate(
        {
            "draft_id": str(row.id),
            "actor_id": str(row.actor_id),
            "state": row.state,
            "document": row.document,
            "command": row.command,
            "receipt": row.receipt,
            "created_at": row.created_at.astimezone(UTC)
            .isoformat()
            .replace("+00:00", "Z"),
            "updated_at": row.updated_at.astimezone(UTC)
            .isoformat()
            .replace("+00:00", "Z"),
        }
    )


def save_document(row: DraftRow, payload: StaffDraftSave) -> None:
    if row.state != "editing":
        raise DraftConflict("The retained command is already frozen")
    document = require_json_object(payload.document.model_dump(mode="json"))
    if content_hash(row.document) != content_hash(document):
        row.document = document
        row.revision += 1
        row.updated_at = datetime.now(UTC)


def freeze_command(row: DraftRow, payload: StaffDraftFreeze) -> None:
    command = require_json_object(payload.command.model_dump(mode="json"))
    if row.state != "editing":
        if content_hash(row.command) == content_hash(command):
            return
        raise DraftConflict("The retained draft already has a different command")
    if not payload.command.kind.startswith(draft_record(row).document.kind + "_"):
        raise DraftConflict("The command does not belong to this draft")
    row.state, row.command = "pending", command
    row.revision += 1
    row.updated_at = datetime.now(UTC)


def resolve_command(row: DraftRow, receipt: JsonObject) -> None:
    if row.state != "pending":
        raise DraftConflict("Only a pending command can be resolved")
    row.state, row.receipt = "resolved", receipt
    row.revision += 1
    row.updated_at = datetime.now(UTC)
    draft_record(row)
