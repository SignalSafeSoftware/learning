"""Category migration keeps original publication identity and detects later changes."""

import hashlib
import json
from dataclasses import replace
from uuid import UUID

import pytest
from owned_template_fixtures import template
from test_owned_lesson_release_data import release_data

from learning_core.content.classification_snapshots import CategorySnapshot
from learning_core.content.publication_integrity import (
    PublicationIntegrity,
    stored_publication_integrity,
)
from learning_core.content.template_snapshots import (
    stored_template_snapshot,
    template_snapshot_row,
)


def proof(
    kind: str, release: UUID, identity: str, canonical: str
) -> PublicationIntegrity:
    document = ["category-representation-v1", kind, release.hex, identity, canonical]
    encoded = json.dumps(
        document, ensure_ascii=False, sort_keys=True, separators=(",", ":")
    )
    return PublicationIntegrity(identity, hashlib.sha256(encoded.encode()).hexdigest())


def test_lesson_reclassification_retains_identity_and_detects_tampering() -> None:
    original = release_data()
    canonical = replace(
        original, category_snapshots=(CategorySnapshot(9, "safe", "Safe", ""),)
    )
    assert canonical.digest != original.digest
    evidence = proof("lesson", canonical.release_id, original.digest, canonical.digest)
    retained = replace(canonical, snapshot_integrity=evidence)
    assert retained.digest == original.digest
    assert (retained.release_id, retained.lesson_id, retained.version) == (
        original.release_id,
        original.lesson_id,
        original.version,
    )
    retained.verify()
    with pytest.raises(ValueError, match="representation changed"):
        replace(retained, release_id=UUID(int=99))
    with pytest.raises(ValueError, match="representation changed"):
        replace(retained, title="Changed")
    object.__setattr__(retained, "summary", "Tampered")
    with pytest.raises(ValueError, match="representation changed"):
        retained.verify()


def test_template_retention_roundtrip_keeps_identity_and_complete_representation() -> (
    None
):
    canonical = replace(
        template(), category_snapshots=(CategorySnapshot(2**63 - 1, "safe", "Safe", ""),)
    )
    identity = "a" * 64
    evidence = proof("template", canonical.release_id, identity, canonical.digest)
    retained = replace(canonical, snapshot_integrity=evidence)
    assert retained.digest == identity
    assert retained.canonical_digest == canonical.digest
    retained.verify()
    row = template_snapshot_row(retained)
    assert row["snapshot_integrity"] == evidence.to_row()
    restored = stored_template_snapshot(row)
    assert restored == retained
    assert restored.digest == identity
    changed = dict(row, name="Changed")
    with pytest.raises(ValueError, match="publication contract"):
        stored_template_snapshot(changed)
    object.__setattr__(retained, "name", "Tampered")
    with pytest.raises(ValueError, match="representation changed"):
        retained.verify()


@pytest.mark.parametrize("identity", ["a" * 63, "A" * 64, "g" * 64])
def test_retained_identity_requires_canonical_digest(identity: str) -> None:
    integrity = PublicationIntegrity(identity, "0" * 64)
    release_id = UUID(int=1)
    canonical_digest = "b" * 64
    with pytest.raises(ValueError, match="retained publication identity"):
        integrity.verify("lesson", release_id, canonical_digest)


@pytest.mark.parametrize(
    "value",
    [
        [],
        1,
        {},
        {"identity_digest": "a"},
        {"identity_digest": "a", "representation_digest": "b", "extra": "c"},
        {"identity_digest": 1, "representation_digest": "b"},
        {"identity_digest": "a", "representation_digest": False},
    ],
)
def test_stored_integrity_requires_closed_exact_digest_fields(value: object) -> None:
    with pytest.raises(ValueError):
        stored_publication_integrity(value)


def test_integrity_is_optional_until_the_domain_binds_its_kind_and_release() -> None:
    assert stored_publication_integrity(None) is None
    value = PublicationIntegrity("a" * 64, "b" * 64)
    assert stored_publication_integrity(value.to_row()) == value
