"""Native immutable category selection validation."""


def validate_content_categories(values: tuple[str, ...]) -> None:
    if (
        not isinstance(values, tuple)
        or len(values) > 100
        or any(
            not isinstance(value, str) or not value.strip() or len(value) > 64
            for value in values
        )
        or len(set(values)) != len(values)
    ):
        raise ValueError(
            "Content categories must contain at most 100 unique nonblank keys"
        )
