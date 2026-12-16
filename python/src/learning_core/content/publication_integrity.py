"""Integrity for a migrated representation with an unchanged publication identity."""

from dataclasses import dataclass
from uuid import UUID

from learning_core.content.hashing import content_hash


@dataclass(frozen=True, slots=True)
class PublicationIntegrity:
    identity_digest: str
    representation_digest: str

    def verify(self, kind: str, release_id: UUID, canonical_digest: str) -> str:
        if len(self.identity_digest) != 64 or any(
            c not in "0123456789abcdef" for c in self.identity_digest
        ):
            raise ValueError("Invalid retained publication identity")
        expected = content_hash(
            [
                "category-representation-v1",
                kind,
                release_id.hex,
                self.identity_digest,
                canonical_digest,
            ]
        )
        if expected != self.representation_digest:
            raise ValueError("Migrated publication representation changed")
        return self.identity_digest

    def to_row(self) -> dict[str, str]:
        return {
            "identity_digest": self.identity_digest,
            "representation_digest": self.representation_digest,
        }


def stored_publication_integrity(value: object) -> PublicationIntegrity | None:
    if value is None:
        return None
    if not isinstance(value, dict) or set(value) != {
        "identity_digest",
        "representation_digest",
    }:
        raise ValueError("Invalid publication integrity evidence")
    identity, representation = value["identity_digest"], value["representation_digest"]
    if not isinstance(identity, str) or not isinstance(representation, str):
        raise ValueError("Publication integrity digests must be strings")
    return PublicationIntegrity(identity, representation)
