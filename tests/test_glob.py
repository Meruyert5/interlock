from __future__ import annotations

from interlock.globmatch import glob_match, glob_to_regex


def test_star_does_not_cross_slash() -> None:
    assert glob_match("/workspace/*", "/workspace/main.py")
    assert not glob_match("/workspace/*", "/workspace/app/main.py")
    assert glob_match("*.acme.example", "api.acme.example")
    assert not glob_match("*.acme.example", "api.acme.example.evil.test")


def test_globstar_crosses_slashes() -> None:
    assert glob_match("/workspace/**", "/workspace/app/main.py")
    assert glob_match("/workspace/**", "/workspace/")
    assert glob_match("**/.env", "/workspace/.env")
    assert glob_match("**/.env", "/workspace/app/.env")
    assert not glob_match("/workspace/**", "/etc/passwd")


def test_question_mark_matches_one_non_slash() -> None:
    assert glob_match("v?.json", "v1.json")
    assert not glob_match("v?.json", "v10.json")
    assert not glob_match("v?json", "v/json")


def test_pattern_is_anchored_and_literal_parts_escaped() -> None:
    assert not glob_match("abc", "abcd")
    assert not glob_match("abc", "xabc")
    assert glob_match("a.b", "a.b")
    assert not glob_match("a.b", "axb")
    assert glob_match("a[1]", "a[1]")
    assert not glob_match("a[1]", "a1")


def test_glob_to_regex_shape() -> None:
    assert glob_to_regex("a*b?") == r"a[^/]*b[^/]"
    assert glob_to_regex("a/**/b") == r"a/.*/b"
    assert glob_to_regex("a**b") == r"a.*b"
