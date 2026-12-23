"""Decision audit log: one JSON object per line, append-only."""

from __future__ import annotations

import hashlib
import json
import threading
from collections.abc import Mapping
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from .errors import InterlockError
from .model import Decision


def args_sha256(arguments: Mapping[str, Any] | None) -> str:
    """Stable fingerprint of the call arguments (raw arguments are not logged)."""
    blob = json.dumps(
        dict(arguments or {}),
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
        default=str,
    ).encode("utf-8")
    return hashlib.sha256(blob).hexdigest()


class AuditLog:
    """Append-only JSONL decision log, safe to share between threads."""

    def __init__(self, path: str | Path) -> None:
        self.path = Path(path)
        self._lock = threading.Lock()

    def record(self, decision: Decision, arguments: Mapping[str, Any] | None = None) -> dict[str, Any]:
        entry: dict[str, Any] = {
            "ts": datetime.now(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z"),
            "tool": decision.tool,
            "action": decision.action,
            "allowed": decision.allowed,
            "mode": decision.mode,
            "rule": decision.rule,
            "reason": decision.reason,
            "args_sha256": args_sha256(arguments),
        }
        if decision.field is not None:
            entry["field"] = decision.field
        if decision.value is not None:
            entry["value"] = decision.value
        if decision.allowed_values:
            entry["allowed_values"] = list(decision.allowed_values)
        line = json.dumps(entry, ensure_ascii=False, separators=(",", ":")) + "\n"
        with self._lock:
            if str(self.path.parent) not in ("", "."):
                self.path.parent.mkdir(parents=True, exist_ok=True)
            with self.path.open("a", encoding="utf-8", newline="") as handle:
                handle.write(line)
        return entry


def read_log(path: str | Path) -> list[dict[str, Any]]:
    """Read a decisions JSONL file."""
    source = Path(path)
    try:
        text = source.read_text(encoding="utf-8")
    except OSError as exc:
        raise InterlockError(f"cannot read audit log {source}: {exc}") from exc
    entries: list[dict[str, Any]] = []
    for number, line in enumerate(text.splitlines(), start=1):
        if not line.strip():
            continue
        try:
            entry = json.loads(line)
        except json.JSONDecodeError as exc:
            raise InterlockError(f"{source}:{number}: invalid JSON: {exc}") from exc
        if not isinstance(entry, dict):
            raise InterlockError(f"{source}:{number}: each line must be a JSON object")
        entries.append(entry)
    return entries


def summarize_log(entries: list[dict[str, Any]]) -> dict[str, Any]:
    """Aggregate decisions by outcome, tool and failed rule."""
    summary: dict[str, Any] = {
        "total": len(entries),
        "allow": 0,
        "block": 0,
        "would_block": 0,
        "by_tool": {},
        "rules": {},
    }
    for entry in entries:
        action = entry.get("action")
        if action not in ("allow", "block", "would_block"):
            continue
        summary[action] += 1
        tool = str(entry.get("tool", "<unknown>"))
        row = summary["by_tool"].setdefault(tool, {"total": 0, "allow": 0, "block": 0, "would_block": 0})
        row["total"] += 1
        row[action] += 1
        if action in ("block", "would_block"):
            rule = str(entry.get("rule", "<unknown>"))
            summary["rules"][rule] = summary["rules"].get(rule, 0) + 1
    summary["by_tool"] = dict(sorted(summary["by_tool"].items()))
    summary["rules"] = dict(sorted(summary["rules"].items(), key=lambda item: (-item[1], item[0])))
    return summary
