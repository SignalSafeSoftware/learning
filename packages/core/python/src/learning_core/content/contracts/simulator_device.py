"""Shared device HTTP authority exported from the owning simulator package rules."""

from typing import Annotated

from pydantic import AfterValidator, Field, WithJsonSchema

from learning_core.content.contracts.device_contract import (
    device_contract_json_schema,
    validate_device_json,
)
from learning_core.content.contracts.json_boundary import JsonObject

type DeviceJson = Annotated[
    JsonObject,
    Field(
        examples=[
            {
                "schema_version": 1,
                "entry_point": {"app": "email", "screen": "list"},
                "email": {"messages": []},
            }
        ],
    ),
    WithJsonSchema(device_contract_json_schema()),
    AfterValidator(validate_device_json),
]
