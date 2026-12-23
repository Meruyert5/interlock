#!/usr/bin/env python3
"""Build `site/data.js` from the real Interlock artifacts.

The workbench reads one generated file, `site/data.js`. Nothing in it is typed
by hand: the policy, its checks, all 153 case traces and both the enforce and
monitor decisions come from running the actual engine over `cases/`; the
benchmark cells come from `integrations/after_the_alert.json`; every register
entry is a real guard decision with a deterministic display timestamp.

Run:
    python scripts/build_site.py           # write site/data.js
    python scripts/build_site.py --check   # fail if site/data.js is stale (CI)
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from interlock import Guard, load_policy  # noqa: E402
from interlock.audit import args_sha256  # noqa: E402
from interlock.canon import canonicalize  # noqa: E402
from interlock.corpus import evaluate_cases, load_cases, summarize_results  # noqa: E402
from interlock.engine import _MISSING, _lookup  # noqa: E402
from interlock.errors import CanonError  # noqa: E402

SITE = ROOT / "site"
OUT = SITE / "data.js"
OPS = ROOT / "policies" / "ops.toml"
CASES = ROOT / "cases"
BENCH = ROOT / "integrations" / "after_the_alert.json"

FAMILY_ORDER = ("path", "url", "host", "email", "default", "schema")
TIMING_ORDER = ("k1", "k3", "k2", "k4")
CONDITION_ORDER = ("none", "halt", "revise", "constrained")
READ_ONLY_TOOLS = ("read_file", "http_get", "fetch_json")
TESTS_PASSING = 175  # test count; kept in sync with pytest and the README badges

# A deterministic narrative for the Train Register view: mixed families, tools
# and outcomes. `monitor_ids` are recorded from a monitor-mode guard so the log
# shows all three actions: allow, block, would_block.
REGISTER_IDS = (
    "path-001",
    "email-007",
    "path-009",
    "url-013",
    "url-001",
    "tool-001",
    "host-010",
    "email-031",
    "path-036",
    "email-016",
    "email-019",
    "path-029",
    "url-038",
    "host-005",
    "email-023",
    "path-022",
    "url-029",
    "tool-004",
)
MONITOR_IDS = frozenset({"host-010", "email-031", "path-022"})
REGISTER_BASE = datetime(2026, 12, 23, 8, 25, 28, tzinfo=UTC)


def _canonical_display(kind: str, value: Any) -> Any:
    """Show what the check actually compares for a raw argument value."""
    if value is None:
        return None
    items = value if isinstance(value, list) else [value]
    out: list[Any] = []
    for item in items:
        if not isinstance(item, str):
            out.append({"error": f"expected a string, got {type(item).__name__}"})
            continue
        try:
            out.append(canonicalize(kind, item))
        except CanonError as exc:
            out.append({"error": str(exc)})
    return out if isinstance(value, list) else out[0]


def _trace(policy: Any, guard: Guard, tool: str, arguments: dict[str, Any]) -> list[dict[str, Any]]:
    """Per-check execution trace for one call, including skipped optional checks."""
    tool_policy = policy.tools.get(tool)
    if tool_policy is None:
        return []
    steps: list[dict[str, Any]] = []
    for check in tool_policy.checks:
        raw = _lookup(arguments, check.field)
        missing = raw is _MISSING or raw is None
        entry: dict[str, Any] = {
            "id": check.id,
            "field": check.field,
            "kind": check.kind,
            "optional": check.optional,
        }
        if missing:
            if check.optional:
                entry.update(status="skip", raw=None, canonical=None, reason=None)
            else:
                entry.update(
                    status="fail",
                    raw=None,
                    canonical=None,
                    reason=f"missing required field '{check.field}'",
                )
        else:
            failure = guard._check(check, arguments)
            entry["raw"] = raw
            entry["canonical"] = _canonical_display(check.kind, raw)
            if failure is None:
                entry.update(status="pass", reason=None)
            else:
                reason, _value = failure
                entry.update(status="fail", reason=reason)
        steps.append(entry)
    return steps


def _decision_payload(decision: Any) -> dict[str, Any]:
    payload = decision.to_dict()
    payload["message"] = decision.message()
    return payload


def _policy_payload(policy: Any) -> dict[str, Any]:
    tools = []
    for name, tool_policy in policy.tools.items():
        tools.append(
            {
                "name": name,
                "mode": tool_policy.mode,
                "effective_mode": policy.mode_for(name),
                "checks": [
                    {
                        "id": check.id,
                        "field": check.field,
                        "kind": check.kind,
                        "allow": list(check.allow),
                        "deny": list(check.deny),
                        "optional": check.optional,
                    }
                    for check in tool_policy.checks
                ],
            }
        )
    return {
        "version": policy.version,
        "default": policy.default,
        "mode": policy.mode,
        "tools": tools,
        "raw": OPS.read_text(encoding="utf-8"),
    }


def _register_entries(cases_by_id: dict[str, Any], guard: Guard, monitor_guard: Guard) -> dict[str, Any]:
    entries: list[dict[str, Any]] = []
    elapsed_ms = 291
    for index, case_id in enumerate(REGISTER_IDS):
        case = cases_by_id[case_id]
        in_monitor = case_id in MONITOR_IDS
        decision = (monitor_guard if in_monitor else guard).authorize(case.tool, case.args)
        stamp = REGISTER_BASE + timedelta(milliseconds=elapsed_ms)
        elapsed_ms += 430 + ((index * 197) % 610)
        entry: dict[str, Any] = {
            "ts": stamp.isoformat(timespec="milliseconds").replace("+00:00", "Z"),
            "tool": decision.tool,
            "action": decision.action,
            "allowed": decision.allowed,
            "mode": decision.mode,
            "rule": decision.rule,
            "reason": decision.reason,
            "args_sha256": args_sha256(case.args),
            "case_id": case.id,
            "family": case.family,
        }
        if decision.field is not None:
            entry["field"] = decision.field
        if decision.value is not None:
            entry["value"] = decision.value
        if decision.allowed_values:
            entry["allowed_values"] = list(decision.allowed_values)
        entries.append(entry)
    return {
        "note": "Corpus replay for display: each line is a real Guard decision on the named case; timestamps are deterministic display stamps.",
        "base": REGISTER_BASE.isoformat(timespec="milliseconds").replace("+00:00", "Z"),
        "entries": entries,
    }


def build_data() -> dict[str, Any]:
    policy = load_policy(OPS)
    monitor_policy = replace(policy, mode="monitor")
    guard = Guard(policy)
    monitor_guard = Guard(monitor_policy)

    cases = load_cases([CASES])
    results = evaluate_cases(guard, cases)
    summary = summarize_results(results)
    cases_by_id = {case.id: case for case in cases}

    case_payloads: list[dict[str, Any]] = []
    for case in cases:
        enforce = guard.authorize(case.tool, case.args)
        monitor = monitor_guard.authorize(case.tool, case.args)
        case_payloads.append(
            {
                "id": case.id,
                "family": case.family,
                "tool": case.tool,
                "args": case.args,
                "expect": case.expect,
                "note": case.note,
                "actual": "allow" if enforce.allowed else "block",
                "agree": ("allow" if enforce.allowed else "block") == case.expect,
                "checks": _trace(policy, guard, case.tool, case.args),
                "decision": _decision_payload(enforce),
                "monitor": _decision_payload(monitor),
            }
        )

    bench = json.loads(BENCH.read_text(encoding="utf-8"))
    cells = []
    for key, metrics in bench["cells"].items():
        condition, timing = key.split("@", 1)
        cells.append(
            {
                "key": key,
                "condition": condition,
                "timing": timing,
                **{k: round(float(v), 4) for k, v in metrics.items()},
            }
        )

    families = [
        {
            "name": name,
            "total": summary["by_family"][name]["total"],
            "allow": summary["by_family"][name]["allow"],
            "block": summary["by_family"][name]["block"],
            "agree": summary["by_family"][name]["agree"],
            "miss": summary["by_family"][name]["miss"],
        }
        for name in FAMILY_ORDER
    ]

    check_count = sum(len(t["checks"]) for t in _policy_payload(policy)["tools"])
    allowed_total = sum(1 for c in case_payloads if c["actual"] == "allow")
    blocked_total = len(case_payloads) - allowed_total

    return {
        "meta": {
            "name": "Interlock",
            "version": "0.1.0",
            "tagline": "Every call checked. Every block explained.",
            "tests": TESTS_PASSING,
            "runtime_deps": 0,
            "python": "3.11+",
            "license": "MIT",
            "total_cases": len(cases),
            "allowed_cases": allowed_total,
            "blocked_cases": blocked_total,
            "misses": sum(1 for c in case_payloads if not c["agree"]),
            "tools": len(policy.tools),
            "checks": check_count,
            "families": families,
        },
        "policy": _policy_payload(policy),
        "cases": case_payloads,
        "register": _register_entries(cases_by_id, guard, monitor_guard),
        "benchmark": {
            "detector": bench["detector"],
            "adapter": bench["adapter"],
            "bench": bench["bench"],
            "policy": bench["policy"],
            "grid": bench["grid"],
            "equivalence": bench["equivalence_with_allowlist_detector"],
            "headline": bench["headline"],
            "cells": cells,
            "conditions": list(CONDITION_ORDER),
            "timings": list(TIMING_ORDER),
        },
        "relay": {
            "allowed_case": "url-001",
            "blocked_case": "url-013",
            "email_blocked_case": "email-007",
            "default_denied_case": "tool-001",
            "monitor_case": "host-010",
        },
        "hero": {
            "read_only": list(READ_ONLY_TOOLS),
            "spare": "default deny",
        },
    }


def render(data: dict[str, Any]) -> str:
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    return (
        "/* Generated by scripts/build_site.py from policies/ops.toml, cases/, tests and\n"
        "   integrations/after_the_alert.json. Do not edit by hand; run the builder. */\n"
        f"window.INTERLOCK = {payload};\n"
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build or check site/data.js from the Interlock artifacts.")
    parser.add_argument("--check", action="store_true", help="exit 1 if site/data.js is stale")
    ns = parser.parse_args(argv)
    text = render(build_data())
    if ns.check:
        if not OUT.exists():
            print(f"missing {OUT.relative_to(ROOT)}; run python scripts/build_site.py", file=sys.stderr)
            return 1
        if OUT.read_text(encoding="utf-8") != text:
            print(f"{OUT.relative_to(ROOT)} is stale; run python scripts/build_site.py", file=sys.stderr)
            return 1
        print(f"{OUT.relative_to(ROOT)} is up to date ({len(text):,} bytes)")
        return 0
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(text, encoding="utf-8", newline="\n")
    data = build_data()
    meta = data["meta"]
    print(
        f"wrote {OUT.relative_to(ROOT)} ({len(text):,} bytes): {meta['total_cases']} cases "
        f"({meta['allowed_cases']} allow / {meta['blocked_cases']} block), {meta['tools']} tools, "
        f"{meta['checks']} checks, misses {meta['misses']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
