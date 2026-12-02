#!/usr/bin/env python3
"""Đo spike không cần trình duyệt: client WebSocket viết tay đóng vai trang, nói với server.py.
Không vẽ gì nên số ở đây là phần của server + PTY + tmux, chưa gồm xterm.js (phần đó đo bằng run.cjs trên Mac).

    SPIKE_DIR=/tmp/jigS python3 khach.py 8341 [tmux]
Cần server.py đang chạy ở cổng đó, phiên tmux `spike` có cửa sổ 0 in WIN-A, cửa sổ 1 in WIN-B (chay.sh hoặc khach_chay.sh dựng),
và tệp $SPIKE_DIR/5mb.txt. In một JSON kết quả.
"""
import base64
import json
import os
import re
import socket
import statistics
import struct
import subprocess
import sys
import threading
import time

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8341
TMUX = sys.argv[2] if len(sys.argv) > 2 else "tmux"
DIR = os.environ.get("SPIKE_DIR", "/tmp/jigS")
ORIGIN = f"http://127.0.0.1:{PORT}"


def http_get(path: str, host: str | None = None) -> tuple[str, dict, bytes]:
    s = socket.create_connection(("127.0.0.1", PORT), 5)
    r = s.makefile("rb")
    s.sendall(f"GET {path} HTTP/1.1\r\nHost: {host or f'127.0.0.1:{PORT}'}\r\nConnection: close\r\n\r\n".encode())
    status = r.readline().decode().strip()
    h = {}
    while (line := r.readline()) not in (b"\r\n", b""):
        k, v = line.decode().split(":", 1)
        h[k.strip().lower()] = v.strip()
    body = r.read(int(h.get("content-length", "0")))
    s.close()
    return status, h, body


class Ws:
    def __init__(self, query: str, cookie: str, origin: str = ORIGIN, host: str | None = None):
        self.s = socket.create_connection(("127.0.0.1", PORT), 5)
        self.r = self.s.makefile("rb")
        key = base64.b64encode(os.urandom(16)).decode()
        self.s.sendall((f"GET /ws?{query} HTTP/1.1\r\nHost: {host or f'127.0.0.1:{PORT}'}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                        f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\nOrigin: {origin}\r\nCookie: {cookie}\r\n\r\n").encode())
        self.status = self.r.readline().decode().strip()
        while self.r.readline() not in (b"\r\n", b""):
            pass
        self.buf = bytearray()
        self.rx = 0
        self.closed = False
        self.cv = threading.Condition()
        if " 101 " in self.status + " ":
            threading.Thread(target=self._read, daemon=True).start()

    def _read(self):
        try:
            while True:
                h = self.r.read(2)
                if len(h) < 2:
                    break
                n = h[1] & 0x7F
                if n == 126:
                    n = struct.unpack(">H", self.r.read(2))[0]
                elif n == 127:
                    n = struct.unpack(">Q", self.r.read(8))[0]
                d = self.r.read(n)
                if h[0] & 0x0F == 8:
                    break
                with self.cv:
                    self.buf += d
                    self.rx += len(d)
                    if len(self.buf) > 1 << 20:
                        del self.buf[: len(self.buf) - (1 << 19)]  # chỉ giữ đuôi để tìm dấu
                    self.cv.notify_all()
        except OSError:
            pass
        with self.cv:
            self.closed = True
            self.cv.notify_all()

    def send(self, op: int, data: bytes):
        m = os.urandom(4)
        n = len(data)
        head = bytes([0x80 | op]) + (bytes([0x80 | n]) if n < 126 else bytes([0x80 | 126]) + struct.pack(">H", n) if n < 65536 else bytes([0x80 | 127]) + struct.pack(">Q", n))
        self.s.sendall(head + m + bytes(b ^ m[i & 3] for i, b in enumerate(data)))

    def type(self, text: str):
        self.send(2, text.encode())

    def ctl(self, o: dict):
        self.send(1, json.dumps(o).encode())

    def wait(self, pattern: bytes, timeout: float = 10.0, start: int = 0) -> re.Match | None:
        end = time.monotonic() + timeout
        rx = re.compile(pattern)
        with self.cv:
            while True:
                m = rx.search(bytes(self.buf), start)
                if m or self.closed:
                    return m
                left = end - time.monotonic()
                if left <= 0:
                    return None
                self.cv.wait(left)

    def clear(self):
        with self.cv:
            self.buf.clear()

    def close(self):
        try:
            self.send(8, b"")
        except OSError:
            pass
        self.s.close()


def stats(a: list[float]) -> dict:
    s = sorted(a)
    return {"n": len(s), "p50": round(statistics.median(s), 2), "p95": round(s[int(0.95 * (len(s) - 1))], 2), "max": round(s[-1], 2)}


def echo(w: Ws, n: int = 200) -> dict:
    """Phím → byte vọng về (ms). Mỗi mẫu một chữ khác nhau để không nhầm với vọng cũ."""
    out = []
    time.sleep(0.3)
    for i in range(n):
        ch = "abcdefghijklmnopqrstuvwxyz"[i % 26]
        w.clear()
        t0 = time.perf_counter()
        w.type(ch)
        if w.wait(re.escape(ch.encode()), 2) is None:
            continue
        out.append((time.perf_counter() - t0) * 1000)
        w.type("\x7f")
        time.sleep(0.01)
    return stats(out)


def cat(w: Ws, cmd: str) -> dict:
    time.sleep(0.3)
    w.clear()
    rx0 = w.rx
    tag = os.urandom(3).hex()
    t0 = time.perf_counter()
    w.type(f"{cmd}; echo DO''NE{tag}\r")
    m = w.wait(f"DONE{tag}".encode(), 120)
    return {"ms": round((time.perf_counter() - t0) * 1000) if m else -1, "ws_bytes": w.rx - rx0}


def main():
    r = {}
    status, h, _ = http_get("/")
    cookie = h["set-cookie"].split(";")[0]
    r["page"] = {"status": status, "csp_connect_self": "connect-src 'self'" in h.get("content-security-policy", ""), "cookie_httponly": "HttpOnly" in h["set-cookie"]}
    # 1. Chặn: Host lạ (DNS rebinding), Origin lạ, Origin null (khung sandbox), cookie sai
    r["deny"] = {
        "host": http_get("/", host="evil.example:80")[0],
        "origin": Ws("m=raw", cookie, origin="http://evil.example").status,
        "origin_null": Ws("m=raw", cookie, origin="null").status,
        "cookie": Ws("m=raw", "jigS=sai").status,
    }
    # 2. Gõ (dán) một dòng 10 000 byte vào shell
    w = Ws("m=raw&c=120&r=40", cookie)
    r["open"] = w.status
    w.wait(rb"[$#] ", 5)
    w.clear()
    w.type("printf %s '" + "a" * 10000 + "' | wc -c | sed 's/^ */LEN=/'\r")
    m = w.wait(rb"LEN=(\d+)", 10)
    r["paste_10k"] = int(m.group(1)) if m else None
    # 3. Đổi cỡ: TIOCSWINSZ → stty size
    w.ctl({"t": "r", "c": 100, "r": 30})
    time.sleep(0.2)
    w.clear()
    w.type("stty size | sed 's/^/SZ=/'\r")
    m = w.wait(rb"SZ=(\d+) (\d+)", 5)
    r["resize_raw"] = {"asked": [30, 100], "stty": [int(m.group(1)), int(m.group(2))] if m else None}
    # 4. Độ trễ và throughput không tmux
    r["echo_raw"] = echo(w)
    r["cat_raw"] = cat(w, f"cat {DIR}/5mb.txt")
    # 5. Áp lực ngược: dừng đọc thì không còn byte tới (sau phần đang bay), đọc tiếp thì xong
    w.clear()
    tag = os.urandom(3).hex()
    w.type(f"cat {DIR}/5mb.txt; echo DO''NE{tag}\r")
    time.sleep(0.05)
    w.ctl({"t": "p"})
    time.sleep(0.5)
    a = w.rx
    time.sleep(1.0)
    b = w.rx
    w.ctl({"t": "g"})
    done = w.wait(f"DONE{tag}".encode(), 60) is not None
    r["pause"] = {"bytes_during_1s_pause": b - a, "finished_after_resume": done}
    w.close()
    # 6. Hai terminal cùng lúc, hai cửa sổ của cùng một phiên tmux, qua hai phiên nhóm
    a, b = Ws("m=tmux&w=0&c=100&r=30", cookie), Ws("m=tmux&w=1&c=80&r=24", cookie)
    ma, mb = a.wait(rb"WIN-A", 5), b.wait(rb"WIN-B", 5)
    time.sleep(0.5)
    with a.cv, b.cv:
        r["two"] = {"a_sees_A": bool(ma), "a_sees_B": b"WIN-B" in a.buf, "b_sees_B": bool(mb), "b_sees_A": b"WIN-A" in b.buf}
    lst = subprocess.run([TMUX, "-L", "spike", "list-clients", "-F", "#{client_session} #{window_index} #{client_width}x#{client_height}"],
                         capture_output=True, text=True, timeout=5, env={**os.environ, "TMUX_TMPDIR": DIR}).stdout.split("\n")
    r["two"]["clients"] = [x for x in lst if x]
    # gõ ở khung A không ra khung B
    b.clear()
    a.type("echo ONLY''A\r")
    a.wait(rb"ONLYA", 3)
    time.sleep(0.3)
    with b.cv:
        r["two"]["typed_A_shows_in_B"] = b"ONLYA" in b.buf
    # 7. Đổi cỡ qua tmux: cỡ pane theo client
    a.ctl({"t": "r", "c": 90, "r": 20})
    time.sleep(0.3)
    a.clear()
    a.type("stty size | sed 's/^/SZ=/'\r")
    m = a.wait(rb"SZ=(\d+) (\d+)", 5)
    r["resize_tmux"] = {"asked": [20, 90], "stty": [int(m.group(1)), int(m.group(2))] if m else None}
    r["echo_tmux"] = echo(a)
    r["cat_tmux"] = cat(a, f"cat {DIR}/5mb.txt")
    a.close()
    b.close()
    time.sleep(0.5)
    left = subprocess.run([TMUX, "-L", "spike", "list-sessions", "-F", "#{session_name}"], capture_output=True, text=True, timeout=5,
                          env={**os.environ, "TMUX_TMPDIR": DIR}).stdout.split()
    r["sessions_after_close"] = left  # phiên nhóm view-* phải tự tắt, `spike` còn
    # 8. Lệnh dài vào tmux qua argv
    r["long"] = {}
    for n in (10000, 50000, 200000):
        w = Ws(f"m=long&n={n}&c=120&r=40", cookie)
        m = w.wait(rb"LONG-OK (\d+)", 8)
        r["long"][n] = {"status": w.status, "pad_bytes_seen_by_sh": int(m.group(1)) if m else None, "closed": w.closed}
        w.close()
    print(json.dumps(r, indent=1))


if __name__ == "__main__":
    main()
