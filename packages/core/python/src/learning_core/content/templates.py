"Immutable simulator releases with exact device and reply dependencies."

import json
from copy import deepcopy
from dataclasses import dataclass, field
from datetime import UTC, datetime
from uuid import UUID

from learning_core.content.classification_snapshots import (
    CategorySnapshot,
    validate_category_snapshots,
)
from learning_core.content.contracts.device_contract import (
    supported_device_contracts,
    validate_device_contract_payload,
    validate_device_json,
)
from learning_core.content.contracts.json_boundary import JsonObject
from learning_core.content.contracts.template_payload import (
    validate_simulator_payload,
)
from learning_core.content.hashing import content_hash, require_timestamp
from learning_core.content.publication_integrity import PublicationIntegrity
from learning_core.content.template_json import (
    MAX_TEMPLATE_JSON_DEPTH,
    TemplatePublicationConflict,
    bounded_template_json,
)

MAX_TEMPLATE_VARIANTS = 100
MAX_TEMPLATE_VERSION = 2**31 - 1
CHANNELS = frozenset({"email", "sms", "phone", "browser"})


class TemplateAccessDenied(PermissionError):
    """No current bound customer authority for a template release."""


def _device(value: JsonObject) -> JsonObject:
    bounded_template_json(value)
    result = validate_device_json(value)
    errors = validate_simulator_payload(result)
    if errors:
        raise TemplatePublicationConflict(
            "Device references do not satisfy the owning simulator contract"
        )
    return result


def _text(value: str, maximum: int, *, required: bool = False) -> None:
    if (
        not isinstance(value, str)
        or len(value) > maximum
        or (required and not value.strip())
    ):
        raise TemplatePublicationConflict(
            "Template text exceeds its explicit native bounds"
        )


@dataclass(frozen=True, slots=True)
class TemplateReleaseReference:
    release_id: UUID
    template_id: UUID
    version: int
    digest: str

    def __post_init__(self) -> None:
        if not isinstance(self.release_id, UUID) or not isinstance(
            self.template_id, UUID
        ):
            raise TemplatePublicationConflict(
                "Exact template and release identities are required"
            )
        if type(self.version) is not int or not 1 <= self.version <= MAX_TEMPLATE_VERSION:
            raise TemplatePublicationConflict(
                "A positive exact template version is required"
            )
        if (
            not isinstance(self.digest, str)
            or len(self.digest) != 64
            or any(char not in "0123456789abcdef" for char in self.digest)
        ):
            raise TemplatePublicationConflict(
                "An exact canonical template digest is required"
            )


@dataclass(frozen=True, slots=True)
class TemplateBrowserSnapshot:
    domain_display: str
    page_layout: str
    logo_url: str
    form_fields: tuple[JsonObject, ...] = field(repr=False)

    def __post_init__(self) -> None:
        for value, bound in (
            (self.domain_display, 255),
            (self.page_layout, 64),
            (self.logo_url, 512),
        ):
            _text(value, bound)
        if type(self.form_fields) is not tuple or len(self.form_fields) > 100:
            raise TemplatePublicationConflict(
                "Browser fields exceed their explicit bounds"
            )
        for entry in self.form_fields:
            bounded_template_json(entry)
            if not isinstance(entry, dict):
                raise TemplatePublicationConflict("Browser fields must be JSON objects")
        object.__setattr__(self, "form_fields", deepcopy(self.form_fields))


@dataclass(frozen=True, slots=True)
class TemplateVariantSnapshot:
    variant_id: UUID
    key: str
    weight: int
    difficulty: str
    content_json: JsonObject = field(repr=False)
    simulator_json: JsonObject = field(repr=False)

    def __post_init__(self) -> None:
        if not isinstance(self.variant_id, UUID):
            raise TemplatePublicationConflict("An explicit variant UUID is required")
        _text(self.key, 64, required=True)
        _text(self.difficulty, 16, required=True)
        if type(self.weight) is not int or not 0 <= self.weight <= MAX_TEMPLATE_VERSION:
            raise TemplatePublicationConflict(
                "Variant weight must be an exact nonnegative native integer"
            )
        bounded_template_json(self.content_json)
        if not isinstance(self.content_json, dict):
            raise TemplatePublicationConflict("Variant content must be a JSON object")
        object.__setattr__(self, "content_json", deepcopy(self.content_json))
        object.__setattr__(self, "simulator_json", _device(self.simulator_json))


@dataclass(frozen=True, slots=True)
class TemplateReleaseData:
    release_id: UUID
    template_id: UUID
    version: int
    key: str
    name: str
    description: str
    channel: str
    content_json: JsonObject = field(repr=False)
    simulator_json: JsonObject = field(repr=False)
    thread_id: str | None
    reply_to: TemplateReleaseReference | None
    attachment_name: str
    attachment_type: str
    attachment_behavior: str
    messages: tuple[JsonObject, ...] = field(repr=False)
    browser: TemplateBrowserSnapshot | None
    variants: tuple[TemplateVariantSnapshot, ...]
    category_snapshots: tuple[CategorySnapshot, ...]
    variant_group: str | None
    variant_weight: int
    group_members: tuple[TemplateReleaseReference, ...]
    device_contract: str
    published_at: datetime
    snapshot_integrity: PublicationIntegrity | None = field(default=None, kw_only=True)
    digest: str = field(init=False)

    def __post_init__(self) -> None:
        if not isinstance(self.release_id, UUID) or not isinstance(
            self.template_id, UUID
        ):
            raise TemplatePublicationConflict(
                "Explicit template and release UUIDs are required"
            )
        if type(self.version) is not int or not 1 <= self.version <= MAX_TEMPLATE_VERSION:
            raise TemplatePublicationConflict(
                "A positive signed-32-bit template version is required"
            )
        self._validate_text()
        self._validate_references()
        self._validate_group()
        require_timestamp(self.published_at)
        object.__setattr__(self, "published_at", self.published_at.astimezone(UTC))
        self._freeze_content()
        self._validate_variants()
        validate_category_snapshots(self.category_snapshots)
        bounded_template_json(template_snapshot_content(self))
        object.__setattr__(self, "digest", self._identity_digest())

    def _validate_text(self) -> None:
        for value, bound, required in (
            (self.key, 64, True),
            (self.name, 200, True),
            (self.description, 16000, False),
            (self.attachment_name, 255, False),
            (self.attachment_type, 64, False),
            (self.attachment_behavior, 24, False),
        ):
            _text(value, bound, required=required)
        if self.channel not in CHANNELS:
            raise TemplatePublicationConflict("Unsupported native simulation channel")

    def _validate_references(self) -> None:
        if self.thread_id is not None:
            _text(self.thread_id, 64, required=True)
        if self.reply_to is not None and (
            not isinstance(self.reply_to, TemplateReleaseReference)
            or self.reply_to.release_id == self.release_id
        ):
            raise TemplatePublicationConflict(
                "Reply dependencies require another exact release"
            )
        if self.device_contract not in supported_device_contracts():
            raise TemplatePublicationConflict(
                "The exact supported device contract is required"
            )

    def _validate_group(self) -> None:
        if self.variant_group is not None:
            _text(self.variant_group, 64, required=True)
        if (
            type(self.variant_weight) is not int
            or not 0 <= self.variant_weight <= MAX_TEMPLATE_VERSION
        ):
            raise TemplatePublicationConflict(
                "Template group weight must be an exact nonnegative native integer"
            )
        if (
            type(self.group_members) is not tuple
            or len(self.group_members) > MAX_TEMPLATE_VARIANTS
        ):
            raise TemplatePublicationConflict(
                "Frozen variant groups exceed their explicit bound"
            )
        if self.group_members and self.variant_group is None:
            raise TemplatePublicationConflict(
                "Frozen variant groups require their authored group identity"
            )
        for member in self.group_members:
            if (
                not isinstance(member, TemplateReleaseReference)
                or member.release_id == self.release_id
            ):
                raise TemplatePublicationConflict(
                    "Group members require other exact template releases"
                )
        if len({member.release_id for member in self.group_members}) != len(
            self.group_members
        ):
            raise TemplatePublicationConflict(
                "Frozen variant group members must be unique"
            )

    def _freeze_content(self) -> None:
        validate_device_contract_payload(self.simulator_json, self.device_contract)
        bounded_template_json(self.content_json)
        if not isinstance(self.content_json, dict):
            raise TemplatePublicationConflict("Template content must be a JSON object")
        object.__setattr__(self, "content_json", deepcopy(self.content_json))
        object.__setattr__(self, "simulator_json", _device(self.simulator_json))
        if type(self.messages) is not tuple or len(self.messages) > 1000:
            raise TemplatePublicationConflict(
                "Thread messages exceed their explicit bounds"
            )
        for message in self.messages:
            bounded_template_json(message)
            if not isinstance(message, dict):
                raise TemplatePublicationConflict("Thread messages must be JSON objects")
        object.__setattr__(self, "messages", deepcopy(self.messages))
        if self.browser is not None and not isinstance(
            self.browser, TemplateBrowserSnapshot
        ):
            raise TemplatePublicationConflict("Browser configuration must be explicit")

    def _validate_variants(self) -> None:
        if type(self.variants) is not tuple or len(self.variants) > MAX_TEMPLATE_VARIANTS:
            raise TemplatePublicationConflict(
                "Template variants exceed their explicit bounds"
            )
        if any(
            not isinstance(variant, TemplateVariantSnapshot) for variant in self.variants
        ):
            raise TemplatePublicationConflict(
                "Template variants must be complete snapshots"
            )
        if len({variant.variant_id for variant in self.variants}) != len(
            self.variants
        ) or len({variant.key for variant in self.variants}) != len(self.variants):
            raise TemplatePublicationConflict(
                "Template variant identities and keys must be unique"
            )

    @property
    def canonical_digest(self) -> str:
        return self._digest()

    def _identity_digest(self) -> str:
        canonical = self._digest()
        if self.snapshot_integrity is None:
            return canonical
        return self.snapshot_integrity.verify("template", self.release_id, canonical)

    def _digest(self) -> str:
        return content_hash(template_snapshot_content(self))

    def verify(self) -> None:
        self._validate_text()
        self._validate_references()
        self._validate_variants()
        self._validate_group()
        bounded_template_json(template_snapshot_content(self))
        validate_device_contract_payload(self.simulator_json, self.device_contract)
        for variant in self.variants:
            validate_device_contract_payload(variant.simulator_json, self.device_contract)
        validate_category_snapshots(self.category_snapshots)
        if self._identity_digest() != self.digest:
            raise TemplatePublicationConflict(
                "Template release changed after construction"
            )


def template_snapshot_content(data: TemplateReleaseData) -> dict[str, object]:
    "Stable complete digest input for storage and transport owners."
    return {
        "format": "simulator-template-v2",
        "release_id": str(data.release_id),
        "template_id": str(data.template_id),
        "version": data.version,
        "key": data.key,
        "name": data.name,
        "description": data.description,
        "channel": data.channel,
        "content_json": data.content_json,
        "simulator_json": data.simulator_json,
        "thread_id": data.thread_id,
        "reply_to": (
            None
            if data.reply_to is None
            else {
                "release_id": str(data.reply_to.release_id),
                "template_id": str(data.reply_to.template_id),
                "version": data.reply_to.version,
                "digest": data.reply_to.digest,
            }
        ),
        "attachment_name": data.attachment_name,
        "attachment_type": data.attachment_type,
        "attachment_behavior": data.attachment_behavior,
        "messages": list(data.messages),
        "browser": (
            None
            if data.browser is None
            else {
                "domain_display": data.browser.domain_display,
                "page_layout": data.browser.page_layout,
                "logo_url": data.browser.logo_url,
                "form_fields": list(data.browser.form_fields),
            }
        ),
        "variants": [
            {
                "variant_id": str(item.variant_id),
                "key": item.key,
                "weight": item.weight,
                "difficulty": item.difficulty,
                "content_json": item.content_json,
                "simulator_json": item.simulator_json,
            }
            for item in data.variants
        ],
        "category_snapshots": [
            {
                "source_id": str(snapshot.source_id),
                "key": snapshot.key,
                "name": snapshot.name,
                "description": snapshot.description,
            }
            for snapshot in data.category_snapshots
        ],
        "variant_group": data.variant_group,
        "variant_weight": data.variant_weight,
        "group_members": [
            {
                "release_id": str(item.release_id),
                "template_id": str(item.template_id),
                "version": item.version,
                "digest": item.digest,
            }
            for item in data.group_members
        ],
        "device_contract": data.device_contract,
        "published_at": data.published_at.isoformat(),
    }


MAX_TEMPLATE_CLOSURE_ITEMS = 1000
MAX_TEMPLATE_CLOSURE_BYTES = 32_000_000


def require_template_dependencies(items: tuple[TemplateReleaseData, ...]) -> None:
    """Every reply targets its exact immutable release; no key/latest-version fallback."""
    if type(items) is not tuple or len(items) > MAX_TEMPLATE_CLOSURE_ITEMS:
        raise TemplatePublicationConflict(
            "Template dependency closure exceeds its explicit bound"
        )
    if any(not isinstance(item, TemplateReleaseData) for item in items):
        raise TemplatePublicationConflict(
            "Template dependencies must be complete release snapshots"
        )
    by_id = {item.release_id: item for item in items}
    if len(by_id) != len(items):
        raise TemplatePublicationConflict(
            "Template releases must be unique within a closure"
        )
    depths: dict[UUID, int] = {}
    for item in items:
        item.verify()
        _require_exact_template_dependencies(item, by_id)
        for member in item.group_members:
            if by_id[member.release_id].group_members:
                raise TemplatePublicationConflict(
                    "Frozen variant groups contain leaf template releases"
                )
        _acyclic(item, by_id, (), depths)


def template_dependencies(
    data: TemplateReleaseData,
) -> tuple[TemplateReleaseReference, ...]:
    return (*(() if data.reply_to is None else (data.reply_to,)), *data.group_members)


def _acyclic(
    item: TemplateReleaseData,
    by_id: dict[UUID, TemplateReleaseData],
    path: tuple[UUID, ...],
    depths: dict[UUID, int],
) -> int:
    if item.release_id in path or len(path) >= MAX_TEMPLATE_JSON_DEPTH:
        raise TemplatePublicationConflict(
            "Cyclic or excessively deep template dependencies are unavailable"
        )
    known = depths.get(item.release_id)
    if known is not None:
        if len(path) + known > MAX_TEMPLATE_JSON_DEPTH:
            raise TemplatePublicationConflict(
                "Excessively deep template dependencies are unavailable"
            )
        return known
    depth = 1
    for reference in template_dependencies(item):
        target = by_id.get(reference.release_id)
        if target is not None:
            depth = max(
                depth, 1 + _acyclic(target, by_id, (*path, item.release_id), depths)
            )
    depths[item.release_id] = depth
    return depth


def require_template_content_budget(items: tuple[TemplateReleaseData, ...]) -> None:
    """Shared aggregate payload budget for standalone and course publication."""
    if len(items) > MAX_TEMPLATE_CLOSURE_ITEMS:
        raise TemplatePublicationConflict(
            "Template closure exceeds its aggregate item bound"
        )
    size = 0
    for item in items:
        size += len(
            json.dumps(
                template_snapshot_content(item), ensure_ascii=False, allow_nan=False
            ).encode("utf-8")
        )
        if size > MAX_TEMPLATE_CLOSURE_BYTES:
            raise TemplatePublicationConflict(
                "Template publication content exceeds its aggregate byte bound"
            )


def _require_exact_template_dependencies(
    item: TemplateReleaseData, by_id: dict[UUID, TemplateReleaseData]
) -> None:
    for reference in template_dependencies(item):
        target = by_id.get(reference.release_id)
        if target is None or (target.template_id, target.version, target.digest) != (
            reference.template_id,
            reference.version,
            reference.digest,
        ):
            raise TemplatePublicationConflict(
                "An exact template dependency is missing or changed"
            )
        if target.published_at > item.published_at:
            raise TemplatePublicationConflict(
                "Template dependencies cannot follow their publication"
            )
