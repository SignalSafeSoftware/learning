"""Canonical mocked Page identities and compact reference validation."""

import hashlib
import json
import re

from learning_core.content.contracts.json_boundary import JsonValue
from learning_core.content.models.pages import (
    PageColumns,
    PageContentValues,
    PageRecord,
    PageVersionColumns,
    PageVersionRecord,
)

_REFERENCE = re.compile(r"page:([a-z0-9][a-z0-9_-]{0,63})@([a-f0-9]{64})")


def page_record(row: PageColumns) -> PageRecord:
    return PageRecord(
        id=str(row.id),
        key=row.key,
        name=row.name,
        url=row.url,
        content=row.content,
        categories=row.categories,
    )


def page_version_digest(values: PageContentValues) -> str:
    body = json.dumps(
        values.model_dump(include={"content", "key", "name", "url"}),
        sort_keys=True,
        ensure_ascii=False,
        separators=(",", ":"),
    )
    return hashlib.sha256(body.encode("utf-8")).hexdigest()


def verify_page_version(record: PageVersionRecord) -> PageVersionRecord:
    values = PageContentValues.model_validate(record.model_dump(exclude={"id"}))
    if page_version_digest(values) != record.id:
        raise ValueError("Page version does not match its immutable content")
    return record


def page_version_record(row: PageVersionColumns) -> PageVersionRecord:
    record = PageVersionRecord(
        id=row.id, key=row.key, name=row.name, url=row.url, content=row.content
    )
    return verify_page_version(record)


def pinned_page_references(value: JsonValue) -> frozenset[tuple[str, str]]:
    references: set[tuple[str, str]] = set()
    if isinstance(value, dict):
        content = value.get("content")
        if (
            value.get("layout") == "html"
            and isinstance(content, str)
            and content.startswith("page:")
        ):
            match = _REFERENCE.fullmatch(content)
            if match is None:
                raise ValueError("Invalid pinned Page reference")
            references.add((match[1], match[2]))
        for child in value.values():
            references.update(pinned_page_references(child))
    elif isinstance(value, list):
        for child in value:
            references.update(pinned_page_references(child))
    return frozenset(references)
