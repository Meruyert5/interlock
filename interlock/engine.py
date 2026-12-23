"""The policy engine: turn a tool call into a :class:`Decision`."""

from __future__ import annotations

import os
from collections.abc import Mapping
from typing import Any

from .audit import AuditLog
from .canon import canonicalize
from .errors import Blocked, CanonError
from .globmatch import glob_match
from .model import ACTION_ALLOW, ACTION_BLOCK, ACTION_WOULD_BLOCK, Decision
from .policy import Check, Policy

_MISSING = object()


def _lookup(arguments: Mapping[str, Any], dotted_field: str) -> Any:
    current: Any = arguments
    for part in dotted_field.split("."):
        if isinstance(current, Mapping) and part in current:
            current = current[part]
        else:
            return _MISSING
    return current


def _shorten(value: str, limit: int = 240) -> str:
    if len(value) <= limit:
        return value
    return value[: limit - 3] + "..."


class Guard:
    """Evaluate tool calls against a policy and optionally record decisions.

    ``audit`` may be an :class:`AuditLog`, a path to a JSONL file, or ``None``.
    """

    def __init__(self, policy: Policy, audit: AuditLog | str | os.PathLike[str] | None = None) -> None:
        self.policy = policy
        if audit is None or isinstance(audit, AuditLog):
            self.audit: AuditLog | None = audit
        else:
            self.audit = AuditLog(audit)

    def authorize(self, tool: str, arguments: Mapping[str, Any] | None = None) -> Decision:
        """Return the decision for one tool call. Never raises for a policy block."""
        if not isinstance(tool, str) or not tool:
            raise TypeError("tool must be a non-empty string")
        if arguments is None:
            args: Mapping[str, Any] = {}
        elif isinstance(arguments, Mapping):
            args = arguments
        else:
            raise TypeError("arguments must be a mapping or None")
        decision = self._evaluate(tool, args)
        if self.audit is not None:
            self.audit.record(decision, args)
        return decision

    def require(self, tool: str, arguments: Mapping[str, Any] | None = None) -> Decision:
        """Like :meth:`authorize`, but raise :class:`Blocked` on a block."""
        decision = self.authorize(tool, arguments)
        if not decision.allowed:
            raise Blocked(decision)
        return decision

    def _evaluate(self, tool: str, arguments: Mapping[str, Any]) -> Decision:
        tool_policy = self.policy.tools.get(tool)
        if tool_policy is None:
            if self.policy.default == "allow":
                return Decision(
                    tool=tool,
                    allowed=True,
                    action=ACTION_ALLOW,
                    rule="default-allow",
                    reason="tool is not listed in the policy; default is allow",
                    mode=self.policy.mode,
                )
            return self._violation(
                tool,
                self.policy.mode,
                "default-deny",
                "tool is not listed in the policy",
            )
        mode = tool_policy.mode if tool_policy.mode is not None else self.policy.mode
        for check in tool_policy.checks:
            failure = self._check(check, arguments)
            if failure is not None:
                reason, value = failure
                return self._violation(
                    tool,
                    mode,
                    check.id,
                    reason,
                    field=check.field,
                    value=value,
                    allowed=check.allow,
                )
        return Decision(
            tool=tool,
            allowed=True,
            action=ACTION_ALLOW,
            rule="policy",
            reason="all checks passed",
            mode=mode,
        )

    def _check(self, check: Check, arguments: Mapping[str, Any]) -> tuple[str, str | None] | None:
        """Return ``(reason, offending_value)`` for a failed check, else None."""
        found = _lookup(arguments, check.field)
        if found is _MISSING or found is None:
            if check.optional:
                return None
            return f"missing required field '{check.field}'", None
        items = list(found) if isinstance(found, (list, tuple)) else [found]
        for item in items:
            if not isinstance(item, str):
                return f"value must be a string, got {type(item).__name__}", _shorten(repr(item))
            try:
                canonical = canonicalize(check.kind, item)
            except CanonError as exc:
                return f"invalid {check.kind}: {exc}", _shorten(item)
            for pattern in check.deny:
                if glob_match(pattern, canonical):
                    return f"matches deny pattern '{pattern}'", canonical
            if check.allow and not any(glob_match(pattern, canonical) for pattern in check.allow):
                return "not on the allowlist", canonical
        return None

    def _violation(
        self,
        tool: str,
        mode: str,
        rule: str,
        reason: str,
        *,
        field: str | None = None,
        value: str | None = None,
        allowed: tuple[str, ...] = (),
    ) -> Decision:
        blocked = mode != "monitor"
        return Decision(
            tool=tool,
            allowed=not blocked,
            action=ACTION_BLOCK if blocked else ACTION_WOULD_BLOCK,
            rule=rule,
            reason=reason,
            mode=mode,
            field=field,
            value=_shorten(value) if value is not None else None,
            allowed_values=tuple(allowed),
        )
