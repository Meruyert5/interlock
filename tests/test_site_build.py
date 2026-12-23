from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / "scripts"
if str(SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SCRIPTS))

import build_site  # noqa: E402


@pytest.fixture(scope="module")
def site_data() -> dict:
    return build_site.build_data()


def test_site_data_counts_and_keys(site_data: dict) -> None:
    meta = site_data["meta"]
    assert meta["total_cases"] == 153
    assert meta["agreed_cases"] == 153
    assert meta["allowed_cases"] == 47
    assert meta["blocked_cases"] == 106
    assert meta["families"] == 6
    assert meta["tools"] == 8
    assert meta["checks"] == 11
    assert meta["tests"] == 174
    assert meta["runtime_deps"] == 0
    assert meta["default"] == "deny"
    assert meta["mode"] == "enforce"
    keys = {key["caseId"]: key for key in site_data["keys"]}
    assert [key["no"] for key in site_data["keys"]] == [f"K-{i:02d}" for i in range(1, 8)]
    assert set(keys) == {"path-001", "url-013", "path-016", "email-001", "email-019", "host-006", "tool-001"}

    # K-01 clean allow
    k1 = keys["path-001"]
    assert [c["status"] for c in k1["checks"]] == ["pass"]
    assert k1["decision"]["action"] == "allow" and k1["decision"]["allowed"] is True

    # K-02 canonical cut changes the verdict
    k2 = keys["url-013"]
    assert [c["status"] for c in k2["checks"]] == ["fail"]
    assert k2["checks"][0]["raw"] == "https://api.acme.example/v1/%2e%2e/admin"
    assert k2["checks"][0]["canonical"] == "https://api.acme.example/admin"
    assert k2["decision"]["action"] == "block"
    assert k2["decision"]["rule"] == "get-url"
    assert k2["decision"]["allowed_values"] == [
        "https://api.acme.example/v1/**",
        "https://docs.acme.example/**",
    ]

    # K-03 deny beats allow
    k3 = keys["path-016"]
    assert k3["decision"]["action"] == "block"
    assert k3["decision"]["rule"] == "read-scope"
    assert "deny pattern '/workspace/secrets/**'" in k3["decision"]["reason"]

    # K-04 optional pin skipped
    k4 = keys["email-001"]
    assert [c["status"] for c in k4["checks"]] == ["pass", "pass", "skip"]
    assert k4["checks"][2]["raw"] is None
    assert k4["decision"]["action"] == "allow"

    # K-05 subject deny, later checks pending
    k5 = keys["email-019"]
    assert [c["status"] for c in k5["checks"]] == ["pass", "fail", "pending"]
    assert "matches deny pattern '*password*'" in k5["checks"][1]["reason"]

    # K-06 host lookalike
    k6 = keys["host-006"]
    assert k6["decision"]["action"] == "block"
    assert k6["decision"]["value"] == "api.acme.example.evil.test"

    # K-07 unlisted tool has no pin stack
    k7 = keys["tool-001"]
    assert k7["checks"] == []
    assert k7["decision"]["rule"] == "default-deny"
    assert k7["decision"]["action"] == "block"


def test_pin_chart_and_policy_excerpt(site_data: dict) -> None:
    chart = {tool["name"]: tool["checks"] for tool in site_data["pinChart"]}
    assert list(chart) == [
        "read_file",
        "write_file",
        "http_get",
        "http_post",
        "fetch_json",
        "send_email",
        "share_doc",
        "sync_remote",
    ]
    assert sum(len(checks) for checks in chart.values()) == 11
    assert [c["id"] for c in chart["send_email"]] == ["to-domain", "subject-filter", "attachments-scope"]
    assert chart["send_email"][2]["optional"] is True
    assert chart["read_file"][0]["allow"] == 1 and chart["read_file"][0]["deny"] == 3
    assert chart["http_post"][0]["kind"] == "url"

    excerpt = site_data["policyExcerpt"]
    assert excerpt.startswith("[tools.read_file]")
    assert excerpt.endswith('deny = ["/workspace/secrets", "/workspace/secrets/**", "**/.env*"]')
    assert "[tools.write_file]" not in excerpt
    assert 'id = "read-scope"' in excerpt


def test_committed_site_data_is_current(site_data: dict, capsys: pytest.CaptureFixture[str]) -> None:
    generated = build_site.render(site_data)
    committed = (ROOT / "site" / "data.js").read_text(encoding="utf-8")
    assert committed == generated, "site/data.js is stale; run python scripts/build_site.py"
    payload = committed.split("window.INTERLOCK = ", 1)[1].rstrip().rstrip(";")
    parsed = json.loads(payload)
    assert parsed["meta"]["total_cases"] == 153
    assert build_site.main(["--check"]) == 0
    assert "up to date" in capsys.readouterr().out
