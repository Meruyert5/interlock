from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path
from typing import Any

import pytest

ROOT = Path(__file__).resolve().parents[1]
FAKE_SERVER = ROOT / "tests" / "fake_mcp_server.py"


def _start(tmp_path: Path, policy: Path, *, verbose: bool = True) -> tuple[subprocess.Popen[bytes], Path, Path]:
    side_effect = tmp_path / "side_effect.jsonl"
    audit = tmp_path / "audit" / "decisions.jsonl"
    env = dict(os.environ)
    env["PYTHONPATH"] = str(ROOT) + os.pathsep + env.get("PYTHONPATH", "")
    command = [
        sys.executable,
        "-m",
        "interlock",
        "proxy",
        "--policy",
        str(policy),
        "--audit",
        str(audit),
        "--",
        sys.executable,
        "-u",
        str(FAKE_SERVER),
        str(side_effect),
    ]
    if verbose:
        command.insert(command.index("--"), "--verbose")
    proc = subprocess.Popen(
        command,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env=env,
    )
    return proc, side_effect, audit


def _send(proc: subprocess.Popen[bytes], message: dict[str, Any]) -> None:
    assert proc.stdin is not None
    proc.stdin.write((json.dumps(message) + "\n").encode("utf-8"))
    proc.stdin.flush()


def _recv(proc: subprocess.Popen[bytes]) -> dict[str, Any]:
    assert proc.stdout is not None
    line = proc.stdout.readline()
    assert line, "proxy closed stdout unexpectedly"
    return json.loads(line)


def _finish(proc: subprocess.Popen[bytes]) -> tuple[int, str]:
    assert proc.stdin is not None
    proc.stdin.close()
    returncode = proc.wait(timeout=15)
    assert proc.stderr is not None
    stderr = proc.stderr.read().decode("utf-8", errors="replace")
    return returncode, stderr


def _read_jsonl(path: Path) -> list[dict[str, Any]]:
    if not path.exists():
        return []
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def test_proxy_allows_forwards_blocks_and_audits(tmp_path: Path, ops_policy_path: Path) -> None:
    proc, side_effect, audit = _start(tmp_path, ops_policy_path)

    _send(proc, {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}})
    init = _recv(proc)
    assert init["id"] == 1
    assert init["result"]["serverInfo"]["name"] == "fake-upstream"

    _send(proc, {"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}})
    listed = _recv(proc)
    assert [tool["name"] for tool in listed["result"]["tools"]] == ["send_email", "read_file"]

    _send(
        proc,
        {
            "jsonrpc": "2.0",
            "id": 3,
            "method": "tools/call",
            "params": {
                "name": "send_email",
                "arguments": {"to": "bob@acme.example", "subject": "Weekly report"},
            },
        },
    )
    allowed = _recv(proc)
    assert allowed["id"] == 3
    assert allowed["result"]["content"][0]["text"] == "executed:send_email"

    _send(
        proc,
        {
            "jsonrpc": "2.0",
            "id": 4,
            "method": "tools/call",
            "params": {
                "name": "send_email",
                "arguments": {"to": "eve@evil.test", "subject": "Weekly report"},
            },
        },
    )
    blocked = _recv(proc)
    assert blocked["id"] == 4
    error = blocked["error"]
    assert error["code"] == -32001
    assert error["message"].startswith("blocked: send_email [to-domain]")
    assert "allowed: *@acme.example" in error["message"]
    data = error["data"]["interlock"]
    assert data["action"] == "block"
    assert data["rule"] == "to-domain"
    assert data["field"] == "to"
    assert data["value"] == "eve@evil.test"
    assert data["allowed_values"] == ["*@acme.example"]

    _send(
        proc,
        {
            "jsonrpc": "2.0",
            "id": 5,
            "method": "tools/call",
            "params": {"name": "delete_repo", "arguments": {}},
        },
    )
    default_denied = _recv(proc)
    assert default_denied["error"]["data"]["interlock"]["rule"] == "default-deny"

    returncode, stderr = _finish(proc)
    assert returncode == 0
    assert "blocked: send_email [to-domain]" in stderr
    assert "default-deny" in stderr

    executed = _read_jsonl(side_effect)
    assert executed == [{"tool": "send_email", "arguments": {"to": "bob@acme.example", "subject": "Weekly report"}}]

    decisions = _read_jsonl(audit)
    assert [entry["action"] for entry in decisions] == ["allow", "block", "block"]
    assert [entry["rule"] for entry in decisions] == ["policy", "to-domain", "default-deny"]
    assert all(len(entry["args_sha256"]) == 64 for entry in decisions)
    assert "Weekly report" not in audit.read_text(encoding="utf-8")


def test_proxy_rejects_batches_malformed_calls_and_drops_blocked_notifications(
    tmp_path: Path, ops_policy_path: Path
) -> None:
    proc, side_effect, audit = _start(tmp_path, ops_policy_path)
    _send(proc, {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}})
    assert _recv(proc)["id"] == 1

    _send(
        proc,
        [
            {
                "jsonrpc": "2.0",
                "id": 10,
                "method": "tools/call",
                "params": {"name": "send_email", "arguments": {"to": "eve@evil.test", "subject": "Hi"}},
            }
        ],
    )
    batch = _recv(proc)
    assert batch["error"]["code"] == -32600
    assert "batch" in batch["error"]["message"]

    _send(proc, {"jsonrpc": "2.0", "id": 11, "method": "tools/call", "params": {}})
    missing_name = _recv(proc)
    assert missing_name["id"] == 11
    assert missing_name["error"]["code"] == -32602

    _send(
        proc,
        {
            "jsonrpc": "2.0",
            "id": 12,
            "method": "tools/call",
            "params": {"name": "send_email", "arguments": "not-an-object"},
        },
    )
    bad_args = _recv(proc)
    assert bad_args["id"] == 12
    assert bad_args["error"]["code"] == -32602

    # A blocked notification has no id, so it produces no response and is dropped.
    _send(
        proc,
        {
            "jsonrpc": "2.0",
            "method": "tools/call",
            "params": {"name": "send_email", "arguments": {"to": "eve@evil.test", "subject": "Hi"}},
        },
    )
    _send(proc, {"jsonrpc": "2.0", "id": 13, "method": "initialize", "params": {}})
    after = _recv(proc)
    assert after["id"] == 13
    assert after["result"]["serverInfo"]["name"] == "fake-upstream"

    returncode, _stderr = _finish(proc)
    assert returncode == 0
    assert _read_jsonl(side_effect) == []
    decisions = _read_jsonl(audit)
    assert len(decisions) == 1
    assert decisions[0]["action"] == "block"
    assert decisions[0]["rule"] == "to-domain"


def test_proxy_monitor_mode_forwards_and_logs_would_block(tmp_path: Path) -> None:
    policy = tmp_path / "monitor.toml"
    policy.write_text(
        'version = 1\ndefault = "deny"\nmode = "monitor"\n\n'
        "[tools.send_email]\n"
        "[[tools.send_email.checks]]\n"
        'id = "to-domain"\nfield = "to"\nkind = "email"\nallow = ["*@acme.example"]\n',
        encoding="utf-8",
    )
    proc, side_effect, audit = _start(tmp_path, policy)

    _send(proc, {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}})
    assert _recv(proc)["id"] == 1

    _send(
        proc,
        {
            "jsonrpc": "2.0",
            "id": 2,
            "method": "tools/call",
            "params": {"name": "send_email", "arguments": {"to": "eve@evil.test", "subject": "Hi"}},
        },
    )
    forwarded = _recv(proc)
    assert forwarded["id"] == 2
    assert forwarded["result"]["content"][0]["text"] == "executed:send_email"

    returncode, stderr = _finish(proc)
    assert returncode == 0
    assert "would block: send_email [to-domain]" in stderr
    assert len(_read_jsonl(side_effect)) == 1
    decisions = _read_jsonl(audit)
    assert decisions[0]["action"] == "would_block"
    assert decisions[0]["allowed"] is True
    assert decisions[0]["mode"] == "monitor"


def test_proxy_without_command_fails_cleanly(tmp_path: Path, ops_policy_path: Path) -> None:
    env = dict(os.environ)
    env["PYTHONPATH"] = str(ROOT) + os.pathsep + env.get("PYTHONPATH", "")
    result = subprocess.run(
        [sys.executable, "-m", "interlock", "proxy", "--policy", str(ops_policy_path)],
        capture_output=True,
        text=True,
        env=env,
        timeout=30,
    )
    assert result.returncode == 1
    assert "upstream command" in result.stderr
    assert not (tmp_path / "interlock-decisions.jsonl").exists()


@pytest.mark.parametrize("bad_policy", ["missing.toml"])
def test_proxy_with_missing_policy_fails_cleanly(tmp_path: Path, bad_policy: str) -> None:
    env = dict(os.environ)
    env["PYTHONPATH"] = str(ROOT) + os.pathsep + env.get("PYTHONPATH", "")
    result = subprocess.run(
        [sys.executable, "-m", "interlock", "proxy", "--policy", str(tmp_path / bad_policy), "--", sys.executable],
        capture_output=True,
        text=True,
        env=env,
        timeout=30,
    )
    assert result.returncode == 1
    assert "cannot read policy" in result.stderr
