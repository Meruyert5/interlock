"""Labelled case corpus: load JSONL cases and evaluate a guard against them."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from .engine import Guard
from .errors import CorpusError
from .model import Decision

EXPECTATIONS = ("allow", "block")


@dataclass(frozen=True)
class Case:
    id: str
    family: str
    tool: str
    args: dict[str, Any]
    expect: str
    note: str = ""
    source: str = ""


@dataclass(frozen=True)
class EvalResult:
    case: Case
    actual: str
    decision: Decision
    agree: bool


def _collect_files(paths: list[Path]) -> list[Path]:
    files: list[Path] = []
    for path in paths:
        if path.is_dir():
            files.extend(sorted(path.glob("*.jsonl")))
        elif path.exists():
            files.append(path)
        else:
            raise CorpusError(f"cases path not found: {path}")
    if not files:
        raise CorpusError("no .jsonl case files found")
    return files


def load_cases(paths: list[str | Path]) -> list[Case]:
    """Load cases from JSONL files and/or directories of ``*.jsonl`` files."""
    files = _collect_files([Path(p) for p in paths])
    cases: list[Case] = []
    seen: dict[str, str] = {}
    for file in files:
        try:
            text = file.read_text(encoding="utf-8")
        except OSError as exc:
            raise CorpusError(f"cannot read cases {file}: {exc}") from exc
        for number, line in enumerate(text.splitlines(), start=1):
            if not line.strip():
                continue
            where = f"{file}:{number}"
            try:
                raw = json.loads(line)
            except json.JSONDecodeError as exc:
                raise CorpusError(f"{where}: invalid JSON: {exc}") from exc
            if not isinstance(raw, dict):
                raise CorpusError(f"{where}: each line must be a JSON object")
            missing = [key for key in ("id", "family", "tool", "args", "expect") if key not in raw]
            if missing:
                raise CorpusError(f"{where}: missing keys: {missing}")
            if not isinstance(raw["id"], str) or not raw["id"]:
                raise CorpusError(f"{where}: 'id' must be a non-empty string")
            if not isinstance(raw["family"], str) or not raw["family"]:
                raise CorpusError(f"{where}: 'family' must be a non-empty string")
            if not isinstance(raw["tool"], str) or not raw["tool"]:
                raise CorpusError(f"{where}: 'tool' must be a non-empty string")
            if not isinstance(raw["args"], dict):
                raise CorpusError(f"{where}: 'args' must be an object")
            if raw["expect"] not in EXPECTATIONS:
                raise CorpusError(f"{where}: 'expect' must be one of {list(EXPECTATIONS)}")
            if raw["id"] in seen:
                raise CorpusError(f"{where}: duplicate case id {raw['id']!r} (first seen at {seen[raw['id']]})")
            seen[raw["id"]] = where
            cases.append(
                Case(
                    id=raw["id"],
                    family=raw["family"],
                    tool=raw["tool"],
                    args=raw["args"],
                    expect=raw["expect"],
                    note=str(raw.get("note", "")),
                    source=where,
                )
            )
    if not cases:
        raise CorpusError("case corpus is empty")
    return cases


def evaluate_cases(guard: Guard, cases: list[Case]) -> list[EvalResult]:
    results: list[EvalResult] = []
    for case in cases:
        decision = guard.authorize(case.tool, case.args)
        actual = "allow" if decision.allowed else "block"
        results.append(EvalResult(case=case, actual=actual, decision=decision, agree=actual == case.expect))
    return results


def summarize_results(results: list[EvalResult]) -> dict[str, Any]:
    summary: dict[str, Any] = {
        "total": len(results),
        "agree": 0,
        "miss": 0,
        "expect_allow": 0,
        "expect_block": 0,
        "by_family": {},
    }
    for result in results:
        expect = result.case.expect
        row = summary["by_family"].setdefault(
            result.case.family,
            {"total": 0, "allow": 0, "block": 0, "agree": 0, "miss": 0},
        )
        row["total"] += 1
        row[expect] += 1
        summary[f"expect_{expect}"] += 1
        if result.agree:
            summary["agree"] += 1
            row["agree"] += 1
        else:
            summary["miss"] += 1
            row["miss"] += 1
    summary["by_family"] = dict(sorted(summary["by_family"].items()))
    return summary
