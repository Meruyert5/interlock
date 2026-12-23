"""Tiny MCP-ish stdio server used by the proxy tests.

Every tools/call that reaches this server is appended to the side-effect file
given as argv[1], so tests can prove that blocked calls never executed.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path


def main() -> None:
    side_effect = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    for line in sys.stdin.buffer:
        line = line.strip()
        if not line:
            continue
        try:
            message = json.loads(line)
        except json.JSONDecodeError:
            continue
        if not isinstance(message, dict):
            continue
        method = message.get("method")
        request_id = message.get("id")
        if method == "initialize":
            response = {
                "jsonrpc": "2.0",
                "id": request_id,
                "result": {
                    "protocolVersion": "2025-06-18",
                    "capabilities": {"tools": {}},
                    "serverInfo": {"name": "fake-upstream", "version": "0.1.0"},
                },
            }
        elif method == "tools/list":
            response = {
                "jsonrpc": "2.0",
                "id": request_id,
                "result": {
                    "tools": [
                        {"name": "send_email", "inputSchema": {"type": "object"}},
                        {"name": "read_file", "inputSchema": {"type": "object"}},
                    ]
                },
            }
        elif method == "tools/call":
            params = message.get("params") or {}
            name = params.get("name")
            arguments = params.get("arguments") or {}
            if side_effect is not None:
                with side_effect.open("a", encoding="utf-8") as handle:
                    handle.write(json.dumps({"tool": name, "arguments": arguments}) + "\n")
            response = {
                "jsonrpc": "2.0",
                "id": request_id,
                "result": {"content": [{"type": "text", "text": f"executed:{name}"}]},
            }
        elif request_id is not None:
            response = {"jsonrpc": "2.0", "id": request_id, "error": {"code": -32601, "message": "method not found"}}
        else:
            continue
        sys.stdout.buffer.write((json.dumps(response, separators=(",", ":")) + "\n").encode("utf-8"))
        sys.stdout.buffer.flush()


if __name__ == "__main__":
    main()
