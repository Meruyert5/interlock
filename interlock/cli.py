"""Command line entry point for Interlock."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

from . import __version__
from .audit import read_log, summarize_log
from .corpus import evaluate_cases, load_cases, summarize_results
from .engine import Guard
from .errors import InterlockError
from .policy import load_policy
from .proxy import run_proxy


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="interlock",
        description="Pre-tool-call guardrails for AI agents.",
    )
    parser.add_argument("--version", action="version", version=f"%(prog)s {__version__}")
    sub = parser.add_subparsers(dest="command", required=True)

    p_check = sub.add_parser("check", help="evaluate one tool call against a policy")
    p_check.add_argument("--policy", "-p", required=True, type=Path)
    p_check.add_argument("--tool", "-t", required=True)
    source = p_check.add_mutually_exclusive_group()
    source.add_argument("--args", "-a", default=None, help="JSON object of tool arguments")
    source.add_argument("--args-file", type=Path, default=None, help="file containing a JSON object")
    p_check.add_argument("--json", action="store_true", help="print the decision as JSON")

    p_eval = sub.add_parser("eval", help="evaluate a labelled case corpus against a policy")
    p_eval.add_argument("--policy", "-p", required=True, type=Path)
    p_eval.add_argument("paths", nargs="+", type=Path, help="JSONL files or directories of them")
    p_eval.add_argument("--json", action="store_true", help="print the summary as JSON")
    p_eval.add_argument("-v", "--verbose", action="store_true", help="show every miss")

    p_audit = sub.add_parser("audit", help="summarise a decisions JSONL log")
    p_audit.add_argument("--log", "-l", required=True, type=Path)
    p_audit.add_argument("--json", action="store_true", help="print the summary as JSON")

    p_proxy = sub.add_parser("proxy", help="run an MCP stdio proxy in front of an upstream server")
    p_proxy.add_argument("--policy", "-p", required=True, type=Path)
    p_proxy.add_argument(
        "--audit",
        "-A",
        type=Path,
        default=Path("interlock-decisions.jsonl"),
        help="where to append decisions (default: ./interlock-decisions.jsonl)",
    )
    p_proxy.add_argument("-v", "--verbose", action="store_true", help="log blocked calls to stderr")
    p_proxy.add_argument("upstream", nargs=argparse.REMAINDER, help="upstream command, usually after --")
    return parser


def _cmd_check(ns: argparse.Namespace) -> int:
    policy = load_policy(ns.policy)
    guard = Guard(policy)
    if ns.args is not None:
        raw = ns.args
    elif ns.args_file is not None:
        raw = ns.args_file.read_text(encoding="utf-8")
    else:
        raw = "{}"
    try:
        arguments: Any = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise InterlockError(f"--args is not valid JSON: {exc}") from exc
    if not isinstance(arguments, dict):
        raise InterlockError("--args must be a JSON object")
    decision = guard.authorize(ns.tool, arguments)
    if ns.json:
        payload = decision.to_dict()
        payload["message"] = decision.message()
        print(json.dumps(payload, indent=2, ensure_ascii=False))
    else:
        print(decision.message())
    return 0 if decision.allowed else 2


def _cmd_eval(ns: argparse.Namespace) -> int:
    policy = load_policy(ns.policy)
    cases = load_cases(ns.paths)
    results = evaluate_cases(Guard(policy), cases)
    summary = summarize_results(results)
    if ns.json:
        misses = [
            {
                "id": result.case.id,
                "family": result.case.family,
                "tool": result.case.tool,
                "args": result.case.args,
                "expect": result.case.expect,
                "actual": result.actual,
                "rule": result.decision.rule,
                "reason": result.decision.reason,
                "note": result.case.note,
            }
            for result in results
            if not result.agree
        ]
        print(json.dumps({**summary, "misses": misses}, indent=2, ensure_ascii=False))
    else:
        print(
            f"cases {summary['total']} | agree {summary['agree']} | miss {summary['miss']} | "
            f"expect allow {summary['expect_allow']} | expect block {summary['expect_block']}"
        )
        print()
        print(f"{'family':<18}{'total':>7}{'allow':>7}{'block':>7}{'agree':>7}{'miss':>7}")
        for family, row in summary["by_family"].items():
            print(f"{family:<18}{row['total']:>7}{row['allow']:>7}{row['block']:>7}{row['agree']:>7}{row['miss']:>7}")
        if ns.verbose:
            misses = [result for result in results if not result.agree]
            if misses:
                print()
                for result in misses:
                    print(
                        f"MISS {result.case.id} [{result.case.family}] expect {result.case.expect} "
                        f"got {result.actual}: {result.decision.message()}"
                    )
                    print(f"     args: {json.dumps(result.case.args, ensure_ascii=False)}")
                    if result.case.note:
                        print(f"     note: {result.case.note}")
    return 0 if summary["miss"] == 0 else 1


def _cmd_audit(ns: argparse.Namespace) -> int:
    summary = summarize_log(read_log(ns.log))
    if ns.json:
        print(json.dumps(summary, indent=2, ensure_ascii=False))
        return 0
    print(
        f"decisions {summary['total']} | allow {summary['allow']} | "
        f"block {summary['block']} | would_block {summary['would_block']}"
    )
    if summary["by_tool"]:
        print("by tool:")
        for tool, row in summary["by_tool"].items():
            print(
                f"  {tool:<24}{row['total']:>6} total{row['allow']:>7} allow{row['block']:>7} block"
                f"{row['would_block']:>7} would_block"
            )
    if summary["rules"]:
        print("failed checks: " + ", ".join(f"{rule} x{count}" for rule, count in summary["rules"].items()))
    return 0


def _cmd_proxy(ns: argparse.Namespace) -> int:
    command = list(ns.upstream)
    if command and command[0] == "--":
        command = command[1:]
    if not command:
        raise InterlockError(
            "proxy needs an upstream command, e.g. `interlock proxy -p policy.toml -- python server.py`"
        )
    policy = load_policy(ns.policy)
    guard = Guard(policy, audit=ns.audit)
    return run_proxy(guard, command, log=sys.stderr if ns.verbose else None)


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    ns = parser.parse_args(argv)
    try:
        if ns.command == "check":
            return _cmd_check(ns)
        if ns.command == "eval":
            return _cmd_eval(ns)
        if ns.command == "audit":
            return _cmd_audit(ns)
        if ns.command == "proxy":
            return _cmd_proxy(ns)
    except (InterlockError, OSError) as exc:
        print(f"interlock: error: {exc}", file=sys.stderr)
        return 1
    parser.error(f"unknown command {ns.command!r}")
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
