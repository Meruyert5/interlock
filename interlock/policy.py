"""TOML policy loading and validation."""

from __future__ import annotations

import tomllib
from collections.abc import Mapping
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from .canon import KINDS, normalize_pattern
from .errors import CanonError, PolicyError

MODES = ("enforce", "monitor")
DEFAULTS = ("deny", "allow")

_TOP_KEYS = {"version", "default", "mode", "tools"}
_TOOL_KEYS = {"mode", "checks"}
_CHECK_KEYS = {"id", "field", "kind", "allow", "deny", "optional"}


@dataclass(frozen=True)
class Check:
    id: str
    field: str
    kind: str = "string"
    allow: tuple[str, ...] = ()
    deny: tuple[str, ...] = ()
    optional: bool = False


@dataclass(frozen=True)
class ToolPolicy:
    checks: tuple[Check, ...] = ()
    mode: str | None = None


@dataclass(frozen=True)
class Policy:
    version: int = 1
    default: str = "deny"
    mode: str = "enforce"
    tools: Mapping[str, ToolPolicy] = field(default_factory=dict)

    def mode_for(self, tool: str) -> str:
        tool_policy = self.tools.get(tool)
        if tool_policy is not None and tool_policy.mode is not None:
            return tool_policy.mode
        return self.mode


def load_policy(path: str | Path) -> Policy:
    """Load and validate a policy from a TOML file."""
    source = Path(path)
    try:
        with source.open("rb") as handle:
            data = tomllib.load(handle)
    except tomllib.TOMLDecodeError as exc:
        raise PolicyError(f"{source}: invalid TOML: {exc}") from exc
    except OSError as exc:
        raise PolicyError(f"cannot read policy {source}: {exc}") from exc
    return policy_from_dict(data, source=str(source))


def policy_from_dict(data: Mapping[str, Any], *, source: str = "<policy>") -> Policy:
    """Validate a parsed policy mapping and return a :class:`Policy`."""
    if not isinstance(data, Mapping):
        raise PolicyError(f"{source}: the top level must be a table")
    unknown = set(data) - _TOP_KEYS
    if unknown:
        raise PolicyError(f"{source}: unknown top-level keys: {sorted(unknown)}")
    version = data.get("version")
    if version != 1:
        raise PolicyError(f"{source}: version must be 1 (got {version!r})")
    default = data.get("default", "deny")
    if default not in DEFAULTS:
        raise PolicyError(f"{source}: default must be one of {list(DEFAULTS)} (got {default!r})")
    mode = data.get("mode", "enforce")
    if mode not in MODES:
        raise PolicyError(f"{source}: mode must be one of {list(MODES)} (got {mode!r})")
    raw_tools = data.get("tools", {})
    if not isinstance(raw_tools, Mapping):
        raise PolicyError(f"{source}: 'tools' must be a table")
    tools: dict[str, ToolPolicy] = {}
    for name, raw in raw_tools.items():
        if not isinstance(name, str) or not name:
            raise PolicyError(f"{source}: tool names must be non-empty strings")
        tools[name] = _parse_tool(name, raw, source)
    return Policy(version=1, default=default, mode=mode, tools=tools)


def _parse_tool(name: str, raw: Any, source: str) -> ToolPolicy:
    where = f"{source}: tools.{name}"
    if not isinstance(raw, Mapping):
        raise PolicyError(f"{where}: must be a table")
    unknown = set(raw) - _TOOL_KEYS
    if unknown:
        raise PolicyError(f"{where}: unknown keys: {sorted(unknown)}")
    mode = raw.get("mode")
    if mode is not None and mode not in MODES:
        raise PolicyError(f"{where}: mode must be one of {list(MODES)} (got {mode!r})")
    raw_checks = raw.get("checks", [])
    if not isinstance(raw_checks, list):
        raise PolicyError(f"{where}: 'checks' must be an array of tables")
    checks: list[Check] = []
    seen: set[str] = set()
    for index, raw_check in enumerate(raw_checks, start=1):
        check = _parse_check(name, index, raw_check, source)
        if check.id in seen:
            raise PolicyError(f"{where}: duplicate check id {check.id!r}")
        seen.add(check.id)
        checks.append(check)
    return ToolPolicy(checks=tuple(checks), mode=mode)


def _parse_check(tool: str, index: int, raw: Any, source: str) -> Check:
    where = f"{source}: tools.{tool} check #{index}"
    if not isinstance(raw, Mapping):
        raise PolicyError(f"{where}: must be a table")
    unknown = set(raw) - _CHECK_KEYS
    if unknown:
        raise PolicyError(f"{where}: unknown keys: {sorted(unknown)}")
    field_name = raw.get("field")
    if not isinstance(field_name, str) or not field_name:
        raise PolicyError(f"{where}: 'field' is required and must be a non-empty string")
    if any(part == "" for part in field_name.split(".")):
        raise PolicyError(f"{where}: 'field' must be a dotted path without empty parts")
    kind = raw.get("kind", "string")
    if kind not in KINDS:
        raise PolicyError(f"{where}: 'kind' must be one of {list(KINDS)} (got {kind!r})")
    check_id = raw.get("id", f"check-{index}")
    if not isinstance(check_id, str) or not check_id:
        raise PolicyError(f"{where}: 'id' must be a non-empty string")
    optional = raw.get("optional", False)
    if not isinstance(optional, bool):
        raise PolicyError(f"{where}: 'optional' must be true or false")
    allow = _parse_patterns(tool, check_id, "allow", raw.get("allow"), kind, source)
    deny = _parse_patterns(tool, check_id, "deny", raw.get("deny"), kind, source)
    if not allow and not deny:
        raise PolicyError(f"{where}: needs at least one 'allow' or 'deny' pattern")
    return Check(id=check_id, field=field_name, kind=kind, allow=allow, deny=deny, optional=optional)


def _parse_patterns(tool: str, check_id: str, key: str, value: Any, kind: str, source: str) -> tuple[str, ...]:
    if value is None:
        return ()
    if not isinstance(value, list):
        raise PolicyError(f"{source}: tools.{tool} check {check_id}: '{key}' must be a list of patterns")
    patterns: list[str] = []
    for item in value:
        if not isinstance(item, str) or item == "":
            raise PolicyError(f"{source}: tools.{tool} check {check_id}: '{key}' patterns must be non-empty strings")
        try:
            patterns.append(normalize_pattern(kind, item))
        except CanonError as exc:
            raise PolicyError(
                f"{source}: tools.{tool} check {check_id}: invalid '{key}' pattern {item!r}: {exc}"
            ) from exc
    return tuple(patterns)
