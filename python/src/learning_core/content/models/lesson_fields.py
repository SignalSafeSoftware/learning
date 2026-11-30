from typing import Annotated

from pydantic import BaseModel, Field, StrictStr

from learning_core.content.contracts.lesson_slides import LessonSlideDocument
from learning_core.content.models.categories import ContentCategories


class LessonMetadataFields(BaseModel):
    key: Annotated[StrictStr, Field(max_length=50)]
    title: Annotated[StrictStr, Field(max_length=200)]
    short_takeaway: Annotated[StrictStr, Field(max_length=200)]
    description: StrictStr
    category: Annotated[StrictStr, Field(max_length=64)]
    summary: StrictStr
    content_markdown: StrictStr
    content_json: LessonSlideDocument | None = Field(
        default=None, exclude_if=lambda value: value is None
    )


class PublishedLessonContentFields(LessonMetadataFields):
    """Catalogue storage limits also apply while composing a publication draft."""

    category: Annotated[StrictStr, Field(max_length=64)] = Field(default_factory=str)
    categories: ContentCategories = Field(
        default_factory=list, exclude_if=lambda value: not value
    )
    description: Annotated[StrictStr, Field(max_length=16000)]
    summary: Annotated[StrictStr, Field(max_length=32000)]
    content_markdown: Annotated[StrictStr, Field(max_length=1000000)]
