"""Exact signed 64-bit wire identities, shared across separate authentication realms."""

import re
from typing import Annotated

from pydantic import Field, StrictStr

WIRE_END = r"(?![\s\S])"


def wire_int_id_pattern() -> str:
    maximum = str(2**63 - 1)
    alternatives = [r"[1-9][0-9]{0,17}"]
    for index, digit in enumerate(maximum):
        low, high = (1 if index == 0 else 0), int(digit) - 1
        if high >= low:
            choice = str(low) if low == high else f"[{low}-{high}]"
            suffix = (
                f"[0-9]{{{len(maximum) - index - 1}}}" if index < len(maximum) - 1 else ""
            )
            alternatives.append(maximum[:index] + choice + suffix)
    alternatives.append(maximum)
    return "^(?:" + "|".join(alternatives) + ")" + WIRE_END


type WireIntId = Annotated[
    StrictStr, Field(pattern=re.compile(wire_int_id_pattern()), examples=["1"])
]
