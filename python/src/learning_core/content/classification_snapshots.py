"Immutable snapshot descriptions scoped to a concrete lesson release."

from dataclasses import dataclass

type CategorySnapshotRow = dict[str, int | str]
MAX_CATEGORY_SNAPSHOTS = 100


@dataclass(frozen=True, slots=True)
class CategorySnapshot:
    source_id: int
    key: str
    name: str
    description: str

    def __post_init__(self) -> None:
        self.verify()

    def verify(self) -> None:
        if type(self.source_id) is not int or not 1 <= self.source_id <= 2**63 - 1:
            raise ValueError(
                "A positive exact signed-64-bit snapshot identity is required"
            )
        for value, maximum, required in (
            (self.key, 64, True),
            (self.name, 120, True),
            (self.description, 16000, False),
        ):
            if (
                type(value) is not str
                or len(value) > maximum
                or (required and not value.strip())
            ):
                raise ValueError("Category snapshot text exceeds its publication bounds")


def validate_category_snapshots(snapshots: tuple[CategorySnapshot, ...]) -> None:
    if type(snapshots) is not tuple or len(snapshots) > MAX_CATEGORY_SNAPSHOTS:
        raise ValueError("A bounded immutable snapshot tuple is required")
    for snapshot in snapshots:
        if not isinstance(snapshot, CategorySnapshot):
            raise ValueError("Explicit snapshot snapshots are required")
        snapshot.verify()
    if len({snapshot.source_id for snapshot in snapshots}) != len(snapshots) or len(
        {snapshot.key for snapshot in snapshots}
    ) != len(snapshots):
        raise ValueError("Category identities and keys must be unique within a release")


def category_snapshot_rows(
    snapshots: tuple[CategorySnapshot, ...],
) -> list[CategorySnapshotRow]:
    validate_category_snapshots(snapshots)
    return [
        {
            "source_id": snapshot.source_id,
            "key": snapshot.key,
            "name": snapshot.name,
            "description": snapshot.description,
        }
        for snapshot in snapshots
    ]


def _string(value: object) -> str:
    if type(value) is not str:
        raise ValueError("Stored snapshot text must be explicit strings")
    return value


def stored_category_snapshots(value: object) -> tuple[CategorySnapshot, ...]:
    if not isinstance(value, list) or len(value) > MAX_CATEGORY_SNAPSHOTS:
        raise ValueError("Stored snapshot snapshots require a bounded array")
    result = []
    for row in value:
        if not isinstance(row, dict) or set(row) != {
            "source_id",
            "key",
            "name",
            "description",
        }:
            raise ValueError("Stored snapshot fields disagree with the snapshot contract")
        identity: object = row["source_id"]
        if type(identity) is not int:
            raise ValueError("Stored snapshot identities must be exact integers")
        result.append(
            CategorySnapshot(
                identity,
                _string(row["key"]),
                _string(row["name"]),
                _string(row["description"]),
            )
        )
    snapshots = tuple(result)
    validate_category_snapshots(snapshots)
    return snapshots
