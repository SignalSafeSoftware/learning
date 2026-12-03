"""Exact bounded portable simulator JSON; provider validation remains hosted."""

import json
from collections.abc import Iterator
from math import copysign, isfinite

MAX_TEMPLATE_JSON_BYTES = 4_000_000
MAX_TEMPLATE_JSON_NODES = 100_000
MAX_TEMPLATE_JSON_DEPTH = 32
MAX_SAFE_INTEGER = 2**53 - 1


class TemplatePublicationConflict(ValueError):
    """Exact template content or retained provenance disagrees."""


def bounded_template_json(value: object) -> None:
    stack = [(value, 0)]
    nodes = 0
    while stack:
        item, depth = stack.pop()
        nodes += 1
        if nodes > MAX_TEMPLATE_JSON_NODES or depth > MAX_TEMPLATE_JSON_DEPTH:
            raise TemplatePublicationConflict(
                "Template JSON exceeds its structural bounds"
            )
        if isinstance(item, dict):
            _require_template_object_keys(item)
            stack.extend((child, depth + 1) for child in item.values())
        elif isinstance(item, list):
            stack.extend((child, depth + 1) for child in item)
        else:
            json_scalar(item)
    try:
        encoded = json.dumps(
            value, ensure_ascii=False, allow_nan=False, separators=(",", ":")
        ).encode("utf-8")
    except (ValueError, TypeError):
        raise TemplatePublicationConflict(
            "Template JSON cannot be encoded losslessly"
        ) from None
    if len(encoded) > MAX_TEMPLATE_JSON_BYTES:
        raise TemplatePublicationConflict("Template JSON exceeds its explicit byte bound")


def require_native_text(item: str) -> None:
    if "\x00" in item:
        raise TemplatePublicationConflict(
            "Template JSON text cannot contain a NUL character"
        )
    try:
        item.encode("utf-8")
    except UnicodeEncodeError:
        raise TemplatePublicationConflict(
            "Template JSON text requires valid UTF-8"
        ) from None


def json_scalar(item: object) -> None:
    if type(item) is str:
        require_native_text(item)
    elif type(item) is int:
        if abs(item) > MAX_SAFE_INTEGER:
            raise TemplatePublicationConflict(
                "Template JSON integers must be lossless in device hosts"
            )
    elif type(item) is float:
        if not isfinite(item):
            raise TemplatePublicationConflict("Template JSON numbers must be finite")
        if item == 0 and copysign(1, item) < 0:
            raise TemplatePublicationConflict(
                "Negative zero cannot be retained by native JSON storage"
            )
        if item.is_integer() and abs(item) > MAX_SAFE_INTEGER:
            raise TemplatePublicationConflict(
                "Integral template JSON numbers must be lossless in device hosts"
            )
    elif item is not None and type(item) not in {str, bool}:
        raise TemplatePublicationConflict(
            "Template content must contain only JSON values"
        )


def require_portable_template_keys(value: object) -> None:
    """Bound raw transport work and forbid keys browser object parsers discard."""
    pending: list[tuple[Iterator[object], int]] = [(iter((value,)), 0)]
    nodes = 0
    while pending:
        iterator, depth = pending[-1]
        try:
            item = next(iterator)
        except StopIteration:
            pending.pop()
            continue
        nodes += 1
        if nodes > MAX_TEMPLATE_JSON_NODES + 8 or depth > MAX_TEMPLATE_JSON_DEPTH:
            raise TemplatePublicationConflict(
                "Template JSON exceeds its structural transport bounds"
            )
        if isinstance(item, dict):
            _require_transport_object_keys(item)
            pending.append((iter(item.values()), depth + 1))
        elif isinstance(item, (list, tuple)):
            pending.append((iter(item), depth + 1))
        else:
            json_scalar(item)


def _require_template_object_keys(item: dict[str, object]) -> None:
    if any(type(key) is not str or key == "__proto__" for key in item):
        raise TemplatePublicationConflict(
            "Template JSON keys must be portable strings; __proto__ is unsupported"
        )
    for key in item:
        require_native_text(key)


def _require_transport_object_keys(item: dict[str, object]) -> None:
    if any(type(key) is not str or key == "__proto__" for key in item):
        raise TemplatePublicationConflict(
            "The JSON key __proto__ is not portable to browser parsers"
        )
    for key in item:
        json_scalar(key)
