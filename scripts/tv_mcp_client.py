"""
Persistent stdio JSON-RPC client for the TradingView MCP server.
Spawns the server once, keeps the pipe alive, and exposes call(name, args).
"""
import json, os, subprocess, sys, threading, queue, time

class TVMCP:
    def __init__(self, server_path=r"C:\Users\NAAHE\Desktop\JARVIS\tradingview-mcp-jackson\src\server.js"):
        env = os.environ.copy()
        env["PATH"] = r"C:\Program Files\nodejs;" + env.get("PATH", "")
        self.p = subprocess.Popen(
            ["node", server_path],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            env=env, bufsize=0,
        )
        self._id = 0
        self._q = queue.Queue()
        self._t = threading.Thread(target=self._reader, daemon=True)
        self._t.start()
        # initialize
        self._send({"jsonrpc": "2.0", "id": 1, "method": "initialize",
                    "params": {"protocolVersion": "2024-11-05", "capabilities": {},
                               "clientInfo": {"name": "jarvis-market", "version": "1"}}})
        self._recv_id(1, 8)
        self._send({"jsonrpc": "2.0", "method": "notifications/initialized"})

    def _reader(self):
        for line in iter(self.p.stdout.readline, b""):
            line = line.decode("utf-8", errors="replace").strip()
            if not line: continue
            try:
                self._q.put(json.loads(line))
            except Exception:
                pass

    def _send(self, obj):
        self.p.stdin.write((json.dumps(obj) + "\n").encode())
        self.p.stdin.flush()

    def _recv_id(self, rid, timeout=15):
        deadline = time.time() + timeout
        while time.time() < deadline:
            try:
                msg = self._q.get(timeout=0.5)
            except queue.Empty:
                continue
            if msg.get("id") == rid:
                return msg
        raise TimeoutError(f"no response for id={rid}")

    def call(self, name, args=None, timeout=60):
        self._id += 1
        rid = self._id + 1
        self._send({"jsonrpc": "2.0", "id": rid, "method": "tools/call",
                    "params": {"name": name, "arguments": args or {}}})
        msg = self._recv_id(rid, timeout=timeout)
        if "error" in msg:
            return {"error": msg["error"]}
        result = msg.get("result", {})
        # MCP wraps in {content:[{type:'text', text:'<json string>'}]}
        content = result.get("content", [])
        if content and isinstance(content, list):
            for c in content:
                if c.get("type") == "text":
                    try:
                        return json.loads(c["text"])
                    except Exception:
                        return {"raw": c["text"]}
        return result

    def close(self):
        try:
            self.p.stdin.close()
        except Exception:
            pass
        self.p.terminate()


if __name__ == "__main__":
    tv = TVMCP()
    print("HEALTH:", json.dumps(tv.call("tv_health_check"), indent=2)[:600])
    tv.close()