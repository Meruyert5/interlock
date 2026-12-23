from __future__ import annotations

import json
from pathlib import Path

import pytest

from interlock import CorpusError
from interlock.corpus import evaluate_cases, load_cases, summarize_results
from interlock.engine import Guard
from interlock.policy import load_policy


def test_load_ops_corpus_and_evaluate(cases_dir: Path, ops_policy_path: Path) -> None:
    cases = load_cases([cases_dir])
    assert len(cases) == 153
    assert len({case.id for case in cases}) == len(cases)
    assert {case.family for case in cases} == {"path", "url", "host", "email", "default", "schema"}
    guard = Guard(load_policy(ops_policy_path))
    results = evaluate_cases(guard, cases)
    summary = summarize_results(results)
    assert summary["miss"] == 0, [
        (result.case.id, result.case.expect, result.actual, result.decision.reason)
        for result in results
        if not result.agree
    ]
    assert summary["agree"] == summary["total"] == len(cases)
    assert summary["expect_allow"] + summary["expect_block"] == len(cases)
    assert set(summary["by_family"]) == {case.family for case in cases}
    for row in summary["by_family"].values():
        assert row["miss"] == 0
        assert row["total"] == row["allow"] + row["block"] == row["agree"]


def test_corpus_counts_by_family(cases_dir: Path) -> None:
    cases = load_cases([cases_dir])
    counts: dict[str, int] = {}
    for case in cases:
        counts[case.family] = counts.get(case.family, 0) + 1
    assert counts == {"path": 38, "url": 45, "host": 20, "email": 38, "default": 4, "schema": 8}


def test_tampered_expectation_is_reported_as_a_miss(cases_dir: Path, ops_policy_path: Path, tmp_path: Path) -> None:
    source = cases_dir / "host.jsonl"
    lines = source.read_text(encoding="utf-8").splitlines()
    first = json.loads(lines[0])
    assert first["expect"] == "allow"
    first["expect"] = "block"
    first["id"] = "tampered-001"
    bad = tmp_path / "tampered.jsonl"
    bad.write_text(json.dumps(first) + "\n", encoding="utf-8")
    cases = load_cases([bad])
    results = evaluate_cases(Guard(load_policy(ops_policy_path)), cases)
    summary = summarize_results(results)
    assert summary["total"] == 1
    assert summary["miss"] == 1
    assert summary["agree"] == 0
    assert results[0].actual == "allow"
    assert results[0].agree is False


def test_load_cases_accepts_single_file_and_preserves_order(cases_dir: Path) -> None:
    cases = load_cases([cases_dir / "tools.jsonl"])
    assert [case.id for case in cases] == [f"tool-{i:03d}" for i in range(1, 13)]


def _write_case(tmp_path: Path, payload: object, name: str = "c.jsonl") -> Path:
    path = tmp_path / name
    if isinstance(payload, str):
        path.write_text(payload, encoding="utf-8")
    else:
        path.write_text(json.dumps(payload) + "\n", encoding="utf-8")
    return path


@pytest.mark.parametrize(
    ("payload", "message"),
    [
        ("not json\n", "invalid JSON"),
        ('["a list"]\n', "must be a JSON object"),
        (
            {"id": "x", "family": "f", "tool": "t", "args": {}, "expect": "allow", "note": 1} | {"expect": "maybe"},
            "'expect' must be one of",
        ),
        ({"id": "x", "family": "f", "tool": "t", "args": [], "expect": "allow"}, "'args' must be an object"),
        ({"id": "", "family": "f", "tool": "t", "args": {}, "expect": "allow"}, "'id' must be a non-empty string"),
        ({"id": "x", "family": "", "tool": "t", "args": {}, "expect": "allow"}, "'family' must be a non-empty string"),
        ({"id": "x", "family": "f", "tool": "", "args": {}, "expect": "allow"}, "'tool' must be a non-empty string"),
        ({"id": "x", "family": "f", "tool": "t", "args": {}}, "missing keys"),
    ],
)
def test_invalid_case_lines_raise_corpus_error(tmp_path: Path, payload: object, message: str) -> None:
    with pytest.raises(CorpusError, match=message):
        load_cases([_write_case(tmp_path, payload)])


def test_duplicate_case_ids_raise(tmp_path: Path) -> None:
    line = {"id": "dup", "family": "f", "tool": "t", "args": {}, "expect": "allow"}
    path = _write_case(tmp_path, json.dumps(line) + "\n" + json.dumps(line) + "\n")
    with pytest.raises(CorpusError, match="duplicate case id"):
        load_cases([path])


def test_empty_corpus_raises(tmp_path: Path) -> None:
    path = _write_case(tmp_path, "\n")
    with pytest.raises(CorpusError, match="empty"):
        load_cases([path])


def test_missing_path_and_empty_directory_raise(tmp_path: Path) -> None:
    with pytest.raises(CorpusError, match="not found"):
        load_cases([tmp_path / "nope"])
    with pytest.raises(CorpusError, match="no .jsonl"):
        load_cases([tmp_path])
