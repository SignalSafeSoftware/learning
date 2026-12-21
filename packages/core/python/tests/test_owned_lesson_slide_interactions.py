"""Portable slide interactions retain strict data and safe peer relationships."""

import pytest
from pydantic import ValidationError

from learning_core.content.contracts.lesson_slides import PuckSlideContent


def content(*blocks: dict[str, object]) -> PuckSlideContent:
    return PuckSlideContent.model_validate(
        {
            "root": {
                "props": {
                    "title": "Example",
                    "simulator": {
                        "visible": False,
                        "size": "medium",
                        "position": "right",
                    },
                }
            },
            "content": list(blocks),
        }
    )


def block(kind: str, identity: str, **props: object) -> dict[str, object]:
    return {"type": kind, "props": {"id": identity, **props}}


@pytest.mark.parametrize(
    "kind",
    [
        "Group",
        "Ratio",
        "Accordion",
        "Tabs",
        "Button",
        "ButtonGroup",
        "Reveal",
        "Tooltip",
        "Popover",
        "Carousel",
        "Progress",
        "Modal",
        "Offcanvas",
        "Dropdown",
        "Toast",
        "PracticeInput",
        "PracticeSelect",
        "PracticeCheck",
        "PracticeRange",
        "Breadcrumb",
        "Video",
        "Audio",
        "Embed",
    ],
)
def test_new_standalone_blocks_round_trip_and_reject_extra_props(kind: str) -> None:
    result = content(block(kind, "example"))
    assert result.content[0].type == kind
    invalid_input_1 = block(kind, "example", untrusted="ignored?")
    with pytest.raises(ValidationError):
        content(invalid_input_1)


@pytest.mark.parametrize(
    ("kind", "parent"),
    [
        ("AccordionItem", "Accordion"),
        ("Tab", "Tabs"),
        ("CarouselItem", "Carousel"),
        ("DropdownItem", "Dropdown"),
        ("BreadcrumbItem", "Breadcrumb"),
    ],
)
def test_structural_children_require_semantic_parent(kind: str, parent: str) -> None:
    props: dict[str, object] = (
        {"eventKey": "one"} if kind in {"AccordionItem", "Tab", "CarouselItem"} else {}
    )
    assert content(
        block(parent, "parent"), block(kind, "child", parentId="parent", **props)
    )
    invalid_input_2 = block(kind, "child", **props)
    with pytest.raises(ValidationError):
        content(invalid_input_2)


@pytest.mark.parametrize(
    "props",
    [
        {"action": "link", "href": "javascript:alert(1)"},
        {"action": "link"},
        {"action": "toggle"},
        {"action": "none", "targetId": "reveal"},
        {"action": "none", "href": "/safe"},
        {"action": "toggle", "targetId": "missing"},
        {"action": "select-tab", "targetId": "reveal", "targetKey": "one"},
        {"disabled": "false"},
    ],
)
def test_button_rejects_unsafe_or_invalid_actions(props: dict[str, object]) -> None:
    invalid_input_3 = block("Reveal", "reveal")
    invalid_input_4 = block("Button", "button", **props)
    with pytest.raises(ValidationError):
        content(invalid_input_3, invalid_input_4)


def test_button_targets_and_active_keys_are_checked() -> None:
    assert content(
        block("Reveal", "reveal"),
        block("Button", "button", action="toggle", targetId="reveal"),
    )
    blocks = [
        block("Tabs", "tabs", defaultActiveKey="one"),
        block("Tab", "tab", parentId="tabs", eventKey="one"),
        block("Button", "button", action="select-tab", targetId="tabs", targetKey="one"),
    ]
    assert content(*blocks)
    invalid_input_5 = block("Tab", "duplicate", parentId="tabs", eventKey="one")
    with pytest.raises(ValidationError):
        content(*blocks, invalid_input_5)
    invalid_input_6 = block("Tabs", "tabs", defaultActiveKey="missing")
    with pytest.raises(ValidationError):
        content(invalid_input_6)
    invalid_input_7 = block("Tabs", "tabs")
    invalid_input_8 = block("Tab", "tab", parentId="tabs", eventKey="one", disabled=True)
    with pytest.raises(ValidationError):
        content(
            invalid_input_7,
            invalid_input_8,
            blocks[-1],
        )


@pytest.mark.parametrize(
    "source",
    [
        "https://evil.test/embed/1",
        "http://www.youtube-nocookie.com/embed/1",
        "https://www.youtube-nocookie.com/watch?v=1",
        "https://player.vimeo.com/video/1#bad",
        "//player.vimeo.com/video/1",
    ],
)
def test_embed_rejects_unapproved_sources(source: str) -> None:
    invalid_input_9 = block("Embed", "embed", src=source)
    with pytest.raises(ValidationError):
        content(invalid_input_9)


@pytest.mark.parametrize(
    "source",
    [
        "https://www.youtube-nocookie.com/embed/123",
        "https://player.vimeo.com/video/123",
    ],
)
def test_embed_accepts_privacy_preserving_players(source: str) -> None:
    assert content(block("Embed", "embed", src=source))


@pytest.mark.parametrize(
    ("kind", "props"),
    [
        ("Progress", {"min": 10, "max": 5}),
        ("Progress", {"value": 101}),
        ("PracticeRange", {"step": 0}),
        ("PracticeRange", {"defaultValue": -1}),
        ("PracticeSelect", {"defaultValue": "missing"}),
        (
            "PracticeSelect",
            {"options": [{"value": "a", "label": "A"}, {"value": "a", "label": "B"}]},
        ),
        ("PracticeSelect", {"options": [{"value": "a", "label": "A", "extra": True}]}),
        ("Video", {"src": "javascript:alert(1)"}),
        ("Audio", {"src": "#not-media"}),
        ("Group", {"marginMd": "1;display:none"}),
        ("Group", {"marginMd": "0,,1"}),
        ("Group", {"marginMd": "1,"}),
        ("Group", {"marginMd": "1,2,3,4,5"}),
        ("Group", {"displayMd": "unsupported"}),
        ("Group", {"opacity": True}),
    ],
)
def test_interactions_and_presentation_reject_invalid_data(
    kind: str, props: dict[str, object]
) -> None:
    invalid_input_10 = block(kind, "example", **props)
    with pytest.raises(ValidationError):
        content(invalid_input_10)


def test_responsive_layout_and_safe_appearance_round_trip() -> None:
    result = content(
        block("Container", "container", fluid="xxl"),
        block(
            "Row",
            "row",
            parentId="container",
            gap=2,
            alignment="stretch",
            columnsMd=3,
            gutterXMd=2,
        ),
        block(
            "Column",
            "column",
            parentId="row",
            width=12,
            mobileWidth=12,
            mediumWidthMode="auto",
            extraExtraLargeWidth=6,
            mediumOffset=1,
            largeOrder=2,
        ),
        block(
            "Group",
            "group",
            parentId="column",
            marginMd="0,1,1,0",
            paddingLg="1.2rem,1.2rem",
            displaySm="flex",
            minHeight="3px",
            ariaLabel="Related content",
        ),
    )
    assert result.model_dump()["content"][3]["props"]["paddingLg"] == "1.2rem,1.2rem"


@pytest.mark.parametrize("kind", ["Audio", "Video"])
def test_media_captions_are_safe_and_round_trip(kind: str) -> None:
    result = content(
        block(
            kind,
            "media",
            src="/media.mp4",
            captionsSrc="/captions.vtt",
            captionsLanguage="en",
            captionsLabel="English captions",
        )
    )
    assert result.model_dump()["content"][0]["props"]["captionsSrc"] == "/captions.vtt"
    invalid_input_11 = block(kind, "media", captionsSrc="javascript:alert(1)")
    with pytest.raises(ValidationError):
        content(invalid_input_11)


@pytest.mark.parametrize(
    "spacing", ["", "default", "0 1 1 0", "default, 1rem", "0, 1, 1, 0"]
)
def test_responsive_spacing_matches_authoring_shorthand(spacing: str) -> None:
    assert content(block("Group", "group", marginMd=spacing))


@pytest.mark.parametrize("length", ["٣px", "1.٢rem", ".\uff15em"])
def test_slide_spacing_requires_ascii_digits(length: str) -> None:
    group = block("Group", "group", minHeight=length)
    with pytest.raises(ValidationError):
        content(group)
