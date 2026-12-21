"""Synthetic complete template snapshots; no ORM or customer authority."""

from datetime import UTC, datetime
from uuid import UUID

from learning_core.content.contracts.device_contract import device_contract_digest
from learning_core.content.contracts.json_boundary import JsonObject
from learning_core.content.templates import TemplateReleaseData, TemplateVariantSnapshot

NOW = datetime(2026, 1, 1, tzinfo=UTC)


def device() -> JsonObject:
    return {
        "schema_version": 1,
        "entry_point": {"app": "email", "screen": "list"},
        "email": {"messages": []},
    }


def template() -> TemplateReleaseData:
    return TemplateReleaseData(
        UUID("00000000-0000-0000-0000-000000000101"),
        UUID("00000000-0000-0000-0000-000000000102"),
        1,
        "verify-template",
        "Verify requests",
        "Exact authored description.  \n",
        "email",
        {"subject": "Retained native content"},
        device(),
        None,
        None,
        "",
        "",
        "",
        (),
        None,
        (
            TemplateVariantSnapshot(
                UUID("00000000-0000-0000-0000-000000000103"),
                "first",
                1,
                "medium",
                {"subject": "Variant"},
                device(),
            ),
        ),
        (),
        None,
        1,
        (),
        device_contract_digest(),
        NOW,
    )
