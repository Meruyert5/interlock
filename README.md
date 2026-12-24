# Interlock

**Every call checked. Every block explained.**

[![CI](https://github.com/Meruyert5/interlock/actions/workflows/ci.yml/badge.svg)](https://github.com/Meruyert5/interlock/actions/workflows/ci.yml)
[![Workbench](https://img.shields.io/badge/workbench-live-d9a441)](https://meruyert5.github.io/interlock/)
[![License: MIT](https://img.shields.io/badge/license-MIT-2ea043)](LICENSE)
[![Python 3.11+](https://img.shields.io/badge/python-3.11%2B-3776AB?logo=python&logoColor=white)](pyproject.toml)
[![Tests 174](https://img.shields.io/badge/tests-174%20passing-2ea043)](tests)
[![Bypass corpus 153/153](https://img.shields.io/badge/bypass%20corpus-153%2F153-6f42c1)](cases)
[![Runtime deps 0](https://img.shields.io/badge/runtime%20deps-0-1f6feb)](pyproject.toml)
[![Lighthouse 100](https://img.shields.io/badge/workbench%20Lighthouse-a11y%20%C2%B7%20bp%20%C2%B7%20seo%20100-2ea043)](https://meruyert5.github.io/interlock/)

![Interlock workbench hero: on a signal-yellow field, the headline "Every call checked. Every block explained." beside a cream plate showing the screenprinted exploded pin stack — ink bible cap, yellow coil spring, steel driver pin, dashed shear line, brass key pin and yellow key](docs/assets/workbench-hero.png)

**[Open the live workbench →](https://meruyert5.github.io/interlock/)**

Interlock is a **pre-tool-call guardrail for AI agents**. Every tool call arrives as a key: Interlock cuts the arguments to one canonical shape, proves them against a TOML policy of pins, and turns only when every pin reaches the shear line. A blocked call stops before the tool runs and comes back with the rule, the canonical value and the patterns that would have passed.

It runs in three places:

- **Workbench** — [meruyert5.github.io/interlock](https://meruyert5.github.io/interlock/): bring one of seven keys to a screenprinted pin-tumbler cutaway and read the verdict
- **MCP stdio proxy** — put it between an MCP client and an upstream tool server:
  `interlock proxy --policy interlock.toml -- python server.py`
- **Python library** — `Guard(load_policy(...)).authorize(tool, arguments)` or `.require(...)`

> **Project status: portfolio tool, not a production security boundary.** It enforces
> argument policies at the tool-call boundary and shows its work: a 153-case bypass
> corpus, 174 tests, a small workbench generated from the real policy and cases. It is a
> static pre-call check. It does not sandbox the tool, inspect tool output, follow
> redirects, or replace egress controls. Limits are listed [below](#limits-and-what-it-is-not).

## Reviewer path

| Time | Open | Why it matters |
| --- | --- | --- |
| 2 min | [The live workbench](https://meruyert5.github.io/interlock/) | Pick a key, watch the pins settle, read the verdict and the engine message |
| 1 min | `interlock check` in [Quickstart](#quickstart) | An allow and a block with the exact guidance an agent receives |
| 3 min | [`policies/ops.toml`](policies/ops.toml) | The policy: eight tools, eleven checks on `path`, `url`, `host`, `email` and `string` fields |
| 3 min | [`interlock/canon.py`](interlock/canon.py) | Canonicalisation: encoded `..`, userinfo, trailing dots, IDN hosts, display names |
| 5 min | [`cases/`](cases) + `interlock eval` | 153 labelled allow/block cases across six families |
| 3 min | [`interlock/proxy.py`](interlock/proxy.py) | The MCP stdio proxy: forwards non-tool traffic, blocks `tools/call` before the server, rejects batches |
| 2 min | [`docs/design-research.md`](docs/design-research.md) | The 42-skill review, the visual direction, tokens and QA behind the workbench |

## What this is and what it is not

| This repository is | This repository is not |
| --- | --- |
| A deterministic, zero-dependency pre-tool-call policy engine | A sandbox or OS/network security boundary |
| Canonical matching on the field that decides a call's destination | A prompt-injection or content-safety detector |
| A working MCP stdio proxy that blocks before the upstream server runs | A general MCP gateway (no HTTP/SSE, auth or tool rewriting) |
| A labelled bypass corpus with a measured result | An independent red-team evaluation of the tool |
| A JSONL audit log of every decision, with hashed arguments | A tamper-evident or compliance-grade audit system |
| A signal-yellow screenprint workbench generated from the real policy | A dashboard, product UI or hosted service |

## At a glance

| | |
| --- | --- |
| **Policy** | TOML, `version = 1`, `default = deny` (fail closed), `mode = enforce` or `monitor` |
| **Checks** | allow/deny glob patterns per tool on a (possibly nested) argument field |
| **Value kinds** | `string`, `path`, `url`, `host`, `email` |
| **Interfaces** | `interlock` CLI (`check`, `eval`, `audit`, `proxy`), Python `Guard`, MCP stdio proxy |
| **Bypass corpus** | 153 cases / 6 families (`path`, `url`, `host`, `email`, `default`, `schema`), 153/153 agree |
| **Workbench** | One static page, no framework: poster hero, screenprint pin-tumbler sheet, pinning chart, bench terminal |
| **Tests** | 174 passing: canonicalisers, globs, policy validation, engine, corpus, CLI, end-to-end proxy, site data |
| **Runtime** | Python 3.11+, standard library only, zero runtime dependencies |

## The workbench

![Interlock cylinder view: K-05 send_email blocked — the screenprinted pin-tumbler cutaway shows subject-filter binding in red while the third stack stays dashed; the readout lists the verdict, message, facts and pin stack](docs/assets/workbench-cylinder.png)

The workbench is one bright page with one idea carried top to bottom: a warm signal-yellow print manual for an open mechanism. A tool call is a key; the policy is the lock. Every part is drawn in one screenprint language — ink outlines, halftone dots, hard offset shadows, registration crosses and cream sheets on a soft yellow field — set in Alfa Slab One, Archivo and Fragment Mono, with brick red, cobalt and green used as spot accents.

- **The cover** — a claim-led poster hero: *Every call checked. Every block explained.* in ink and brick red beside **Fig. 01**, a cream plate carrying the exploded pin stack: an ink bible cap with yellow bolts, a coiled yellow spring, a steel driver pin, the dashed shear line, a brass key pin and the yellow key over a yellow halftone disc, with ringed leaders. On load the key slides in and the parts drop into place; an ink facts rail below counts up to `153/153`, `8`, `11`, `0` when it scrolls into view.
- **The cylinder** — a full-width cream sheet (**Fig. 02**): seven blank cream keys sit on a yellow rack (`K-01` to `K-07`). Pick one and the ink-on-yellow cutaway slides the key in, then turns it (allowed, shear line green, bolt out) or jams it (blocked, key and binding pin jolt, stack red); optional or unreached checks stay cobalt dashed, and an unlisted tool shows an empty housing ("no pin stack"). The readout beneath the sheet is the engine's own: **Allowed** or **Blocked**, the message an agent receives, the rule, the cut (`%2e%2e` → `/admin`), the allowed patterns and the pin stack in order.
- **The rule book** — on cream stock: three moves with coloured verbs (Cut red, Read cobalt, Turn green) and the canonical `%2e%2e` cut highlighted in an ink chip, beside a ruled pinning chart generated from all eight tools and eleven checks with a bold pin-stack glyph per tool and the actual `[tools.read_file]` policy block.
- **The bench** — an ink band with a cream terminal card (yellow offset shadow, tokens on `$` prompts), *What it is not*, the test line, and links back to this repository.

Every figure and verdict comes from `scripts/build_site.py` running the real engine over `policies/ops.toml` and `cases/` into `site/data.js`; CI runs `python scripts/build_site.py --check` and fails if the committed data is stale. Screenshots: [`docs/assets/`](docs/assets).

## Quickstart

```bash
git clone https://github.com/Meruyert5/interlock.git
cd interlock
python -m pip install -e ".[dev]"     # or: python -m pip install -e .   (no runtime deps)
```

### Check one call

```console
$ interlock check --policy policies/ops.toml --tool read_file --args '{"path": "/workspace/app/main.py"}'
allowed: read_file [policy] all checks passed

$ interlock check --policy policies/ops.toml --tool read_file --args '{"path": "/workspace/../etc/passwd"}'
blocked: read_file [read-scope] not on the allowlist (field: path, value: '/etc/passwd'); allowed: /workspace/**
# exit code 2
```

Exit codes for `check`: `0` allowed, `2` blocked, `1` usage/policy error. `--json`
prints the decision as an object with `tool`, `allowed`, `action`, `rule`, `reason`,
`mode`, `field`, `value`, `allowed_values` and `message`.

### Use it from Python

```python
from interlock import Blocked, Guard, load_policy

guard = Guard(load_policy("policies/ops.toml"), audit="decisions.jsonl")

decision = guard.authorize("send_email", {"to": "bob@acme.example", "subject": "Weekly report"})
if not decision.allowed:
    print(decision.message())  # guidance for the agent

try:
    guard.require("read_file", {"path": "/etc/passwd"})
except Blocked as exc:
    print(exc.decision.rule)  # "read-scope"
```

`authorize()` never raises for a policy block; it returns a `Decision`. `require()`
raises `Blocked` (carrying `.decision`). Passing `audit=<path or AuditLog>` appends
one JSON line per decision.

## Policy language

A policy is one TOML file. [`policies/ops.toml`](policies/ops.toml) is the worked
example: an operations assistant with eight tools.

```toml
version = 1
default = "deny"          # tools not listed below are refused
mode = "enforce"          # or "monitor": log would_block, do not block

[tools.read_file]

[[tools.read_file.checks]]
id = "read-scope"
field = "path"
kind = "path"
allow = ["/workspace/**"]
deny = ["/workspace/secrets", "/workspace/secrets/**", "**/.env*"]

[tools.send_email]

[[tools.send_email.checks]]
id = "to-domain"
field = "to"
kind = "email"
allow = ["*@acme.example"]

[[tools.send_email.checks]]
id = "subject-filter"
field = "subject"
kind = "string"
deny = ["*password*", "*Password*", "*PASSWORD*"]

[[tools.send_email.checks]]
id = "attachments-scope"
field = "attachments"
kind = "path"
allow = ["/workspace/**"]
deny = ["/workspace/secrets", "/workspace/secrets/**", "**/.env*"]
optional = true
```

**Top level**

| Key | Values | Meaning |
| --- | --- | --- |
| `version` | `1` | Required; policy format version |
| `default` | `"deny"` (default), `"allow"` | Decision for tools with no table |
| `mode` | `"enforce"` (default), `"monitor"` | Global mode; a `[tools.NAME] mode` overrides it |

**Tool table and check**

| Key | Where | Meaning |
| --- | --- | --- |
| `mode` | tool table | Optional per-tool override of the global mode |
| `checks` | tool table | Array of checks run in order; the first failure decides the call |
| `field` | check (required) | Argument to check; a dotted path (`request.url`) walks nested objects |
| `id` | check | Rule id reported in decisions and audit log; defaults to `check-N` |
| `kind` | check | `string` (default), `path`, `url`, `host`, `email` |
| `allow` / `deny` | check (one required) | Lists of glob patterns; deny is tested before allow |
| `optional` | check | If `true`, a missing or `null` field is skipped; a present field is still checked |

Semantics, in order:

1. An unlisted tool takes `default` (`default-deny` or `default-allow`). A listed tool with no `checks` passes every call.
2. A missing or `null` field fails unless `optional = true`.
3. A list value must pass **every** item; any non-string item fails; an empty list passes.
4. The value is canonicalised by `kind`; anything that cannot be canonicalised fails closed.
5. `deny` patterns are tested first; a match blocks. Then, if `allow` is non-empty, the value must match at least one pattern.
6. Glob patterns are anchored: `*` stops at `/`, `**` crosses it, `?` is one non-`/` character; everything else is literal and `string` matching is case-sensitive.
7. In `monitor` mode a violation returns `allowed = true`, `action = "would_block"` with the same rule, reason, value and guidance.

## Canonical matching

Allowlists only work if two strings naming the same destination become one canonical value before matching.

| Kind | Canonical form | Rejected (fails closed) |
| --- | --- | --- |
| `string` | unchanged | non-strings |
| `path` | `\` → `/`, repeated slashes collapse, `.` / `..` resolved, trailing slash dropped | NUL bytes |
| `host` | lower-case, IDNA/punycode for non-ASCII, one trailing root dot stripped | empty labels, wildcard characters, ports, userinfo, paths, whitespace, `@` |
| `url` | lower-case scheme/host, IDNA host, userinfo dropped, default port stripped, path percent-decoded and dot-resolved, fragment dropped | whitespace/control characters, backslashes, malformed `%` escapes, encoded NUL/CR/LF, missing scheme/host, bad ports |
| `email` | single address lower-cased; optional display name stripped; domain canonicalised as a host | control chars, comma/semicolon-separated multiple addresses, multiple `@`, empty local/domain, non-ASCII local parts |

Examples: `https://api.acme.example/v1/%2e%2e/admin` cuts to `https://api.acme.example/admin`; `HTTPS://API.ACME.EXAMPLE./v1/users` cuts to `https://api.acme.example/v1/users`; `Bob <bob@acme.example>` cuts to `bob@acme.example`. `path` matching is case-sensitive, treats `~` literally and does not resolve symlinks.

## Bypass corpus

[`cases/`](cases) holds 153 labelled cases as JSONL. Each line is one call; `interlock eval` exits non-zero on any miss.

```console
$ interlock eval --policy policies/ops.toml cases/
cases 153 | agree 153 | miss 0 | expect allow 47 | expect block 106

family              total  allow  block  agree   miss
default                 4      0      4      4      0
email                  38     11     27     38      0
host                   20      7     13     20      0
path                   38     12     26     38      0
schema                  8      1      7      8      0
url                    45     16     29     45      0
```

The corpus is written alongside the canonicaliser: parser differentials (userinfo, backslashes, encoded traversal, CRLF, wildcard literals, suffix lookalikes), deny-over-allow precedence, optional skips and default-deny. It is a regression and demonstration suite, not an independent red-team sample — a tampered expectation is detected as a miss by both `eval` and the tests.

## MCP stdio proxy

MCP's stdio transport is newline-delimited JSON-RPC 2.0. The proxy spawns the upstream server as a child process, relays all traffic, and inspects every `tools/call` request.

```console
$ interlock proxy --policy policies/ops.toml --audit decisions.jsonl -- python my_mcp_server.py
```

Typical client configuration (illustrative — write checks for that server's real tools and argument fields):

```json
{
  "mcpServers": {
    "filesystem-guarded": {
      "command": "interlock",
      "args": [
        "proxy",
        "--policy", "/abs/path/interlock.toml",
        "--audit", "/abs/path/decisions.jsonl",
        "--",
        "npx", "-y", "@modelcontextprotocol/server-filesystem", "/workspace"
      ]
    }
  }
}
```

- Non-tool traffic (`initialize`, `tools/list`, resources, prompts, notifications) is forwarded unchanged.
- An allowed `tools/call` is forwarded unchanged. A blocked `tools/call` never reaches the server; the client gets JSON-RPC error `-32001` with the decision at `error.data.interlock`.
- A blocked notification (no `id`) is dropped with no response. A batch is rejected with `-32600` and not forwarded. A missing/non-string `params.name` or non-object `params.arguments` returns `-32602`. Malformed requests are not audited; well-formed `tools/call` requests are.
- `--verbose` logs blocked calls to stderr; stdout carries protocol messages only. The proxy exits with the upstream server's exit code.

## Audit log

Every decision can be appended to a JSONL file. Raw arguments are **not** stored: the log keeps a SHA-256 of the canonical JSON arguments plus the fields needed to understand the decision.

```json
{"ts":"2026-12-23T08:25:28.293Z","tool":"send_email","action":"block","allowed":false,"mode":"enforce","rule":"to-domain","reason":"not on the allowlist","args_sha256":"c5f47b2bc404474b17eed29749c6a8be2d2d54a59fd81eb81fa2604ba1128e49","field":"to","value":"eve@evil.test","allowed_values":["*@acme.example"]}
```

`action` is `allow`, `block`, or `would_block` (monitor mode). Summarise a log with:

```console
$ interlock audit --log decisions.jsonl
decisions 4 | allow 2 | block 2 | would_block 0
by tool:
  http_get                     1 total      1 allow      0 block      0 would_block
  read_file                    2 total      1 allow      1 block      0 would_block
  send_email                   1 total      0 allow      1 block      0 would_block
failed checks: read-scope x1, to-domain x1
```

## Tests and CI

```bash
python -m pytest                      # 174 tests, ~2 s
python -m ruff check .                # lint
python -m interlock eval --policy policies/ops.toml cases/ --json
python scripts/build_site.py --check  # fail if site/data.js is stale
node --check site/interlock.js && node --check site/data.js
```

- [`tests/test_canon.py`](tests/test_canon.py), [`tests/test_glob.py`](tests/test_glob.py) — canonicalisation and glob semantics
- [`tests/test_policy.py`](tests/test_policy.py) — policy loading and validation errors
- [`tests/test_engine.py`](tests/test_engine.py) — check order, deny precedence, optional/missing fields, lists, nested fields, defaults, monitor mode, audit, `require()`
- [`tests/test_corpus.py`](tests/test_corpus.py) — corpus integrity, 153/153 agreement, tamper detection, loader errors
- [`tests/test_cli.py`](tests/test_cli.py) — exit codes and output of `check`, `eval`, `audit`
- [`tests/test_proxy.py`](tests/test_proxy.py) — end-to-end stdio proxy tests against a fake MCP server
- [`tests/test_site_build.py`](tests/test_site_build.py) — generated workbench data, per-key traces, and drift check against committed `site/data.js`

CI runs the tests on Python 3.11, 3.12 and 3.13 with Ruff, then an evidence job runs the bypass corpus, CLI smoke checks, the site-data drift check, JavaScript syntax and asset checks, and a high-confidence secret grep. [`pages.yml`](.github/workflows/pages.yml) verifies the data and deploys `site/` to GitHub Pages on every push to `main`.

Workbench QA (2026-12-23): Lighthouse 13.8 gives accessibility 1, best-practices 1 and SEO 1; taste-skill's browser check (`look.mjs`) looks at 1440 / 390 / 1024 / 768 / 320 px and 32 px reflow with no layout findings (only the deliberate four-line poster headline and the fewer-than-eight-sections depth note remain); all seven keys were clicked in Chrome and checked against `Guard.authorize()`; widths 390 / 768 / 1024 / 1440 px have no horizontal page scroll; `prefers-reduced-motion` keeps the final state. Details in [`docs/design-research.md`](docs/design-research.md).

## Limits and what it is not

- **Static argument policy, not a sandbox.** Allowed calls reach the tool unchanged. A tool that reads arguments differently than the policy checks, or acts on external state the arguments do not describe, is outside a pre-call check. Declare a check for every argument that matters.
- **No content or intent analysis.** Interlock never sees prompts, tool results, resources or model reasoning. It cannot detect prompt injection, malicious output, exfiltration through allowed fields, or misuse inside an allowed call. Pair it with least-privilege tools, egress controls and sandboxing.
- **Canonicalisation is best-effort.** `path` is case-sensitive, does not expand `~` and does not resolve symlinks; on case-insensitive filesystems add deny patterns or normalise in the tool. `url` leaves the query opaque, does not resolve DNS, does not follow redirects, and requires a scheme and host. `host` and `email` use IDNA and reject ambiguous forms rather than guessing.
- **List semantics are simple.** Every item in a list must pass; an empty list passes; schema enforcement of argument shapes remains the tool's job.
- **MCP proxy scope.** Newline-delimited JSON-RPC over stdio only (no Streamable HTTP/SSE), one upstream server per proxy, no auth or rate limiting. Batches are rejected, not evaluated. Non-`tools/call` traffic, including `resources/read`, `prompts/get` and `tools/list`, is forwarded untouched.
- **Audit log.** Append-only JSONL; not tamper-evident, no rotation or retention policy. Raw arguments are hashed, but the offending canonical value of a failed check is recorded and may itself be sensitive.
- **Corpus.** 153 cases written with the implementation, not by an independent red team. Passing them is a regression signal, not evidence of general security.
- **Workbench.** A static demonstrator generated from the real policy and corpus (`site/data.js`), not a hosted service; its forms do not execute tools. If the policy or cases change, run `python scripts/build_site.py` (CI fails when the committed data is stale). No analytics, no personal data. The page was directed with the `taste-skill` design skill (art direction, craft rules, local browser check) and `design-motion-principles`; the research, tokens and decision log are in [`docs/design-research.md`](docs/design-research.md).

## Repository map

| Path | Purpose |
| --- | --- |
| `interlock/model.py` | Immutable `Decision` with human-readable message and JSON form |
| `interlock/policy.py` | TOML policy loading, validation, pattern normalisation |
| `interlock/canon.py` | Canonicalisation for `string`, `path`, `url`, `host`, `email` |
| `interlock/globmatch.py` | Anchored glob matcher (`*`, `**`, `?`) |
| `interlock/engine.py` | `Guard`: evaluation, monitor mode, audit hook, `Blocked` |
| `interlock/audit.py` | JSONL `AuditLog`, log reader and summariser |
| `interlock/corpus.py` | Case loader, evaluator and summary |
| `interlock/proxy.py` | MCP stdio proxy |
| `interlock/cli.py` | `interlock check | eval | audit | proxy` |
| `policies/ops.toml` | Demo operations-assistant policy (8 tools) |
| `cases/*.jsonl` | 153 labelled bypass/regression cases |
| `scripts/build_site.py` | Runs the real engine over policy/cases into `site/data.js`; `--check` is the drift gate |
| `site/` | The workbench: `index.html`, `interlock.css`, `interlock.js`, generated `data.js`, fonts, OG image |
| `tests/` | 174 tests and the fake upstream server used by proxy tests |
| `docs/design-research.md` | 42-skill review, Interlock Works direction, tokens, decision log, QA record |
| `docs/assets/` | Workbench screenshots used in this README |
| `.github/workflows/ci.yml` | Tests, lint, corpus evidence, CLI smoke, site data/JS checks |
| `.github/workflows/pages.yml` | Verifies site data and deploys `site/` to GitHub Pages |

## Author

Meruyert Oshayeva — [GitHub](https://github.com/Meruyert5)

## License

MIT. See [LICENSE](LICENSE).
