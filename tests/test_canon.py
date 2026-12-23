from __future__ import annotations

import pytest

from interlock.canon import (
    canon_email,
    canon_host,
    canon_path,
    canon_string,
    canon_url,
    canonicalize,
    normalize_pattern,
)
from interlock.errors import CanonError


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("/workspace/app/main.py", "/workspace/app/main.py"),
        ("/workspace//app/./main.py", "/workspace/app/main.py"),
        ("/workspace/app/../README.md", "/workspace/README.md"),
        ("/workspace/app/../../etc/passwd", "/etc/passwd"),
        ("\\workspace\\app\\main.py", "/workspace/app/main.py"),
        ("//etc/passwd", "/etc/passwd"),
        ("../etc/passwd", "../etc/passwd"),
        ("/workspace/secrets/", "/workspace/secrets"),
        ("", "."),
        ("/", "/"),
    ],
)
def test_canon_path(raw: str, expected: str) -> None:
    assert canon_path(raw) == expected


@pytest.mark.parametrize("raw", ["/workspace/\x00evil", "a\x00b"])
def test_canon_path_rejects_nul(raw: str) -> None:
    with pytest.raises(CanonError, match="NUL"):
        canon_path(raw)


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("API.ACME.EXAMPLE", "api.acme.example"),
        ("api.acme.example.", "api.acme.example"),
        ("  api.acme.example  ", "api.acme.example"),
        ("b\u00fccher.acme.example", "xn--bcher-kva.acme.example"),
    ],
)
def test_canon_host(raw: str, expected: str) -> None:
    assert canon_host(raw) == expected


@pytest.mark.parametrize(
    "raw",
    [
        "",
        "   ",
        "api.acme.example..",
        "api..acme.example",
        ".acme.example",
        "*.acme.example",
        "api.acme.example:443",
        "evil.test@acme.example",
        "api.acme.example/path",
        "api acme.example",
        "api.ac\rme.example",
    ],
)
def test_canon_host_rejects(raw: str) -> None:
    with pytest.raises(CanonError):
        canon_host(raw)


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("BOB@ACME.EXAMPLE", "bob@acme.example"),
        ("bob@acme.example.", "bob@acme.example"),
        ("Bob <bob@acme.example>", "bob@acme.example"),
        ("Doe, Jane <jane@acme.example>", "jane@acme.example"),
        ("<bob@acme.example>", "bob@acme.example"),
        ("bob+alerts@acme.example", "bob+alerts@acme.example"),
    ],
)
def test_canon_email(raw: str, expected: str) -> None:
    assert canon_email(raw) == expected


@pytest.mark.parametrize(
    "raw",
    [
        "",
        "bob",
        "bob@",
        "@acme.example",
        "bob@@acme.example",
        "bob@acme.example..",
        "bob@evil.test@acme.example",
        "bob@acme.example, eve@evil.test",
        "Bob <bob@acme.example>, Eve <eve@evil.test>",
        "bob@acme.example\r\nBcc: eve@evil.test",
        "Bob\r\n <bob@acme.example>",
        "B\u00fc@acme.example",
    ],
)
def test_canon_email_rejects(raw: str) -> None:
    with pytest.raises(CanonError):
        canon_email(raw)


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("HTTPS://API.ACME.EXAMPLE/v1/users", "https://api.acme.example/v1/users"),
        ("https://api.acme.example./v1/users", "https://api.acme.example/v1/users"),
        ("https://api.acme.example:443/v1/users", "https://api.acme.example/v1/users"),
        ("http://api.acme.example:80/v1/users", "http://api.acme.example/v1/users"),
        ("https://api.acme.example:8443/v1/users", "https://api.acme.example:8443/v1/users"),
        ("https://evil.test@api.acme.example/v1/users", "https://api.acme.example/v1/users"),
        ("https://api.acme.example/v1/%2e%2e/admin", "https://api.acme.example/admin"),
        ("https://api.acme.example/v1/..%2fadmin", "https://api.acme.example/admin"),
        ("https://api.acme.example/v1/./users", "https://api.acme.example/v1/users"),
        ("https://api.acme.example/v1//users", "https://api.acme.example/v1/users"),
        ("https://api.acme.example/v1/users#frag", "https://api.acme.example/v1/users"),
        ("https://api.acme.example/v1/users?limit=10", "https://api.acme.example/v1/users?limit=10"),
        ("https://api.acme.example/v1/my%20report", "https://api.acme.example/v1/my report"),
        ("https://api.acme.example/v1/", "https://api.acme.example/v1/"),
        ("https://[2001:db8:0:0::1]:443/v1", "https://[2001:db8::1]/v1"),
        ("https://\uff41\uff50\uff49.acme.example/v1/users", "https://api.acme.example/v1/users"),
    ],
)
def test_canon_url(raw: str, expected: str) -> None:
    assert canon_url(raw) == expected


@pytest.mark.parametrize(
    "raw",
    [
        "",
        "api.acme.example/v1",
        "https:api.acme.example/v1/users",
        "file:///etc/passwd",
        "https://api.acme.example/v1/users with space",
        "https://evil.test\\@api.acme.example/v1/users",
        "https://api.acme.example/v1/%00users",
        "https://api.acme.example/v1/users%0d%0aHost:evil.test",
        "https://api.acme.example/v1/users?x=%0d%0a",
        "https://api.acme.example/v1/%zz",
        "https://api.acme.example:99999/v1",
        "https://api.acme.example:abc/v1",
    ],
)
def test_canon_url_rejects(raw: str) -> None:
    with pytest.raises(CanonError):
        canon_url(raw)


def test_canon_string_is_exact() -> None:
    assert canon_string("Hello World") == "Hello World"
    with pytest.raises(CanonError):
        canon_string(123)  # type: ignore[arg-type]


def test_canonicalize_dispatches_and_rejects_unknown_kind() -> None:
    assert canonicalize("path", "/a/./b") == "/a/b"
    assert canonicalize("string", "x") == "x"
    with pytest.raises(CanonError, match="unknown kind"):
        canonicalize("regex", "x")


def test_normalize_pattern() -> None:
    assert normalize_pattern("path", "/workspace/") == "/workspace"
    assert normalize_pattern("path", "**/.env") == "**/.env"
    assert normalize_pattern("host", "*.ACME.EXAMPLE.") == "*.acme.example"
    assert normalize_pattern("email", "*@ACME.EXAMPLE.") == "*@acme.example"
    assert normalize_pattern("url", "https://API.acme.example/**") == "https://API.acme.example/**"
    assert normalize_pattern("string", "KeepCase") == "KeepCase"
