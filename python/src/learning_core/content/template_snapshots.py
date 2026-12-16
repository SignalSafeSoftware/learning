"""Closed lossless template persistence; no inference from keys or legacy rows."""

from copy import deepcopy
from datetime import datetime
from uuid import UUID

from learning_core.content.classification_snapshots import CategorySnapshot
from learning_core.content.contracts.json_boundary import require_json_object
from learning_core.content.publication_integrity import stored_publication_integrity
from learning_core.content.template_json import TemplatePublicationConflict
from learning_core.content.templates import (
    TemplateBrowserSnapshot,
    TemplateReleaseData,
    TemplateReleaseReference,
    TemplateVariantSnapshot,
    template_snapshot_content,
)

CONTENT_FIELDS = {
    "format",
    "release_id",
    "template_id",
    "version",
    "key",
    "name",
    "description",
    "channel",
    "content_json",
    "simulator_json",
    "thread_id",
    "reply_to",
    "attachment_name",
    "attachment_type",
    "attachment_behavior",
    "messages",
    "browser",
    "variants",
    "category_snapshots",
    "device_contract",
    "variant_group",
    "variant_weight",
    "group_members",
    "published_at",
}


def template_snapshot_row(data: TemplateReleaseData) -> dict[str, object]:
    data.verify()
    return deepcopy(
        {
            **template_snapshot_content(data),
            "digest": data.digest,
            **(
                {"snapshot_integrity": data.snapshot_integrity.to_row()}
                if data.snapshot_integrity
                else {}
            ),
        }
    )


def _row(value: object, fields: set[str]) -> dict[str, object]:
    if type(value) is not dict or set(value) != fields:
        raise TemplatePublicationConflict(
            "Stored template fields disagree with the closed snapshot format"
        )
    return {key: value[key] for key in fields}


def _text(value: object) -> str:
    if type(value) is not str:
        raise TemplatePublicationConflict("Stored template text must be explicit strings")
    return value


def _integer(value: object) -> int:
    if type(value) is not int:
        raise TemplatePublicationConflict(
            "Stored template numbers must be exact integers"
        )
    return value


def _identity(value: object) -> UUID:
    text = _text(value)
    identity = UUID(text)
    if str(identity) != text:
        raise TemplatePublicationConflict("Stored template UUIDs must be canonical")
    return identity


def _array(value: object, maximum: int) -> list[object]:
    if type(value) is not list or len(value) > maximum:
        raise TemplatePublicationConflict("Stored template arrays exceed explicit bounds")
    return list(value)


def _reference(value: object) -> TemplateReleaseReference | None:
    if value is None:
        return None
    row = _row(value, {"release_id", "template_id", "version", "digest"})
    return TemplateReleaseReference(
        _identity(row["release_id"]),
        _identity(row["template_id"]),
        _integer(row["version"]),
        _text(row["digest"]),
    )


def _group_reference(value: object) -> TemplateReleaseReference:
    reference = _reference(value)
    if reference is None:
        raise TemplatePublicationConflict("Group dependencies cannot be null")
    return reference


def _browser(value: object) -> TemplateBrowserSnapshot | None:
    if value is None:
        return None
    row = _row(value, {"domain_display", "page_layout", "logo_url", "form_fields"})
    return TemplateBrowserSnapshot(
        _text(row["domain_display"]),
        _text(row["page_layout"]),
        _text(row["logo_url"]),
        tuple(require_json_object(item) for item in _array(row["form_fields"], 100)),
    )


def _variant(value: object) -> TemplateVariantSnapshot:
    row = _row(
        value,
        {"variant_id", "key", "weight", "difficulty", "content_json", "simulator_json"},
    )
    return TemplateVariantSnapshot(
        _identity(row["variant_id"]),
        _text(row["key"]),
        _integer(row["weight"]),
        _text(row["difficulty"]),
        require_json_object(row["content_json"]),
        require_json_object(row["simulator_json"]),
    )


def _category_snapshot(value: object, identity_key: str) -> CategorySnapshot:
    row = _row(value, {identity_key, "key", "name", "description"})
    text = _text(row[identity_key])
    identity = int(text)
    if str(identity) != text:
        raise TemplatePublicationConflict(
            "Stored snapshot identities must be canonical decimal strings"
        )
    return CategorySnapshot(
        identity, _text(row["key"]), _text(row["name"]), _text(row["description"])
    )


def _decode_template_snapshot(value: object) -> TemplateReleaseData:
    if not isinstance(value, dict):
        raise TemplatePublicationConflict("Stored template requires an object")
    extra = {"snapshot_integrity"} if "snapshot_integrity" in value else set()
    row = _row(value, CONTENT_FIELDS | {"digest"} | extra)
    if row["format"] != "simulator-template-v2":
        raise TemplatePublicationConflict("Unsupported stored template snapshot format")
    timestamp = _text(row["published_at"])
    thread = row["thread_id"]
    data = TemplateReleaseData(
        _identity(row["release_id"]),
        _identity(row["template_id"]),
        _integer(row["version"]),
        _text(row["key"]),
        _text(row["name"]),
        _text(row["description"]),
        _text(row["channel"]),
        require_json_object(row["content_json"]),
        require_json_object(row["simulator_json"]),
        None if thread is None else _text(thread),
        _reference(row["reply_to"]),
        _text(row["attachment_name"]),
        _text(row["attachment_type"]),
        _text(row["attachment_behavior"]),
        tuple(require_json_object(item) for item in _array(row["messages"], 1000)),
        _browser(row["browser"]),
        tuple(_variant(item) for item in _array(row["variants"], 100)),
        tuple(
            _category_snapshot(item, "source_id")
            for item in _array(row["category_snapshots"], 100)
        ),
        None if row["variant_group"] is None else _text(row["variant_group"]),
        _integer(row["variant_weight"]),
        tuple(_group_reference(item) for item in _array(row["group_members"], 100)),
        _text(row["device_contract"]),
        datetime.fromisoformat(timestamp),
        snapshot_integrity=stored_publication_integrity(row.get("snapshot_integrity")),
    )
    if data.published_at.isoformat() != timestamp:
        raise TemplatePublicationConflict("Stored publication time must be canonical UTC")
    if _text(row["digest"]) != data.digest:
        raise TemplatePublicationConflict(
            "Stored template digest disagrees with complete content"
        )
    return data


def stored_template_snapshot(value: object) -> TemplateReleaseData:
    try:
        return _decode_template_snapshot(value)
    except TemplatePublicationConflict:
        raise
    except ValueError as error:
        raise TemplatePublicationConflict(
            "Stored template values violate the publication contract"
        ) from error
