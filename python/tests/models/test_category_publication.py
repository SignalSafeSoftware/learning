"""Category evidence uses portable source identities and closed publication DTOs."""

import pytest
from pydantic import ValidationError
from test_owned_lesson_slide_bootstrap import document

from learning_core.content.models.category_snapshots import CategorySnapshotWire
from learning_core.content.models.lesson import StaffLessonPublishWithCategories


@pytest.mark.parametrize("with_content", [False, True])
def test_category_lesson_publication_converts_exact_complete_values(
    with_content: bool,
) -> None:
    snapshot = {
        "source_id": str(2**63 - 1),
        "key": "safe",
        "name": "Safe",
        "description": " Exact.  \n",
    }
    value = StaffLessonPublishWithCategories.model_validate(
        {
            "release_id": "00000000-0000-0000-0000-000000000001",
            "lesson_id": "00000000-0000-0000-0000-000000000002",
            "version": 1,
            "key": "safe",
            "title": "Safety",
            "short_takeaway": "Check",
            "description": "",
            "summary": "",
            "content_markdown": "# Read",
            "estimated_minutes": 1,
            "category": "security",
            "categories": ["security"],
            "content_updated_at": "2026-01-01T00:00:00Z" if with_content else None,
            "published_at": "2026-01-01T00:00:00Z",
            "category_snapshots": [snapshot],
            "content_json": document([]) if with_content else None,
        }
    )
    data = value.to_data()
    assert str(data.release_id) == value.release_id
    assert str(data.lesson_id) == value.lesson_id
    assert data.version == value.version
    assert data.categories == ("security",)
    assert data.category_snapshots[0].source_id == 2**63 - 1
    assert data.category_snapshots[0].description == snapshot["description"]
    assert (data.content_json is not None) is with_content
    assert (data.content_updated_at is not None) is with_content
    data.verify()


@pytest.mark.parametrize(
    "field,value",
    [
        ("source_id", True),
        ("source_id", 1),
        ("source_id", "01"),
        ("source_id", str(2**63)),
        ("key", ""),
        ("name", ""),
        ("description", None),
        ("extra", 1),
    ],
)
def test_category_wire_rejects_ambiguous_or_extra_evidence(
    field: str, value: object
) -> None:
    row: dict[str, object] = {
        "source_id": "1",
        "key": "safe",
        "name": "Safe",
        "description": "",
    }
    row[field] = value
    with pytest.raises(ValidationError):
        CategorySnapshotWire.model_validate(row)
