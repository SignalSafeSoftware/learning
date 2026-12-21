"""Strict versioned Puck lesson document shared by staff and customer APIs."""

from itertools import pairwise
from typing import Annotated, Literal, Self

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)

from learning_core.content.contracts.device_contract import validate_device_json
from learning_core.content.contracts.json_boundary import JsonObject
from learning_core.content.contracts.lesson_simulator_sources import (
    LessonSimulatorSource,
)
from learning_core.content.contracts.lesson_slide_bootstrap import (
    BootstrapBackground,
    BootstrapBlock,
    BootstrapProps,
    SlideAppearance,
    SlideRootContainer,
    validate_bootstrap_tree,
    validate_slide_url,
)
from learning_core.content.contracts.lesson_slide_interactions import (
    InteractionBlock,
    validate_interaction_references,
)
from learning_core.content.contracts.lesson_timeline import (
    Identity,
    SlideCursorEvent,
    SlideTimelineEvent,
)


class SlideModel(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", hide_input_in_errors=True)


Text = Annotated[str, Field(max_length=32000)]


class SlideNarration(SlideModel):
    enabled: bool
    voice: Annotated[str, Field(max_length=1000)]


class SlideSimulatorSnapshot(SlideModel):
    simulator: Annotated[JsonObject, AfterValidator(validate_device_json)]
    simulator_source: LessonSimulatorSource | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    simulator_content: JsonObject | None = Field(
        default=None, exclude_if=lambda value: value is None
    )


class SlideSimulatorLayout(SlideModel):
    visible: bool
    size: Literal["small", "medium", "large"]
    position: Literal["left", "right"]
    snapshot: SlideSimulatorSnapshot | None = Field(
        default=None, exclude_if=lambda value: value is None
    )


class PuckRootProps(SlideModel):
    title: Annotated[str, Field(max_length=200)]
    simulator: SlideSimulatorLayout
    container: SlideRootContainer | None = Field(
        default=None, exclude_if=lambda value: value is None
    )


class PuckRoot(SlideModel):
    props: PuckRootProps


class SlideTextProps(SlideAppearance):
    id: Identity
    text: Text
    parentId: Identity | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    alignment: Literal["start", "center", "end"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    spacing: Literal["compact", "normal", "relaxed"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )


class SlideHeadingProps(SlideTextProps):
    level: Literal[1, 2, 3, 4, 5, 6] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )

    @field_validator("level", mode="before")
    @classmethod
    def strict_level(cls, value: object) -> object:
        if value is not None and type(value) is not int:
            raise ValueError("Heading level must be an integer")
        return value


class SlideCalloutProps(SlideTextProps):
    variant: (
        Literal["primary", "secondary", "success", "info", "warning", "danger"] | None
    ) = Field(default=None, exclude_if=lambda value: value is None)
    showAfterSeconds: Annotated[float, Field(ge=0, le=120, allow_inf_nan=False)]
    hideAfterSeconds: Annotated[float, Field(ge=0, le=120, allow_inf_nan=False)]

    @model_validator(mode="after")
    def interval(self) -> Self:
        if self.hideAfterSeconds <= self.showAfterSeconds:
            raise ValueError("Callout hide time must follow show time")
        return self


class SlideHeading(SlideModel):
    type: Literal["Heading"]
    props: SlideHeadingProps


class SlideParagraph(SlideModel):
    type: Literal["Paragraph"]
    props: SlideTextProps


class SlideCallout(SlideModel):
    type: Literal["Callout"]
    props: SlideCalloutProps


class SlideImageProps(SlideAppearance):
    roundedCircle: bool | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    objectFit: Literal["contain", "cover", "fill", "scale-down", "none"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    aspectRatio: Literal["1x1", "4x3", "16x9", "21x9"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    thumbnail: bool | None = Field(default=None, exclude_if=lambda value: value is None)
    id: Identity
    src: Annotated[str, Field(max_length=2048)]
    alt: Annotated[str, Field(max_length=1000)]
    caption: Annotated[str, Field(max_length=2000)]
    size: Literal["small", "medium", "large", "full"]
    alignment: Literal["start", "center", "end"]
    parentId: Identity | None = Field(
        default=None, exclude_if=lambda value: value is None
    )


class SlideImage(SlideModel):
    type: Literal["Image"]
    props: SlideImageProps


class SlideRowProps(SlideAppearance):
    # Rows accept stretch alignment; BootstrapProps represents text alignment.
    cssClasses: (
        Annotated[str, Field(max_length=1024, pattern=r"^[a-zA-Z0-9_ :.-]*$")] | None
    ) = Field(default=None, exclude_if=lambda value: value is None)
    colorMode: Literal["light", "dark"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    id: Identity
    parentId: Identity | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    alignment: Literal["start", "center", "end", "stretch"]
    spacing: Literal["compact", "normal", "relaxed"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    background: BootstrapBackground | None = Field(
        default=None, exclude_if=lambda value: value is None
    )

    columns: Annotated[int, Field(ge=1, le=6)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    columnsSm: Annotated[int, Field(ge=1, le=6)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    columnsMd: Annotated[int, Field(ge=1, le=6)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    columnsLg: Annotated[int, Field(ge=1, le=6)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    columnsXl: Annotated[int, Field(ge=1, le=6)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    columnsXxl: Annotated[int, Field(ge=1, le=6)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    gutterXSm: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    gutterXMd: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    gutterXLg: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    gutterXXl: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    gutterXXxl: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    gutterYSm: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    gutterYMd: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    gutterYLg: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    gutterYXl: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    gutterYXxl: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    wrap: bool | None = Field(default=None, exclude_if=lambda value: value is None)

    horizontalGap: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    verticalGap: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    justify: Literal["start", "center", "end", "between", "around", "evenly"] | None = (
        Field(default=None, exclude_if=lambda value: value is None)
    )
    gap: Annotated[int, Field(ge=0, le=5)]


class SlideColumnProps(BootstrapProps):
    mobileOffset: Annotated[int, Field(ge=0, le=11)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    mobileOrder: Annotated[int, Field(ge=-1, le=6)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    widthMode: Literal["fixed", "equal", "auto"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    mobileWidthMode: Literal["fixed", "equal", "auto"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    smallWidthMode: Literal["fixed", "equal", "auto"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    mediumWidthMode: Literal["fixed", "equal", "auto"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    largeWidthMode: Literal["fixed", "equal", "auto"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    extraLargeWidthMode: Literal["fixed", "equal", "auto"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    extraExtraLargeWidthMode: Literal["fixed", "equal", "auto"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    extraExtraLargeWidth: Annotated[int, Field(ge=1, le=12)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    smallOffset: Annotated[int, Field(ge=0, le=11)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    smallOrder: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    mediumOffset: Annotated[int, Field(ge=0, le=11)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    mediumOrder: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    largeOffset: Annotated[int, Field(ge=0, le=11)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    largeOrder: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    extraLargeOffset: Annotated[int, Field(ge=0, le=11)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    extraLargeOrder: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    extraExtraLargeOffset: Annotated[int, Field(ge=0, le=11)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    extraExtraLargeOrder: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )

    smallWidth: Annotated[int, Field(ge=1, le=12)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    mediumWidth: Annotated[int, Field(ge=1, le=12)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    largeWidth: Annotated[int, Field(ge=1, le=12)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    extraLargeWidth: Annotated[int, Field(ge=1, le=12)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    offset: Annotated[int, Field(ge=0, le=11)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    order: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )

    id: Identity
    parentId: Identity
    width: Annotated[int, Field(ge=1, le=12)]
    mobileWidth: Annotated[int, Field(ge=1, le=12)]


class SlideRow(SlideModel):
    type: Literal["Row"]
    props: SlideRowProps


class SlideColumn(SlideModel):
    type: Literal["Column"]
    props: SlideColumnProps


class PuckSlideContent(SlideModel):
    root: PuckRoot
    content: Annotated[
        list[
            Annotated[
                SlideHeading
                | SlideParagraph
                | SlideCallout
                | SlideImage
                | SlideRow
                | SlideColumn
                | BootstrapBlock
                | InteractionBlock,
                Field(discriminator="type"),
            ]
        ],
        Field(max_length=100),
    ]

    @model_validator(mode="after")
    def identities(self) -> Self:
        ids = [block.props.id for block in self.content]
        if len(ids) != len(set(ids)) or "__simulator__" in ids:
            raise ValueError(
                "Block identities must be unique and cannot use the simulator identity"
            )
        blocks = {
            block.props.id: (block.type, block.props.parentId) for block in self.content
        }
        validate_bootstrap_tree(blocks)
        validate_interaction_references(list(self.content))
        for block in self.content:
            parent_id = block.props.parentId
            if (
                parent_id
                and blocks[parent_id][0] == "Cite"
                and (block.type != "Text" or block.props.element != "span")
            ):
                raise ValueError("Citations contain inline span text only")
        return self


class LessonSlide(SlideModel):
    id: Identity
    title: Annotated[str, Field(min_length=1, max_length=200)]
    body: Annotated[str, Field(max_length=32000)]
    note: Annotated[str, Field(max_length=32000)]
    transition: Literal["none", "fade", "slide", "zoom"]
    durationMs: Annotated[int, Field(ge=1000, le=120000)]
    events: Annotated[list[SlideTimelineEvent], Field(max_length=30)]

    @model_validator(mode="after")
    def timeline(self) -> Self:
        if len({event.id for event in self.events}) != len(self.events) or any(
            event.atMs > self.durationMs for event in self.events
        ):
            raise ValueError(
                "Events require unique identities and must fit the slide duration"
            )
        cursor_intervals = sorted(
            (event.atMs, event.end_ms)
            for event in self.events
            if isinstance(event, SlideCursorEvent)
        )
        if any(end > self.durationMs for _, end in cursor_intervals):
            raise ValueError(
                "Cursor motion and its click ring must fit the slide duration"
            )
        if any(
            start < previous_end
            for (_, previous_end), (start, _) in pairwise(cursor_intervals)
        ):
            raise ValueError("Cursor motion and click intervals cannot overlap")
        return self


class SlideLesson(SlideModel):
    format: Literal["deliveryplus-slides-v3"]
    slides: Annotated[list[LessonSlide], Field(min_length=1, max_length=100)]


class LessonSlideDocument(SlideModel):
    version: Literal[3]

    @field_validator("version", mode="before")
    @classmethod
    def exact_version(cls, value: object) -> object:
        if type(value) is not int:
            raise ValueError("Slide document version must be an exact integer")
        return value

    narration: SlideNarration
    lesson: SlideLesson
    content: Annotated[dict[Identity, PuckSlideContent], Field(max_length=100)]
    simulator: Annotated[JsonObject, AfterValidator(validate_device_json)]
    simulator_source: LessonSimulatorSource | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    simulator_content: JsonObject | None = Field(
        default=None, exclude_if=lambda value: value is None
    )

    @model_validator(mode="after")
    def image_urls(self) -> Self:
        for content in self.content.values():
            for block in content.content:
                if block.type == "Image" and block.props.src:
                    validate_slide_url(block.props.src)
        return self

    @model_validator(mode="after")
    def slide_identities(self) -> Self:
        ids = [slide.id for slide in self.lesson.slides]
        if len(ids) != len(set(ids)) or set(ids) != set(self.content):
            raise ValueError("Every slide must have exactly one content document")
        return self
