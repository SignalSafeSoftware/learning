"""Application JSON safety without changing existing scalar normalization."""

from collections.abc import Iterator, Mapping
from math import isfinite
from typing import Annotated

from pydantic import Field, TypeAdapter

type JsonValue = (
    str
    | int
    | Annotated[float, Field(allow_inf_nan=False)]
    | bool
    | list[JsonValue]
    | dict[str, JsonValue]
    | None
)
type JsonObject = dict[str, JsonValue]


type JsonPath = tuple[str | int, ...]


def _nonfinite_number(value: object) -> bool:
    if not isinstance(value, (int, float)) or isinstance(value, bool):
        return False
    try:
        return not isfinite(value)
    except OverflowError:
        return True


def _children(value: object, path: JsonPath) -> Iterator[tuple[JsonPath, object]]:
    if isinstance(value, Mapping):
        for key, item in value.items():
            yield (*path, str(key)), item
    elif isinstance(value, (list, tuple)):
        for index, item in enumerate(value):
            yield (*path, index), item


def nonfinite_path(value: object, path: JsonPath = ()) -> JsonPath | None:
    """Walk in diagnostic order without recursion; reject cycles and overflow.

    Only ancestors are active: repeated references to an acyclic value remain
    valid. Iterators avoid copying wide containers into the traversal stack.
    """
    stack: list[tuple[Iterator[tuple[JsonPath, object]], int | None]] = [
        (iter(((path, value),)), None)
    ]
    active: set[int] = set()
    while stack:
        items, container_id = stack[-1]
        try:
            item_path, item = next(items)
        except StopIteration:
            stack.pop()
            if container_id is not None:
                active.remove(container_id)
            continue
        if _nonfinite_number(item):
            return item_path
        if isinstance(item, (Mapping, list, tuple)):
            if id(item) in active:
                raise ValueError(f"Cyclic JSON container at {item_path!r}")
            active.add(id(item))
            stack.append((_children(item, item_path), id(item)))
    return None


_json_object: TypeAdapter[JsonObject] = TypeAdapter(dict[str, JsonValue])


def require_json_object(value: object) -> JsonObject:
    """Narrow cached/domain extension data before consumers use its nested values."""
    if nonfinite_path(value) is not None:
        raise ValueError("Expected finite JSON object values")
    return _json_object.validate_python(value, strict=True)
