"""Small glob matcher used for allow/deny patterns.

Semantics:

* ``*``  matches any run of characters except ``/``
* ``**`` matches any run of characters, including ``/``
* ``?``  matches one character except ``/``

Everything else is literal. Matching is anchored to the whole value.
"""

from __future__ import annotations

import re
from functools import lru_cache


def glob_to_regex(pattern: str) -> str:
    """Translate a pattern to a regular expression body (without anchors)."""
    out: list[str] = []
    i = 0
    length = len(pattern)
    while i < length:
        char = pattern[i]
        if char == "*":
            if i + 1 < length and pattern[i + 1] == "*":
                out.append(".*")
                i += 2
                continue
            out.append("[^/]*")
        elif char == "?":
            out.append("[^/]")
        else:
            out.append(re.escape(char))
        i += 1
    return "".join(out)


@lru_cache(maxsize=4096)
def _compiled(pattern: str) -> re.Pattern[str]:
    return re.compile(r"(?s:" + glob_to_regex(pattern) + r")\Z")


def glob_match(pattern: str, value: str) -> bool:
    """Return True when the whole ``value`` matches ``pattern``."""
    return _compiled(pattern).match(value) is not None
