"""Canonical content digests and aware timestamp checks; saved bytes stay stable."""

import hashlib
import json
from datetime import datetime


def content_hash(value: object) -> str:
    encoded = json.dumps(
        value,
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
        allow_nan=False,
    )
    return hashlib.sha256(encoded.encode("utf-8")).hexdigest()


def require_timestamp(value: datetime) -> None:
    if value.tzinfo is None or value.utcoffset() is None:
        raise ValueError("A timezone-aware publication timestamp is required")
