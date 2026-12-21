"""Closed, portable interaction and media contracts for authored lesson slides."""

from typing import Annotated, Literal, Self
from urllib.parse import urlsplit

from pydantic import Field, field_validator, model_validator

from learning_core.content.contracts.lesson_slide_bootstrap import (
    BootstrapModel,
    BootstrapProps,
    BootstrapVariant,
    validate_slide_url,
)
from learning_core.content.contracts.lesson_timeline import Identity

Label = Annotated[str, Field(max_length=2000)]
Key = Annotated[str, Field(max_length=200)]


def validate_media_url(value: str) -> str:
    if value:
        validate_slide_url(value)
        if value.startswith("#"):
            raise ValueError("Media requires a URL or local path")
    return value


class PracticeOption(BootstrapModel):
    value: Key
    label: Label
    disabled: bool = False


class GroupProps(BootstrapProps):
    element: Literal[
        "div", "section", "article", "aside", "form", "fieldset", "nav", "ul", "li"
    ] = "div"


class RatioProps(BootstrapProps):
    aspectRatio: Literal["1x1", "4x3", "16x9", "21x9"] = "16x9"


class AccordionProps(BootstrapProps):
    alwaysOpen: bool = False
    flush: bool = False
    defaultActiveKey: Key = ""


class AccordionItemProps(BootstrapProps):
    eventKey: Key
    title: Label = ""


class TabsProps(BootstrapProps):
    defaultActiveKey: Key = ""
    variant: Literal["tabs", "pills", "underline"] = "tabs"
    fill: bool = False
    justify: bool = False


class TabProps(BootstrapProps):
    eventKey: Key
    title: Label = ""
    disabled: bool = False


class ButtonProps(BootstrapProps):
    text: Label = "Button"
    variant: BootstrapVariant | Literal["link"] = "primary"
    active: bool | None = Field(default=None, exclude_if=lambda value: value is None)
    size: Literal["sm", "lg"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    outline: bool = False
    disabled: bool = False
    action: Literal[
        "none",
        "link",
        "toggle",
        "show",
        "hide",
        "select-tab",
        "next-slide",
        "previous-slide",
    ] = "none"
    targetId: Identity | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    targetKey: Key | None = Field(default=None, exclude_if=lambda value: value is None)
    href: Annotated[str, Field(max_length=2048)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    newWindow: bool = False

    @model_validator(mode="after")
    def action_fields(self) -> Self:
        if self.action == "link":
            if not self.href:
                raise ValueError("Link actions require an href")
            validate_slide_url(self.href, allow_contact=True)
        elif self.href is not None or self.newWindow:
            raise ValueError("Only link actions may use href or open a new window")
        targets = {"toggle", "show", "hide", "select-tab"}
        if self.action in targets and not self.targetId:
            raise ValueError("This action requires a target identity")
        if self.action not in targets and self.targetId is not None:
            raise ValueError("This action cannot use a target identity")
        if self.action == "select-tab" and not self.targetKey:
            raise ValueError("Selecting a tab requires a target key")
        if self.action != "select-tab" and self.targetKey is not None:
            raise ValueError("Only tab actions may use a target key")
        return self


class ButtonGroupProps(BootstrapProps):
    vertical: bool = False
    size: Literal["sm", "lg"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )


class RevealProps(BootstrapProps):
    defaultOpen: bool = False


class TooltipProps(BootstrapProps):
    triggerText: Label | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    text: Label = ""
    placement: Literal["top", "bottom", "start", "end"] = "top"


class PopoverProps(BootstrapProps):
    triggerText: Label | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    title: Label = ""
    text: Label = ""
    placement: Literal["top", "bottom", "start", "end"] = "end"


class CarouselProps(BootstrapProps):
    controls: bool = True
    indicators: bool = True
    fade: bool = False
    interval: Annotated[int, Field(ge=0, le=120000)] = 0
    defaultActiveKey: Key = ""


class CarouselItemProps(BootstrapProps):
    eventKey: Key
    title: Label = ""
    caption: Label = ""


class ProgressProps(BootstrapProps):
    value: Annotated[float, Field(allow_inf_nan=False)] = 0
    min: Annotated[float, Field(allow_inf_nan=False)] = 0
    max: Annotated[float, Field(allow_inf_nan=False)] = 100
    label: Label = ""
    variant: BootstrapVariant = "primary"
    striped: bool = False
    animated: bool = False

    @model_validator(mode="after")
    def bounds(self) -> Self:
        if self.max <= self.min or not self.min <= self.value <= self.max:
            raise ValueError(
                "Value must fall between increasing minimum and maximum bounds"
            )
        return self


class ModalProps(BootstrapProps):
    inline: bool | None = Field(default=None, exclude_if=lambda value: value is None)
    title: Label = ""
    defaultOpen: bool = False
    size: Literal["sm", "lg", "xl", "fullscreen"] = "lg"
    centered: bool = True
    scrollable: bool = True
    closeButton: bool = True


class OffcanvasProps(BootstrapProps):
    title: Label = ""
    defaultOpen: bool = False
    placement: Literal["start", "end", "top", "bottom"] = "end"
    backdrop: bool = True
    closeButton: bool = True


class DropdownProps(BootstrapProps):
    nav: bool | None = Field(default=None, exclude_if=lambda value: value is None)
    split: bool | None = Field(default=None, exclude_if=lambda value: value is None)
    size: Literal["sm", "lg"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )

    text: Label = "Options"
    variant: BootstrapVariant = "secondary"


class ToastProps(BootstrapProps):
    subtitle: Annotated[str, Field(max_length=2000)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    title: Label = ""
    defaultOpen: bool = True
    autohide: bool = False
    delay: Annotated[int, Field(ge=0, le=120000)] = 5000


class PracticeInputProps(BootstrapProps):
    controlOnly: bool | None = Field(default=None, exclude_if=lambda value: value is None)
    readOnly: bool | None = Field(default=None, exclude_if=lambda value: value is None)
    plaintext: bool | None = Field(default=None, exclude_if=lambda value: value is None)
    floating: bool | None = Field(default=None, exclude_if=lambda value: value is None)
    size: Literal["sm", "lg"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    rows: Annotated[int, Field(ge=1, le=30)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    feedback: Annotated[str, Field(max_length=2000)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    helpText: Annotated[str, Field(max_length=2000)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    validation: Literal["valid", "invalid"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )

    label: Label = ""
    type: Literal["text", "email", "number", "textarea", "password", "file", "search"] = (
        "text"
    )
    placeholder: Label = ""
    defaultValue: Label = ""
    required: bool = False
    disabled: bool = False


class PracticeSelectProps(BootstrapProps):
    multiple: bool | None = Field(default=None, exclude_if=lambda value: value is None)
    size: Literal["sm", "lg"] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )

    label: Label = ""
    options: Annotated[list[PracticeOption], Field(max_length=50)] = Field(
        default_factory=list
    )
    defaultValue: Key = ""
    required: bool = False
    disabled: bool = False

    @model_validator(mode="after")
    def selection(self) -> Self:
        values = [option.value for option in self.options]
        if len(values) != len(set(values)):
            raise ValueError("Practice option values must be unique")
        if self.defaultValue and self.defaultValue not in values:
            raise ValueError("The default selection must name an option")
        return self


class PracticeCheckProps(BootstrapProps):
    label: Label = ""
    type: Literal["checkbox", "switch", "radio"] = "checkbox"
    defaultChecked: bool = False
    disabled: bool = False
    name: Key = ""


class PracticeRangeProps(BootstrapProps):
    label: Label = ""
    min: Annotated[float, Field(allow_inf_nan=False)] = 0
    max: Annotated[float, Field(allow_inf_nan=False)] = 100
    step: Annotated[float, Field(gt=0, allow_inf_nan=False)] = 1
    defaultValue: Annotated[float, Field(allow_inf_nan=False)] = 50
    disabled: bool = False

    @model_validator(mode="after")
    def bounds(self) -> Self:
        if self.max <= self.min or not self.min <= self.defaultValue <= self.max:
            raise ValueError(
                "Value must fall between increasing minimum and maximum bounds"
            )
        return self


class BreadcrumbProps(BootstrapProps):
    pass


class BreadcrumbItemProps(BootstrapProps):
    text: Label = ""
    href: Annotated[str, Field(max_length=2048)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    active: bool = False

    @field_validator("href")
    @classmethod
    def safe_source(cls, value: str | None) -> str | None:
        if not value:
            return value
        validate_slide_url(value, allow_contact=True)
        return value


class VideoProps(BootstrapProps):
    captionsSrc: Annotated[str, Field(max_length=2048)] = ""
    captionsLanguage: Annotated[str, Field(min_length=1, max_length=100)] = "en"
    captionsLabel: Label = "Captions"
    src: Annotated[str, Field(max_length=2048)] = ""
    poster: Annotated[str, Field(max_length=2048)] = ""
    controls: bool = True
    autoPlay: bool = False
    muted: bool = False
    loop: bool = False

    @field_validator("src", "poster", "captionsSrc")
    @classmethod
    def safe_source(cls, value: str) -> str:
        return validate_media_url(value)


class AudioProps(BootstrapProps):
    captionsSrc: Annotated[str, Field(max_length=2048)] = ""
    captionsLanguage: Annotated[str, Field(min_length=1, max_length=100)] = "en"
    captionsLabel: Label = "Captions"
    src: Annotated[str, Field(max_length=2048)] = ""
    controls: bool = True
    autoPlay: bool = False
    muted: bool = False
    loop: bool = False

    @field_validator("src", "captionsSrc")
    @classmethod
    def safe_source(cls, value: str) -> str:
        return validate_media_url(value)


class EmbedProps(BootstrapProps):
    src: Annotated[str, Field(max_length=2048)] = ""
    title: Label = ""
    allowFullScreen: bool = True

    @field_validator("src")
    @classmethod
    def safe_source(cls, value: str) -> str:
        if not value:
            return value
        validate_slide_url(value)
        parts = urlsplit(value)
        allowed = (
            parts.hostname == "www.youtube-nocookie.com"
            and parts.path.startswith("/embed/")
        ) or (parts.hostname == "player.vimeo.com" and parts.path.startswith("/video/"))
        if parts.scheme != "https" or not allowed or parts.fragment:
            raise ValueError(
                "Embeds require an approved HTTPS YouTube privacy or Vimeo player URL"
            )
        return value


class DropdownItemProps(ButtonProps):
    eventKey: Key | None = Field(default=None, exclude_if=lambda value: value is None)


class SlideGroup(BootstrapModel):
    type: Literal["Group"]
    props: GroupProps


class SlideRatio(BootstrapModel):
    type: Literal["Ratio"]
    props: RatioProps


class SlideAccordion(BootstrapModel):
    type: Literal["Accordion"]
    props: AccordionProps


class SlideAccordionItem(BootstrapModel):
    type: Literal["AccordionItem"]
    props: AccordionItemProps


class SlideTabs(BootstrapModel):
    type: Literal["Tabs"]
    props: TabsProps


class SlideTab(BootstrapModel):
    type: Literal["Tab"]
    props: TabProps


class SlideButton(BootstrapModel):
    type: Literal["Button"]
    props: ButtonProps


class SlideButtonGroup(BootstrapModel):
    type: Literal["ButtonGroup"]
    props: ButtonGroupProps


class SlideReveal(BootstrapModel):
    type: Literal["Reveal"]
    props: RevealProps


class SlideTooltip(BootstrapModel):
    type: Literal["Tooltip"]
    props: TooltipProps


class SlidePopover(BootstrapModel):
    type: Literal["Popover"]
    props: PopoverProps


class SlideCarousel(BootstrapModel):
    type: Literal["Carousel"]
    props: CarouselProps


class SlideCarouselItem(BootstrapModel):
    type: Literal["CarouselItem"]
    props: CarouselItemProps


class SlideProgress(BootstrapModel):
    type: Literal["Progress"]
    props: ProgressProps


class SlideModal(BootstrapModel):
    type: Literal["Modal"]
    props: ModalProps


class SlideOffcanvas(BootstrapModel):
    type: Literal["Offcanvas"]
    props: OffcanvasProps


class SlideDropdown(BootstrapModel):
    type: Literal["Dropdown"]
    props: DropdownProps


class SlideToast(BootstrapModel):
    type: Literal["Toast"]
    props: ToastProps


class SlidePracticeInput(BootstrapModel):
    type: Literal["PracticeInput"]
    props: PracticeInputProps


class SlidePracticeSelect(BootstrapModel):
    type: Literal["PracticeSelect"]
    props: PracticeSelectProps


class SlidePracticeCheck(BootstrapModel):
    type: Literal["PracticeCheck"]
    props: PracticeCheckProps


class SlidePracticeRange(BootstrapModel):
    type: Literal["PracticeRange"]
    props: PracticeRangeProps


class SlideBreadcrumb(BootstrapModel):
    type: Literal["Breadcrumb"]
    props: BreadcrumbProps


class SlideBreadcrumbItem(BootstrapModel):
    type: Literal["BreadcrumbItem"]
    props: BreadcrumbItemProps


class SlideVideo(BootstrapModel):
    type: Literal["Video"]
    props: VideoProps


class SlideAudio(BootstrapModel):
    type: Literal["Audio"]
    props: AudioProps


class SlideEmbed(BootstrapModel):
    type: Literal["Embed"]
    props: EmbedProps


class SlideDropdownItem(BootstrapModel):
    type: Literal["DropdownItem"]
    props: DropdownItemProps


class SlideFormControl(BootstrapModel):
    type: Literal["FormControl"]
    props: PracticeInputProps


class SlideFormSelect(BootstrapModel):
    type: Literal["FormSelect"]
    props: PracticeSelectProps


class SlideFormRange(BootstrapModel):
    type: Literal["FormRange"]
    props: PracticeRangeProps


type InteractionBlock = (
    SlideFormControl
    | SlideFormSelect
    | SlideFormRange
    | SlideGroup
    | SlideRatio
    | SlideAccordion
    | SlideAccordionItem
    | SlideTabs
    | SlideTab
    | SlideButton
    | SlideButtonGroup
    | SlideReveal
    | SlideTooltip
    | SlidePopover
    | SlideCarousel
    | SlideCarouselItem
    | SlideProgress
    | SlideModal
    | SlideOffcanvas
    | SlideDropdown
    | SlideToast
    | SlidePracticeInput
    | SlidePracticeSelect
    | SlidePracticeCheck
    | SlidePracticeRange
    | SlideBreadcrumb
    | SlideBreadcrumbItem
    | SlideVideo
    | SlideAudio
    | SlideEmbed
    | SlideDropdownItem
)


type ReferencedBlock = (
    SlideAccordion
    | SlideAccordionItem
    | SlideTabs
    | SlideTab
    | SlideCarousel
    | SlideCarouselItem
    | SlideButton
    | SlideDropdownItem
    | SlideReveal
    | SlideModal
    | SlideOffcanvas
    | SlideToast
)
type KeyedChild = SlideAccordionItem | SlideTab | SlideCarouselItem


def _interaction_children(
    interactions: dict[str, ReferencedBlock],
) -> dict[str, list[KeyedChild]]:
    children: dict[str, list[KeyedChild]] = {}
    for block in interactions.values():
        if isinstance(block, (SlideAccordionItem, SlideTab, SlideCarouselItem)):
            if not block.props.eventKey:
                raise ValueError("Interactive child keys cannot be empty")
            if block.props.parentId is not None:
                children.setdefault(block.props.parentId, []).append(block)
    return children


def _validate_button_target(
    props: ButtonProps,
    interactions: dict[str, ReferencedBlock],
    children: dict[str, list[KeyedChild]],
) -> None:
    target = interactions.get(props.targetId or "")
    if props.action in {"toggle", "show", "hide"}:
        if not isinstance(target, (SlideReveal, SlideModal, SlideOffcanvas, SlideToast)):
            raise ValueError(
                "Visibility actions require a reveal, modal, offcanvas or toast target"
            )
    elif props.action == "select-tab":
        if not isinstance(target, SlideTabs):
            raise ValueError("Tab actions require a tabs target")
        candidates = children.get(target.props.id, [])
        if not any(
            isinstance(child, SlideTab)
            and child.props.eventKey == props.targetKey
            and not child.props.disabled
            for child in candidates
        ):
            raise ValueError("Tab actions require an enabled direct tab key")


def validate_interaction_references(blocks: list[object]) -> None:
    """Validate typed peer references without allowing arbitrary DOM targeting."""
    interactions: dict[str, ReferencedBlock] = {
        block.props.id: block
        for block in blocks
        if isinstance(
            block,
            (
                SlideAccordion,
                SlideAccordionItem,
                SlideTabs,
                SlideTab,
                SlideCarousel,
                SlideCarouselItem,
                SlideButton,
                SlideDropdownItem,
                SlideReveal,
                SlideModal,
                SlideOffcanvas,
                SlideToast,
            ),
        )
    }
    children = _interaction_children(interactions)
    for identity, parent in interactions.items():
        if isinstance(parent, (SlideAccordion, SlideTabs, SlideCarousel)):
            keys = [child.props.eventKey for child in children.get(identity, [])]
            if len(keys) != len(set(keys)):
                raise ValueError(
                    "Interactive child keys must be unique within their parent"
                )
            if (
                parent.props.defaultActiveKey
                and parent.props.defaultActiveKey not in keys
            ):
                raise ValueError("The default active key must name a direct child")
        if isinstance(parent, (SlideButton, SlideDropdownItem)):
            _validate_button_target(parent.props, interactions, children)
