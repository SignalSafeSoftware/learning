"""Application JSON safety without changing existing scalar normalization."""

from typing import Annotated

from api_philosophy import json_boundary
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

_json_object: TypeAdapter[JsonObject] = TypeAdapter(dict[str, JsonValue])


def require_json_object(value: object) -> JsonObject:
    """Narrow cached/domain extension data before consumers use its nested values."""
    if json_boundary.nonfinite_path(value) is not None:
        raise ValueError("Expected finite JSON object values")
    return _json_object.validate_python(value, strict=True)
