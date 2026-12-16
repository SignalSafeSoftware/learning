"""Closed template transports with device rules exported by the simulator owner."""

import re
from datetime import datetime
from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import Field, StrictStr, model_validator

from learning_core.content.classification_snapshots import CategorySnapshot
from learning_core.content.contracts.device_contract import (
    device_contract_digest,
    supported_device_contracts,
    validate_device_contract_payload,
)
from learning_core.content.contracts.identities import WIRE_END, WireIntId
from learning_core.content.contracts.json_boundary import JsonObject
from learning_core.content.contracts.simulator_device import DeviceJson
from learning_core.content.models.category_snapshots import CategorySnapshotWire
from learning_core.content.models.common import ClosedModel, ContentDigest, WireUUID
from learning_core.content.models.lesson import StaffLessonTime
from learning_core.content.template_json import require_portable_template_keys
from learning_core.content.templates import (
    TemplateBrowserSnapshot,
    TemplateReleaseData,
    TemplateReleaseReference,
    TemplateVariantSnapshot,
)

type TemplateText = Annotated[StrictStr, Field(min_length=1, max_length=64)]
type TemplateWeight = Annotated[int, Field(ge=0, le=2**31 - 1)]


class StaffSimulatorReference(ClosedModel):
    release_id: WireUUID
    template_id: WireUUID
    version: Annotated[int, Field(ge=1, le=2**31 - 1)]
    digest: ContentDigest

    def to_data(self) -> TemplateReleaseReference:
        return TemplateReleaseReference(
            UUID(self.release_id), UUID(self.template_id), self.version, self.digest
        )


class StaffSimulatorBrowser(ClosedModel):
    domain_display: Annotated[StrictStr, Field(max_length=255)]
    page_layout: Annotated[StrictStr, Field(max_length=64)]
    logo_url: Annotated[StrictStr, Field(max_length=512)]
    form_fields: Annotated[list[JsonObject], Field(max_length=100)]


class StaffSimulatorVariant(ClosedModel):
    variant_id: WireUUID
    key: TemplateText
    weight: TemplateWeight
    difficulty: Annotated[StrictStr, Field(max_length=16)]
    content_json: JsonObject
    simulator_json: DeviceJson


class StaffSimulatorContent(ClosedModel):
    release_id: WireUUID
    template_id: WireUUID
    version: Annotated[int, Field(ge=1, le=2**31 - 1)]
    key: TemplateText
    name: Annotated[StrictStr, Field(min_length=1, max_length=200)]
    description: Annotated[StrictStr, Field(max_length=16000)]
    channel: Literal["email", "sms", "phone", "browser"]
    content_json: JsonObject
    simulator_json: DeviceJson
    thread_id: TemplateText | None
    reply_to: StaffSimulatorReference | None
    attachment_name: Annotated[StrictStr, Field(max_length=255)]
    attachment_type: Annotated[StrictStr, Field(max_length=64)]
    attachment_behavior: Annotated[StrictStr, Field(max_length=24)]
    messages: Annotated[list[JsonObject], Field(max_length=1000)]
    browser: StaffSimulatorBrowser | None
    variants: Annotated[list[StaffSimulatorVariant], Field(max_length=100)]
    category_snapshots: Annotated[list[CategorySnapshotWire], Field(max_length=100)]
    variant_group: TemplateText | None
    variant_weight: TemplateWeight
    group_members: Annotated[list[StaffSimulatorReference], Field(max_length=100)]
    device_contract: Annotated[
        StrictStr,
        Field(
            min_length=64,
            max_length=64,
            pattern=re.compile(
                "^(?:" + "|".join(supported_device_contracts()) + ")" + WIRE_END
            ),
            examples=[device_contract_digest()],
        ),
    ]
    published_at: StaffLessonTime

    @model_validator(mode="before")
    @classmethod
    def portable_json_keys(cls, value: object) -> object:
        require_portable_template_keys(value)
        return value

    @model_validator(mode="after")
    def declared_device_contract(self) -> Self:
        validate_device_contract_payload(self.simulator_json, self.device_contract)
        for variant in self.variants:
            validate_device_contract_payload(variant.simulator_json, self.device_contract)
        return self

    def to_data(self) -> TemplateReleaseData:
        browser = self.browser
        return TemplateReleaseData(
            release_id=UUID(self.release_id),
            template_id=UUID(self.template_id),
            version=self.version,
            key=self.key,
            name=self.name,
            description=self.description,
            channel=self.channel,
            content_json=self.content_json,
            simulator_json=self.simulator_json,
            thread_id=self.thread_id,
            reply_to=self.reply_to.to_data() if self.reply_to else None,
            attachment_name=self.attachment_name,
            attachment_type=self.attachment_type,
            attachment_behavior=self.attachment_behavior,
            messages=tuple(self.messages),
            browser=(
                TemplateBrowserSnapshot(
                    browser.domain_display,
                    browser.page_layout,
                    browser.logo_url,
                    tuple(browser.form_fields),
                )
                if browser
                else None
            ),
            variants=tuple(
                TemplateVariantSnapshot(
                    UUID(item.variant_id),
                    item.key,
                    item.weight,
                    item.difficulty,
                    item.content_json,
                    item.simulator_json,
                )
                for item in self.variants
            ),
            category_snapshots=tuple(
                CategorySnapshot(
                    int(item.source_id), item.key, item.name, item.description
                )
                for item in self.category_snapshots
            ),
            variant_group=self.variant_group,
            variant_weight=self.variant_weight,
            group_members=tuple(item.to_data() for item in self.group_members),
            device_contract=self.device_contract,
            published_at=datetime.fromisoformat(self.published_at),
        )


class StaffSimulatorPublish(StaffSimulatorContent):
    """Current commands and exact legacy retries retain their declared contract."""


class StaffSimulatorPreview(StaffSimulatorContent):
    digest: ContentDigest
    withdrawn_at: StaffLessonTime | None


class StaffSimulatorPublicationEntry(ClosedModel):
    release_id: WireUUID
    template_id: WireUUID
    version: Annotated[int, Field(ge=1, le=2**31 - 1)]
    key: TemplateText
    name: Annotated[StrictStr, Field(min_length=1, max_length=200)]
    channel: Literal["email", "sms", "phone", "browser"]
    digest: ContentDigest
    published_at: StaffLessonTime
    withdrawn_at: StaffLessonTime | None


class StaffSimulatorReceipt(ClosedModel):
    operation_id: WireUUID
    actor_id: WireIntId
    release_id: WireUUID
    template_id: WireUUID
    version: Annotated[int, Field(ge=1, le=2**31 - 1)]
    action: Literal["publish", "withdraw"]
    digest: ContentDigest
    created_at: StaffLessonTime


class StaffSimulatorConfiguration(ClosedModel):
    device_contract: ContentDigest
    schema_version: Literal[1]
