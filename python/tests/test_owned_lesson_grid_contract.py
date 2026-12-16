"""Migrated grid surfaces retain safe authored appearance under strict contracts."""

import pytest
from pydantic import ValidationError

from learning_core.content.contracts.lesson_slides import (
    SlideColumnProps,
    SlideRowProps,
)


@pytest.mark.parametrize(
    "model,required",
    [
        (SlideRowProps, {"gap": 0, "alignment": "stretch"}),
        (SlideColumnProps, {"parentId": "row", "width": 12, "mobileWidth": 12}),
    ],
)
def test_grid_appearance_remains_strict(
    model: type[SlideColumnProps] | type[SlideRowProps], required: dict[str, str | int]
) -> None:
    source = {
        "id": "grid",
        **required,
        "cssClasses": "authored-grid mb-lg-3",
        "colorMode": "dark",
    }
    assert (
        model.model_validate(source).model_dump(exclude_none=True)["cssClasses"]
        == source["cssClasses"]
    )
    invalid_values: list[dict[str, str | int | bool]] = [
        {"cssClasses": "<script>"},
        {"colorMode": "sepia"},
        {"unknown": True},
    ]
    for invalid in invalid_values:
        with pytest.raises(ValidationError):
            model.model_validate({**source, **invalid})


def test_mobile_grid_offsets_and_order_are_validated() -> None:
    source = {
        "id": "column",
        "parentId": "row",
        "width": 12,
        "mobileWidth": 12,
        "mobileOffset": 2,
        "mobileOrder": 1,
    }
    assert SlideColumnProps.model_validate(source).mobileOffset == 2
    invalid_values: list[dict[str, str | int | bool]] = [
        {"mobileOffset": 12},
        {"mobileOffset": "2"},
        {"mobileOrder": 7},
        {"mobileOrder": True},
    ]
    for invalid in invalid_values:
        with pytest.raises(ValidationError):
            SlideColumnProps.model_validate({**source, **invalid})
