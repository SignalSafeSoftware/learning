"""Shared course validation helpers."""

from __future__ import annotations

from collections.abc import Sequence


def validate_course_steps_order(
    step_types: Sequence[str], *, step_order: Sequence[str]
) -> None:
    prev_idx = -1
    for step_type in step_types:
        if step_type not in step_order:
            raise ValueError(
                f"Unknown step type: {step_type}. Allowed: {', '.join(step_order)}."
            )
        idx = step_order.index(step_type)
        if idx < prev_idx:
            raise ValueError(
                "Steps must follow order: Baseline simulation -> Lesson -> "
                "Final test -> Post simulation."
            )
        prev_idx = idx
