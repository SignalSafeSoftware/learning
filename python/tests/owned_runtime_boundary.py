"""Exercise runtime guards with values arriving outside the typed Python API."""

from collections.abc import Callable


def invoke_untyped(
    boundary: Callable[..., object], /, *values: object, **keywords: object
) -> object:
    """Preserve malformed inputs while exposing only an object-shaped test boundary."""
    return boundary(*values, **keywords)
