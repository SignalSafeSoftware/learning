"""Category snapshots preserve empty-release digests and exact source identities."""

from dataclasses import replace

import pytest
from test_owned_lesson_release_data import release_data

from learning_core.content.classification_snapshots import (
    CategorySnapshot,
    category_snapshot_rows,
    stored_category_snapshots,
    validate_category_snapshots,
)


def snapshot() -> CategorySnapshot:
    return CategorySnapshot(
        9223372036854775001, "verify", "Verify requests", "Exact description.  \n"
    )


def test_empty_snapshot_preserves_original_publication_identity() -> None:
    data = release_data()
    assert (
        data.digest == "b99536df689f7810c0c9cdf1f6590a86ecba20e792023098c9c6ebb479d19f71"
    )
    assert data.category_snapshots == ()
    assert replace(data, category_snapshots=()).digest == data.digest
    assert stored_category_snapshots([]) == ()


def test_category_snapshots_roundtrip_exactly_and_participate_in_the_release_digest() -> (
    None
):
    original = release_data()
    first = replace(original, category_snapshots=(snapshot(),))
    assert first.digest != original.digest
    assert (
        stored_category_snapshots(category_snapshot_rows(first.category_snapshots))
        == first.category_snapshots
    )
    assert (
        category_snapshot_rows(first.category_snapshots)[0]["source_id"]
        == 9223372036854775001
    )
    assert first.category_snapshots[0].description.endswith("  \n")
    for changed in (
        replace(snapshot(), source_id=1),
        replace(snapshot(), key="changed"),
        replace(snapshot(), name="Changed"),
        replace(snapshot(), description="Changed"),
    ):
        assert replace(original, category_snapshots=(changed,)).digest != first.digest


@pytest.mark.parametrize("identity", [True, 0, -1, 2**63, "1", 1.0, None])
def test_source_identity_requires_exact_positive_signed_64_bits(
    identity: object,
) -> None:
    with pytest.raises(ValueError):
        # Exercise untrusted constructor values without weakening production annotations.
        stored_category_snapshots(
            [
                {
                    "source_id": identity,
                    "key": "verify",
                    "name": "Verify",
                    "description": "",
                }
            ]
        )


@pytest.mark.parametrize(
    "field,value",
    [
        ("key", ""),
        ("key", " "),
        ("key", "x" * 65),
        ("name", ""),
        ("name", "\t"),
        ("name", "x" * 121),
        ("description", "x" * 16001),
        ("key", 1),
        ("name", None),
        ("description", True),
    ],
)
def test_topic_text_is_bounded_without_coercion(field: str, value: object) -> None:
    with pytest.raises(ValueError):
        stored_category_snapshots(
            [
                {
                    "source_id": 1,
                    "key": "verify",
                    "name": "Verify",
                    "description": "",
                    field: value,
                }
            ]
        )


@pytest.mark.parametrize(
    "value",
    [
        None,
        {},
        "[]",
        [1],
        [{}],
        [{"source_id": 1}],
        [{"source_id": 1, "key": "k", "name": "N", "description": "", "extra": True}],
    ],
)
def test_stored_topic_shapes_are_closed(value: object) -> None:
    with pytest.raises(ValueError):
        stored_category_snapshots(value)


def test_duplicate_ids_keys_and_overlarge_manifests_are_rejected() -> None:
    for category_snapshots in [
        (snapshot(), snapshot()),
        (snapshot(), replace(snapshot(), source_id=2)),
        (snapshot(), replace(snapshot(), key="other")),
    ]:
        with pytest.raises(ValueError, match="unique"):
            validate_category_snapshots(category_snapshots)
    invalid_input_1 = tuple(
        CategorySnapshot(index + 1, f"key-{index}", "N", "") for index in range(101)
    )
    with pytest.raises(ValueError, match="bounded"):
        validate_category_snapshots(invalid_input_1)


def test_topic_order_and_tampering_are_retained_in_the_immutable_digest() -> None:
    second = CategorySnapshot(2, "second", "Second", "")
    first = replace(release_data(), category_snapshots=(snapshot(), second))
    assert (
        first.digest
        != replace(release_data(), category_snapshots=(second, snapshot())).digest
    )
    object.__setattr__(first.category_snapshots[0], "name", "Tampered")
    with pytest.raises(ValueError):
        first.verify()
