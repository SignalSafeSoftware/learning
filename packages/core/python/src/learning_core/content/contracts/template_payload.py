"""
Validate full-device simulator payload (simulator_json).

Ensures entry_point targets existing app/screen, referenced ids exist,
and secondary_defaults point to supported screens. Used at template create/update
and at import so invalid author data fails clearly and early.
"""

from __future__ import annotations

from learning_core.content.contracts.json_boundary import JsonObject

# Allowed apps (shell vocabulary; matches frontend SimulatorApp).
VALID_APPS = frozenset({"email", "messages", "internet", "phone", "home"})

# Allowed screen ids per app (matches frontend session types).
VALID_APP_SCREENS: dict[str, frozenset[str]] = {
    "phone": frozenset(
        {"history", "contacts", "dial", "incoming_call", "voicemail", "directory"}
    ),
    "email": frozenset({"list", "detail"}),
    "messages": frozenset({"threads", "thread_detail"}),
    # Internet screens are nonempty IDs present in authored pages.
    "internet": frozenset(),
    "home": frozenset({"home", "store", "settings"}),
}


def validate_simulator_payload(data: JsonObject | None) -> list[str]:
    """
    Validate full-device simulator payload. Returns list of actionable error messages.
    Empty list means valid. Does not mutate data.
    """
    if not data or not isinstance(data, dict):
        return []
    errors: list[str] = []
    _validate_entry_point(data, errors)
    _validate_device_secondary_defaults(data, errors)
    _validate_internet_forms(data, errors)
    _validate_phone_contact_refs(data, errors)
    _validate_messages_thread_ref(data, errors)
    _validate_internet_pages_when_entry_internet(data, errors)
    return errors


def _validate_standard_entry_point_screen(
    app: str,
    screen: str,
    allowed: frozenset[str],
) -> str | None:
    if not screen or screen not in allowed:
        return (
            f"entry_point.screen for app {app!r} must be one of "
            f"{sorted(allowed)}; got {screen!r}."
        )
    return None


def _validate_internet_entry_point_screen(
    screen: str,
    data: JsonObject,
) -> str | None:
    if not screen or not screen.strip():
        return 'entry_point.screen for app "internet" must be a non-empty page id.'
    pages = _internet_pages(data)
    if pages and screen not in pages:
        return (
            f"entry_point.screen for internet references page id {screen!r} "
            "which is not in internet.pages[].id."
        )
    return None


def _validate_entry_point(data: JsonObject, errors: list[str]) -> None:
    entry = data.get("entry_point")
    if entry is None or not isinstance(entry, dict):
        return
    app = _str(entry.get("app"))
    screen = _str(entry.get("screen"))
    if not app:
        return
    if app not in VALID_APPS:
        errors.append(
            f"entry_point.app must be one of {sorted(VALID_APPS)}; got {app!r}."
        )
        return
    allowed = VALID_APP_SCREENS.get(app)
    if allowed is not None and len(allowed) > 0:
        error = _validate_standard_entry_point_screen(app, screen, allowed)
        if error is not None:
            errors.append(error)
        return
    error = _validate_internet_entry_point_screen(screen, data)
    if error is not None:
        errors.append(error)


def _secondary_default_error(app: str, screen: str, data: JsonObject) -> str | None:
    "Return an error message for one (app, screen) secondary_default, or None if valid."
    if app not in VALID_APPS:
        return (
            f"device.secondary_defaults key {app!r} must be one of {sorted(VALID_APPS)}."
        )
    allowed = VALID_APP_SCREENS.get(app)
    if allowed is not None and len(allowed) > 0:
        if screen not in allowed:
            return (
                f"device.secondary_defaults[{app!r}] must be one of "
                f"{sorted(allowed)}; got {screen!r}."
            )
        return None
    if not screen.strip():
        return (
            f"device.secondary_defaults[{app!r}] must be a page id from internet.pages."
        )
    pages = _internet_pages(data)
    if pages and screen not in pages:
        return (
            f"device.secondary_defaults[internet] references page id "
            f"{screen!r} which is not in internet.pages[].id."
        )
    return None


def _validate_device_secondary_defaults(data: JsonObject, errors: list[str]) -> None:
    device = data.get("device")
    if device is None or not isinstance(device, dict):
        return
    sec = device.get("secondary_defaults")
    if sec is None or not isinstance(sec, dict):
        return
    for app, screen in sec.items():
        if not isinstance(app, str) or not isinstance(screen, str):
            errors.append("device.secondary_defaults keys and values must be strings.")
            break
        err = _secondary_default_error(app, screen, data)
        if err is not None:
            errors.append(err)


def _validate_internet_forms(data: JsonObject, errors: list[str]) -> None:
    internet = data.get("internet")
    if internet is None or not isinstance(internet, dict):
        return
    pages = _internet_pages(data)
    forms = internet.get("forms")
    if not isinstance(forms, list):
        return
    for i, f in enumerate(forms):
        if isinstance(f, dict):
            page_id = _str(f.get("page_id"))
            if page_id and pages and page_id not in pages:
                errors.append(
                    f"internet.forms[{i}].page_id {page_id!r} is not in "
                    f"internet.pages[].id."
                )


def _validate_phone_contact_refs(data: JsonObject, errors: list[str]) -> None:
    contacts_raw = data.get("contacts", [])
    contacts = contacts_raw if isinstance(contacts_raw, list) else []
    contact_ids = {
        str(contact["id"])
        for contact in contacts
        if isinstance(contact, dict) and contact.get("id") is not None
    }
    phone = data.get("phone")
    if phone is None or not isinstance(phone, dict):
        return
    phone_contacts = phone.get("contacts")
    if not isinstance(phone_contacts, list):
        return
    for ref in phone_contacts:
        ref_id = str(ref).strip() if ref is not None else ""
        if ref_id and contact_ids and ref_id not in contact_ids:
            errors.append(
                f"phone.contacts references contact id {ref_id!r} which "
                f"is not in contacts[].id."
            )


def _validate_messages_thread_ref(data: JsonObject, errors: list[str]) -> None:
    messages = data.get("messages")
    if messages is None or not isinstance(messages, dict):
        return
    thread_ids: set[str] = set()
    threads = messages.get("threads")
    if isinstance(threads, list):
        for t in threads:
            if isinstance(t, dict) and t.get("id") is not None:
                thread_ids.add(str(t["id"]))
    thread_detail = messages.get("thread_detail")
    if not isinstance(thread_detail, dict) or not thread_ids:
        return
    td_id = _str(thread_detail.get("id"))
    if td_id and td_id not in thread_ids:
        errors.append(
            f"messages.thread_detail.id {td_id!r} is not in messages.threads[].id."
        )


def _validate_internet_pages_when_entry_internet(
    data: JsonObject, errors: list[str]
) -> None:
    entry = data.get("entry_point")
    if not isinstance(entry, dict) or _str(entry.get("app")) != "internet":
        return
    if not _internet_pages(data):
        errors.append(
            'When entry_point.app is "internet", internet.pages must'
            " contain at least one page."
        )


def _str(v: object) -> str:
    if v is None:
        return ""
    return str(v).strip()


def _internet_pages(data: JsonObject) -> set[str]:
    internet = data.get("internet")
    if not isinstance(internet, dict):
        return set()
    pages = internet.get("pages")
    if not isinstance(pages, list):
        return set()
    out: set[str] = set()
    for p in pages:
        if isinstance(p, dict) and p.get("id") is not None:
            out.add(str(p["id"]))
    return out
