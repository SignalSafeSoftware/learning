"""Portable lesson text publication preserves exact content without Company ownership."""

from collections.abc import Callable
from dataclasses import replace
from datetime import UTC, datetime, timedelta, timezone
from uuid import UUID

import pytest

from learning_core.content.lessons import LessonPublicationConflict, LessonReleaseData

NOW = datetime(2026, 1, 1, tzinfo=UTC)


def release_data() -> LessonReleaseData:
    return LessonReleaseData(
        UUID(int=1),
        UUID(int=2),
        1,
        "verify",
        "Verify requests",
        "Check",
        "Description",
        "security",
        "Summary",
        "# Original lesson\n\nVerify before acting.",
        0,
        NOW,
        NOW,
    )


def test_exact_text_and_timezone_equivalent_releases_have_stable_digest() -> None:
    data = release_data()
    denver = NOW.astimezone(timezone(timedelta(hours=-7)))
    assert (
        replace(data, published_at=denver, content_updated_at=denver).digest
        == data.digest
    )
    assert data.content_markdown == "# Original lesson\n\nVerify before acting."
    assert data.estimated_minutes == 0
    assert "Original lesson" not in repr(data)
    assert (
        replace(data, content_markdown=data.content_markdown + " ").digest != data.digest
    )
    data.verify()


@pytest.mark.parametrize("version", [0, -1, True, 2**31])
def test_release_requires_exact_positive_bounded_version(version: int) -> None:
    invalid_input_1 = release_data()
    with pytest.raises(ValueError, match="version"):
        replace(invalid_input_1, version=version)


@pytest.mark.parametrize("minutes", [-1, True, 32768])
def test_release_requires_exact_nonnegative_duration(minutes: int) -> None:
    invalid_input_2 = release_data()
    with pytest.raises(ValueError, match="minutes"):
        replace(invalid_input_2, estimated_minutes=minutes)


@pytest.mark.parametrize(
    "update",
    [
        lambda data: replace(data, key=""),
        lambda data: replace(data, key="x" * 51),
        lambda data: replace(data, title=" "),
        lambda data: replace(data, title="x" * 201),
        lambda data: replace(data, short_takeaway="x" * 201),
        lambda data: replace(data, description="x" * 16001),
        lambda data: replace(data, category="x" * 65),
        lambda data: replace(data, summary="x" * 32001),
        lambda data: replace(data, content_markdown="x" * 1000001),
    ],
)
def test_release_rejects_invalid_text_without_truncation(
    update: Callable[[LessonReleaseData], LessonReleaseData],
) -> None:
    invalid_input_3 = release_data()
    with pytest.raises(ValueError, match="publication bounds"):
        update(invalid_input_3)


def test_release_distinguishes_absent_duration_and_update_time_from_zero() -> None:
    data = replace(release_data(), estimated_minutes=None, content_updated_at=None)
    assert data.digest != release_data().digest
    data.verify()


@pytest.mark.parametrize("field", ["published_at", "content_updated_at"])
def test_release_refuses_naive_timestamps(field: str) -> None:
    data = release_data()
    naive = NOW.replace(tzinfo=None)
    if field == "published_at":
        with pytest.raises(ValueError, match="timezone-aware"):
            replace(data, published_at=naive)
    else:
        with pytest.raises(ValueError, match="timezone-aware"):
            replace(data, content_updated_at=naive)


def test_release_refuses_content_updated_after_publication() -> None:
    invalid_input_4 = release_data()
    invalid_input_5 = NOW + timedelta(seconds=1)
    with pytest.raises(ValueError, match="after its publication"):
        replace(invalid_input_4, content_updated_at=invalid_input_5)


def test_tampered_snapshot_is_detected_before_publication() -> None:
    data = release_data()
    object.__setattr__(data, "summary", "Altered summary")
    with pytest.raises(LessonPublicationConflict, match="changed after construction"):
        data.verify()


def test_release_accepts_owning_package_boundaries_without_truncating() -> None:
    data = replace(
        release_data(),
        key="k" * 50,
        title="t" * 200,
        short_takeaway="s" * 200,
        category="c" * 64,
        estimated_minutes=32767,
    )
    data.verify()
    assert len(data.key) == 50
    assert len(data.title) == 200
    assert data.estimated_minutes == 32767


def test_empty_legacy_markdown_remains_valid_for_metadata_and_slide_lessons() -> None:
    assert replace(release_data(), content_markdown="").content_markdown == ""
