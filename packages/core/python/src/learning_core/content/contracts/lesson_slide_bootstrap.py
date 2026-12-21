"""Finite Bootstrap slide blocks and safe semantic inline markup for document v3."""

import re
from collections.abc import Mapping
from html.parser import HTMLParser
from typing import Annotated, Literal, Self
from urllib.parse import urlsplit

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from learning_core.content.contracts.lesson_timeline import Identity

BootstrapBackground = Literal[
    "primary",
    "secondary",
    "success",
    "info",
    "warning",
    "danger",
    "light",
    "dark",
    "body",
    "transparent",
]
BootstrapVariant = Literal[
    "primary", "secondary", "success", "info", "warning", "danger", "light", "dark"
]
InlineText = Annotated[str, Field(max_length=32000)]
SafeUrl = Annotated[str, Field(min_length=1, max_length=2048)]


def validate_slide_url(value: str, *, allow_contact: bool = False) -> str:
    if (
        value != value.strip()
        or any(char.isspace() or ord(char) < 32 or ord(char) == 127 for char in value)
        or "\\" in value
    ):
        raise ValueError("Slide URLs cannot contain whitespace controls or backslashes")
    parts = urlsplit(value)
    _ = parts.port  # Validate malformed or out-of-range URL ports.
    if value.startswith("//") or parts.username is not None or parts.password is not None:
        raise ValueError(
            "Slide URLs cannot contain network-relative paths or credentials"
        )
    if parts.scheme:
        if (
            allow_contact
            and parts.scheme.lower() in {"mailto", "tel"}
            and parts.path
            and not parts.netloc
        ):
            return value
        if parts.scheme.lower() not in {"https", "http"} or not parts.hostname:
            raise ValueError("Slide URLs require HTTP or HTTPS")
    elif not value.startswith(("/", "#")):
        raise ValueError("Slide URLs require an absolute web URL, local path or fragment")
    return value


def _validate_inline_attributes(tag: str, attrs: list[tuple[str, str | None]]) -> None:
    allowed = {"title", "lang", "dir", "class"}
    allowed.update(
        {"a": {"href", "target", "rel"}, "q": {"cite"}, "time": {"datetime"}}.get(
            tag, set()
        )
    )
    if len({key for key, _ in attrs}) != len(attrs):
        raise ValueError("Rich text attributes must be unique")
    for key, value in attrs:
        if key not in allowed or value is None or len(value) > 2048:
            raise ValueError("Rich text attributes are not allowed")
        _validate_inline_attribute_value(key, value)


class _InlineMarkup(HTMLParser):
    tags = frozenset(
        {
            "a",
            "abbr",
            "b",
            "bdi",
            "bdo",
            "br",
            "cite",
            "code",
            "del",
            "dfn",
            "em",
            "i",
            "ins",
            "kbd",
            "mark",
            "q",
            "s",
            "samp",
            "small",
            "span",
            "strong",
            "sub",
            "sup",
            "time",
            "u",
            "var",
            "wbr",
        }
    )

    def __init__(self) -> None:
        super().__init__(convert_charrefs=False)
        self.stack: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag not in self.tags:
            raise ValueError("Rich text supports semantic inline tags only")
        _validate_inline_attributes(tag, attrs)
        if tag == "a" and "a" in self.stack:
            raise ValueError("Links cannot be nested")
        if tag not in {"br", "wbr"}:
            self.stack.append(tag)

    def handle_endtag(self, tag: str) -> None:
        if not self.stack or self.stack.pop() != tag:
            raise ValueError("Rich text tags must be balanced")

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag not in {"br", "wbr"}:
            raise ValueError("Only line breaks may be self-closing")
        self.handle_starttag(tag, attrs)

    def handle_data(self, data: str) -> None:
        if "<" in data:
            raise ValueError("Literal markup delimiters must be escaped")

    def handle_comment(self, data: str) -> None:
        del data
        raise ValueError("Rich text comments are not supported")

    def handle_decl(self, decl: str) -> None:
        del decl
        raise ValueError("Rich text declarations are not supported")

    def unknown_decl(self, data: str) -> None:
        del data
        raise ValueError("Rich text declarations are not supported")

    def handle_pi(self, data: str) -> None:
        del data
        raise ValueError("Rich text instructions are not supported")


def validate_inline_html(value: str) -> str:
    parser = _InlineMarkup()
    parser.feed(value)
    parser.close()
    if parser.stack:
        raise ValueError("Rich text tags must be balanced")
    return value


class BootstrapModel(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", hide_input_in_errors=True)


class SlideRootContainer(BootstrapModel):
    fluid: bool | Literal["sm", "md", "lg", "xl", "xxl"] = True
    padding: Annotated[int, Field(ge=0, le=5)] = 3
    background: BootstrapBackground = "transparent"


_SPACING_LENGTH = re.compile(
    r"^(?:\d+(?:\.\d+)?|\.\d+)(?:px|rem|em|%)(?![\s\S])", re.ASCII
)
SpacingLength = Annotated[
    str,
    Field(
        max_length=32,
        pattern=_SPACING_LENGTH,
        # JSON Schema cannot carry Python's ASCII flag.
        json_schema_extra={"pattern": _SPACING_LENGTH.pattern.replace(r"\d", "[0-9]")},
    ),
]
SpacingValue = Annotated[int, Field(ge=0, le=5)] | SpacingLength


class SlideAppearance(BootstrapModel):
    """Optional Bootstrap presentation controls shared by every authored block."""

    display: (
        Literal["none", "block", "inline", "inline-block", "flex", "inline-flex", "grid"]
        | None
    ) = Field(default=None, exclude_if=lambda value: value is None)
    displaySm: (
        Literal["none", "block", "inline", "inline-block", "flex", "inline-flex", "grid"]
        | None
    ) = Field(default=None, exclude_if=lambda value: value is None)
    displayMd: (
        Literal["none", "block", "inline", "inline-block", "flex", "inline-flex", "grid"]
        | None
    ) = Field(default=None, exclude_if=lambda value: value is None)
    displayLg: (
        Literal["none", "block", "inline", "inline-block", "flex", "inline-flex", "grid"]
        | None
    ) = Field(default=None, exclude_if=lambda value: value is None)
    displayXl: (
        Literal["none", "block", "inline", "inline-block", "flex", "inline-flex", "grid"]
        | None
    ) = Field(default=None, exclude_if=lambda value: value is None)
    displayXxl: (
        Literal["none", "block", "inline", "inline-block", "flex", "inline-flex", "grid"]
        | None
    ) = Field(default=None, exclude_if=lambda value: value is None)
    overflow: Literal["visible", "hidden", "auto", "scroll"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    overflowX: Literal["visible", "hidden", "auto", "scroll"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    overflowY: Literal["visible", "hidden", "auto", "scroll"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    opacity: Annotated[int, Field(ge=0, le=100)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    minWidth: SpacingLength | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    maxWidth: SpacingLength | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    minHeight: SpacingLength | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    maxHeight: SpacingLength | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    textDecoration: Literal["none", "underline", "line-through"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    objectPosition: Literal["center", "top", "bottom", "left", "right"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    flexGrow: bool | None = Field(default=None, exclude_if=lambda value: value is None)
    flexShrink: bool | None = Field(default=None, exclude_if=lambda value: value is None)
    alignSelf: Literal["auto", "start", "end", "center", "baseline", "stretch"] | None = (
        Field(default=None, exclude_if=lambda value: value is None)
    )
    ariaLabel: Annotated[str, Field(max_length=1000)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    marginSm: Annotated[str, Field(max_length=160)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    marginMd: Annotated[str, Field(max_length=160)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    marginLg: Annotated[str, Field(max_length=160)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    marginXl: Annotated[str, Field(max_length=160)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    marginXxl: Annotated[str, Field(max_length=160)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    paddingSm: Annotated[str, Field(max_length=160)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    paddingMd: Annotated[str, Field(max_length=160)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    paddingLg: Annotated[str, Field(max_length=160)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    paddingXl: Annotated[str, Field(max_length=160)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    paddingXxl: Annotated[str, Field(max_length=160)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )

    background: BootstrapBackground | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    marginTop: SpacingValue | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    marginBottom: SpacingValue | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    marginStart: SpacingValue | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    marginEnd: SpacingValue | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    paddingTop: SpacingValue | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    paddingBottom: SpacingValue | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    paddingStart: SpacingValue | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    paddingEnd: SpacingValue | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    textColor: (
        Literal[
            "primary",
            "secondary",
            "success",
            "danger",
            "warning",
            "info",
            "light",
            "dark",
            "body",
            "muted",
            "white",
        ]
        | None
    ) = Field(default=None, exclude_if=lambda value: value is None)
    fontSize: Annotated[int, Field(ge=1, le=6)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    fontWeight: Literal["light", "normal", "medium", "semibold", "bold"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    lineHeight: Literal["1", "sm", "base", "lg"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    textTransform: Literal["lowercase", "uppercase", "capitalize"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    textWrap: Literal["wrap", "nowrap", "break"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    displayHeading: Annotated[int, Field(ge=1, le=6)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    border: Literal["all", "top", "bottom", "start", "end", "none"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    borderColor: BootstrapVariant | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    borderWidth: Annotated[int, Field(ge=1, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    rounded: Literal["0", "1", "2", "3", "4", "5", "circle", "pill"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    shadow: Literal["none", "sm", "normal", "lg"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    widthValue: Literal["auto", "25", "50", "75", "100"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    heightValue: Literal["auto", "25", "50", "75", "100"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    verticalAlign: Literal["baseline", "top", "middle", "bottom"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )

    @model_validator(mode="after")
    def responsive_spacing(self) -> Self:
        for prefix in ("margin", "padding"):
            for suffix in ("Sm", "Md", "Lg", "Xl", "Xxl"):
                value = getattr(self, prefix + suffix)
                if value is None:
                    continue
                _require_responsive_spacing(value)
        return self


class BootstrapProps(SlideAppearance):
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
    alignment: Literal["start", "center", "end"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    spacing: Literal["compact", "normal", "relaxed"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    background: BootstrapBackground | None = Field(
        default=None, exclude_if=lambda value: value is None
    )


class ContainerProps(BootstrapProps):
    fluid: bool | Literal["sm", "md", "lg", "xl", "xxl"] = False
    padding: Annotated[int, Field(ge=0, le=5)] = 3


class RichTextProps(BootstrapProps):
    text: InlineText
    format: Literal["plain", "html"]

    @model_validator(mode="after")
    def safe_markup(self) -> Self:
        if self.format == "html":
            validate_inline_html(self.text)
        return self


class SemanticTextProps(RichTextProps):
    element: Literal[
        "p",
        "h1",
        "h2",
        "h3",
        "h4",
        "h5",
        "h6",
        "div",
        "span",
        "lead",
        "legend",
        "label",
        "small",
    ]


class TableProps(BootstrapProps):
    striped: bool = False
    bordered: bool = False
    hover: bool = False
    responsive: bool = True
    compact: bool | None = Field(default=None, exclude_if=lambda value: value is None)
    borderless: bool | None = Field(default=None, exclude_if=lambda value: value is None)
    stripedColumns: bool | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    variant: BootstrapVariant | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    captionTop: bool | None = Field(default=None, exclude_if=lambda value: value is None)
    responsiveBreakpoint: Literal["sm", "md", "lg", "xl", "xxl"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )


class TableCellProps(BootstrapProps):
    colSpan: Annotated[int, Field(ge=1, le=12)] = 1
    rowSpan: Annotated[int, Field(ge=1, le=100)] = 1


class TableHeaderProps(TableCellProps):
    scope: Literal["col", "row", "colgroup", "rowgroup"] = "col"


class CloseButtonProps(BootstrapProps):
    disabled: bool = False
    label: Annotated[str, Field(min_length=1, max_length=200)] = "Close"


class PlaceholderProps(BootstrapProps):
    xs: Annotated[int, Field(ge=1, le=12)] = 6
    sm: Annotated[int, Field(ge=1, le=12)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    md: Annotated[int, Field(ge=1, le=12)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    lg: Annotated[int, Field(ge=1, le=12)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    xl: Annotated[int, Field(ge=1, le=12)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    xxl: Annotated[int, Field(ge=1, le=12)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    animation: Literal["glow", "wave"] | None = Field(
        default="glow", exclude_if=lambda value: value is None
    )
    size: Literal["xs", "sm", "lg"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    variant: BootstrapVariant = "secondary"


class PlaceholderButtonProps(PlaceholderProps):
    size: Literal["sm", "lg"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )


class SpinnerProps(BootstrapProps):
    animation: Literal["border", "grow"] = "border"
    variant: BootstrapVariant = "primary"
    size: Literal["sm"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    label: Annotated[str, Field(min_length=1, max_length=200)] = "Loading..."


class BadgeProps(BootstrapProps):
    element: Literal["div", "span"] = "span"
    text: Annotated[str, Field(max_length=2000)]
    variant: BootstrapVariant = "primary"
    pill: bool = False


class ListGroupProps(BootstrapProps):
    numbered: bool = False
    horizontal: bool = False
    horizontalBreakpoint: Literal["sm", "md", "lg", "xl", "xxl"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    flush: bool = False


class ListGroupItemProps(BootstrapProps):
    variant: BootstrapVariant | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    active: bool = False
    disabled: bool = False


class CardTitleProps(RichTextProps):
    element: Literal["h1", "h2", "h3", "h4", "h5", "h6"] = "h5"


class CardSubtitleProps(RichTextProps):
    element: Literal["h1", "h2", "h3", "h4", "h5", "h6"] = "h6"


class CardLinkProps(BootstrapProps):
    text: Annotated[str, Field(max_length=2000)]
    href: SafeUrl

    @field_validator("href")
    @classmethod
    def safe_link(cls, value: str) -> str:
        return validate_slide_url(value, allow_contact=True)


class CardImageProps(BootstrapProps):
    objectFit: Literal["contain", "cover", "fill", "scale-down", "none"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    aspectRatio: Literal["1x1", "4x3", "16x9", "21x9"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    thumbnail: bool | None = Field(default=None, exclude_if=lambda value: value is None)
    src: Annotated[str, Field(max_length=2048)]
    alt: Annotated[str, Field(max_length=1000)]
    position: Literal["top", "bottom"] = "top"

    @field_validator("src")
    @classmethod
    def safe_image(cls, value: str) -> str:
        if not value:
            return value
        if value.startswith("#"):
            raise ValueError("An image requires a web URL or local path")
        return validate_slide_url(value)


class StackProps(BootstrapProps):
    directionSm: Literal["horizontal", "vertical"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    gapSm: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    directionMd: Literal["horizontal", "vertical"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    gapMd: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    directionLg: Literal["horizontal", "vertical"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    gapLg: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    directionXl: Literal["horizontal", "vertical"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    gapXl: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    directionXxl: Literal["horizontal", "vertical"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    gapXxl: Annotated[int, Field(ge=0, le=5)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )

    direction: Literal["horizontal", "vertical"] = "vertical"
    gap: Annotated[int, Field(ge=0, le=5)] = 3
    justify: Literal["start", "center", "end", "between", "around", "evenly"] = "start"
    align: Literal["start", "center", "end", "stretch"] = "stretch"
    wrap: bool = True


class DividerProps(BootstrapProps):
    direction: Literal["horizontal", "vertical"] = "horizontal"


class AlertProps(BootstrapProps):
    dismissible: bool = False
    variant: BootstrapVariant = "info"


class ContentListProps(BootstrapProps):
    ordered: bool = False
    unstyled: bool = False
    inline: bool = False


class SlideContainer(BootstrapModel):
    type: Literal["Container"]
    props: ContainerProps


class SlideText(BootstrapModel):
    type: Literal["Text"]
    props: SemanticTextProps


class SlideFigure(BootstrapModel):
    type: Literal["Figure"]
    props: BootstrapProps


class SlideBlockquote(BootstrapModel):
    type: Literal["Blockquote"]
    props: BootstrapProps


class SlideFigcaption(BootstrapModel):
    type: Literal["Figcaption"]
    props: BootstrapProps


class SlideCite(BootstrapModel):
    type: Literal["Cite"]
    props: BootstrapProps


class SlideTable(BootstrapModel):
    type: Literal["Table"]
    props: TableProps


class SlideTableHead(BootstrapModel):
    type: Literal["TableHead"]
    props: BootstrapProps


class SlideTableBody(BootstrapModel):
    type: Literal["TableBody"]
    props: BootstrapProps


class SlideTableFoot(BootstrapModel):
    type: Literal["TableFoot"]
    props: BootstrapProps


class SlideTableRow(BootstrapModel):
    type: Literal["TableRow"]
    props: BootstrapProps


class SlideTableHeader(BootstrapModel):
    type: Literal["TableHeader"]
    props: TableHeaderProps


class SlideTableCell(BootstrapModel):
    type: Literal["TableCell"]
    props: TableCellProps


class SlideTableCaption(BootstrapModel):
    type: Literal["TableCaption"]
    props: BootstrapProps


class SlideIndicator(BootstrapModel):
    type: Literal["Indicator"]
    props: BadgeProps


class SlideCloseButton(BootstrapModel):
    type: Literal["CloseButton"]
    props: CloseButtonProps


class SlidePlaceholder(BootstrapModel):
    type: Literal["Placeholder"]
    props: PlaceholderProps


class SlidePlaceholderButton(BootstrapModel):
    type: Literal["PlaceholderButton"]
    props: PlaceholderButtonProps


class SlideSpinner(BootstrapModel):
    type: Literal["Spinner"]
    props: SpinnerProps


class SlideBadge(BootstrapModel):
    type: Literal["Badge"]
    props: BadgeProps


class SlideListGroup(BootstrapModel):
    type: Literal["ListGroup"]
    props: ListGroupProps


class SlideListGroupItem(BootstrapModel):
    type: Literal["ListGroupItem"]
    props: ListGroupItemProps


class SlideCard(BootstrapModel):
    type: Literal["Card"]
    props: BootstrapProps


class SlideCardHeader(BootstrapModel):
    type: Literal["CardHeader"]
    props: BootstrapProps


class SlideCardBody(BootstrapModel):
    type: Literal["CardBody"]
    props: BootstrapProps


class SlideCardFooter(BootstrapModel):
    type: Literal["CardFooter"]
    props: BootstrapProps


class SlideCardTitle(BootstrapModel):
    type: Literal["CardTitle"]
    props: CardTitleProps


class SlideCardSubtitle(BootstrapModel):
    type: Literal["CardSubtitle"]
    props: CardSubtitleProps


class SlideCardText(BootstrapModel):
    type: Literal["CardText"]
    props: RichTextProps


class SlideCardLink(BootstrapModel):
    type: Literal["CardLink"]
    props: CardLinkProps


class SlideCardImage(BootstrapModel):
    type: Literal["CardImage"]
    props: CardImageProps


class SlideCardImageOverlay(BootstrapModel):
    type: Literal["CardImageOverlay"]
    props: BootstrapProps


class SlideCardGroup(BootstrapModel):
    type: Literal["CardGroup"]
    props: BootstrapProps


class SlideStack(BootstrapModel):
    type: Literal["Stack"]
    props: StackProps


class SlideDivider(BootstrapModel):
    type: Literal["Divider"]
    props: DividerProps


class SlideAlert(BootstrapModel):
    type: Literal["Alert"]
    props: AlertProps


class SlideContentList(BootstrapModel):
    type: Literal["ContentList"]
    props: ContentListProps


class SlideContentListItem(BootstrapModel):
    type: Literal["ContentListItem"]
    props: BootstrapProps


class SlideDescriptionList(BootstrapModel):
    type: Literal["DescriptionList"]
    props: BootstrapProps


class SlideDescriptionTerm(BootstrapModel):
    type: Literal["DescriptionTerm"]
    props: BootstrapProps


class SlideDescriptionDetails(BootstrapModel):
    type: Literal["DescriptionDetails"]
    props: BootstrapProps


class NavigationProps(BootstrapProps):
    defaultActiveKey: Annotated[str, Field(max_length=200)] = ""
    variant: Literal["tabs", "pills", "underline"] | None = None
    navbar: bool = False
    vertical: bool = False


class NavbarProps(BootstrapProps):
    expand: Literal["sm", "md", "lg", "xl", "xxl"] = "lg"


class NavigationLinkProps(BootstrapProps):
    text: Annotated[str, Field(max_length=2000)] = "Link"
    href: Annotated[str, Field(max_length=2048)] = "#"
    active: bool = False
    disabled: bool = False
    eventKey: Annotated[str, Field(max_length=200)] | None = None

    @field_validator("href")
    @classmethod
    def safe_link(cls, value: str) -> str:
        return validate_slide_url(value, allow_contact=True)


class PaginationProps(BootstrapProps):
    size: Literal["sm", "lg"] | None = None


class PaginationItemProps(BootstrapProps):
    text: Annotated[str, Field(max_length=2000)] = "1"
    active: bool = False
    disabled: bool = False


class InputGroupProps(BootstrapProps):
    size: Literal["sm", "lg"] | None = None


class TabContainerProps(BootstrapProps):
    defaultActiveKey: Annotated[str, Field(max_length=200)] = "home"


class TabPaneProps(BootstrapProps):
    eventKey: Annotated[str, Field(max_length=200)]


class FormLabelProps(RichTextProps):
    htmlFor: Identity | None = None


class SlideFormLabel(BootstrapModel):
    type: Literal["FormLabel"]
    props: FormLabelProps


class SlideTabContainer(BootstrapModel):
    type: Literal["TabContainer"]
    props: TabContainerProps


class SlideTabContent(BootstrapModel):
    type: Literal["TabContent"]
    props: BootstrapProps


class SlideTabPane(BootstrapModel):
    type: Literal["TabPane"]
    props: TabPaneProps


class SlideNavbar(BootstrapModel):
    type: Literal["Navbar"]
    props: NavbarProps


class SlideNavbarBrand(BootstrapModel):
    type: Literal["NavbarBrand"]
    props: NavigationLinkProps


class SlideNavbarToggle(BootstrapModel):
    type: Literal["NavbarToggle"]
    props: BootstrapProps


class SlideNavbarCollapse(BootstrapModel):
    type: Literal["NavbarCollapse"]
    props: BootstrapProps


class SlideNav(BootstrapModel):
    type: Literal["Nav"]
    props: NavigationProps


class SlideNavLink(BootstrapModel):
    type: Literal["NavLink"]
    props: NavigationLinkProps


class SlidePagination(BootstrapModel):
    type: Literal["Pagination"]
    props: PaginationProps


class SlidePaginationItem(BootstrapModel):
    type: Literal["PaginationItem"]
    props: PaginationItemProps


class SlideInputGroup(BootstrapModel):
    type: Literal["InputGroup"]
    props: InputGroupProps


class SlideInputGroupText(BootstrapModel):
    type: Literal["InputGroupText"]
    props: RichTextProps


class SlideProgressGroup(BootstrapModel):
    type: Literal["ProgressGroup"]
    props: BootstrapProps


class SlideDropdownDivider(BootstrapModel):
    type: Literal["DropdownDivider"]
    props: BootstrapProps


class SlideDropdownHeader(BootstrapModel):
    type: Literal["DropdownHeader"]
    props: RichTextProps


type BootstrapBlock = (
    SlideCloseButton
    | SlidePlaceholder
    | SlidePlaceholderButton
    | SlideSpinner
    | SlideFormLabel
    | SlideTabContainer
    | SlideTabContent
    | SlideTabPane
    | SlideNavbar
    | SlideNavbarBrand
    | SlideNavbarToggle
    | SlideNavbarCollapse
    | SlideNav
    | SlideNavLink
    | SlidePagination
    | SlidePaginationItem
    | SlideInputGroup
    | SlideInputGroupText
    | SlideProgressGroup
    | SlideDropdownDivider
    | SlideDropdownHeader
    | SlideStack
    | SlideDivider
    | SlideAlert
    | SlideContentList
    | SlideContentListItem
    | SlideDescriptionList
    | SlideDescriptionTerm
    | SlideDescriptionDetails
    | SlideContainer
    | SlideText
    | SlideFigure
    | SlideBlockquote
    | SlideFigcaption
    | SlideCite
    | SlideTable
    | SlideTableHead
    | SlideTableBody
    | SlideTableFoot
    | SlideTableRow
    | SlideTableHeader
    | SlideTableCell
    | SlideTableCaption
    | SlideIndicator
    | SlideBadge
    | SlideListGroup
    | SlideListGroupItem
    | SlideCard
    | SlideCardHeader
    | SlideCardBody
    | SlideCardFooter
    | SlideCardTitle
    | SlideCardSubtitle
    | SlideCardText
    | SlideCardLink
    | SlideCardImage
    | SlideCardImageOverlay
    | SlideCardGroup
)


FLOW_PARENTS = frozenset(
    {
        "Group",
        "Ratio",
        "AccordionItem",
        "Tab",
        "Reveal",
        "Tooltip",
        "Popover",
        "CarouselItem",
        "Modal",
        "Offcanvas",
        "Toast",
        "Container",
        "Stack",
        "Alert",
        "ContentListItem",
        "DescriptionDetails",
        "DescriptionTerm",
        "Column",
        "NavbarCollapse",
        "TabContainer",
        "TabPane",
        "InputGroup",
        "Blockquote",
        "Figcaption",
        "TableCaption",
        "TableHeader",
        "TableCell",
        "ListGroupItem",
        "CardHeader",
        "CardBody",
        "CardFooter",
        "CardImageOverlay",
    }
)
REQUIRED_PARENTS: dict[str, frozenset[str]] = {
    "TabPane": frozenset({"TabContent"}),
    "NavbarBrand": frozenset({"Navbar"}),
    "NavbarToggle": frozenset({"Navbar"}),
    "NavbarCollapse": frozenset({"Navbar"}),
    "NavLink": frozenset({"Nav"}),
    "PaginationItem": frozenset({"Pagination"}),
    "InputGroupText": frozenset({"InputGroup"}),
    "DropdownDivider": frozenset({"Dropdown"}),
    "DropdownHeader": frozenset({"Dropdown"}),
    "AccordionItem": frozenset({"Accordion"}),
    "Tab": frozenset({"Tabs"}),
    "CarouselItem": frozenset({"Carousel"}),
    "DropdownItem": frozenset({"Dropdown"}),
    "BreadcrumbItem": frozenset({"Breadcrumb"}),
    "ContentListItem": frozenset({"ContentList"}),
    "DescriptionTerm": frozenset({"DescriptionList"}),
    "DescriptionDetails": frozenset({"DescriptionList"}),
    "Column": frozenset({"Row"}),
    "Figcaption": frozenset({"Figure"}),
    "Cite": frozenset({"Blockquote", "Figcaption", "TableCaption"}),
    "TableHead": frozenset({"Table"}),
    "TableBody": frozenset({"Table"}),
    "TableFoot": frozenset({"Table"}),
    "TableRow": frozenset({"TableHead", "TableBody", "TableFoot"}),
    "TableHeader": frozenset({"TableRow"}),
    "TableCell": frozenset({"TableRow"}),
    "TableCaption": frozenset({"Table"}),
    "ListGroupItem": frozenset({"ListGroup"}),
    "CardHeader": frozenset({"Card"}),
    "CardBody": frozenset({"Card"}),
    "CardFooter": frozenset({"Card"}),
    "CardImage": frozenset({"Card"}),
    "CardImageOverlay": frozenset({"Card"}),
    "CardTitle": frozenset(
        {"Card", "CardHeader", "CardBody", "CardFooter", "CardImageOverlay"}
    ),
    "CardSubtitle": frozenset(
        {"Card", "CardHeader", "CardBody", "CardFooter", "CardImageOverlay"}
    ),
    "CardText": frozenset(
        {"Card", "CardHeader", "CardBody", "CardFooter", "CardImageOverlay"}
    ),
    "CardLink": frozenset(
        {
            "Card",
            "CardHeader",
            "CardBody",
            "CardFooter",
            "CardImageOverlay",
            "TableHeader",
            "TableCell",
        }
    ),
}
RESTRICTED_CHILDREN: dict[str, frozenset[str]] = {
    "TabContent": frozenset({"TabPane"}),
    "Navbar": frozenset({"NavbarBrand", "NavbarToggle", "NavbarCollapse"}),
    "Nav": frozenset({"NavLink", "Dropdown"}),
    "Pagination": frozenset({"PaginationItem"}),
    "ProgressGroup": frozenset({"Progress"}),
    "Accordion": frozenset({"AccordionItem"}),
    "Tabs": frozenset({"Tab"}),
    "Carousel": frozenset({"CarouselItem"}),
    "Dropdown": frozenset({"DropdownItem", "DropdownDivider", "DropdownHeader"}),
    "Breadcrumb": frozenset({"BreadcrumbItem"}),
    "ButtonGroup": frozenset({"Button", "Dropdown", "PracticeCheck"}),
    "ContentList": frozenset({"ContentListItem"}),
    "DescriptionList": frozenset({"DescriptionTerm", "DescriptionDetails"}),
    "Row": frozenset({"Column"}),
    "Figure": frozenset({"Text", "Image", "Figcaption", "Blockquote"}),
    "Table": frozenset({"TableCaption", "TableHead", "TableBody", "TableFoot"}),
    "TableHead": frozenset({"TableRow"}),
    "TableBody": frozenset({"TableRow"}),
    "TableFoot": frozenset({"TableRow"}),
    "TableRow": frozenset({"TableHeader", "TableCell"}),
    "ListGroup": frozenset({"ListGroupItem"}),
    "Card": frozenset(
        {
            "CardHeader",
            "CardBody",
            "CardFooter",
            "CardImage",
            "CardImageOverlay",
            "CardTitle",
            "CardSubtitle",
            "CardText",
            "CardLink",
            "ListGroup",
        }
    ),
    "CardGroup": frozenset({"Card"}),
    "Cite": frozenset({"Text"}),
}


def _validate_parent(
    kind: str, parent_id: str | None, blocks: Mapping[str, tuple[str, str | None]]
) -> None:
    parent = blocks.get(parent_id) if parent_id else None
    required = REQUIRED_PARENTS.get(kind)
    if required and (parent is None or parent[0] not in required):
        raise ValueError(f"{kind} requires its semantic parent")
    if parent_id is None:
        return
    if parent is None:
        raise ValueError("A slide block parent must exist")
    allowed = RESTRICTED_CHILDREN.get(parent[0])
    if allowed is not None and kind not in allowed:
        raise ValueError("A slide block is not valid in its parent")
    if allowed is None and parent[0] not in FLOW_PARENTS:
        raise ValueError("A slide leaf cannot contain blocks")


def _validate_ancestors(
    identity: str, blocks: Mapping[str, tuple[str, str | None]]
) -> None:
    kind, cursor = blocks[identity]
    seen = {identity}
    depth = 1
    while cursor is not None:
        if cursor in seen:
            raise ValueError("Slide block parent cycles are not allowed")
        seen.add(cursor)
        depth += 1
        if depth > 12:
            raise ValueError("Slide blocks cannot exceed 12 nesting levels")
        ancestor = blocks.get(cursor)
        if ancestor is None:
            raise ValueError("A slide block parent must exist")
        if kind == "Table" and ancestor[0] == "TableCaption":
            raise ValueError("Table captions cannot contain tables")
        cursor = ancestor[1]


def validate_bootstrap_tree(blocks: Mapping[str, tuple[str, str | None]]) -> None:
    children: dict[str, list[str]] = {}
    for identity, (kind, parent_id) in blocks.items():
        _validate_parent(kind, parent_id, blocks)
        _validate_ancestors(identity, blocks)
        if parent_id is not None:
            children.setdefault(parent_id, []).append(kind)
    for identity, kinds in children.items():
        if blocks[identity][0] == "Table":
            _validate_table_children(kinds)
        elif blocks[identity][0] == "Figure" and (
            kinds.count("Figcaption") > 1
            or (
                "Figcaption" in kinds
                and kinds[0] != "Figcaption"
                and kinds[-1] != "Figcaption"
            )
        ):
            raise ValueError("A figure has at most one first or last caption")


def _validate_table_children(kinds: list[str]) -> None:
    if any(kinds.count(kind) > 1 for kind in ("TableCaption", "TableHead", "TableFoot")):
        raise ValueError("Table caption, head and foot must be unique")
    if "TableRow" in kinds and any(
        kind in kinds for kind in ("TableHead", "TableBody", "TableFoot")
    ):
        raise ValueError("Tables cannot mix direct rows and row sections")
    phases = {
        "TableCaption": 0,
        "TableHead": 1,
        "TableBody": 2,
        "TableRow": 2,
        "TableFoot": 3,
    }
    if [phases[kind] for kind in kinds] != sorted(phases[kind] for kind in kinds):
        raise ValueError("Table sections must follow semantic order")


_INLINE_CLASS_TOKENS = frozenset(
    {
        "alert-link",
        "visually-hidden",
        "fw-bold",
        "fw-normal",
        "fst-italic",
        "small",
        *(
            f"text-{color}{suffix}"
            for color in (
                "primary",
                "secondary",
                "success",
                "danger",
                "warning",
                "info",
                "light",
                "dark",
                "body",
                "muted",
                "white",
            )
            for suffix in ("", "-emphasis", "-secondary", "-tertiary")
        ),
    }
)


def _validate_inline_attribute_value(key: str, value: str) -> None:
    if key == "class" and (
        len(value) > 1024
        or any(token not in _INLINE_CLASS_TOKENS for token in value.split())
    ):
        raise ValueError("Invalid rich text classes")
    if key == "href":
        validate_slide_url(value, allow_contact=True)
    elif key == "cite":
        validate_slide_url(value)
    elif key == "dir" and value not in {"ltr", "rtl", "auto"}:
        raise ValueError("Rich text direction is not supported")
    elif key == "rel" and value != "noopener noreferrer":
        raise ValueError("Rich text links require canonical safe relationship tokens")
    elif key == "target" and value not in {"_self", "_blank"}:
        raise ValueError("Rich text link target is not supported")


def _require_responsive_spacing(value: str) -> None:
    if not value.strip():
        tokens = ["default"]
    elif "," in value:
        tokens = [part.strip() for part in value.split(",")]
    else:
        tokens = value.split()
    if not 1 <= len(tokens) <= 4 or any(
        re.fullmatch(
            r"(?:default|[0-5]|(?:\d*\.)?\d+(?:px|rem|em|%))", token, flags=re.ASCII
        )
        is None
        for token in tokens
    ):
        raise ValueError(
            "Responsive spacing requires one to four safe Bootstrap or length values"
        )
