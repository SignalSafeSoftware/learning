"""Exact template readback rejects malformed rows and preserves full native identities."""

from copy import deepcopy
from dataclasses import replace

import pytest
from owned_template_fixtures import template

from learning_core.content.template_snapshots import (
    stored_template_snapshot,
    template_snapshot_row,
)
from learning_core.content.topics import LessonTopicSnapshot

FIELDS = tuple(template_snapshot_row(template()))


def test_complete_roundtrip_is_detached_and_preserves_signed_64_bit_topic_ids() -> None:
    data = replace(
        template(),
        topics=(
            LessonTopicSnapshot(
                9223372036854775807, "verify", "Verify", "Exact topic.  \n"
            ),
        ),
    )
    row = template_snapshot_row(data)
    restored = stored_template_snapshot(row)
    assert restored == data
    assert restored.digest == data.digest
    assert restored.topics[0].topic_id == 9223372036854775807
    topics = row["topics"]
    assert isinstance(topics, list)
    assert isinstance(topics[0], dict)
    assert topics[0]["topic_id"] == "9223372036854775807"
    payload = row["simulator_json"]
    assert isinstance(payload, dict)
    payload["schema_version"] = 2
    data.verify()
    with pytest.raises(ValueError):
        stored_template_snapshot(row)


@pytest.mark.parametrize("field", FIELDS)
def test_every_snapshot_field_is_required(field: str) -> None:
    row = template_snapshot_row(template())
    del row[field]
    with pytest.raises(ValueError):
        stored_template_snapshot(row)


@pytest.mark.parametrize(
    "field",
    [
        name
        for name in FIELDS
        if name not in {"thread_id", "reply_to", "browser", "variant_group"}
    ],
)
def test_null_does_not_replace_a_required_value(field: str) -> None:
    row = template_snapshot_row(template())
    row[field] = None
    with pytest.raises(ValueError):
        stored_template_snapshot(row)


@pytest.mark.parametrize(
    "patch",
    [
        {"format": "old-template"},
        {"company_id": 1},
        {"template_id": "not-a-uuid"},
        {"version": True},
        {"version": "1"},
        {"published_at": "2026-01-01T00:00:00Z"},
        {"published_at": "2026-01-01T00:00:00"},
        {"digest": "a" * 64},
        {"channel": "SMS"},
        {"variants": {}},
        {"topics": {}},
        {"messages": {}},
        {"content_json": []},
    ],
)
def test_malformed_or_changed_storage_is_not_reinterpreted(
    patch: dict[str, object],
) -> None:
    row = {**template_snapshot_row(template()), **patch}
    with pytest.raises(ValueError):
        stored_template_snapshot(row)


@pytest.mark.parametrize(
    "field",
    ["variant_id", "key", "weight", "difficulty", "content_json", "simulator_json"],
)
def test_each_variant_field_is_closed_and_digest_protected(field: str) -> None:
    row = deepcopy(template_snapshot_row(template()))
    variants = row["variants"]
    assert isinstance(variants, list)
    assert isinstance(variants[0], dict)
    del variants[0][field]
    with pytest.raises(ValueError):
        stored_template_snapshot(row)


def test_complete_browser_reply_and_group_roundtrip() -> None:
    from uuid import UUID

    from learning_core.content.templates import (
        TemplateBrowserSnapshot,
        TemplateReleaseReference,
    )

    ref = TemplateReleaseReference(UUID(int=800), UUID(int=801), 2, "a" * 64)
    value = replace(
        template(),
        reply_to=ref,
        thread_id="thread",
        variant_group="group",
        group_members=(ref,),
        browser=TemplateBrowserSnapshot("example.test", "login", "", ({"id": "user"},)),
    )
    assert stored_template_snapshot(template_snapshot_row(value)) == value


@pytest.mark.parametrize(
    "value",
    ["00000000000000000000000000000101", "{00000000-0000-0000-0000-000000000101}"],
)
def test_stored_uuid_must_use_canonical_hyphenated_representation(value: str) -> None:
    row = template_snapshot_row(template())
    row["release_id"] = value
    with pytest.raises(ValueError, match="canonical"):
        stored_template_snapshot(row)


def test_group_dependency_must_be_an_exact_non_null_reference() -> None:
    row = template_snapshot_row(template())
    row["group_members"] = [None]
    with pytest.raises(ValueError, match="cannot be null"):
        stored_template_snapshot(row)


def test_stored_topic_identity_cannot_have_leading_zeroes() -> None:
    row = template_snapshot_row(template())
    row["topics"] = [
        {"topic_id": "01", "key": "verify", "name": "Verify", "description": ""}
    ]
    with pytest.raises(ValueError, match="canonical decimal"):
        stored_template_snapshot(row)
