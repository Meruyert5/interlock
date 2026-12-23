from __future__ import annotations

import json
import re
from pathlib import Path

import pytest

from interlock import Guard, load_policy
from interlock.cli import main


def _json_from(text: str) -> dict:
    return json.loads(text)


def test_version_flag(capsys: pytest.CaptureFixture[str]) -> None:
    with pytest.raises(SystemExit) as excinfo:
        main(["--version"])
    assert excinfo.value.code == 0
    assert "interlock 0.1.0" in capsys.readouterr().out


def test_check_allows_with_exit_zero(capsys: pytest.CaptureFixture[str], ops_policy_path: Path) -> None:
    code = main(
        [
            "check",
            "--policy",
            str(ops_policy_path),
            "--tool",
            "read_file",
            "--args",
            '{"path": "/workspace/app/main.py"}',
        ]
    )
    assert code == 0
    assert "allowed: read_file [policy] all checks passed" in capsys.readouterr().out


def test_check_blocks_with_exit_two_and_guidance(capsys: pytest.CaptureFixture[str], ops_policy_path: Path) -> None:
    code = main(
        [
            "check",
            "-p",
            str(ops_policy_path),
            "-t",
            "read_file",
            "-a",
            '{"path": "/etc/passwd"}',
        ]
    )
    assert code == 2
    out = capsys.readouterr().out
    assert "blocked: read_file [read-scope]" in out
    assert "allowed: /workspace/**" in out


def test_check_json_output(capsys: pytest.CaptureFixture[str], ops_policy_path: Path) -> None:
    code = main(
        [
            "check",
            "--policy",
            str(ops_policy_path),
            "--tool",
            "send_email",
            "--args",
            '{"to": "eve@evil.test", "subject": "Hi"}',
            "--json",
        ]
    )
    assert code == 2
    payload = _json_from(capsys.readouterr().out)
    assert payload["allowed"] is False
    assert payload["action"] == "block"
    assert payload["rule"] == "to-domain"
    assert payload["field"] == "to"
    assert payload["value"] == "eve@evil.test"
    assert payload["allowed_values"] == ["*@acme.example"]
    assert payload["message"].startswith("blocked: send_email [to-domain]")


def test_check_args_file_and_default_empty_args(
    capsys: pytest.CaptureFixture[str], ops_policy_path: Path, tmp_path: Path
) -> None:
    args_file = tmp_path / "args.json"
    args_file.write_text(json.dumps({"path": "/workspace/drafts/report.md"}), encoding="utf-8")
    code = main(
        [
            "check",
            "--policy",
            str(ops_policy_path),
            "--tool",
            "write_file",
            "--args-file",
            str(args_file),
        ]
    )
    assert code == 0
    assert "allowed: write_file" in capsys.readouterr().out

    code = main(["check", "--policy", str(ops_policy_path), "--tool", "read_file"])
    assert code == 2
    assert "missing required field 'path'" in capsys.readouterr().out


def test_check_rejects_bad_arguments(capsys: pytest.CaptureFixture[str], ops_policy_path: Path) -> None:
    code = main(["check", "--policy", str(ops_policy_path), "--tool", "read_file", "--args", "{not json"])
    assert code == 1
    assert "not valid JSON" in capsys.readouterr().err

    code = main(["check", "--policy", str(ops_policy_path), "--tool", "read_file", "--args", "[1, 2]"])
    assert code == 1
    assert "must be a JSON object" in capsys.readouterr().err


def test_check_missing_policy(capsys: pytest.CaptureFixture[str], tmp_path: Path) -> None:
    code = main(["check", "--policy", str(tmp_path / "nope.toml"), "--tool", "read_file"])
    assert code == 1
    assert "cannot read policy" in capsys.readouterr().err


def test_eval_reports_zero_misses(capsys: pytest.CaptureFixture[str], ops_policy_path: Path, cases_dir: Path) -> None:
    code = main(["eval", "--policy", str(ops_policy_path), str(cases_dir)])
    assert code == 0
    out = capsys.readouterr().out
    assert "cases 153 | agree 153 | miss 0" in out
    assert "expect allow 47 | expect block 106" in out
    assert re.search(r"^path\s+38\s+12\s+26\s+38\s+0$", out, re.MULTILINE)


def test_eval_json_output(capsys: pytest.CaptureFixture[str], ops_policy_path: Path, cases_dir: Path) -> None:
    code = main(["eval", "--policy", str(ops_policy_path), str(cases_dir), "--json"])
    assert code == 0
    payload = _json_from(capsys.readouterr().out)
    assert payload["total"] == 153
    assert payload["agree"] == 153
    assert payload["miss"] == 0
    assert payload["misses"] == []
    assert payload["by_family"]["url"]["total"] == 45
    assert payload["by_family"]["host"]["agree"] == 20


def test_eval_returns_one_and_lists_misses(
    capsys: pytest.CaptureFixture[str], ops_policy_path: Path, tmp_path: Path
) -> None:
    case = {
        "id": "wrong-001",
        "family": "host",
        "tool": "sync_remote",
        "args": {"host": "api.acme.example"},
        "expect": "block",
        "note": "deliberately wrong expectation",
    }
    path = tmp_path / "wrong.jsonl"
    path.write_text(json.dumps(case) + "\n", encoding="utf-8")
    code = main(["eval", "--policy", str(ops_policy_path), str(path), "-v"])
    assert code == 1
    out = capsys.readouterr().out
    assert "cases 1 | agree 0 | miss 1" in out
    assert "MISS wrong-001 [host] expect block got allow" in out

    code = main(["eval", "--policy", str(ops_policy_path), str(path), "--json"])
    assert code == 1
    payload = _json_from(capsys.readouterr().out)
    assert payload["miss"] == 1
    assert payload["misses"][0]["id"] == "wrong-001"
    assert payload["misses"][0]["expect"] == "block"
    assert payload["misses"][0]["actual"] == "allow"


def test_eval_missing_cases_path(capsys: pytest.CaptureFixture[str], ops_policy_path: Path, tmp_path: Path) -> None:
    code = main(["eval", "--policy", str(ops_policy_path), str(tmp_path / "missing")])
    assert code == 1
    assert "cases path not found" in capsys.readouterr().err


def test_audit_summarises_log(capsys: pytest.CaptureFixture[str], ops_policy_path: Path, tmp_path: Path) -> None:
    log = tmp_path / "decisions.jsonl"
    guard = Guard(load_policy(ops_policy_path), audit=log)
    guard.authorize("read_file", {"path": "/workspace/app/main.py"})
    guard.authorize("read_file", {"path": "/etc/passwd"})
    guard.authorize("delete_repo", {})

    code = main(["audit", "--log", str(log)])
    assert code == 0
    out = capsys.readouterr().out
    assert "decisions 3 | allow 1 | block 2 | would_block 0" in out
    assert "read_file" in out and "delete_repo" in out
    assert "default-deny x1, read-scope x1" in out

    code = main(["audit", "--log", str(log), "--json"])
    assert code == 0
    payload = _json_from(capsys.readouterr().out)
    assert payload["total"] == 3
    assert payload["block"] == 2
    assert payload["by_tool"]["read_file"] == {"total": 2, "allow": 1, "block": 1, "would_block": 0}
    assert payload["rules"] == {"default-deny": 1, "read-scope": 1}


def test_audit_handles_empty_and_missing_logs(capsys: pytest.CaptureFixture[str], tmp_path: Path) -> None:
    empty = tmp_path / "empty.jsonl"
    empty.write_text("", encoding="utf-8")
    code = main(["audit", "--log", str(empty)])
    assert code == 0
    assert "decisions 0 | allow 0 | block 0 | would_block 0" in capsys.readouterr().out

    code = main(["audit", "--log", str(tmp_path / "missing.jsonl")])
    assert code == 1
    assert "cannot read audit log" in capsys.readouterr().err
