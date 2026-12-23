"""The decision model: one immutable verdict per tool call."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

ACTION_ALLOW = "allow"
ACTION_BLOCK = "block"
ACTION_WOULD_BLOCK = "would_block"


@dataclass(frozen=True)
class Decision:
    """The outcome of evaluating one tool call against the policy.

    ``allowed`` is the effective outcome: in monitor mode a violation has
    ``allowed=True`` and ``action="would_block"``. ``action`` is therefore the
    field to inspect when distinguishing an allow, a block and a shadow block.
    """

    tool: str
    allowed: bool
    action: str
    rule: str
    reason: str
    mode: str = "enforce"
    field: str | None = None
    value: str | None = None
    allowed_values: tuple[str, ...] = ()

    def message(self) -> str:
        """Human- and agent-readable one-liner."""
        if self.allowed and self.action == ACTION_ALLOW:
            return f"allowed: {self.tool} [{self.rule}] {self.reason}"
        prefix = "would block" if self.action == ACTION_WOULD_BLOCK else "blocked"
        text = f"{prefix}: {self.tool} [{self.rule}] {self.reason}"
        if self.field is not None:
            text += f" (field: {self.field}"
            if self.value is not None:
                text += f", value: {self.value!r}"
            text += ")"
        if self.allowed_values:
            text += "; allowed: " + ", ".join(self.allowed_values)
        return text

    def to_dict(self) -> dict[str, Any]:
        data: dict[str, Any] = {
            "tool": self.tool,
            "allowed": self.allowed,
            "action": self.action,
            "rule": self.rule,
            "reason": self.reason,
            "mode": self.mode,
        }
        if self.field is not None:
            data["field"] = self.field
        if self.value is not None:
            data["value"] = self.value
        if self.allowed_values:
            data["allowed_values"] = list(self.allowed_values)
        return data
