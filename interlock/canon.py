"""Canonicalisation for the value kinds Interlock can match.

Every check compares canonical values, never raw input. These functions make
two strings that name the same destination end up identical, and anything
ambiguous fails closed with :class:`CanonError`.
"""

from __future__ import annotations

import ipaddress
import posixpath
import re
from urllib.parse import unquote, urlsplit

from .errors import CanonError

KINDS = ("string", "path", "url", "host", "email")

_LOCAL_PART = re.compile(r"[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+")
_CONTROL = re.compile(r"[\x00-\x1f\x7f]")
_BAD_PERCENT = re.compile(r"%(?![0-9A-Fa-f]{2})")
_BAD_HOST_CHARS = set("/\\@?#:%*[]")


def _need_str(value: object) -> str:
    if not isinstance(value, str):
        raise CanonError(f"expected a string, got {type(value).__name__}")
    return value


def canon_string(value: str) -> str:
    """Strings are compared exactly as given."""
    return _need_str(value)


def canon_path(value: str) -> str:
    """Normalise separators, collapse empty and dot segments, resolve ``..``.

    The result is a POSIX-style path. Matching is case-sensitive; see the
    limits section in the README for case-insensitive filesystems.
    """
    text = _need_str(value)
    if "\x00" in text:
        raise CanonError("NUL byte in path")
    text = text.replace("\\", "/")
    while text.startswith("//"):
        text = text[1:]
    if not text:
        return "."
    return posixpath.normpath(text)


def canon_host(value: str) -> str:
    """Lower-case, IDNA-encode and strip one trailing root dot.

    Wildcard characters, ports, userinfo and paths are rejected so a literal
    pattern cannot be smuggled in as a host.
    """
    text = _need_str(value).strip().lower()
    if not text:
        raise CanonError("empty host")
    if any(ch.isspace() for ch in text) or any(ch in _BAD_HOST_CHARS for ch in text):
        raise CanonError("host contains characters that are not valid in a hostname")
    if any(ord(ch) > 127 for ch in text):
        try:
            text = text.encode("idna").decode("ascii").lower()
        except UnicodeError as exc:
            raise CanonError("invalid international host") from exc
    if text.endswith("."):
        text = text[:-1]
    if not text:
        raise CanonError("invalid host")
    labels = text.split(".")
    if any(not label for label in labels):
        raise CanonError("invalid host")
    return text


def canon_email(value: str) -> str:
    """Canonicalise a single address (optionally with a display name).

    Local part and domain are lower-cased; the domain is canonicalised as a
    host. Commas, semicolons, control characters and multiple ``@`` signs are
    rejected, so one field cannot carry a second, unchecked recipient.
    """
    raw = _need_str(value)
    if _CONTROL.search(raw):
        raise CanonError("control character in email")
    text = raw.strip()
    if not text or len(text) > 320:
        raise CanonError("invalid email")
    if "<" in text or ">" in text:
        if text.count("<") != 1 or text.count(">") != 1 or not text.endswith(">"):
            raise CanonError("expected a single display-name address")
        addr = text[text.index("<") + 1 : -1].strip()
        if not addr:
            raise CanonError("invalid email")
    else:
        addr = text
    if any(ch in addr for ch in ',;"()<>[]:'):
        raise CanonError("expected a single addr-spec")
    if addr.count("@") != 1:
        raise CanonError("email must contain exactly one @")
    local, domain = addr.rsplit("@", 1)
    if not _LOCAL_PART.fullmatch(local):
        raise CanonError("invalid email local part")
    return f"{local.lower()}@{canon_host(domain)}"


def canon_url(value: str) -> str:
    """Canonicalise an absolute URL.

    * scheme and host are lower-cased; IDN hosts are punycoded
    * userinfo is dropped, a single trailing host dot is removed
    * default ports (http:80, https:443) are removed
    * backslashes, raw whitespace and control characters are rejected
    * the path is percent-decoded, dot segments are resolved and repeated
      slashes collapsed, so encoded ``..`` cannot slip past a prefix rule
    * the fragment is dropped
    """
    text = _need_str(value)
    if not text:
        raise CanonError("empty url")
    if any(ch.isspace() for ch in text) or _CONTROL.search(text):
        raise CanonError("whitespace or control character in url")
    if "\\" in text:
        raise CanonError("backslash in url")
    if _BAD_PERCENT.search(text):
        raise CanonError("malformed percent-encoding in url")
    try:
        parts = urlsplit(text)
    except ValueError as exc:
        raise CanonError(f"unparseable url: {exc}") from exc
    scheme = parts.scheme.lower()
    if not scheme:
        raise CanonError("url has no scheme")
    try:
        host = parts.hostname
        port = parts.port
    except ValueError as exc:
        raise CanonError(f"invalid host or port: {exc}") from exc
    if not host:
        raise CanonError("url has no host")
    if ":" in host:
        try:
            host_c = "[" + ipaddress.ip_address(host).compressed + "]"
        except ValueError as exc:
            raise CanonError("invalid IPv6 host") from exc
    else:
        host_c = canon_host(host)
    port_c = ""
    if port is not None:
        if not 1 <= port <= 65535:
            raise CanonError("invalid port")
        if not ((scheme == "http" and port == 80) or (scheme == "https" and port == 443)):
            port_c = f":{port}"
    raw_path = parts.path or "/"
    try:
        decoded = unquote(raw_path, errors="strict")
    except UnicodeDecodeError as exc:
        raise CanonError("invalid percent-encoding in url path") from exc
    if _CONTROL.search(decoded):
        raise CanonError("control character in url path")
    path = posixpath.normpath(decoded)
    if not path.startswith("/"):
        path = "/" + path
    while path.startswith("//"):
        path = path[1:]
    if decoded.endswith("/") and path != "/":
        path += "/"
    try:
        query_decoded = unquote(parts.query, errors="strict")
    except UnicodeDecodeError as exc:
        raise CanonError("invalid percent-encoding in url query") from exc
    if _CONTROL.search(query_decoded):
        raise CanonError("control character in url query")
    out = f"{scheme}://{host_c}{port_c}{path}"
    if parts.query:
        out += "?" + parts.query
    return out


_CANONICALIZERS = {
    "string": canon_string,
    "path": canon_path,
    "url": canon_url,
    "host": canon_host,
    "email": canon_email,
}


def canonicalize(kind: str, value: str) -> str:
    try:
        canonicalizer = _CANONICALIZERS[kind]
    except KeyError:
        raise CanonError(f"unknown kind {kind!r}") from None
    return canonicalizer(value)


def normalize_pattern(kind: str, pattern: str) -> str:
    """Bring a policy pattern into the same form as a canonical value."""
    if kind == "path":
        return canon_path(pattern)
    if kind == "host":
        text = pattern.lower()
        if text.endswith("."):
            text = text[:-1]
        return text
    if kind == "email":
        text = pattern.lower()
        if "@" in text:
            local, domain = text.rsplit("@", 1)
            if domain.endswith("."):
                domain = domain[:-1]
            text = f"{local}@{domain}"
        return text
    return pattern
