#!/usr/bin/env python3
"""Local server for "Guess ?".  Run:  python3 server.py [--port 8000]

  http://localhost:PORT/        -> big-screen display (open on the TV / projector)
  http://<LAN-IP>:PORT/host     -> host controller (phone; the display shows a QR code)

The display page owns the game clock; the host page sends commands through here.
"""
import argparse
import json
import socket
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "dist"   # built by: cd web && npm run build

LOCK = threading.Lock()
STATE = {"phase": "lobby"}      # last snapshot pushed by the display
COMMANDS = []                   # host -> display command log
HOST_URL = ""
HOST_SEEN = [0.0]     # last time the host phone polled /api/state


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def translate_path(self, path):
        p = urlparse(path).path
        if p in ("/", "/index.html"):
            return str(STATIC / "index.html")
        if p in ("/host", "/host/"):
            return str(STATIC / "host.html")
        if p.startswith("/images/"):
            return str(ROOT / p.lstrip("/"))
        return str(STATIC / p.lstrip("/"))

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _json(self, obj, code=200):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        try:
            return json.loads(self.rfile.read(n) or b"{}")
        except ValueError:
            return {}

    def do_GET(self):
        u = urlparse(self.path)
        if u.path == "/api/info":
            return self._json({"host_url": HOST_URL})
        if u.path == "/api/state":
            with LOCK:
                HOST_SEEN[0] = time.time()
                return self._json({**STATE, "_age": time.time() - STATE.get("_t", 0)})
        if u.path == "/api/cmds":
            since = int(dict(x.split("=") for x in u.query.split("&") if "=" in x).get("since", 0))
            with LOCK:
                age = time.time() - HOST_SEEN[0] if HOST_SEEN[0] else None
                return self._json({"next": len(COMMANDS), "cmds": COMMANDS[since:], "host_age": age})
        if u.path == "/images/manifest.json" and not (ROOT / "images" / "manifest.json").exists():
            return self._json([])
        return super().do_GET()

    def do_POST(self):
        u = urlparse(self.path)
        data = self._body()
        if u.path == "/api/state":
            with LOCK:
                STATE.clear()
                STATE.update(data)
                STATE["_t"] = time.time()
            return self._json({"ok": True})
        if u.path == "/api/cmd":
            with LOCK:
                COMMANDS.append(data)
                if len(COMMANDS) > 5000:
                    del COMMANDS[:2500]  # indexes stay valid only briefly; display re-syncs
            return self._json({"ok": True})
        self._json({"error": "not found"}, 404)


def main():
    global HOST_URL
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--bind", default="0.0.0.0")
    a = ap.parse_args()
    HOST_URL = f"http://{lan_ip()}:{a.port}/host"
    srv = ThreadingHTTPServer((a.bind, a.port), Handler)
    print(f"\n  Display (open on the big screen):  http://localhost:{a.port}/")
    print(f"  Host controller (phone, same Wi-Fi): {HOST_URL}\n")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
