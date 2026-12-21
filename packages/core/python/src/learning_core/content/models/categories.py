"""Strict category selections shared by content publication and draft contracts."""

from typing import Annotated

from pydantic import AfterValidator, Field, StrictStr

from learning_core.common.text import NONBLANK_PATTERN


def _unique_categories(values: list[str]) -> list[str]:
    if len(set(values)) != len(values):
        raise ValueError("Content categories must be unique")
    return values


ContentCategory = Annotated[
    StrictStr, Field(min_length=1, max_length=64, pattern=NONBLANK_PATTERN)
]
ContentCategories = Annotated[
    list[ContentCategory], Field(max_length=100), AfterValidator(_unique_categories)
]
