"""Current shared behavior retained after global API retirement."""

from __future__ import annotations

from owned_runtime_boundary import invoke_untyped

from learning_core.content.contracts.json_boundary import JsonObject
from learning_core.content.contracts.template_payload import validate_simulator_payload


def test_validate_simulator_payload_empty_or_none() -> None:
    assert validate_simulator_payload(None) == []
    assert validate_simulator_payload({}) == []


def test_validate_simulator_payload_valid_email() -> None:
    payload: JsonObject = {
        "entry_point": {"app": "email", "screen": "detail"},
        "email": {"folders": [], "messages": [], "detail": {}},
    }
    assert validate_simulator_payload(payload) == []


def test_validate_simulator_payload_invalid_entry_point() -> None:
    errors = validate_simulator_payload(
        {"entry_point": {"app": "nope", "screen": "detail"}}
    )
    assert any("entry_point.app" in e for e in errors)

    errors = validate_simulator_payload(
        {"entry_point": {"app": "email", "screen": "bad"}}
    )
    assert any("entry_point.screen" in e for e in errors)


def test_validate_simulator_payload_internet_requires_pages() -> None:
    errors = validate_simulator_payload(
        {
            "entry_point": {"app": "internet", "screen": "landing"},
            "internet": {"pages": []},
        }
    )
    assert any("internet.pages must contain" in e for e in errors)


def test_validate_simulator_payload_internet_screen_must_exist() -> None:
    payload: JsonObject = {
        "entry_point": {"app": "internet", "screen": "missing"},
        "internet": {"pages": [{"id": "landing"}]},
    }
    errors = validate_simulator_payload(payload)
    assert any("references page id 'missing'" in e for e in errors)


def test_validate_simulator_payload_secondary_defaults() -> None:
    payload: JsonObject = {
        "entry_point": {"app": "home", "screen": "home"},
        "device": {"secondary_defaults": {"email": "not-a-screen"}},
    }
    errors = validate_simulator_payload(payload)
    assert any("device.secondary_defaults" in e for e in errors)


def test_validate_simulator_payload_internet_form_page_ref() -> None:
    payload: JsonObject = {
        "entry_point": {"app": "home", "screen": "home"},
        "internet": {
            "pages": [{"id": "landing"}],
            "forms": [{"page_id": "missing"}],
        },
    }
    errors = validate_simulator_payload(payload)
    assert any("internet.forms[0].page_id" in e for e in errors)


def test_validate_simulator_payload_phone_contact_refs() -> None:
    payload: JsonObject = {
        "entry_point": {"app": "phone", "screen": "contacts"},
        "contacts": [{"id": "c1"}],
        "phone": {"contacts": ["c2"]},
    }
    errors = validate_simulator_payload(payload)
    assert any("phone.contacts references contact id 'c2'" in e for e in errors)


def test_validate_simulator_payload_messages_thread_detail_ref() -> None:
    payload: JsonObject = {
        "entry_point": {"app": "messages", "screen": "threads"},
        "messages": {
            "threads": [{"id": "t1"}],
            "thread_detail": {"id": "t2"},
        },
    }
    errors = validate_simulator_payload(payload)
    assert any("messages.thread_detail.id 't2'" in e for e in errors)


def test_validate_simulator_payload_internet_empty_screen() -> None:
    payload: JsonObject = {
        "entry_point": {"app": "internet", "screen": "   "},
        "internet": {"pages": [{"id": "landing"}]},
    }
    errors = validate_simulator_payload(payload)
    assert any('entry_point.screen for app "internet"' in e for e in errors)


def test_validate_simulator_payload_secondary_defaults_non_string_values() -> None:
    payload: JsonObject = {
        "entry_point": {"app": "home", "screen": "home"},
        "device": {"secondary_defaults": {1: "home"}},  # type: ignore[dict-item]  # Exercise invalid JSON keys.
    }
    errors = validate_simulator_payload(payload)
    assert any(
        "device.secondary_defaults keys and values must be strings" in e for e in errors
    )


def test_validate_simulator_payload_secondary_defaults_internet_page_ref() -> None:
    payload: JsonObject = {
        "entry_point": {"app": "home", "screen": "home"},
        "device": {"secondary_defaults": {"internet": "missing-page"}},
        "internet": {"pages": [{"id": "landing"}]},
    }
    errors = validate_simulator_payload(payload)
    assert any("device.secondary_defaults[internet]" in e for e in errors)


def test_validate_simulator_payload_secondary_defaults_internet_blank_page() -> None:
    payload: JsonObject = {
        "entry_point": {"app": "home", "screen": "home"},
        "device": {"secondary_defaults": {"internet": "   "}},
        "internet": {"pages": [{"id": "landing"}]},
    }
    errors = validate_simulator_payload(payload)
    assert any("device.secondary_defaults['internet']" in e for e in errors)


def test_validate_simulator_payload_entry_point_missing_app_is_ignored() -> None:
    assert validate_simulator_payload({"entry_point": {"screen": "home"}}) == []


def test_validate_simulator_payload_non_dict_payload() -> None:
    assert invoke_untyped(validate_simulator_payload, []) == []


def test_validate_simulator_payload_ignores_non_object_entry_point() -> None:
    assert validate_simulator_payload({"entry_point": "invalid"}) == []
    assert validate_simulator_payload({"entry_point": {"screen": "home"}}) == []


def test_validate_simulator_payload_secondary_defaults_invalid_app_key() -> None:
    payload: JsonObject = {
        "entry_point": {"app": "home", "screen": "home"},
        "device": {"secondary_defaults": {"not-an-app": "home"}},
    }
    errors = validate_simulator_payload(payload)
    assert any("device.secondary_defaults key" in e for e in errors)


def test_validate_simulator_payload_secondary_defaults_valid_internet_page() -> None:
    payload: JsonObject = {
        "entry_point": {"app": "home", "screen": "home"},
        "device": {"secondary_defaults": {"internet": "landing"}},
        "internet": {"pages": [{"id": "landing"}]},
    }
    assert validate_simulator_payload(payload) == []


def test_validate_simulator_payload_secondary_defaults_not_a_dict() -> None:
    payload: JsonObject = {
        "entry_point": {"app": "home", "screen": "home"},
        "device": {"secondary_defaults": "bad"},
    }
    assert validate_simulator_payload(payload) == []


def test_validate_simulator_payload_phone_contacts_not_a_list() -> None:
    payload: JsonObject = {
        "entry_point": {"app": "phone", "screen": "contacts"},
        "phone": {"contacts": "bad"},
    }
    assert validate_simulator_payload(payload) == []


def test_validate_simulator_payload_messages_threads_not_a_list() -> None:
    payload: JsonObject = {
        "entry_point": {"app": "messages", "screen": "threads"},
        "messages": {"threads": "bad", "thread_detail": {"id": "t1"}},
    }
    assert validate_simulator_payload(payload) == []


def test_validate_simulator_payload_internet_pages_shape_branches() -> None:
    payload: JsonObject = {
        "entry_point": {"app": "home", "screen": "home"},
        "internet": "bad",
    }
    assert validate_simulator_payload(payload) == []

    payload_pages: JsonObject = {
        "entry_point": {"app": "home", "screen": "home"},
        "internet": {"pages": "bad"},
    }
    assert validate_simulator_payload(payload_pages) == []

    payload_no_id: JsonObject = {
        "entry_point": {"app": "internet", "screen": "landing"},
        "internet": {"pages": [{"title": "Landing"}]},
    }
    errors = validate_simulator_payload(payload_no_id)
    assert any("internet.pages must contain" in e for e in errors)


def test_internet_entry_and_email_secondary_default() -> None:
    payload: JsonObject = {
        "entry_point": {"app": "internet", "screen": "landing"},
        "internet": {"pages": [{"id": "landing"}]},
        "device": {"secondary_defaults": {"email": "list"}},
    }
    assert validate_simulator_payload(payload) == []
