"""MCP stdio proxy: sit between an MCP client and an upstream tool server.

The proxy speaks newline-delimited JSON-RPC 2.0 on stdin/stdout (the MCP stdio
transport) and spawns the upstream server as a child process. Every
``tools/call`` request is evaluated by the guard before it can reach the
upstream server:

* allowed calls are forwarded unchanged
* blocked calls never reach the server; the client gets a JSON-RPC error
  carrying the decision (rule, reason, allowed patterns) under
  ``error.data.interlock`` so the agent can revise its next attempt
* non-tool traffic (initialize, tools/list, resources, notifications, ...)
  is forwarded unchanged
* JSON-RPC batches are rejected: a batch could otherwise smuggle a
  ``tools/call`` past the single-message check

Nothing is written to stdout except protocol messages. Diagnostics go to
``log`` (stderr from the CLI).
"""

from __future__ import annotations

import json
import subprocess
import sys
import threading
from collections.abc import Sequence
from typing import Any, BinaryIO, TextIO

from .engine import Guard
from .model import Decision

BLOCKED_ERROR = -32001
INVALID_REQUEST = -32600
INVALID_PARAMS = -32602
METHOD_NOT_ALLOWED = -32601


def blocked_response(request_id: Any, decision: Decision) -> dict[str, Any]:
    return {
        "jsonrpc": "2.0",
        "id": request_id,
        "error": {
            "code": BLOCKED_ERROR,
            "message": decision.message(),
            "data": {"interlock": decision.to_dict()},
        },
    }


def _error(request_id: Any, code: int, message: str) -> dict[str, Any]:
    return {"jsonrpc": "2.0", "id": request_id, "error": {"code": code, "message": message}}


def run_proxy(
    guard: Guard,
    command: Sequence[str],
    *,
    stdin: BinaryIO | None = None,
    stdout: BinaryIO | None = None,
    log: TextIO | None = None,
) -> int:
    """Run the proxy until the upstream server exits; return its exit code."""
    if not command:
        raise ValueError("an upstream command is required")
    client_in = stdin if stdin is not None else sys.stdin.buffer
    client_out = stdout if stdout is not None else sys.stdout.buffer

    proc = subprocess.Popen(list(command), stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    assert proc.stdin is not None and proc.stdout is not None
    write_lock = threading.Lock()

    def log_line(text: str) -> None:
        if log is not None:
            try:
                log.write(f"interlock: {text}\n")
                log.flush()
            except (OSError, ValueError):
                pass

    def send_client(message: dict[str, Any]) -> None:
        data = (json.dumps(message, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")
        with write_lock:
            try:
                client_out.write(data)
                client_out.flush()
            except (BrokenPipeError, OSError, ValueError):
                pass

    def forward(raw: bytes) -> None:
        try:
            proc.stdin.write(raw if raw.endswith(b"\n") else raw + b"\n")
            proc.stdin.flush()
        except (BrokenPipeError, OSError, ValueError):
            pass

    def client_to_server() -> None:
        try:
            for raw in iter(client_in.readline, b""):
                line = raw.strip()
                if not line:
                    continue
                try:
                    message = json.loads(line)
                except (json.JSONDecodeError, UnicodeDecodeError):
                    message = None  # let the upstream server answer malformed input
                if isinstance(message, list):
                    send_client(_error(None, INVALID_REQUEST, "Interlock: JSON-RPC batch requests are not supported"))
                    continue
                if isinstance(message, dict) and message.get("method") == "tools/call":
                    request_id = message.get("id")
                    params = message.get("params")
                    tool = params.get("name") if isinstance(params, dict) else None
                    arguments = params.get("arguments") if isinstance(params, dict) else None
                    if not isinstance(tool, str) or not tool:
                        if "id" in message:
                            send_client(
                                _error(
                                    request_id, INVALID_PARAMS, "Interlock: tools/call requires a string params.name"
                                )
                            )
                        continue
                    if arguments is not None and not isinstance(arguments, dict):
                        if "id" in message:
                            send_client(
                                _error(
                                    request_id,
                                    INVALID_PARAMS,
                                    "Interlock: tools/call params.arguments must be an object",
                                )
                            )
                        continue
                    decision = guard.authorize(tool, arguments or {})
                    if not decision.allowed:
                        log_line(decision.message())
                        if "id" in message:
                            send_client(blocked_response(request_id, decision))
                        continue
                    if decision.action == "would_block":
                        log_line(decision.message())
                forward(raw)
        except (OSError, ValueError):
            pass
        finally:
            try:
                proc.stdin.close()
            except (OSError, ValueError):
                pass

    def server_to_client() -> None:
        try:
            for raw in iter(proc.stdout.readline, b""):
                with write_lock:
                    try:
                        client_out.write(raw if raw.endswith(b"\n") else raw + b"\n")
                        client_out.flush()
                    except (BrokenPipeError, OSError, ValueError):
                        break
        except (OSError, ValueError):
            pass

    t_client = threading.Thread(target=client_to_server, name="interlock-client", daemon=True)
    t_server = threading.Thread(target=server_to_client, name="interlock-server", daemon=True)
    t_client.start()
    t_server.start()
    try:
        returncode = proc.wait()
    except KeyboardInterrupt:
        proc.terminate()
        try:
            returncode = proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
            returncode = proc.wait()
    t_server.join(timeout=2.0)
    return returncode
