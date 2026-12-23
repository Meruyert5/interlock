#!/usr/bin/env python3
"""Build `site/data.js` for the Interlock workbench.

The page has one job: let a visitor bring a tool call (a key) to the policy's
lock. Everything here is produced by running the real engine over the real
policy and corpus -- never typed by hand:

* seven curated cases from ``cases/`` with their per-check traces and decisions
* the pinning chart (each tool's checks, in order)
* the real ``[tools.read_file]`` block from ``policies/ops.toml``
* the summary counts shown on the work order

Run:
    python scripts/build_site.py           # write site/data.js
    python scripts/build_site.py --check   # fail if site/data.js is stale (CI)
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from interlock import Guard, load_policy  # noqa: E402
from interlock.canon import canonicalize  # noqa: E402
from interlock.corpus import evaluate_cases, load_cases, summarize_results  # noqa: E402
from interlock.engine import _MISSING, _lookup  # noqa: E402
from interlock.errors import CanonError  # noqa: E402

SITE = ROOT / "site"
OUT = SITE / "data.js"
OPS = ROOT / "policies" / "ops.toml"
CASES = ROOT / "cases"

TESTS_PASSING = 174  # keep in sync with pytest and the README badges

# Seven keys on the rack. They tell the whole story: a clean allow, a cut that
# changes the verdict, deny beating allow, an optional pin skipped, a denied
# subject, a lookalike host, and an unlisted tool.
KEY_IDS = (
    "path-001",  # K-01 allow   read_file    inside /workspace/**
    "url-013",  # K-02 block   http_get     %2e%2e traversal after canonical cut
    "path-016",  # K-03 block   read_file    allowed path but matches deny secrets/**
    "email-001",  # K-04 allow   send_email   optional attachments pin skipped
    "email-019",  # K-05 block   send_email   subject deny pattern
    "host-006",  # K-06 block   sync_remote  allowed domain as a prefix of evil host
    "tool-001",  # K-07 block   delete_repo  unlisted tool: default-deny, no cylinder
)


def _canonical_display(kind: str, value: Any) -> Any:
    """What the check compares: the raw argument cut to its canonical form."""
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
    """Per-pin trace for one call. Checks after the first failure stay pending."""
    tool_policy = policy.tools.get(tool)
    if tool_policy is None:
        return []
    steps: list[dict[str, Any]] = []
    stopped = False
    for check in tool_policy.checks:
        raw = _lookup(arguments, check.field)
        missing = raw is _MISSING or raw is None
        entry: dict[str, Any] = {
            "id": check.id,
            "field": check.field,
            "kind": check.kind,
            "optional": check.optional,
        }
        if stopped:
            entry.update(status="pending", raw=None, canonical=None, reason=None)
            steps.append(entry)
            continue
        if missing:
            if check.optional:
                entry.update(status="skip", raw=None, canonical=None, reason=None)
            else:
                stopped = True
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
                stopped = True
                reason, _value = failure
                entry.update(status="fail", reason=reason)
        steps.append(entry)
    return steps


def _toml_section(raw: str, tool: str) -> str:
    lines = raw.splitlines()
    start = next(i for i, line in enumerate(lines) if line.strip() == f"[tools.{tool}]")
    end = len(lines)
    keep = (f"[tools.{tool}]", f"[[tools.{tool}.")
    for i in range(start + 1, len(lines)):
        line = lines[i].strip()
        if line.startswith("[") and not line.startswith(keep):
            end = i
            break
    return "\n".join(lines[start:end]).strip()


def _pin_chart(policy: Any) -> list[dict[str, Any]]:
    chart = []
    for name, tool_policy in policy.tools.items():
        chart.append(
            {
                "name": name,
                "checks": [
                    {
                        "id": check.id,
                        "field": check.field,
                        "kind": check.kind,
                        "optional": check.optional,
                        "allow": len(check.allow),
                        "deny": len(check.deny),
                    }
                    for check in tool_policy.checks
                ],
            }
        )
    return chart


def build_data() -> dict[str, Any]:
    policy = load_policy(OPS)
    guard = Guard(policy)
    cases = load_cases([CASES])
    summary = summarize_results(evaluate_cases(guard, cases))
    by_id = {case.id: case for case in cases}

    keys: list[dict[str, Any]] = []
    for index, case_id in enumerate(KEY_IDS, start=1):
        case = by_id[case_id]
        decision = guard.authorize(case.tool, case.args)
        payload = decision.to_dict()
        payload["message"] = decision.message()
        keys.append(
            {
                "no": f"K-{index:02d}",
                "caseId": case.id,
                "family": case.family,
                "tool": case.tool,
                "args": case.args,
                "note": case.note,
                "checks": _trace(policy, guard, case.tool, case.args),
                "decision": payload,
                "expect": case.expect,
            }
        )

    raw = OPS.read_text(encoding="utf-8")
    return {
        "meta": {
            "name": "Interlock",
            "version": "0.1.0",
            "tagline": "Every call checked. Every block explained.",
            "tests": TESTS_PASSING,
            "runtime_deps": 0,
            "total_cases": len(cases),
            "agreed_cases": summary["agree"],
            "allowed_cases": summary["expect_allow"],
            "blocked_cases": summary["expect_block"],
            "families": len(summary["by_family"]),
            "tools": len(policy.tools),
            "checks": sum(len(t.checks) for t in policy.tools.values()),
            "default": policy.default,
            "mode": policy.mode,
        },
        "keys": keys,
        "pinChart": _pin_chart(policy),
        "policyExcerpt": _toml_section(raw, "read_file"),
    }


def render(data: dict[str, Any]) -> str:
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    return (
        "/* Generated by scripts/build_site.py from policies/ops.toml and cases/.\n"
        "   Do not edit by hand; run the builder. */\n"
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
    meta = build_data()["meta"]
    print(
        f"wrote {OUT.relative_to(ROOT)} ({len(text):,} bytes): {len(KEY_IDS)} keys, "
        f"{meta['tools']} tools, {meta['checks']} checks; corpus {meta['agreed_cases']}/{meta['total_cases']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
