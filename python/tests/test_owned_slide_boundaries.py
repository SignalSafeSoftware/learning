"""Portable rich text, semantic trees, and timeline reject unsafe edge cases."""

from copy import deepcopy

import pytest
from test_owned_lesson_slide_bootstrap import block, document
from test_owned_lesson_slide_interactions import content

from learning_core.content.contracts.lesson_slide_bootstrap import (
    CardImageProps,
    validate_bootstrap_tree,
    validate_inline_html,
)
from learning_core.content.contracts.lesson_slide_interactions import (
    BreadcrumbItemProps,
    ButtonProps,
    EmbedProps,
    validate_media_url,
)
from learning_core.content.contracts.lesson_slides import (
    LessonSlide,
    LessonSlideDocument,
    SlideCalloutProps,
    SlideHeadingProps,
)
from learning_core.content.contracts.lesson_timeline import (
    SlideSimulatorDestination,
)


@pytest.mark.parametrize("markup", ["<br/>", "<wbr/>"])
def test_inline_breaks_can_be_self_closing(markup: str) -> None:
    assert validate_inline_html(markup) == markup


@pytest.mark.parametrize(
    "markup", ["<span/>", "a < b", "<![CDATA[text]]>", "<?instruction?>"]
)
def test_inline_control_syntax_is_rejected(markup: str) -> None:
    with pytest.raises(ValueError):
        validate_inline_html(markup)


def test_image_anchors_are_not_valid_sources() -> None:
    with pytest.raises(ValueError):
        CardImageProps.model_validate({"id": "i", "src": "#part", "alt": ""})
    assert validate_media_url("") == ""
    assert EmbedProps.model_validate({"id": "i", "src": ""}).src == ""
    assert BreadcrumbItemProps.model_validate({"id": "i", "href": None}).href is None


@pytest.mark.parametrize(
    "props",
    [
        {"action": "select-tab", "targetId": "tabs"},
        {"action": "none", "targetKey": "wrong"},
    ],
)
def test_tab_action_keys_require_the_matching_action(props: dict[str, object]) -> None:
    with pytest.raises(ValueError):
        ButtonProps.model_validate({"id": "button", **props})


def test_keyed_children_cannot_omit_their_event_key() -> None:
    with pytest.raises(ValueError, match="keys cannot be empty"):
        content(
            {"type": "Accordion", "props": {"id": "parent"}},
            {
                "type": "AccordionItem",
                "props": {"id": "child", "parentId": "parent", "eventKey": ""},
            },
        )


@pytest.mark.parametrize(
    "blocks",
    [
        {"t": ("Table", None), "a": ("TableCaption", "t"), "b": ("TableCaption", "t")},
        {"t": ("Table", None), "a": ("TableRow", "t"), "b": ("TableBody", "t")},
        {"t": ("Table", None), "a": ("TableFoot", "t"), "b": ("TableBody", "t")},
        {
            "outer": ("Table", None),
            "caption": ("TableCaption", "outer"),
            "table": ("Table", "caption"),
        },
    ],
)
def test_invalid_table_semantics_fail(blocks: dict[str, tuple[str, str | None]]) -> None:
    with pytest.raises(ValueError):
        validate_bootstrap_tree(blocks)


def test_transitive_missing_parent_is_rejected_before_traversal() -> None:
    with pytest.raises(ValueError, match="parent must exist"):
        validate_bootstrap_tree(
            {"first": ("Container", "second"), "second": ("Container", "missing")}
        )


def test_heading_and_callout_exact_value_boundaries() -> None:
    with pytest.raises(ValueError, match="integer"):
        SlideHeadingProps.model_validate(
            {"id": "heading", "text": "Title", "level": True}
        )
    with pytest.raises(ValueError, match="hide time"):
        SlideCalloutProps.model_validate(
            {
                "id": "callout",
                "text": "Text",
                "showAfterSeconds": 1,
                "hideAfterSeconds": 1,
            }
        )
    assert SlideCalloutProps.model_validate(
        {"id": "callout", "text": "Text", "showAfterSeconds": 0, "hideAfterSeconds": 1}
    )


def test_content_identity_and_inline_citations_fail_closed() -> None:
    with pytest.raises(ValueError, match="identities must be unique"):
        LessonSlideDocument.model_validate(
            document([block("Container", "same"), block("Container", "same")])
        )
    with pytest.raises(ValueError, match="Citations contain"):
        LessonSlideDocument.model_validate(
            document(
                [
                    block("Blockquote", "quote"),
                    block("Cite", "cite", "quote"),
                    block(
                        "Text", "text", "cite", text="wrong", element="p", format="plain"
                    ),
                ]
            )
        )


def slide_values() -> dict[str, object]:
    return {
        "id": "slide",
        "title": "Title",
        "body": "",
        "note": "",
        "transition": "none",
        "durationMs": 1000,
        "events": [],
    }


def cursor(
    identity: str, at: int, duration: int, *, click: bool = False
) -> dict[str, object]:
    anchor = {"kind": "component", "componentId": "component"}
    return {
        "id": identity,
        "atMs": at,
        "command": "cursor",
        "from": anchor,
        "to": anchor,
        "durationMs": duration,
        "color": "#ffffff",
        "rotationDegrees": 0,
        "click": click,
    }


@pytest.mark.parametrize(
    "events",
    [
        [cursor("duplicate", 0, 100), cursor("duplicate", 200, 100)],
        [cursor("after", 1100, 100)],
        [cursor("overflow", 500, 100, click=True)],
        [cursor("one", 0, 500), cursor("two", 400, 100)],
    ],
)
def test_timeline_must_fit_without_duplicate_or_overlapping_motion(
    events: list[dict[str, object]],
) -> None:
    with pytest.raises(ValueError):
        LessonSlide.model_validate({**slide_values(), "events": events})


def test_cursor_click_ring_and_timeline_schema_are_explicit() -> None:
    assert (
        LessonSlide.model_validate(
            {**slide_values(), "events": [cursor("one", 100, 100, click=True)]}
        )
        .events[0]
        .id
        == "one"
    )
    schema = SlideSimulatorDestination.model_json_schema()
    assert "default" not in schema["properties"]["target"]
    assert (
        SlideSimulatorDestination.model_validate({"app": "home", "screen": "home"}).target
        is None
    )
    with pytest.raises(ValueError, match="must be omitted"):
        SlideSimulatorDestination.model_validate(
            {"app": "home", "screen": "home", "target": None}
        )


def test_document_version_and_one_to_one_content_identity() -> None:
    value = document([])
    with pytest.raises(ValueError, match="exact integer"):
        LessonSlideDocument.model_validate({**value, "version": 3.0})
    extra = deepcopy(value)
    extra["content"] = {}
    with pytest.raises(ValueError, match="exactly one"):
        LessonSlideDocument.model_validate(extra)


def test_mixed_table_rows_and_detached_interaction_children() -> None:
    from learning_core.content.contracts.lesson_slide_bootstrap import (
        _validate_table_children,
    )
    from learning_core.content.contracts.lesson_slide_interactions import (
        SlideAccordionItem,
        _interaction_children,
    )

    with pytest.raises(ValueError, match="cannot mix"):
        _validate_table_children(["TableRow", "TableBody"])
    child = SlideAccordionItem.model_validate(
        {"type": "AccordionItem", "props": {"id": "child", "eventKey": "one"}}
    )
    assert _interaction_children({"child": child}) == {}
