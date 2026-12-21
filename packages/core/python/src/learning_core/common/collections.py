"""Cross-surface invariants for counted collection windows."""

from collections.abc import Hashable, Sequence
from typing import Protocol, overload


def counted_page_size(total: int, position: int, limit: int) -> int:
    return min(limit, max(0, total - position))


class CountedPage(Protocol):
    @property
    def total(self) -> int: ...

    @property
    def page(self) -> int: ...

    @property
    def limit(self) -> int: ...


@overload
def coherent_page(
    identities: Sequence[Hashable],
    total: CountedPage,
    *,
    max_position: int | None = None,
    message: str | None = None,
) -> None: ...


@overload
def coherent_page(
    identities: Sequence[Hashable],
    total: int,
    position: int,
    limit: int,
    *,
    max_position: int | None = None,
    message: str | None = None,
) -> None: ...


def coherent_page(
    identities: Sequence[Hashable],
    total: CountedPage | int,
    position: int | None = None,
    limit: int | None = None,
    *,
    max_position: int | None = None,
    message: str | None = None,
) -> None:
    if not isinstance(total, int):
        window = total
        total, position, limit = window.total, window.page * window.limit, window.limit
    if position is None or limit is None:
        raise TypeError("Numeric counted pages require position and limit")
    if max_position is not None and position > max_position:
        raise ValueError(message or "Counted page exceeds its supported position")
    if len(identities) != counted_page_size(total, position, limit) or len(
        set(identities)
    ) != len(identities):
        raise ValueError(message or "Central record counted page disagrees")
