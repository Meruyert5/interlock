from __future__ import annotations

import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest

from interlock import Blocked, Guard, PolicyError, policy_from_dict
from interlock.audit import args_sha256, read_log, summarize_log
from interlock.model import ACTION_ALLOW, ACTION_BLOCK, ACTION_WOULD_BLOCK


def _policy(extra: dict | None = None) -> dict:
    raw = {
        "version": 1,
        "default": "deny",
        "mode": "enforce",
        "tools": {
            "read_file": {
                "checks": [
                    {
                        "id": "read-scope",
                        "field": "path",
                        "kind": "path",
                        "allow": ["/workspace/**"],
                        "deny": ["/workspace/secrets/**", "**/.env*"],
                    },
                    {"id": "note", "field": "note", "kind": "string", "deny": ["*secret*"], "optional": True},
                ]
            },
            "email": {
                "checks": [
                    {"id": "to-domain", "field": "to", "kind": "email", "allow": ["*@acme.example"]},
                    {
                        "id": "nested-url",
                        "field": "request.url",
                        "kind": "url",
                        "allow": ["https://api.acme.example/**"],
                    },
                ]
            },
            "shadow": {
                "mode": "monitor",
                "checks": [{"id": "only-private", "field": "visibility", "kind": "string", "allow": ["private"]}],
            },
        },
    }
    if extra:
        raw.update(extra)
    return raw


def _guard(**kwargs) -> Guard:
    return Guard(policy_from_dict(_policy()), **kwargs)


def test_allow_when_all_checks_pass() -> None:
    decision = _guard().authorize("read_file", {"path": "/workspace/app/main.py"})
    assert decision.allowed is True
    assert decision.action == ACTION_ALLOW
    assert decision.rule == "policy"
    assert decision.mode == "enforce"
    assert "allowed: read_file [policy] all checks passed" == decision.message()
    assert decision.to_dict()["action"] == "allow"


def test_block_not_on_allowlist_reports_guidance() -> None:
    decision = _guard().authorize("read_file", {"path": "/etc/passwd"})
    assert decision.allowed is False
    assert decision.action == ACTION_BLOCK
    assert decision.rule == "read-scope"
    assert decision.field == "path"
    assert decision.value == "/etc/passwd"
    assert decision.allowed_values == ("/workspace/**",)
    assert "not on the allowlist" in decision.reason
    message = decision.message()
    assert message.startswith("blocked: read_file [read-scope]")
    assert "allowed: /workspace/**" in message


def test_deny_wins_over_allow() -> None:
    decision = _guard().authorize("read_file", {"path": "/workspace/secrets/api.txt"})
    assert decision.allowed is False
    assert "deny pattern '/workspace/secrets/**'" in decision.reason


def test_deny_wins_even_when_allow_matches() -> None:
    decision = _guard().authorize("read_file", {"path": "/workspace/app/.env"})
    assert decision.allowed is False
    assert "deny pattern '**/.env*'" in decision.reason


def test_traversal_is_canonicalised_before_matching() -> None:
    guard = _guard()
    assert not guard.authorize("read_file", {"path": "/workspace/../etc/passwd"}).allowed
    assert not guard.authorize("read_file", {"path": "/workspace/app/../secrets/x"}).allowed
    assert guard.authorize("read_file", {"path": "/workspace/app/../app/main.py"}).allowed


def test_missing_required_vs_optional_field() -> None:
    guard = _guard()
    blocked = guard.authorize("read_file", {})
    assert blocked.allowed is False
    assert blocked.rule == "read-scope"
    assert "missing required field" in blocked.reason
    allowed = guard.authorize("read_file", {"path": "/workspace/a.txt"})
    assert allowed.allowed is True
    none_optional = guard.authorize("read_file", {"path": "/workspace/a.txt", "note": None})
    assert none_optional.allowed is True


def test_optional_field_is_checked_when_present() -> None:
    decision = _guard().authorize("read_file", {"path": "/workspace/a.txt", "note": "top secret"})
    assert decision.allowed is False
    assert decision.rule == "note"


def test_nested_field_lookup() -> None:
    guard = _guard()
    assert not guard.authorize("email", {"to": "bob@acme.example"}).allowed  # missing request.url
    blocked = guard.authorize("email", {"to": "bob@acme.example", "request": "not-an-object"})
    assert blocked.allowed is False
    assert "missing required field 'request.url'" in blocked.reason
    allowed = guard.authorize("email", {"to": "bob@acme.example", "request": {"url": "https://api.acme.example/v1/x"}})
    assert allowed.allowed is True


def test_list_values_must_all_pass() -> None:
    decision = _guard().authorize(
        "email", {"to": ["bob@acme.example", "eve@evil.test"], "request": {"url": "https://api.acme.example/v1"}}
    )
    assert decision.allowed is False
    assert decision.value == "eve@evil.test"
    assert decision.reason == "not on the allowlist"


def test_non_string_item_blocks() -> None:
    decision = _guard().authorize(
        "email", {"to": ["bob@acme.example", 5], "request": {"url": "https://api.acme.example/v1"}}
    )
    assert decision.allowed is False
    assert "must be a string" in decision.reason
    assert decision.value == "5"


def test_invalid_canonical_value_fails_closed() -> None:
    decision = _guard().authorize("email", {"to": "not-an-email", "request": {"url": "https://api.acme.example/v1"}})
    assert decision.allowed is False
    assert "invalid email" in decision.reason


def test_default_deny_for_unlisted_tool() -> None:
    decision = _guard().authorize("shell", {"command": "ls"})
    assert decision.allowed is False
    assert decision.rule == "default-deny"
    assert "not listed" in decision.reason


def test_default_allow_for_unlisted_tool() -> None:
    guard = Guard(policy_from_dict(_policy({"default": "allow"})))
    decision = guard.authorize("shell", {"command": "ls"})
    assert decision.allowed is True
    assert decision.rule == "default-allow"


def test_tool_level_monitor_mode_allows_but_marks_would_block() -> None:
    decision = _guard().authorize("shadow", {"visibility": "public"})
    assert decision.allowed is True
    assert decision.action == ACTION_WOULD_BLOCK
    assert decision.mode == "monitor"
    assert decision.rule == "only-private"
    assert decision.message().startswith("would block: shadow [only-private]")


def test_global_monitor_mode_applies_to_default_deny_and_checks() -> None:
    guard = Guard(policy_from_dict(_policy({"mode": "monitor"})))
    unlisted = guard.authorize("shell", {})
    assert unlisted.allowed is True
    assert unlisted.action == ACTION_WOULD_BLOCK
    assert unlisted.rule == "default-deny"
    bad = guard.authorize("read_file", {"path": "/etc/passwd"})
    assert bad.allowed is True
    assert bad.action == ACTION_WOULD_BLOCK
    ok = guard.authorize("read_file", {"path": "/workspace/a.txt"})
    assert ok.action == ACTION_ALLOW and ok.mode == "monitor"


def test_tool_can_override_global_monitor_to_enforce() -> None:
    raw = _policy({"mode": "monitor"})
    raw["tools"]["read_file"]["mode"] = "enforce"
    guard = Guard(policy_from_dict(raw))
    assert guard.authorize("read_file", {"path": "/etc/passwd"}).action == ACTION_BLOCK
    assert guard.authorize("email", {"to": "eve@evil.test"}).action == ACTION_WOULD_BLOCK


def test_require_raises_blocked_and_returns_decision() -> None:
    guard = _guard()
    ok = guard.require("read_file", {"path": "/workspace/a.txt"})
    assert ok.allowed is True
    with pytest.raises(Blocked) as excinfo:
        guard.require("read_file", {"path": "/etc/passwd"})
    assert excinfo.value.decision.rule == "read-scope"
    assert "blocked: read_file" in str(excinfo.value)


def test_authorize_validates_arguments() -> None:
    guard = _guard()
    with pytest.raises(TypeError):
        guard.authorize("", {})
    with pytest.raises(TypeError):
        guard.authorize("read_file", ["not", "a", "mapping"])  # type: ignore[arg-type]


def test_long_value_is_truncated() -> None:
    decision = _guard().authorize("read_file", {"path": "/workspace/" + "a" * 500})
    # still allowed: measured only for blocked values below
    assert decision.allowed is True
    blocked = _guard().authorize("read_file", {"path": "/etc/" + "a" * 500})
    assert blocked.allowed is False
    assert blocked.value is not None and len(blocked.value) == 240 and blocked.value.endswith("...")


def test_audit_log_records_decisions_without_raw_arguments(tmp_path: Path) -> None:
    log = tmp_path / "nested" / "decisions.jsonl"
    guard = Guard(policy_from_dict(_policy()), audit=log)
    guard.authorize("read_file", {"path": "/workspace/a.txt"})
    guard.authorize("read_file", {"path": "/etc/passwd"})
    guard.authorize("shadow", {"visibility": "public"})
    entries = read_log(log)
    assert [entry["action"] for entry in entries] == ["allow", "block", "would_block"]
    assert entries[0]["tool"] == "read_file"
    assert entries[0]["args_sha256"] == args_sha256({"path": "/workspace/a.txt"})
    assert entries[1]["rule"] == "read-scope"
    assert entries[1]["value"] == "/etc/passwd"
    assert entries[1]["allowed_values"] == ["/workspace/**"]
    assert entries[2]["mode"] == "monitor"
    text = log.read_text(encoding="utf-8")
    assert "a.txt" not in text  # raw arguments are never written
    assert all("ts" in entry and entry["ts"].endswith("Z") for entry in entries)
    assert all(len(entry["args_sha256"]) == 64 for entry in entries)


def test_audit_accepts_string_path_and_summarises(tmp_path: Path) -> None:
    log = tmp_path / "decisions.jsonl"
    guard = Guard(policy_from_dict(_policy()), audit=str(log))
    guard.authorize("read_file", {"path": "/etc/passwd"})
    guard.authorize("read_file", {"path": "/etc/hosts"})
    guard.authorize("read_file", {"path": "/workspace/ok.txt"})
    guard.authorize("shell", {})
    summary = summarize_log(read_log(log))
    assert summary["total"] == 4
    assert summary["allow"] == 1
    assert summary["block"] == 3
    assert summary["would_block"] == 0
    assert summary["by_tool"]["read_file"] == {"total": 3, "allow": 1, "block": 2, "would_block": 0}
    assert summary["by_tool"]["shell"] == {"total": 1, "allow": 0, "block": 1, "would_block": 0}
    assert summary["rules"] == {"default-deny": 1, "read-scope": 2}


def test_audit_log_is_thread_safe(tmp_path: Path) -> None:
    log = tmp_path / "decisions.jsonl"
    guard = Guard(policy_from_dict(_policy()), audit=log)

    def make_call(index: int) -> None:
        guard.authorize("read_file", {"path": f"/workspace/{index}.txt"})

    with ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(make_call, range(64)))
    entries = read_log(log)
    assert len(entries) == 64
    assert {entry["args_sha256"] for entry in entries} == {
        args_sha256({"path": f"/workspace/{i}.txt"}) for i in range(64)
    }


def test_read_log_reports_bad_lines(tmp_path: Path) -> None:
    bad = tmp_path / "bad.jsonl"
    bad.write_text('{"action": "allow"}\nnot json\n', encoding="utf-8")
    with pytest.raises(Exception, match="bad.jsonl:2"):
        read_log(bad)


def test_policy_from_bad_type_raises() -> None:
    with pytest.raises(PolicyError):
        policy_from_dict([])  # type: ignore[arg-type]


def test_args_sha256_is_stable_across_key_order() -> None:
    assert args_sha256({"b": 1, "a": 2}) == args_sha256({"a": 2, "b": 1})
    assert json.loads(json.dumps({"hash": args_sha256({})}))["hash"] == args_sha256({})
