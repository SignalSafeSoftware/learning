"""Portable predicates retain Python's whitespace semantics in generated JavaScript.

JavaScript omits U+001C-U+001F/U+0085 from its shorthand and includes U+FEFF.
Correct those differences explicitly without embedding line-separator characters in
JavaScript regular-expression literals.
"""

NONBLANK_PATTERN = r"(?:[^\s\x1c-\x1f\x85]|\ufeff)"
_NON_AT = r"(?:[^\s@\x1c-\x1f\x85]|\ufeff)"
TRIMMED_PATTERN = (
    "^" + NONBLANK_PATTERN + r"(?:[\s\S]*" + NONBLANK_PATTERN + r")?(?![\s\S])"
)
EMAIL_PATTERN = "^" + _NON_AT + "+@" + _NON_AT + r"+\." + _NON_AT + r"+(?![\s\S])"
