"""Portable mocked Page contracts preserve host-independent version identities."""

import pytest
from pydantic import ValidationError
from sqlalchemy import String
from sqlalchemy.orm import DeclarativeBase

from learning_core.content.contracts.json_boundary import JsonValue
from learning_core.content.models.pages import (
    MAX_PAGE_CONTENT_CHARACTERS,
    PageColumns,
    PageContentValues,
    PageRecord,
    PageValues,
    PageVersionColumns,
    PageVersionRecord,
)
from learning_core.content.pages import (
    page_record,
    page_version_digest,
    page_version_record,
    pinned_page_references,
    verify_page_version,
)

VALUES = {
    "key": "test_page",
    "name": "Test café 😀",
    "url": "https://example.test/page",
    "content": "# Test\n\nUnicode café 😀",
}


def test_pages_map_host_tables_and_preserve_record_projections() -> None:
    class HostBase(DeclarativeBase):
        pass

    class HostPage(PageColumns, HostBase):
        __tablename__ = "host_page"

    class HostPageVersion(PageVersionColumns, HostBase):
        __tablename__ = "host_page_version"

    row = HostPage(id=1, categories=["security"], **VALUES)
    projected = page_record(row)
    assert projected == PageRecord(id="1", categories=["security"], **VALUES)
    assert PageValues.model_validate(VALUES).categories == []
    assert PageValues(**VALUES, categories=["security"]).categories == ["security"]
    assert HostPage.__table__.c.categories.default is not None
    version_type = HostPageVersion.__table__.c.id.type
    assert isinstance(version_type, String)
    assert version_type.length == 64
    values = PageContentValues(**VALUES)
    version = page_version_digest(values)
    assert page_version_digest(PageValues(**VALUES, categories=["security"])) == version
    assert page_version_digest(projected) == version
    retained = HostPageVersion(id=version, **VALUES)
    record = page_version_record(retained)
    assert verify_page_version(record) is record
    assert record.id == version
    retained.content = "Changed"
    with pytest.raises(ValueError, match="immutable content"):
        page_version_record(retained)


@pytest.mark.parametrize(
    "patch",
    [
        {"key": "Bad key"},
        {"name": " "},
        {"url": "javascript:alert(1)"},
        {"url": "https://user:password@example.test"},
        {"url": "https://example.test/white space"},
        {"content": "x" * (MAX_PAGE_CONTENT_CHARACTERS + 1)},
        {"content": None},
        {"extra": True},
    ],
)
def test_page_values_reject_malformed_content(patch: dict[str, object]) -> None:
    with pytest.raises(ValidationError):
        PageContentValues.model_validate({**VALUES, **patch})


def test_version_identity_is_shared_with_typescript_canonical_utf8_json() -> None:
    values = PageContentValues(**VALUES)
    assert page_version_digest(values) == (
        "6607f12b905a3f4c029ab81f3f65601d680671cfc18bae0554c5972b651753c5"
    )
    record = PageVersionRecord(id=page_version_digest(values), **VALUES)
    assert verify_page_version(record).model_dump(exclude={"id"}) == VALUES
    with pytest.raises(ValidationError):
        PageVersionRecord(id="bad", **VALUES)
    with pytest.raises(ValidationError):
        PageValues(**VALUES, categories=["security", "security"])


def test_pinned_page_references_traverse_nested_content_and_deduplicate() -> None:
    identity = "a" * 64
    page: JsonValue = {"layout": "html", "content": f"page:test_page@{identity}"}
    document: JsonValue = {
        "nested": [page, {"duplicate": page}],
        "ordinary": {"layout": "html", "content": "<p>Existing content</p>"},
        "other_layout": {"layout": "login", "content": f"page:test_page@{identity}"},
        "non_string": {"layout": "html", "content": None},
    }
    assert pinned_page_references(document) == frozenset({("test_page", identity)})
    assert pinned_page_references(None) == frozenset()
    with pytest.raises(ValueError, match="Invalid pinned"):
        pinned_page_references({"layout": "html", "content": "page:test_page@bad"})
