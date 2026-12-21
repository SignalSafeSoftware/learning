"""Immutable template fields, device dependencies and native scalar bounds."""

import os
import subprocess
import sys
from copy import deepcopy
from dataclasses import replace
from datetime import timedelta
from uuid import uuid4

import pytest
from owned_template_fixtures import device, template
from pydantic import JsonValue

from learning_core.content.template_json import TemplatePublicationConflict
from learning_core.content.templates import (
    TemplateReleaseReference,
    template_snapshot_content,
)


def test_snapshot_is_detached_and_every_authored_field_is_in_its_digest() -> None:
    first = template()
    first.verify()
    assert first.digest == template().digest
    for changed in (
        replace(first, release_id=uuid4()),
        replace(first, template_id=uuid4()),
        replace(first, version=2),
        replace(first, key="another"),
        replace(first, name="Changed"),
        replace(first, description="Changed"),
        replace(first, channel="sms"),
        replace(first, content_json={"subject": "Different"}),
        replace(
            first, simulator_json={**device(), "future_extension": {"enabled": True}}
        ),
        replace(first, thread_id="thread"),
        replace(first, attachment_name="file.txt"),
        replace(first, attachment_type="text/plain"),
        replace(first, attachment_behavior="open"),
        replace(first, messages=({"text": "Message"},)),
        replace(first, variants=(replace(first.variants[0], weight=2),)),
        replace(first, published_at=first.published_at + timedelta(seconds=1)),
    ):
        assert changed.digest != first.digest
        changed.verify()
    source = deepcopy(first.content_json)
    detached = replace(first, content_json=source)
    source["subject"] = "Outside mutation"
    assert detached.content_json == first.content_json
    detached.content_json["subject"] = "Tampered retained content"
    with pytest.raises(TemplatePublicationConflict, match="changed"):
        detached.verify()


def test_variant_mutation_and_order_are_verified() -> None:
    first = template()
    other = replace(first.variants[0], variant_id=uuid4(), key="second")
    ordered = replace(first, variants=(*first.variants, other))
    assert (
        ordered.digest
        != replace(ordered, variants=tuple(reversed(ordered.variants))).digest
    )
    first.variants[0].simulator_json["schema_version"] = 2
    with pytest.raises(ValueError):
        first.verify()


def test_reply_dependency_is_exact_and_cannot_be_a_self_reference() -> None:
    first = template()
    reference = TemplateReleaseReference(uuid4(), uuid4(), 2, "a" * 64)
    reply = replace(first, reply_to=reference, thread_id="thread")
    assert reply.digest != first.digest
    stored = template_snapshot_content(reply)
    assert stored["reply_to"] == {
        "release_id": str(reference.release_id),
        "template_id": str(reference.template_id),
        "version": 2,
        "digest": "a" * 64,
    }
    with pytest.raises(TemplatePublicationConflict):
        replace(first, reply_to=replace(reference, release_id=first.release_id))


@pytest.mark.parametrize("version", [0, -1, 2**31, True])
def test_invalid_native_release_versions_are_rejected(version: int) -> None:
    with pytest.raises(ValueError):
        replace(template(), version=version)


@pytest.mark.parametrize("channel", ["home", "contacts", "Email", "unknown", ""])
def test_channels_follow_the_actual_native_simulation_owner(channel: str) -> None:
    with pytest.raises(TemplatePublicationConflict):
        replace(template(), channel=channel)


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"entry_point": {"app": "unknown", "screen": "home"}},
        {
            "entry_point": {"app": "phone", "screen": "history"},
            "phone": {"voicemail_transcript": "legacy"},
        },
        {
            "entry_point": {"app": "phone", "screen": "history"},
            "contacts": [
                {"id": "a", "display_name": "A"},
                {"id": "a", "display_name": "B"},
            ],
        },
    ],
)
def test_invalid_or_legacy_payloads_never_get_runtime_conversion(
    payload: dict[str, object],
) -> None:
    # Validation deliberately accepts an object boundary for rejection tests.
    from learning_core.content.contracts.device_contract import validate_device_json

    with pytest.raises(ValueError):
        validate_device_json(payload)


def test_duplicate_variant_keys_and_ids_fail_closed() -> None:
    first = template()
    variant = first.variants[0]
    for other in (
        replace(variant, variant_id=uuid4()),
        replace(variant, key="different"),
    ):
        with pytest.raises(TemplatePublicationConflict):
            replace(first, variants=(variant, other))


def test_device_contract_dependency_cannot_drift() -> None:
    with pytest.raises(TemplatePublicationConflict, match="device contract"):
        replace(template(), device_contract="b" * 64)


def test_imports_do_not_bootstrap_mapped_registries_or_legacy_repositories() -> None:
    code = """import sys
from learning_core.content.templates import TemplateReleaseData
for name in sys.modules:
    assert not name.startswith((
        'backend.administration', 'backend.workspace',
        'phobos.models', 'phobos.repositories',
    ))
"""
    subprocess.run([sys.executable, "-c", code], env=dict(os.environ), check=True)


@pytest.mark.parametrize(
    "number", [float(2**53), -float(2**53), 1e100, float("inf"), float("nan")]
)
def test_all_integral_json_numbers_have_the_same_lossless_host_bound(
    number: float,
) -> None:
    with pytest.raises(TemplatePublicationConflict):
        replace(template(), content_json={"number": number})


@pytest.mark.parametrize(
    "value", [-0.0, {"__proto__": {"enabled": True}}, {"nested": [{"__proto__": None}]}]
)
def test_native_json_cannot_change_when_saved_or_parsed_by_the_browser(
    value: JsonValue,
) -> None:
    with pytest.raises(TemplatePublicationConflict):
        replace(template(), content_json={"extension": value})


def test_snapshot_digest_ignores_json_object_key_order_but_preserves_scalar_types() -> (
    None
):
    first = replace(
        template(), content_json={"first": 1, "second": {"a": True, "b": None}}
    )
    reordered = replace(
        first, content_json={"second": {"b": None, "a": True}, "first": 1}
    )
    assert reordered.digest == first.digest
    assert (
        replace(
            first, content_json={"first": True, "second": {"a": True, "b": None}}
        ).digest
        != first.digest
    )


def test_publication_rejects_an_unknown_screen_after_device_validation() -> None:
    from learning_core.content.contracts.device_contract import validate_device_json

    candidate = validate_device_json(
        {"entry_point": {"app": "phone", "screen": "no-such-screen"}}
    )
    baseline = template()
    with pytest.raises(ValueError):
        replace(baseline, simulator_json=candidate)
