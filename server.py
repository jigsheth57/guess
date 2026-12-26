#!/usr/bin/env python3
"""Local server for "Guess ?".  Run:  python3 server.py [--port 8080]

  http://localhost:PORT/        -> big-screen display (open on the TV / projector)
  http://<LAN-IP>:PORT/host     -> host controller (phone; the display shows a QR code)

The display page owns the game clock; the host page sends commands through here.

Live updates use Server-Sent Events: GET /api/events?role=display streams host commands and host-presence
to the display; GET /api/events?role=host streams display state snapshots to the host.  Both directions'
uploads (state, commands) are plain POSTs.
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

COND = threading.Condition()    # guards everything below; notify_all() on any change
STATE = {"phase": "lobby"}      # last snapshot pushed by the display
STATE_VER = [0]                 # bumped on every POST /api/state
CMDS = []                       # recent host -> display commands as (seq, data)
SEQ = [0]                       # monotonic command sequence number (also the SSE event id)
HOST_STREAMS = [0]              # open host SSE connections == "host connected"
HOST_URL = ""
HEARTBEAT = 1.0                 # seconds; a write each loop is how dead sockets are noticed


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
        if u.path == "/api/events":
            role = dict(x.split("=", 1) for x in u.query.split("&") if "=" in x).get("role")
            if role in ("display", "host"):
                return self._stream(role)
            return self._json({"error": "role must be display or host"}, 400)
        if u.path == "/api/state":
            with COND:
                return self._json({**STATE, "_age": time.time() - STATE.get("_t", 0)})
        if u.path == "/images/manifest.json" and not (ROOT / "images" / "manifest.json").exists():
            return self._json([])
        return super().do_GET()

    def _event(self, event, data, eid=None):
        msg = (f"id: {eid}\n" if eid is not None else "") + f"event: {event}\ndata: {json.dumps(data)}\n\n"
        self.wfile.write(msg.encode())
        self.wfile.flush()

    def _stream(self, role):
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Connection", "close")
        self.end_headers()
        try:
            self.wfile.write(b"retry: 1000\n\n")
            self.wfile.flush()
            if role == "host":
                self._host_stream()
            else:
                self._display_stream()
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, TimeoutError):
            pass

    def _display_stream(self):
        # Resume after Last-Event-ID so commands sent during a reconnect are not lost;
        # a fresh connection starts at "now" (old commands are never replayed).
        last = self.headers.get("Last-Event-ID", "")
        with COND:
            cursor = int(last) if last.isdigit() else SEQ[0]
        last_host = None
        while True:
            with COND:
                COND.wait_for(lambda: SEQ[0] > cursor or (HOST_STREAMS[0] > 0) != last_host, HEARTBEAT)
                new = [c for c in CMDS if c[0] > cursor]
                host_ok = HOST_STREAMS[0] > 0
            for seq, data in new:      # socket writes happen outside the lock
                self._event("cmd", data, seq)
                cursor = seq
            last_host = host_ok
            self._event("host", {"ok": host_ok})

    def _host_stream(self):
        with COND:
            HOST_STREAMS[0] += 1
            COND.notify_all()
        try:
            seen = -1
            while True:
                with COND:
                    COND.wait_for(lambda: STATE_VER[0] != seen, HEARTBEAT)
                    seen = STATE_VER[0]
                    snap = {**STATE, "_age": time.time() - STATE.get("_t", 0)}
                self._event("state", snap)   # also the heartbeat: _age keeps growing if the display dies
        finally:
            with COND:
                HOST_STREAMS[0] -= 1
                COND.notify_all()

    def do_POST(self):
        u = urlparse(self.path)
        data = self._body()
        if u.path == "/api/state":
            with COND:
                STATE.clear()
                STATE.update(data)
                STATE["_t"] = time.time()
                STATE_VER[0] += 1
                COND.notify_all()
            return self._json({"ok": True})
        if u.path == "/api/cmd":
            with COND:
                SEQ[0] += 1
                CMDS.append((SEQ[0], data))
                del CMDS[:-200]
                COND.notify_all()
            return self._json({"ok": True})
        self._json({"error": "not found"}, 404)


def main():
    global HOST_URL
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8080)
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
