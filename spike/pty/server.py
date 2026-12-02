#!/usr/bin/env python3
"""Spike PTY + WebSocket cho Jig (ADR-1 trong docs/prds/prd-jig-terminal-pty-2026-11-17/adr.md).

Chỉ thư viện chuẩn. Không import vào app, không vào build-app.sh. Chạy trên Mac:
    SPIKE_DIR=/tmp/jigS python3 server.py 8341

- GET /            trang hai terminal (index.html), đặt cookie phiên HttpOnly SameSite=Strict
- GET /ws?...      WebSocket: khung nhị phân là byte của PTY (hai chiều), khung chữ là lệnh JSON
                   {"t":"r","c":cols,"r":rows} đổi cỡ · {"t":"p"} dừng đọc · {"t":"g"} đọc tiếp
  Tham số: m=tmux&w=<cửa sổ>  xem một cửa sổ của phiên tmux `spike` qua một phiên nhóm riêng
           m=raw              zsh trần, không tmux (để so)
           m=long&n=<byte>    tmux new-session với lệnh dài n byte (ttyd 1.7.7 sập ở ~6000)
Chặn: Host phải là 127.0.0.1/localhost:<cổng>, Origin phải trùng trang, cookie phải đúng.
"""
import base64
import hashlib
import http.server
import json
import os
import secrets
import signal
import struct
import sys
import threading
import fcntl
import termios
import urllib.parse
import warnings
from pathlib import Path

HERE = Path(__file__).resolve().parent
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8341
SPIKE_DIR = Path(os.environ.get("SPIKE_DIR", "/tmp/jigS"))
TMUX = os.environ.get("SPIKE_TMUX", "/opt/homebrew/bin/tmux")
SHELL = os.environ.get("SPIKE_SHELL", "/bin/zsh -f").split()  # .203 không có zsh: SPIKE_SHELL="/bin/bash --norc"
SOCK = "spike"  # socket tmux riêng của spike, dưới TMUX_TMPDIR=SPIKE_DIR
TOKEN = secrets.token_urlsafe(24)
WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
STATIC = {"/": ("index.html", "text/html; charset=utf-8"), "/term.js": ("term.js", "text/javascript"),
          "/vendor/xterm.js": ("vendor/xterm.js", "text/javascript"), "/vendor/xterm.css": ("vendor/xterm.css", "text/css"),
          "/vendor/addon-fit.js": ("vendor/addon-fit.js", "text/javascript")}
# Giống CSP của cầu thật, chỉ khác: không có frame-src cho dải ttyd, connect-src 'self' phải phủ cả ws:// (đo trên WKWebView)
CSP = ("default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; img-src data:; font-src data:; "
       "form-action 'none'; base-uri 'none'; frame-ancestors 'none'")
ENV = {**os.environ, "TMUX_TMPDIR": str(SPIKE_DIR), "TERM": "xterm-256color", "LANG": "en_US.UTF-8", "LC_CTYPE": "en_US.UTF-8"}
ENV.pop("TMUX", None)
views = 0
views_lock = threading.Lock()


def tmux_argv(*a: str) -> list[str]:
    return [TMUX, "-u", "-L", SOCK, "-f", "/dev/null", *a]


def long_command(n: int) -> str:
    """Lệnh sh dài đúng n byte: in số byte đệm đếm được rồi vào zsh. Lệnh Jig thật dài vì script_host_tmux, ở đây là đệm."""
    head, tail = "x='", "'; printf 'LONG-OK %s\\n' \"${#x}\"; exec " + " ".join(SHELL)
    return head + "a" * max(0, n - len(head) - len(tail)) + tail


def spawn(argv: list[str], cols: int, rows: int) -> tuple[int, int]:
    """PTY có tty điều khiển (forkpty = setsid + TIOCSCTTY), để TIOCSWINSZ phát SIGWINCH cho tmux client.
    forkpty trong tiến trình nhiều luồng: con exec ngay, không đụng khoá Python nên an toàn; Python 3.12+ chỉ cảnh báo."""
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", DeprecationWarning)
        pid, fd = os.forkpty()
    if pid == 0:
        try:
            os.chdir(SPIKE_DIR)
            os.execve(argv[0], argv, ENV)
        finally:
            os._exit(127)
    set_size(fd, cols, rows)
    return pid, fd


def set_size(fd: int, cols: int, rows: int) -> None:
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", max(2, rows), max(2, cols), 0, 0))


def write_all(fd: int, b: bytes) -> None:
    """os.write vào PTY có thể ghi thiếu khi chuỗi dài (dán 10 KB): ghi tới hết."""
    while b:
        b = b[os.write(fd, b):]


class WS:
    """WebSocket RFC 6455 tối thiểu: server không che, nhận khung che, ghép khung phân mảnh, trả ping."""

    def __init__(self, rfile, wfile):
        self.r, self.w, self.lock = rfile, wfile, threading.Lock()

    def send(self, op: int, data: bytes) -> None:
        n = len(data)
        head = bytes([0x80 | op]) + (bytes([n]) if n < 126 else bytes([126]) + struct.pack(">H", n) if n < 65536 else bytes([127]) + struct.pack(">Q", n))
        with self.lock:
            self.w.write(head + data)
            self.w.flush()

    def recv(self) -> tuple[int, bytes] | None:
        buf, first_op = b"", None
        while True:
            h = self.r.read(2)
            if len(h) < 2:
                return None
            fin, op, masked, n = h[0] & 0x80, h[0] & 0x0F, h[1] & 0x80, h[1] & 0x7F
            if n == 126:
                n = struct.unpack(">H", self.r.read(2))[0]
            elif n == 127:
                n = struct.unpack(">Q", self.r.read(8))[0]
            if not masked or n > 1 << 24:
                return None  # khung từ trình duyệt luôn che; khung quá 16 MB là bất thường
            mask = self.r.read(4)
            data = bytearray(self.r.read(n))
            for i in range(len(data)):
                data[i] ^= mask[i & 3]
            if op == 8:
                return None
            if op == 9:
                self.send(10, bytes(data))
                continue
            if op == 10:
                continue
            if first_op is None:
                first_op = op
            buf += data
            if fin:
                return first_op, buf


class H(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def _host_ok(self) -> bool:
        return self.headers.get("Host", "") in (f"127.0.0.1:{PORT}", f"localhost:{PORT}")

    def _send(self, code: int, body: bytes, kind: str = "text/plain; charset=utf-8", extra: dict | None = None):
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy", CSP)
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if not self._host_ok():
            return self._send(403, b"host")
        u = urllib.parse.urlsplit(self.path)
        if u.path == "/ws":
            return self.ws(urllib.parse.parse_qs(u.query))
        if u.path not in STATIC:
            return self._send(404, b"")
        name, kind = STATIC[u.path]
        extra = {"Set-Cookie": f"jigS={TOKEN}; HttpOnly; SameSite=Strict; Path=/"} if u.path == "/" else None
        self._send(200, (HERE / name).read_bytes(), kind, extra)

    def ws(self, q: dict):
        origin = self.headers.get("Origin", "")
        cookie = dict(x.strip().split("=", 1) for x in self.headers.get("Cookie", "").split(";") if "=" in x)
        if origin not in (f"http://127.0.0.1:{PORT}", f"http://localhost:{PORT}") or not secrets.compare_digest(cookie.get("jigS", ""), TOKEN):
            return self._send(403, b"origin/cookie")
        key = self.headers.get("Sec-WebSocket-Key", "")
        if self.headers.get("Upgrade", "").lower() != "websocket" or not key:
            return self._send(400, b"upgrade")
        mode = q.get("m", ["tmux"])[0]
        cols, rows = int(q.get("c", ["80"])[0]), int(q.get("r", ["24"])[0])
        global views
        with views_lock:
            views += 1
            view = f"view-{views}"
        if mode == "raw":
            argv = SHELL
        elif mode == "long":
            argv = tmux_argv("new-session", "-A", "-s", f"long-{views}", long_command(int(q.get("n", ["10000"])[0])))
        else:
            # Hai client cùng một phiên luôn thấy chung cửa sổ hiện hành. Mỗi khung xem là một phiên nhóm (new-session -t)
            # nên chọn cửa sổ riêng được; phiên nhóm tự tắt khi khung đóng, phiên gốc và cửa sổ còn nguyên.
            w = str(int(q.get("w", ["1"])[0]))
            argv = tmux_argv("new-session", "-t", "spike", "-s", view, ";", "set", "-s", "destroy-unattached", "on", ";",
                             "set", "status", "off", ";", "select-window", "-t", f"{view}:{w}")
        accept = base64.b64encode(hashlib.sha1((key + WS_GUID).encode()).digest()).decode()
        self.send_response(101)
        self.send_header("Upgrade", "websocket")
        self.send_header("Connection", "Upgrade")
        self.send_header("Sec-WebSocket-Accept", accept)
        self.end_headers()
        self.wfile.flush()
        self.close_connection = True
        sock = WS(self.rfile, self.wfile)
        pid, fd = spawn(argv, cols, rows)
        go = threading.Event()
        go.set()

        def pump():  # PTY → WebSocket. sendall chặn khi trình duyệt chậm, PTY đầy thì chương trình tự chờ: áp lực ngược có sẵn
            try:
                while True:
                    if not go.wait(timeout=1):  # đang dừng theo lệnh của trang
                        continue
                    b = os.read(fd, 65536)
                    if not b:
                        break
                    sock.send(2, b)
            except OSError:
                pass
            try:
                sock.send(8, b"")
            except OSError:
                pass

        t = threading.Thread(target=pump, daemon=True)
        t.start()
        try:
            while (m := sock.recv()) is not None:
                op, data = m
                if op == 2:
                    write_all(fd, data)
                elif op == 1:
                    c = json.loads(data)
                    if c.get("t") == "r":
                        set_size(fd, int(c["c"]), int(c["r"]))
                    elif c.get("t") == "p":
                        go.clear()
                    elif c.get("t") == "g":
                        go.set()
                    elif c.get("t") == "i":  # chữ từ trang dạng JSON, cho tiện đo
                        write_all(fd, c["d"].encode())
        except (OSError, ValueError):
            pass
        finally:
            go.set()
            try:
                os.kill(pid, signal.SIGHUP)
            except ProcessLookupError:
                pass
            try:
                os.waitpid(pid, 0)
            except ChildProcessError:
                pass
            os.close(fd)


if __name__ == "__main__":
    SPIKE_DIR.mkdir(mode=0o700, parents=True, exist_ok=True)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), H)
    srv.daemon_threads = True
    print(f"spike pty: http://127.0.0.1:{PORT}/", flush=True)
    srv.serve_forever()
