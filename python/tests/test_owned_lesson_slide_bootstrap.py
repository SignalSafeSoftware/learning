"""Version three keeps legacy documents stable and rejects unsafe Bootstrap trees."""

import json
from copy import deepcopy
from pathlib import Path

import pytest
from pydantic import TypeAdapter, ValidationError

from learning_core.content.contracts.json_boundary import JsonObject, JsonValue
from learning_core.content.contracts.lesson_slide_bootstrap import (
    BootstrapBlock,
    CardImageProps,
    CardLinkProps,
    SemanticTextProps,
    validate_bootstrap_tree,
)
from learning_core.content.contracts.lesson_slide_interactions import InteractionBlock
from learning_core.content.contracts.lesson_slides import (
    LessonSlideDocument,
    PuckSlideContent,
    SlideColumn,
    SlideImageProps,
    SlideRow,
)


def block(
    kind: str, identity: str, /, parent: str | None = None, **props: JsonValue
) -> JsonObject:
    values: JsonObject = {"id": identity, **props}
    if parent is not None:
        values["parentId"] = parent
    return {"type": kind, "props": values}


def document(blocks: list[JsonValue], version: int = 3) -> JsonObject:
    return {
        "version": version,
        "narration": {"enabled": False, "voice": ""},
        "lesson": {
            "format": f"deliveryplus-slides-v{version}",
            "slides": [
                {
                    "id": "one",
                    "title": "One",
                    "body": "",
                    "note": "",
                    "transition": "none",
                    "durationMs": 1000,
                    "events": [],
                }
            ],
        },
        "content": {
            "one": {
                "root": {
                    "props": {
                        "title": "One",
                        "simulator": {
                            "visible": False,
                            "size": "medium",
                            "position": "right",
                        },
                    }
                },
                "content": blocks,
            }
        },
        "simulator": {"entry_point": {"app": "home", "screen": "home"}},
    }


@pytest.mark.parametrize("version", [1, 2])
def test_retired_document_versions_are_rejected(version: int) -> None:
    value = document(
        [
            block("Row", "row", gap=2, alignment="stretch"),
            block("Column", "column", "row", width=6, mobileWidth=12),
            block("Heading", "heading", "column", text="Legacy", level=2),
            block("Paragraph", "paragraph", text="Legacy text"),
        ],
        version,
    )
    with pytest.raises(ValidationError):
        LessonSlideDocument.model_validate(value)


@pytest.mark.parametrize("version", [1, 2])
def test_new_blocks_cannot_be_smuggled_into_legacy_versions(version: int) -> None:
    invalid_input_1 = document([block("Container", "container")], version)
    with pytest.raises(ValidationError):
        LessonSlideDocument.model_validate(invalid_input_1)


def test_all_bootstrap_families_and_nested_legacy_grid_validate() -> None:
    blocks: list[JsonValue] = [
        block("Container", "container", fluid=True, padding=2, background="light"),
        block(
            "Text",
            "text",
            "container",
            text="<strong>Semantic</strong> text",
            element="lead",
            format="html",
        ),
        block("Row", "row", "container", gap=1, alignment="start"),
        block("Column", "column", "row", width=12, mobileWidth=12),
        block("Paragraph", "legacy", "column", text="Still supported"),
        block("Figure", "figure", "container"),
        block(
            "Image",
            "image",
            "figure",
            src="/image.png",
            alt="Description",
            caption="",
            size="full",
            alignment="start",
        ),
        block("Figcaption", "figcaption", "figure"),
        block("Blockquote", "quote", "container"),
        block("Cite", "cite", "quote"),
        block("Text", "citation", "cite", text="Source", element="span", format="plain"),
        block("Table", "table", "container", striped=True),
        block("TableCaption", "caption", "table"),
        block("TableHead", "head", "table"),
        block("TableRow", "header-row", "head"),
        block("TableHeader", "header", "header-row", scope="col"),
        block("TableBody", "body", "table"),
        block("TableRow", "body-row", "body"),
        block("TableCell", "cell", "body-row", colSpan=2),
        block("TableFoot", "foot", "table"),
        block("TableRow", "foot-row", "foot"),
        block("TableCell", "foot-cell", "foot-row"),
        block(
            "Badge",
            "badge",
            "cell",
            text="Safe",
            variant="success",
            pill=True,
            element="span",
        ),
        block("Indicator", "indicator", "container", text="Notice", element="div"),
        block("ListGroup", "list", "container", numbered=True),
        block("ListGroupItem", "item", "list", active=True),
        block("CardGroup", "cards", "container"),
        block("Card", "card", "cards"),
        block("CardHeader", "card-header", "card"),
        block("CardBody", "card-body", "card"),
        block("CardFooter", "card-footer", "card"),
        block("CardTitle", "card-title", "card-body", text="Title", format="plain"),
        block("CardSubtitle", "subtitle", "card-body", text="Subtitle", format="plain"),
        block("CardText", "card-text", "card-body", text="<em>Text</em>", format="html"),
        block(
            "CardLink",
            "link",
            "card-body",
            text="Contact",
            href="mailto:team@example.test",
        ),
        block(
            "CardImage",
            "card-image",
            "card",
            src="https://example.test/image.png",
            alt="Photo",
        ),
        block("CardImageOverlay", "overlay", "card"),
    ]
    value = document(blocks)
    parsed = LessonSlideDocument.model_validate(value)
    assert len(parsed.content["one"].content) == len(blocks)
    assert LessonSlideDocument.model_validate_json(parsed.model_dump_json()) == parsed


@pytest.mark.parametrize(
    "markup",
    [
        "<strong>Bold</strong> <em>emphasis</em><br><wbr>",
        '<bdi lang="ar">العربية</bdi><bdo dir="rtl">RTL</bdo>',
        '<a href="mailto:team@example.test" target="_blank">Mail</a>',
        '<q cite="https://example.test/source"><cite>Source</cite></q>',
        '<time datetime="2026-11-19">Today</time><ins>Added</ins><del>Removed</del>',
        "Escaped &lt;script&gt; and &amp; text",
    ],
)
def test_semantic_inline_markup_is_accepted(markup: str) -> None:
    assert (
        SemanticTextProps(id="text", text=markup, element="p", format="html").text
        == markup
    )


@pytest.mark.parametrize(
    "markup",
    [
        "<script>alert(1)</script>",
        '<span style="color:red">Text</span>',
        '<b onclick="bad()">Text</b>',
        '<a href="java&#x73;cript:alert(1)">Bad</a>',
        '<a href="//evil.test">Bad</a>',
        '<img src="x" onerror="bad()">',
        "<strong>Unclosed",
        "<strong><em>Wrong</strong></em>",
        "<!-- hidden -->",
        "<!DOCTYPE html>",
        '<a href="/one" href="/two">Duplicate</a>',
        '<a href="/one"><a href="/two">Nested</a></a>',
        '<span dir="unsafe">Text</span>',
        '<a href="/safe" target="named-frame">Text</a>',
        "<iframe></iframe>",
    ],
)
def test_unsafe_or_malformed_inline_markup_is_rejected(markup: str) -> None:
    with pytest.raises(ValidationError):
        SemanticTextProps(id="text", text=markup, element="p", format="html")


@pytest.mark.parametrize(
    "url",
    [
        "javascript:alert(1)",
        "data:image/png;base64,eA==",
        "//evil.test/a",
        "https://name:secret@example.test",
        "https://example.test/\npath",
        "\\evil.test",
        "relative.png",
        "https://example.test:bad/path",
        "https://example.test:99999/path",
    ],
)
def test_unsafe_links_and_images_are_rejected(url: str) -> None:
    with pytest.raises(ValidationError):
        CardLinkProps(id="link", text="Link", href=url)
    with pytest.raises(ValidationError):
        CardImageProps(id="image", src=url, alt="Image")


def test_contact_urls_are_anchor_only_and_image_placeholders_are_safe() -> None:
    assert CardLinkProps(id="link", text="Call", href="tel:+15551234567").href.startswith(
        "tel:"
    )
    assert CardImageProps(id="image", src="", alt="").src == ""
    with pytest.raises(ValidationError):
        CardImageProps(id="image", src="mailto:team@example.test", alt="Image")


@pytest.mark.parametrize(
    "blocks",
    [
        {"one": ("Container", "missing")},
        {"one": ("Container", "two"), "two": ("Container", "one")},
        {"column": ("Column", None)},
        {"table": ("Table", None), "cell": ("TableCell", "table")},
        {"list": ("ListGroup", None), "text": ("Text", "list")},
        {"leaf": ("Badge", None), "child": ("Text", "leaf")},
        {
            "table": ("Table", None),
            "body": ("TableBody", "table"),
            "row": ("TableRow", "table"),
        },
        {
            "figure": ("Figure", None),
            "caption": ("Figcaption", "figure"),
            "caption2": ("Figcaption", "figure"),
        },
    ],
)
def test_invalid_semantic_parentage_and_cycles_are_rejected(
    blocks: dict[str, tuple[str, str | None]],
) -> None:
    with pytest.raises(ValueError):
        validate_bootstrap_tree(blocks)


def test_depth_limit_counts_the_first_block_and_rejects_the_thirteenth() -> None:
    blocks = {
        str(index): ("Container", str(index - 1) if index else None)
        for index in range(12)
    }
    validate_bootstrap_tree(blocks)
    blocks["12"] = ("Container", "11")
    with pytest.raises(ValueError):
        validate_bootstrap_tree(blocks)


def test_root_container_is_v3_only_and_unknown_properties_fail_closed() -> None:
    value = document([])
    content = value["content"]
    assert isinstance(content, dict)
    one = content["one"]
    assert isinstance(one, dict)
    root = one["root"]
    assert isinstance(root, dict)
    props = root["props"]
    assert isinstance(props, dict)
    props["container"] = {"fluid": True, "padding": 4, "background": "dark"}
    assert (
        LessonSlideDocument.model_validate(value).content["one"].root.props.container
        is not None
    )
    legacy = deepcopy(value)
    legacy["version"] = 2
    lesson = legacy["lesson"]
    assert isinstance(lesson, dict)
    lesson["format"] = "deliveryplus-slides-v2"
    with pytest.raises(ValidationError):
        LessonSlideDocument.model_validate(legacy)
    invalid_input_2 = {
        "root": root,
        "content": [block("Container", "one", arbitraryCss="position:fixed")],
    }
    with pytest.raises(ValidationError):
        PuckSlideContent.model_validate(invalid_input_2)


def test_root_fluid_default_preserves_nested_containers() -> None:
    from learning_core.content.contracts.lesson_slide_bootstrap import (
        ContainerProps,
        SlideRootContainer,
    )

    assert SlideRootContainer().fluid is True
    assert ContainerProps(id="nested").fluid is False


@pytest.mark.parametrize(
    "props",
    [
        {"fluid": "true"},
        {"padding": True},
        {"padding": 6},
        {"background": "custom-css"},
        {"alignment": "justify"},
        {"className": "position-fixed"},
        {"style": {"color": "red"}},
    ],
)
def test_container_properties_are_strict_and_allowlisted(props: JsonObject) -> None:
    from learning_core.content.contracts.lesson_slide_bootstrap import ContainerProps

    with pytest.raises(ValidationError):
        ContainerProps.model_validate({"id": "container", **props})


@pytest.mark.parametrize("element", ["script", "iframe", "article", "h7"])
def test_text_elements_cannot_escape_semantic_allowlist(element: str) -> None:
    with pytest.raises(ValidationError):
        SemanticTextProps.model_validate(
            {"id": "text", "text": "Text", "format": "plain", "element": element}
        )


def test_balanced_html_preserves_canonical_blank_target_relationship() -> None:
    markup = (
        '<a href="https://example.test" target="_blank" '
        'rel="noopener noreferrer">Link</a>'
    )
    assert (
        SemanticTextProps(id="text", text=markup, element="span", format="html").text
        == markup
    )
    invalid_input_3 = markup.replace("noopener noreferrer", "opener")
    with pytest.raises(ValidationError):
        SemanticTextProps(
            id="text",
            text=invalid_input_3,
            element="span",
            format="html",
        )


def test_official_sandstone_fixture_uses_canonical_editable_models() -> None:
    fixture = Path(__file__).with_name("fixtures") / "sandstone.json"
    values = json.loads(fixture.read_text())["blocks"]
    parsed = TypeAdapter(
        list[BootstrapBlock | InteractionBlock | SlideRow | SlideColumn]
    ).validate_python(values)
    assert len(parsed) > 900
    validate_bootstrap_tree(
        {item.props.id: (item.type, item.props.parentId) for item in parsed}
    )


@pytest.mark.parametrize(
    "kind,props",
    [
        ("Navbar", {"expand": "huge"}),
        ("FormControl", {"type": "executable"}),
        ("FormSelect", {"multiple": "true"}),
        ("PaginationItem", {"active": "true"}),
        (
            "FormLabel",
            {"text": '<span class="host">Unsafe class</span>', "format": "html"},
        ),
    ],
)
def test_new_sandstone_components_keep_strict_input_validation(
    kind: str, props: JsonObject
) -> None:
    invalid_input_4 = document([block(kind, "test", None, **props)])
    with pytest.raises(ValidationError):
        LessonSlideDocument.model_validate(invalid_input_4)


def test_spinner_variants_round_trip_and_reject_invalid_properties() -> None:
    adapter = TypeAdapter(list[BootstrapBlock])
    value = block(
        "Spinner",
        "spinner",
        animation="grow",
        variant="success",
        size="sm",
        label="Saving",
    )
    parsed = adapter.validate_python([value])[0]
    assert parsed.model_dump(exclude_none=True) == value
    for props in (
        {"animation": "pulse"},
        {"variant": "unknown"},
        {"size": "lg"},
        {"label": ""},
        {"label": 1},
        {"unexpected": True},
    ):
        invalid_input_5 = [block("Spinner", "spinner", **props)]
        with pytest.raises(ValidationError):
            adapter.validate_python(invalid_input_5)


@pytest.mark.parametrize("kind", ["CloseButton", "Placeholder", "PlaceholderButton"])
def test_remaining_catalog_components_round_trip_strictly(kind: str) -> None:
    adapter = TypeAdapter(list[BootstrapBlock])
    values = block(kind, "component")
    parsed = adapter.validate_python([values])[0]
    assert parsed.type == kind
    for invalid in (
        {"unexpected": True},
        {"disabled": "true"} if kind == "CloseButton" else {"xs": 13},
    ):
        invalid_input_6 = [block(kind, "component", **invalid)]
        with pytest.raises(ValidationError):
            adapter.validate_python(invalid_input_6)


def test_image_preserves_saved_corner_styles_and_adds_native_circle_option() -> None:
    image = SlideImageProps.model_validate(
        {
            "id": "image",
            "src": "",
            "alt": "",
            "caption": "",
            "size": "full",
            "alignment": "center",
            "rounded": "pill",
            "roundedCircle": True,
        }
    )
    assert image.rounded == "pill"
    assert image.roundedCircle is True
