from __future__ import annotations

from copy import deepcopy
from pathlib import Path

import pytest

from interlock import Policy, PolicyError, load_policy, policy_from_dict


def _base() -> dict:
    return {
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
                        "allow": ["/workspace/"],
                        "deny": ["**/.env"],
                    }
                ]
            }
        },
    }


def test_load_ops_policy(ops_policy_path: Path) -> None:
    policy = load_policy(ops_policy_path)
    assert policy.version == 1
    assert policy.default == "deny"
    assert policy.mode == "enforce"
    assert set(policy.tools) == {
        "read_file",
        "write_file",
        "http_get",
        "http_post",
        "fetch_json",
        "send_email",
        "share_doc",
        "sync_remote",
    }
    read = policy.tools["read_file"].checks[0]
    assert read.id == "read-scope"
    assert read.allow == ("/workspace/**",)
    assert read.deny == ("/workspace/secrets", "/workspace/secrets/**", "**/.env*")
    attachments = [check for check in policy.tools["send_email"].checks if check.id == "attachments-scope"][0]
    assert attachments.optional is True
    assert policy.mode_for("send_email") == "enforce"


def test_minimal_policy_defaults() -> None:
    policy = policy_from_dict({"version": 1})
    assert policy.default == "deny"
    assert policy.mode == "enforce"
    assert policy.tools == {}


def test_patterns_are_normalised_on_load() -> None:
    raw = _base()
    raw["tools"]["read_file"]["checks"][0]["allow"] = ["/workspace/"]
    raw["tools"]["read_file"]["checks"][0]["deny"] = ["**/.ENV"]
    policy = policy_from_dict(raw)
    check = policy.tools["read_file"].checks[0]
    assert check.allow == ("/workspace",)
    assert check.deny == ("**/.ENV",)  # string patterns keep case


def test_check_id_defaults_and_tool_mode_override() -> None:
    raw = {
        "version": 1,
        "mode": "enforce",
        "tools": {
            "a": {"mode": "monitor", "checks": [{"field": "x", "kind": "string", "allow": ["ok"]}]},
            "b": {"checks": []},
        },
    }
    policy = policy_from_dict(raw)
    assert policy.tools["a"].checks[0].id == "check-1"
    assert policy.tools["a"].mode == "monitor"
    assert policy.tools["b"].mode is None
    assert policy.mode_for("a") == "monitor"
    assert policy.mode_for("b") == "enforce"
    assert policy.mode_for("missing") == "enforce"


def test_load_policy_missing_file_raises_policy_error(tmp_path: Path) -> None:
    with pytest.raises(PolicyError, match="cannot read policy"):
        load_policy(tmp_path / "missing.toml")


def test_load_policy_invalid_toml_raises_policy_error(tmp_path: Path) -> None:
    bad = tmp_path / "bad.toml"
    bad.write_text("version = [", encoding="utf-8")
    with pytest.raises(PolicyError, match="invalid TOML"):
        load_policy(bad)


@pytest.mark.parametrize(
    ("mutate", "message"),
    [
        (lambda d: d.update(version=2), "version must be 1"),
        (lambda d: d.pop("version"), "version must be 1"),
        (lambda d: d.update(default="wat"), "default must be one of"),
        (lambda d: d.update(mode="shadow"), "mode must be one of"),
        (lambda d: d.update(extra=1), "unknown top-level keys"),
        (lambda d: d.update(tools=[]), "'tools' must be a table"),
        (lambda d: d["tools"].update({"": {"checks": []}}), "non-empty strings"),
        (lambda d: d["tools"].update(x=[]), "must be a table"),
        (lambda d: d["tools"]["read_file"].update(extra=1), "unknown keys"),
        (lambda d: d["tools"]["read_file"].update(mode="nope"), "mode must be one of"),
        (lambda d: d["tools"]["read_file"].update(checks={}), "array of tables"),
        (lambda d: d["tools"]["read_file"].update(checks=["x"]), "must be a table"),
    ],
)
def test_policy_top_level_and_tool_validation(mutate, message: str) -> None:
    raw = _base()
    mutate(raw)
    with pytest.raises(PolicyError, match=message):
        policy_from_dict(raw)


@pytest.mark.parametrize(
    ("mutate", "message"),
    [
        (lambda c: c.pop("field"), "'field' is required"),
        (lambda c: c.update(field=""), "'field' is required"),
        (lambda c: c.update(field="a..b"), "dotted path"),
        (lambda c: c.update(kind="regex"), "'kind' must be one of"),
        (lambda c: c.update(id=""), "'id' must be a non-empty string"),
        (lambda c: c.update(optional="yes"), "optional"),
        (lambda c: c.update(extra=1), "unknown keys"),
        (lambda c: c.update(allow=[], deny=[]), "needs at least one"),
        (lambda c: c.update(allow="x"), "must be a list"),
        (lambda c: c.update(allow=[""]), "non-empty strings"),
        (lambda c: c.update(allow=[1]), "non-empty strings"),
        (lambda c: c.update(deny=["   \x00"]), "invalid 'deny' pattern"),
    ],
)
def test_check_validation(mutate, message: str) -> None:
    raw = _base()
    mutate(raw["tools"]["read_file"]["checks"][0])
    with pytest.raises(PolicyError, match=message):
        policy_from_dict(raw)


def test_duplicate_check_ids_rejected() -> None:
    raw = _base()
    checks = raw["tools"]["read_file"]["checks"]
    checks.append(deepcopy(checks[0]))
    with pytest.raises(PolicyError, match="duplicate check id"):
        policy_from_dict(raw)


def test_deny_only_check_is_valid() -> None:
    raw = {
        "version": 1,
        "tools": {"t": {"checks": [{"id": "deny-only", "field": "x", "kind": "string", "deny": ["bad*"]}]}},
    }
    policy: Policy = policy_from_dict(raw)
    assert policy.tools["t"].checks[0].allow == ()
    assert policy.tools["t"].checks[0].deny == ("bad*",)
