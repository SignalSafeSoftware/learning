"""Portable mocked Page values and persistence columns; hosts own retention and access."""

from typing import Annotated

from pydantic import Field, StrictStr
from sqlalchemy import JSON, BigInteger, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column

from learning_core.content.contracts.identities import WireIntId
from learning_core.content.models.categories import ContentCategories
from learning_core.content.models.common import ClosedModel

MAX_PAGE_CONTENT_CHARACTERS = 50_000


class PageContentValues(ClosedModel):
    key: Annotated[
        StrictStr,
        Field(
            min_length=1,
            max_length=64,
            pattern=r"^[a-z0-9][a-z0-9_-]*$",
            examples=["example_page"],
        ),
    ]
    name: Annotated[StrictStr, Field(min_length=1, max_length=120, pattern=r"\S")]
    url: Annotated[
        StrictStr,
        Field(
            min_length=1,
            max_length=2048,
            pattern=r"^https?://[^\s/@?#]+(?:[/?#][^\s]*)?$",
            examples=["https://example.test/page"],
        ),
    ]
    content: Annotated[StrictStr, Field(max_length=MAX_PAGE_CONTENT_CHARACTERS)]


class PageValues(PageContentValues):
    categories: ContentCategories = Field(
        default_factory=list, json_schema_extra={"uniqueItems": True}
    )


class PageRecord(PageValues):
    id: WireIntId
    categories: ContentCategories = Field(json_schema_extra={"uniqueItems": True})


PageVersionId = Annotated[
    StrictStr,
    Field(pattern=r"^[a-f0-9]{64}$", min_length=64, max_length=64, examples=["a" * 64]),
]


class PageVersionRecord(PageContentValues):
    id: PageVersionId


class PageColumns:
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    key: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    url: Mapped[str] = mapped_column(String(2048), nullable=False)
    categories: Mapped[list[str]] = mapped_column(
        JSON, nullable=False, default=list, server_default=text("'[]'")
    )
    content: Mapped[str] = mapped_column(Text, nullable=False)


class PageVersionColumns:
    """Immutable rendered bytes, independent of mutable catalogue rows."""

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    key: Mapped[str] = mapped_column(String(64), nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    url: Mapped[str] = mapped_column(String(2048), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
