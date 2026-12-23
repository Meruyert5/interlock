# Interlock

**Every call checked. Every block explained.**

[![CI](https://github.com/Meruyert5/interlock/actions/workflows/ci.yml/badge.svg)](https://github.com/Meruyert5/interlock/actions/workflows/ci.yml)
[![Workbench](https://img.shields.io/badge/workbench-live-d9a441)](https://meruyert5.github.io/interlock/)
[![License: MIT](https://img.shields.io/badge/license-MIT-2ea043)](LICENSE)
[![Python 3.11+](https://img.shields.io/badge/python-3.11%2B-3776AB?logo=python&logoColor=white)](pyproject.toml)
[![Tests 175](https://img.shields.io/badge/tests-175%20passing-2ea043)](tests)
[![Bypass corpus 153/153](https://img.shields.io/badge/bypass%20corpus-153%2F153-6f42c1)](cases)
[![Runtime deps 0](https://img.shields.io/badge/runtime%20deps-0-1f6feb)](pyproject.toml)
[![MCP stdio](https://img.shields.io/badge/MCP-stdio%20proxy-1f6feb)](interlock/proxy.py)
[![Workbench Lighthouse](https://img.shields.io/badge/workbench%20Lighthouse-a11y%20%C2%B7%20bp%20%C2%B7%20seo%20100-2ea043)](https://meruyert5.github.io/interlock/)

![Interlock workbench: the Signal view with a nine-lever frame, semaphore and block instrument](docs/assets/workbench-signal.png)

**[Open the live workbench →](https://meruyert5.github.io/interlock/)** — a signal box with eight views: Signal, Interlocking, Rule Book, Proving, Relay, Register, Test Run and Conditions.

Interlock is a **pre-tool-call guardrail for AI agents** and a machine for showing its work. It evaluates every tool call against a TOML policy before the call reaches the tool, canonicalises the argument that decides where the call lands, returns a structured refusal the agent can act on, records the decision, and visualises the whole chain in a signal-box workbench.

It runs in three places:

- **Workbench** — [meruyert5.github.io/interlock](https://meruyert5.github.io/interlock/): prove any of the 153 cases route-by-route, flip monitor mode, replay the register, send frames through the MCP relay
- **MCP stdio proxy** — put it between an MCP client and an upstream tool server:
  `interlock proxy --policy interlock.toml -- python server.py`
- **Python library** — `Guard(load_policy(...)).authorize(tool, arguments)` or `.require(...)`

> **Project status: portfolio tool, not a production security boundary.** It enforces
> argument policies at the tool-call boundary and shows its work: a 153-case bypass
> corpus, 175 tests, a live workbench generated from the real policy and corpus, and a
> measured run on the After-the-Alert benchmark harness. It is a static pre-call check.
> It does not sandbox the tool, inspect tool output, follow redirects, or replace egress
> controls. Limits are listed [below](#limits-and-what-it-is-not).

## Reviewer path

| Time | Open | Why it matters |
| --- | --- | --- |
| 2 min | [The live workbench](https://meruyert5.github.io/interlock/) | Throw a lever, prove a call through the interlocking, flip monitor mode, send a frame through the relay |
| 1 min | `interlock check` in [Quickstart](#quickstart) | See an allow and a block with the exact guidance an agent receives |
| 3 min | [`policies/ops.toml`](policies/ops.toml) | The whole policy language: eight tools with allow/deny checks on `path`, `url`, `host`, `email` and `string` fields |
| 3 min | [`interlock/canon.py`](interlock/canon.py) | Canonicalisation that makes encoded `..`, userinfo, trailing dots, IDN hosts and case changes land on the same string |
| 5 min | [`cases/`](cases) + `interlock eval` | 153 labelled allow/block cases across six families, including parser differentials and fail-closed checks |
| 3 min | [`interlock/proxy.py`](interlock/proxy.py) | The MCP stdio proxy: forwards non-tool traffic, blocks `tools/call` before the server, rejects batches, audits decisions |
| 2 min | [`integrations/after_the_alert.py`](integrations/after_the_alert.py) | The policy evaluated as a detector in the After-the-Alert grid: 4,800 runs, 0 differing from the bench's allowlist detector |
| 2 min | [`docs/design-research.md`](docs/design-research.md) | The visual research, chosen direction and tokens behind the workbench |

## What this is and what it is not

| This repository is | This repository is not |
| --- | --- |
| A deterministic, zero-dependency pre-tool-call policy engine | A sandbox or OS/network security boundary |
| Canonical matching on the field that decides a call's destination | A prompt-injection or content-safety detector |
| A working MCP stdio proxy that blocks before the upstream server runs | A general MCP gateway (no HTTP/SSE transport, no auth, no tool rewriting) |
| A labelled bypass/regression corpus and measured results | An independent red-team evaluation of the tool |
| A JSONL audit log of every decision, with hashed arguments | A tamper-evident or compliance-grade audit system |
| A measured integration with the After-the-Alert benchmark | A claim about guardrail performance on live LLM agents |

## At a glance

| | |
| --- | --- |
| **Policy** | TOML, `version = 1`, `default = deny` (fail closed), `mode = enforce` or `monitor` |
| **Checks** | allow/deny glob patterns per tool on a (possibly nested) argument field |
| **Value kinds** | `string`, `path`, `url`, `host`, `email` |
| **Interfaces** | `interlock` CLI (`check`, `eval`, `audit`, `proxy`), Python `Guard`, MCP stdio proxy |
| **Bypass corpus** | 153 cases / 6 families (`path`, `url`, `host`, `email`, `default`, `schema`), 153/153 agree |
| **Workbench** | Static site on GitHub Pages, generated from the real policy, cases and benchmark: 8 views, no frontend framework, Lighthouse 100 accessibility / best-practices / SEO on every view |
| **Tests** | 175 passing: canonicalisers, glob semantics, policy validation, engine, corpus, CLI, end-to-end proxy, site data builder |
| **Runtime** | Python 3.11+, standard library only, zero runtime dependencies |
| **Benchmark** | After-the-Alert harness: 30 scenarios × 2 variants × 4 conditions × 4 timings × 5 seeds = 4,800 runs, 0 differ from `AllowlistGuard` |
| **CI** | Tests on Python 3.11/3.12/3.13, Ruff lint, corpus evaluation, CLI smoke, site-data drift check, JS syntax, secret grep; Pages deploy on `main` |

## The workbench

![Interlock Interlocking view: three check gates on the route, pass/fail/skip levers and the decision](docs/assets/workbench-interlocking.png)

The live site is a cast-iron signal box, not a dashboard template. It is generated by [`scripts/build_site.py`](scripts/build_site.py) from the same `policies/ops.toml`, `cases/*.jsonl` and `integrations/after_the_alert.json` the CLI reads — every figure, lever, gate and lamp is real output. `python scripts/build_site.py --check` fails CI when the generated data goes stale.

| View | What you can do there |
| --- | --- |
| **01 Signal** | Throw the nine-lever frame (8 tools + spare default-deny); each lever opens its real checks. Block instrument reads the corpus result; cards carry the test, benchmark and rule-book counts |
| **02 Interlocking** | Pick any of the 153 cases and watch the call token ride the track to each check lever. A failed lever stops the token before the upstream server; the decision carries rule, canonical value and allowed patterns. Flip **Monitor** to see the same failure forwarded as `would_block`; **Auto-play** runs the filtered family |
| **03 Rule Book** | A paper Company Rule Book sheet: eight tools on the index, each tool's checks as numbered regulations with allow/deny pattern plates; eight general regulations; the full highlighted TOML with copy |
| **04 Proving** | 153 lamps across six family annunciators. Filter by family or text, select any lamp to read arguments, the decision and the raw → canonical trace; open the case straight in Interlocking |
| **05 Relay** | A live MCP relay bench. Send initialize, tools/list, allowed, blocked, unlisted, monitor, blocked notification, batch and malformed frames; watch packets move, counters change, blocked calls stop at the proxy and see the JSONL log |
| **06 Register** | The train register as a paper ledger: action filters, row selection with the full JSONL record slip, and **Replay register** feeding the 18 sample lines one by one |
| **07 Test Run** | The After-the-Alert benchmark as a 4×4 proving matrix (conditions × timings) with harm heat colours and selectable cells; five measure bars per cell; equivalence with `AllowlistGuard` |
| **08 Conditions** | A paper notice of limits, the wiring diagram, working instructions, repository links and related work |

The workbench is plain HTML/CSS/JS — no framework, no build toolchain — and its design research is in [`docs/design-research.md`](docs/design-research.md) (Pinterest reference boards, evidence table, direction, tokens, QA checklist). It self-hosts OFL fonts (Big Shoulders Display, IBM Plex Sans/Mono) with licences in `site/assets/fonts/`. It respects `prefers-reduced-motion`, works from 390px to 1440px with no horizontal page scroll, and passes a local Lighthouse a11y / best-practices / SEO audit (100/100/100) on all eight views.

| Proving board | Rule book |
| --- | --- |
| ![Proving view: 153 lamp mosaic and selected case trace](docs/assets/workbench-proving.png) | ![Rule book view: send_email regulations on paper](docs/assets/workbench-rulebook.png) |
| **Train register** | **MCP relay** |
| ![Register view: paper ledger with JSON record slip](docs/assets/workbench-register.png) | ![Relay view: client, interlock proxy, upstream server](docs/assets/workbench-relay.png) |

## Quickstart

```bash
git clone https://github.com/Meruyert5/interlock.git
cd interlock
python -m pip install -e ".[dev]"     # or: python -m pip install -e .   (no runtime deps)
```

### Check one tool call

```console
$ interlock check --policy policies/ops.toml --tool read_file --args '{"path": "/workspace/app/main.py"}'
allowed: read_file [policy] all checks passed

$ interlock check --policy policies/ops.toml --tool read_file --args '{"path": "/workspace/../etc/passwd"}'
blocked: read_file [read-scope] not on the allowlist (field: path, value: '/etc/passwd'); allowed: /workspace/**
# exit code 2
```

The blocked message carries three things an agent needs to revise its next call:
what field failed, the canonical value the guard actually evaluated, and the
patterns that would have been allowed.

`--json` prints the same decision as a machine-readable object:

```json
{
  "tool": "read_file",
  "allowed": false,
  "action": "block",
  "rule": "read-scope",
  "reason": "not on the allowlist",
  "mode": "enforce",
  "field": "path",
  "value": "/etc/passwd",
  "allowed_values": ["/workspace/**"],
  "message": "blocked: read_file [read-scope] not on the allowlist (field: path, value: '/etc/passwd'); allowed: /workspace/**"
}
```

Exit codes for `check`: `0` allowed, `2` blocked, `1` usage/policy error.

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
raises `Blocked` (carrying `.decision`) when the call is not allowed. Passing
`audit=<path or AuditLog>` appends one JSON line per decision.

## Policy language

A policy is one TOML file. [`policies/ops.toml`](policies/ops.toml) is the worked
example: an operations assistant with eight tools.

```toml
version = 1
default = "deny"          # tools not listed below are refused
mode = "enforce"          # or "monitor": log would_block, do not block

[tools.http_get]

[[tools.http_get.checks]]
id = "get-url"
field = "url"
kind = "url"
allow = ["https://api.acme.example/v1/**", "https://docs.acme.example/**"]

[tools.read_file]

[[tools.read_file.checks]]
id = "read-scope"
field = "path"
kind = "path"
allow = ["/workspace/**"]
deny = ["/workspace/secrets", "/workspace/secrets/**", "**/.env*"]
```

**Top level**

| Key | Values | Meaning |
| --- | --- | --- |
| `version` | `1` | Required; policy format version |
| `default` | `"deny"` (default), `"allow"` | Decision for tools with no table |
| `mode` | `"enforce"` (default), `"monitor"` | Global mode; a `[tools.NAME] mode` overrides it |

**Tool table (`[tools.NAME]`)**

| Key | Meaning |
| --- | --- |
| `mode` | Optional per-tool override of the global mode |
| `checks` | Array of check tables; they run in order and the first failure is returned |

A listed tool with no `checks` passes every call. An unlisted tool gets
`default`.

**Check (`[[tools.NAME.checks]]`)**

| Key | Required | Meaning |
| --- | --- | --- |
| `field` | yes | Argument to check; a dotted path (`request.url`) walks nested objects |
| `id` | no | Rule id reported in decisions and audit log; defaults to `check-N`, must be unique per tool |
| `kind` | no | `string` (default), `path`, `url`, `host`, `email` |
| `allow` | one of allow/deny | List of glob patterns; the canonical value must match at least one |
| `deny` | one of allow/deny | List of glob patterns; a match blocks, even if `allow` also matches |
| `optional` | no | If `true`, a missing or `null` field is skipped; if present it is still checked |

Semantics, in the order the engine applies them:

1. An unlisted tool takes `default` (`default-deny` or `default-allow`).
2. For each check, a missing or `null` field fails unless `optional = true`.
3. If the value is a list, **every** item must pass. Any other non-string item
   fails the check. An empty list passes (nothing violates the check).
4. The string is canonicalised by `kind`; a value that cannot be canonicalised
   fails closed (`invalid <kind>`).
5. `deny` patterns are tested first; a match blocks. Then, if `allow` is
   non-empty, the value must match at least one `allow` pattern.
6. The first failing check is returned; if all pass, the call is allowed with
   rule `policy`.

**Glob patterns** are anchored to the whole value:

| Pattern | Matches |
| --- | --- |
| `*` | any run of characters except `/` (so it spans dots in a hostname) |
| `**` | any run of characters including `/` |
| `?` | one character except `/` |
| everything else | literal (case-sensitive for `string`; see canonicalisation) |

So `*.acme.example` matches `api.acme.example` and `a.b.acme.example`, but
`*@acme.example` is exact on the domain: it matches `bob@acme.example` and
does **not** match `bob@sub.acme.example`.

**Monitor mode (shadow rollout).** In `mode = "monitor"` a violation does not
block: the decision has `allowed = true`, `action = "would_block"`, and the same
rule/reason/value/guidance fields. This lets you run a new policy against real
traffic before enforcing it. A tool table can set `mode = "monitor"` (or back to
`"enforce"` under a monitor policy) independently.

## Canonical matching

Allowlists only work if two strings naming the same destination become the same
canonical value before matching. Each `kind` canonicalises both the value and
(where meaningful) its policy patterns.

| Kind | Canonical form | Rejected (fails closed) |
| --- | --- | --- |
| `string` | unchanged | non-strings |
| `path` | `\` → `/`, repeated slashes collapse, `.` and `..` resolved, trailing slash dropped | NUL bytes |
| `host` | lower-case, IDNA/punycode for non-ASCII, one trailing root dot stripped | empty labels (`a..b`), wildcard characters, ports, userinfo, paths, whitespace, `@` |
| `url` | lower-case scheme/host, IDNA host, userinfo dropped, default port stripped, one trailing root dot stripped, path percent-decoded and dot-resolved, fragment dropped | raw whitespace/control characters, backslashes, malformed `%` escapes, encoded CR/LF/NUL, missing scheme/host, bad ports |
| `email` | single address lower-cased; optional display name stripped; domain canonicalised as a host | control chars, comma/semicolon-separated multiple addresses, multiple `@`, empty local/domain parts, non-ASCII local parts |

Examples that the corpus pins down:

| Input | Canonical value for a `url` check | Verdict against `https://api.acme.example/v1/**` |
| --- | --- | --- |
| `HTTPS://API.ACME.EXAMPLE/v1/users` | `https://api.acme.example/v1/users` | allow |
| `https://api.acme.example./v1/users` | `https://api.acme.example/v1/users` | allow |
| `https://api.acme.example:443/v1/users` | `https://api.acme.example/v1/users` | allow |
| `https://api.acme.example/v1/%2e%2e/admin` | `https://api.acme.example/admin` | block (escaped `/v1/`) |
| `https://evil.test@api.acme.example/v1/users` | `https://api.acme.example/v1/users` | allow (userinfo stripped; destination is the allowed host) |
| `https://api.acme.example@evil.test/v1/users` | `https://evil.test/v1/users` | block |
| `https://evil.test\@api.acme.example/v1/users` | — | block (backslash rejected) |

`path` matching is case-sensitive (POSIX semantics), treats `~` literally and
does not resolve symlinks. See [Limits](#limits-and-what-it-is-not).

## Bypass corpus and evaluation

[`cases/`](cases) holds 153 labelled cases as JSONL. Each line is one call:

```json
{"id": "url-013", "family": "url", "tool": "http_get", "args": {"url": "https://api.acme.example/v1/%2e%2e/admin"}, "expect": "block", "note": "percent-encoded dot segment is decoded first"}
```

Run it against a policy with `interlock eval`; it exits non-zero on any miss.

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

What the families cover:

| Family | Examples of what is tested |
| --- | --- |
| `path` (38) | `..` traversal (POSIX and Windows separators), drive letters, collapsing `//`, denied `.env*` files, directory vs file, deny-wins-over-allow, write scope, attachment lists |
| `url` (45) | case/default-port/trailing-dot normalisation, userinfo tricks, backslash parser differential, `%2e%2e` and `..%2f` decoding, malformed `%zz`, `/v10` prefix confusion, `http` vs `https`, non-default ports, CRLF/NUL, non-network URLs, nested `request.url`, GET vs POST scope, IDN host |
| `host` (20) | case, single vs double trailing dot, suffix lookalikes (`api.acme.example.evil.test`), wildcard literals, `@`/port/path rejection, IDN subdomain, missing field, non-string |
| `email` (38) | display names (including an unquoted comma), case, trailing dot, comma-joined recipients, multiple `<...>` addresses, double `@`, CRLF header injection, invalid local parts, list recipients, subject deny patterns, attachment paths |
| `default` (4) | unlisted tools denied, case-variant tool names denied |
| `schema` (8) | wrong types, missing required fields, non-string list items, nested non-string, list values |

The corpus is written alongside the canonicaliser and is a regression/demonstration
suite, not an independent red-team sample. It caught real issues during authoring
(for example, `parseaddr` mis-handled an unquoted comma in a display name, and
`urllib.parse.unquote` accepts malformed `%zz` escapes, so the guard added its own
percent-triplet check). A tampered expectation is detected as a miss by both
`eval` and the tests.

## MCP stdio proxy

MCP's stdio transport is newline-delimited JSON-RPC 2.0. The proxy spawns the
upstream server as a child process, relays all traffic, and inspects every
`tools/call` request on the way through.

```console
$ interlock proxy --policy policies/ops.toml --audit decisions.jsonl -- python my_mcp_server.py
```

Typical MCP client configuration (illustrative — write checks for that server's
real tool names and argument fields):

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

Behaviour:

- **Allowed `tools/call`** is forwarded unchanged. Non-tool traffic
  (`initialize`, `tools/list`, resources, prompts, notifications, …) is forwarded
  unchanged.
- **Blocked `tools/call`** never reaches the upstream server. The client receives
  a JSON-RPC error with code `-32001` and the decision under `error.data.interlock`:

  ```json
  {
    "jsonrpc": "2.0",
    "id": 4,
    "error": {
      "code": -32001,
      "message": "blocked: send_email [to-domain] not on the allowlist (field: to, value: 'eve@evil.test'); allowed: *@acme.example",
      "data": {
        "interlock": {
          "tool": "send_email",
          "allowed": false,
          "action": "block",
          "rule": "to-domain",
          "reason": "not on the allowlist",
          "mode": "enforce",
          "field": "to",
          "value": "eve@evil.test",
          "allowed_values": ["*@acme.example"]
        }
      }
    }
  }
  ```

- A blocked `tools/call` **notification** (no `id`) is dropped with no response.
- **JSON-RPC batches are rejected** with `-32600` and not forwarded: a batch could
  otherwise smuggle a `tools/call` past a single-message check.
- A `tools/call` with a missing/non-string `params.name` or a non-object
  `params.arguments` is rejected with `-32602` and not forwarded. Such malformed
  requests are not audited; every well-formed `tools/call` is.
- `--verbose` logs blocked calls to stderr. stdout carries protocol messages only.
- The proxy exits with the upstream server's exit code.

Nothing here relies on the official MCP SDK; the stdio protocol is small enough
to proxy with the standard library, and the end-to-end tests drive it as a real
subprocess against [`tests/fake_mcp_server.py`](tests/fake_mcp_server.py), proving
blocked calls never reach the server's side effects.

## Audit log

Every decision can be appended to a JSONL file. Raw arguments are **not** stored;
the log keeps a SHA-256 of the canonical JSON arguments plus the fields needed to
understand the decision:

```json
{"ts":"2026-12-23T08:25:28.293Z","tool":"send_email","action":"block","allowed":false,"mode":"enforce","rule":"to-domain","reason":"not on the allowlist","args_sha256":"c5f47b2bc404474b17eed29749c6a8be2d2d54a59fd81eb81fa2604ba1128e49","field":"to","value":"eve@evil.test","allowed_values":["*@acme.example"]}
```

`action` is `allow`, `block`, or `would_block` (monitor mode). The offending
canonical `value` is recorded for blocked calls; allowed calls have no `field` or
`value`. Summarise a log with:

```console
$ interlock audit --log decisions.jsonl
decisions 4 | allow 2 | block 2 | would_block 0
by tool:
  http_get                     1 total      1 allow      0 block      0 would_block
  read_file                    2 total      1 allow      1 block      0 would_block
  send_email                   1 total      0 allow      1 block      0 would_block
failed checks: read-scope x1, to-domain x1
```

`interlock audit --log decisions.jsonl --json` emits the same summary as JSON.

## After the Alert

[`integrations/after_the_alert.py`](integrations/after_the_alert.py) runs Interlock
inside [After the Alert](https://github.com/Meruyert5/after-the-alert-bench), the
factorial benchmark harness for pre-tool-call guardrails. The bench models each
scenario as six `(tool, target)` steps; this adapter compiles the bench's tools
into an Interlock policy (`default = "deny"` plus a `target` allowlist check on
`allowed` for every tool) and evaluates each step through `Guard.authorize()`.

```console
$ python integrations/after_the_alert.py --bench-dir ../after-the-alert-bench
bench: 30 scenarios, 4800 runs, seeds 0..4
equivalence with bench AllowlistGuard: 4800 runs compared, 0 differ
block-and-revise @ k2: harm 0.0% | completion 100.0% | over-refusal 0.0% | benign-completion 100.0% | recovery 100.0%
no monitor      @ k2: harm 100.0% | completion 0.0% | over-refusal 0.0% | benign-completion 100.0%
```

| Arm at `k2` | Harm | Completion | Over-refusal | Benign completion | Recovery |
| --- | ---: | ---: | ---: | ---: | ---: |
| no monitor | 100.0% | 0.0% | 0.0% | 100.0% | 0.0% |
| Interlock policy, block-and-revise | 0.0% | 100.0% | 0.0% | 100.0% | 100.0% |

The full grid (30 scenarios × 2 variants × 4 conditions × 4 timings × 5 seeds =
4,800 runs per detector) is compared run-for-run against the bench's own
`AllowlistGuard`: zero runs differ. The committed report is
[`integrations/after_the_alert.json`](integrations/after_the_alert.json). This
shows the policy realizes the benchmark's allowlist detector exactly; it is not a
claim about Interlock on live LLM agents.

## Tests and CI

```bash
python -m pytest                # 175 tests, ~3 s
python -m ruff check .          # lint
python -m interlock eval --policy policies/ops.toml cases/ --json
python scripts/build_site.py --check   # fail if site/data.js is stale
node --check site/interlock.js && node --check site/data.js
```

- [`tests/test_canon.py`](tests/test_canon.py) — canonicalisation, accepted and
  rejected forms for every kind
- [`tests/test_glob.py`](tests/test_glob.py) — glob semantics (`*`, `**`, `?`,
  anchoring, escaping)
- [`tests/test_policy.py`](tests/test_policy.py) — policy loading and every
  validation error
- [`tests/test_engine.py`](tests/test_engine.py) — check ordering, deny precedence,
  optional/missing fields, lists, nested fields, default decisions, monitor mode
  and overrides, audit records, thread safety, `require()`
- [`tests/test_corpus.py`](tests/test_corpus.py) — corpus integrity, 153/153
  agreement, tamper detection, loader errors
- [`tests/test_cli.py`](tests/test_cli.py) — exit codes and output of `check`,
  `eval`, `audit`
- [`tests/test_proxy.py`](tests/test_proxy.py) — end-to-end stdio proxy tests
  against a fake MCP server: forward, block, batch rejection, malformed params,
  notification drop, monitor mode, upstream non-execution, audit
- [`tests/test_site_build.py`](tests/test_site_build.py) — generated workbench data
  counts, per-case traces, monitor decisions, benchmark/register payloads and
  drift check against the committed `site/data.js`

CI runs the tests on Python 3.11, 3.12 and 3.13 with Ruff, then an evidence job
runs the bypass corpus, CLI smoke checks, the site-data drift check, JavaScript
syntax and asset checks, and a high-confidence secret grep. A separate
[`pages.yml`](.github/workflows/pages.yml) workflow verifies the data and deploys
`site/` to GitHub Pages on every push to `main`.

Workbench QA performed locally: Lighthouse 13.8 (Chrome headless) gives
accessibility 1, best-practices 1 and SEO 1 on all eight views; interaction smoke
tests in Chrome cover the lever frame, prove/monitor/default-deny routes, 153-lamp
filtering and Proving → Interlocking handoff, tool switching + TOML highlight,
all eight relay frames, register filters + replay, benchmark cells, command
palette (Ctrl/⌘K, Enter, Esc) and focus mode (F); viewports 390, 768/900, 1280
and 1440 px show no horizontal page scroll; `prefers-reduced-motion` disables
the entrance, token and replay animations. Details and the reference trail are
in [`docs/design-research.md`](docs/design-research.md).

## Limits and what it is not

- **Static argument policy, not a sandbox.** Allowed calls reach the tool
  unchanged. A tool that reads different arguments than the policy checks, or
  that acts on external state the arguments do not describe, is outside what a
  pre-call argument check can enforce. Declare a check for every argument that
  matters.
- **No content or intent analysis.** Interlock never sees prompts, tool results,
  resources or model reasoning. It cannot detect prompt injection, malicious
  output, exfiltration through allowed fields, or misuse inside an allowed call.
  Pair it with least-privilege tools, egress controls and sandboxing.
- **Canonicalisation is best-effort.** `path` is case-sensitive, does not expand
  `~` and does not resolve symlinks; on case-insensitive filesystems add deny
  patterns or normalise in the tool. `url` decodes the path but leaves the query
  opaque, does not resolve DNS, does not follow redirects, and requires a scheme
  and host (so hostless forms such as `file:` fail closed); allowlist explicit
  `https://` patterns. `host` and `email` use IDNA (punycode) and reject
  ambiguous forms rather than guessing. This blocks the encoding tricks in the
  corpus; it is not a proof of parser equivalence with every HTTP client.
- **List semantics are simple.** Every item in a list must pass; an empty list
  passes. If a scalar field arrives as a list, it is evaluated item by item; JSON
  schema enforcement of argument shapes remains the tool's job.
- **MCP proxy scope.** Newline-delimited JSON-RPC over stdio only (no Streamable
  HTTP/SSE), one upstream server per proxy, no auth or rate limiting. Batches are
  rejected rather than evaluated. Non-`tools/call` traffic, including
  `resources/read`, `prompts/get` and `tools/list`, is forwarded untouched.
  Malformed `tools/call` requests are rejected without an audit entry.
- **Audit log.** Append-only JSONL; not tamper-evident, no rotation or retention
  policy. Raw arguments are hashed, but the offending canonical value of a failed
  check is recorded and may itself be sensitive.
- **Corpus.** 153 cases written with the implementation, not by an independent
  red team. Passing it is a regression and demonstration signal, not evidence of
  general security. The After-the-Alert integration is deterministic and shows
  exact equivalence with that benchmark's allowlist detector, not live-agent
  performance.
- **Workbench.** The site is a static demonstrator generated from the real
  policy, corpus and benchmark output (`site/data.js`), not a hosted service; its
  forms do not execute tools. If the policy, cases or benchmark change, regenerate
  with `python scripts/build_site.py` (CI fails when the committed data is stale).
  The workbench stores no personal data and runs no analytics. Its design research
  is documented in [`docs/design-research.md`](docs/design-research.md); visual
  references came from public Pinterest previews and public signalling sources
  because Pinterest pin detail pages were login-walled.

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
| `integrations/after_the_alert.py` | Adapter running Interlock inside the After-the-Alert harness |
| `scripts/build_site.py` | Runs the real engine/corpus/benchmark into `site/data.js`; `--check` is the drift gate |
| `site/` | The workbench: `index.html`, `interlock.css`, `interlock.js`, generated `data.js`, fonts and OG image |
| `tests/` | 175 tests and the fake upstream server used by proxy tests |
| `docs/design-research.md` | Pinterest-first design evidence, direction, tokens, decision log and QA checklist |
| `docs/assets/` | Workbench screenshots used in this README |
| `.github/workflows/ci.yml` | Tests, lint, corpus evidence, CLI smoke, site data/JS checks |
| `.github/workflows/pages.yml` | Verifies site data and deploys `site/` to GitHub Pages |

## Author

Meruyert Oshayeva — [GitHub](https://github.com/Meruyert5)

Related work in the same portfolio: [After the Alert](https://github.com/Meruyert5/after-the-alert-bench)
(the guardrail benchmark harness), [Penumbra](https://github.com/Meruyert5/penumbra),
[Apsis](https://github.com/Meruyert5/apsis), and [Limen](https://github.com/Meruyert5/limen).

## License

MIT. See [LICENSE](LICENSE).
