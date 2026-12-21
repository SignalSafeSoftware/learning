"""Exact archived simulator dependencies and every native scalar boundary."""

from dataclasses import replace
from datetime import timedelta
from uuid import UUID

import pytest
from owned_runtime_boundary import invoke_untyped
from owned_template_fixtures import template

from learning_core.content.contracts.json_boundary import JsonObject
from learning_core.content.courses import CourseContentReference
from learning_core.content.template_closure import verify_course_template_closure
from learning_core.content.template_json import TemplatePublicationConflict
from learning_core.content.templates import (
    TemplateBrowserSnapshot,
    TemplateReleaseReference,
    require_template_content_budget,
    require_template_dependencies,
    template_snapshot_content,
)


def reference() -> TemplateReleaseReference:
    item = template()
    return TemplateReleaseReference(
        item.release_id, item.template_id, item.version, item.digest
    )


@pytest.mark.parametrize(
    "field,value",
    [
        ("release_id", None),
        ("template_id", "id"),
        ("version", True),
        ("version", 0),
        ("digest", "X" * 64),
        ("digest", "x"),
    ],
)
def test_reference_exact_boundaries(field: str, value: object) -> None:
    invalid_input_1 = reference()
    with pytest.raises(TemplatePublicationConflict):
        invoke_untyped(replace, invalid_input_1, **{field: value})


@pytest.mark.parametrize("fields", [[], tuple({} for _ in range(101)), (None,)])
def test_browser_fields_are_bounded_objects(fields: object) -> None:
    with pytest.raises(TemplatePublicationConflict):
        invoke_untyped(TemplateBrowserSnapshot, "", "", "", fields)


def test_browser_snapshot_is_detached_and_hashed() -> None:
    fields: JsonObject = {"id": "username"}
    browser = TemplateBrowserSnapshot("example.test", "login", "", (fields,))
    fields["id"] = "outside"
    assert browser.form_fields[0]["id"] == "username"
    value = replace(template(), browser=browser)
    value.verify()
    assert template_snapshot_content(value)["browser"] == {
        "domain_display": "example.test",
        "page_layout": "login",
        "logo_url": "",
        "form_fields": [{"id": "username"}],
    }
    assert value.digest != template().digest


@pytest.mark.parametrize(
    "field,value",
    [
        ("variant_id", None),
        ("key", " "),
        ("difficulty", ""),
        ("weight", True),
        ("weight", -1),
        ("content_json", []),
    ],
)
def test_variant_fields_are_exact(field: str, value: object) -> None:
    invalid_input_2 = template().variants[0]
    with pytest.raises(TemplatePublicationConflict):
        invoke_untyped(replace, invalid_input_2, **{field: value})


@pytest.mark.parametrize(
    "field,value",
    [
        ("release_id", None),
        ("template_id", "id"),
        ("name", ""),
        ("key", "x" * 65),
        ("thread_id", ""),
        ("reply_to", True),
        ("variant_weight", True),
        ("variant_group", ""),
        ("group_members", []),
        ("group_members", (None,)),
        ("content_json", []),
        ("messages", []),
        ("messages", (None,)),
        ("browser", {}),
        ("variants", []),
        ("variants", (None,)),
    ],
)
def test_snapshot_native_bounds(field: str, value: object) -> None:
    with pytest.raises(TemplatePublicationConflict):
        invoke_untyped(replace, template(), **{field: value})


def test_device_reference_errors_are_not_lost_after_schema_validation() -> None:
    payload: JsonObject = {
        "entry_point": {"app": "internet", "screen": "missing"},
        "internet": {
            "pages": [
                {"id": "present", "url": "https://example.test", "title": "Present"}
            ]
        },
    }
    with pytest.raises(TemplatePublicationConflict, match="Device references"):
        replace(template(), simulator_json=payload)


def test_group_dependencies_are_exact_leaf_snapshots() -> None:
    base = template()
    leaf = replace(base, release_id=UUID(int=200), template_id=UUID(int=201))
    ref = TemplateReleaseReference(
        leaf.release_id, leaf.template_id, leaf.version, leaf.digest
    )
    grouped = replace(base, variant_group="cohort", group_members=(ref,))
    require_template_dependencies((grouped, leaf))
    change_cases: list[dict[str, object]] = [
        {"group_members": (ref,)},
        {"variant_group": "cohort", "group_members": (reference(),)},
        {"variant_group": "cohort", "group_members": (ref, ref)},
    ]
    for changes in change_cases:
        with pytest.raises(TemplatePublicationConflict):
            invoke_untyped(replace, base, **changes)
    nested = replace(leaf, variant_group="nested", group_members=(reference(),))
    outer_ref = TemplateReleaseReference(
        nested.release_id, nested.template_id, nested.version, nested.digest
    )
    outer = replace(
        base,
        release_id=UUID(int=300),
        variant_group="outer",
        group_members=(outer_ref,),
    )
    with pytest.raises(TemplatePublicationConflict, match="leaf"):
        require_template_dependencies((outer, nested, base))


@pytest.mark.parametrize("items", [[], (None,)])
def test_dependency_closure_rejects_untyped_collections(items: object) -> None:
    with pytest.raises(TemplatePublicationConflict):
        invoke_untyped(require_template_dependencies, items)


def test_dependency_identity_duplicates_and_future_publications_fail() -> None:
    base = template()
    with pytest.raises(TemplatePublicationConflict, match="unique"):
        require_template_dependencies((base, base))
    leaf = replace(
        base,
        release_id=UUID(int=200),
        published_at=base.published_at + timedelta(days=1),
    )
    ref = TemplateReleaseReference(
        leaf.release_id, leaf.template_id, leaf.version, leaf.digest
    )
    root = replace(base, reply_to=ref)
    with pytest.raises(TemplatePublicationConflict, match="follow"):
        require_template_dependencies((root, leaf))


def test_template_closure_pins_roots_and_aggregate_budgets(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import learning_core.content.templates as owner

    base = template()
    ref = CourseContentReference(
        base.template_id, base.release_id, base.version, base.digest
    )
    with pytest.raises(ValueError, match="incomplete"):
        verify_course_template_closure((), (ref,), base.published_at)
    invalid_input_3 = base.published_at - timedelta(seconds=1)
    with pytest.raises(ValueError, match="later"):
        verify_course_template_closure((base,), (ref,), invalid_input_3)
    with pytest.raises(ValueError, match="unreferenced"):
        verify_course_template_closure((base,), (), base.published_at)
    with monkeypatch.context() as patch:
        patch.setattr(owner, "MAX_TEMPLATE_CLOSURE_ITEMS", 0)
        with pytest.raises(ValueError, match="bound"):
            require_template_dependencies((base,))
        with pytest.raises(ValueError, match="bound"):
            require_template_content_budget((base,))
    monkeypatch.setattr(owner, "MAX_TEMPLATE_CLOSURE_BYTES", 1)
    with pytest.raises(ValueError, match="byte bound"):
        require_template_content_budget((base,))


def test_reply_chain_depth_and_reused_depth_cache(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import learning_core.content.templates as owner

    leaf = template()
    leafref = reference()
    root = replace(leaf, release_id=UUID(int=500), reply_to=leafref)
    rootref = TemplateReleaseReference(
        root.release_id, root.template_id, root.version, root.digest
    )
    outer = replace(leaf, release_id=UUID(int=600), reply_to=rootref)
    require_template_dependencies((leaf, root, outer))
    monkeypatch.setattr(owner, "MAX_TEMPLATE_JSON_DEPTH", 2)
    with pytest.raises(ValueError, match="deep"):
        require_template_dependencies((leaf, root, outer))
    with pytest.raises(ValueError, match="deep"):
        require_template_dependencies((outer, root, leaf))


def test_repeated_roots_share_one_exact_dependency_closure() -> None:
    base = template()
    ref = CourseContentReference(
        base.template_id, base.release_id, base.version, base.digest
    )
    verify_course_template_closure((base,), (ref, ref), base.published_at)
    from learning_core.content.templates import _acyclic

    root = replace(base, release_id=UUID(int=700), reply_to=reference())
    assert _acyclic(root, {}, (), {}) == 1
