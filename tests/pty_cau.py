#!/usr/bin/env python3
"""AC-131 (FR-73, ADR-1): cầu mở PTY và WebSocket /ssh/pty. Chạy trên .203, không trình duyệt, không Mac, không Host.
Khung WebSocket theo RFC 6455 (vector của mục 5.7, phân mảnh, che, ping, đóng, độ dài 0/125/126/65535/65536); chặn Host, Origin,
Origin null, cookie; tmux thật với socket trong thư mục tạm: hai khung xem hai cửa sổ, đổi cỡ, áp lực ngược, lệnh dài.
Mỗi kiểm in một dòng: "ok   AC-131 …" hay "HONG AC-131 …"."""
import io
import json
import os
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
work = tempfile.mkdtemp(prefix="jp-")  # socket tmux dài quá 104 ký tự thì không mở được: giữ đường ngắn
with socket.socket() as _s:
    _s.bind(("127.0.0.1", 0))
    PORT = _s.getsockname()[1]
os.environ.update({"CAU_TERM": "pty", "CAU_PORT": str(PORT), "TMUX_TMPDIR": work, "CAU_SSH_DK": work + "/dk/ssh",
                   "CAU_MA_TEP": work + "/ma.json", "CAU_KHOA_APP_TEP": work + "/khoa-app", "CAU_NHAT_KY": work + "/nk.log", "CAU_THAO_TAC": work + "/tt.jsonl"})
os.environ.pop("TMUX", None)
import devops_cau as C  # noqa: E402
from http.server import ThreadingHTTPServer  # noqa: E402
from cau import config, server  # noqa: E402
from man.ssh.cau import machines, pty, sessions, terminal  # noqa: E402

CODE = "AC-131"
broken_set = []


def check(name: str, correct: bool, extra: str = "") -> None:
    print(("ok   " if correct else "HONG ") + f"{CODE} {name}" + (f"  [{extra}]" if extra and not correct else ""))
    if not correct:
        broken_set.append(name)


def wait(test, seconds=6.0):
    end = time.time() + seconds
    while time.time() < end:
        if test():
            return True
        time.sleep(0.05)
    return False


# --- 1. Khung WebSocket, không cần mạng ---

def client_frame(op: int, data: bytes = b"", fin: bool = True, key: bytes = b"\x37\xfa\x21\x3d", masked: bool = True, rsv: int = 0) -> bytes:
    n = len(data)
    head = bytes([(0x80 if fin else 0) | rsv | op])
    m = 0x80 if masked else 0
    head += bytes([m | n]) if n < 126 else bytes([m | 126]) + struct.pack(">H", n) if n < 65536 else bytes([m | 127]) + struct.pack(">Q", n)
    return head + (key + pty.mask(data, key) if masked else data)


def ws_over(raw: bytes):
    out = io.BytesIO()
    return pty.WS(io.BytesIO(raw), out), out


def parse_server(b: bytes) -> list:
    """Tách các khung server đã ghi: (fin, op, dữ liệu). Khung server không được che."""
    got, i = [], 0
    while i < len(b):
        fin, op, masked, n = b[i] & 0x80, b[i] & 0x0F, b[i + 1] & 0x80, b[i + 1] & 0x7F
        i += 2
        if n == 126:
            n = struct.unpack(">H", b[i:i + 2])[0]
            i += 2
        elif n == 127:
            n = struct.unpack(">Q", b[i:i + 8])[0]
            i += 8
        got.append((bool(fin), op, b[i:i + n], bool(masked)))
        i += n
    return got


check("bắt tay: Sec-WebSocket-Accept đúng ví dụ RFC 6455 mục 1.3", pty.accept_key("dGhlIHNhbXBsZSBub25jZQ==") == "s3pPLMBiTxaQ9kYGzzhZRbK+xOo=")
ws, _ = ws_over(bytes.fromhex("818537fa213d7f9f4d5158"))  # RFC 6455 mục 5.7: "Hello" che, một khung
check("vector RFC 5.7: một khung chữ có che \"Hello\"", ws.recv() == (1, b"Hello"))
check("vector RFC 5.7: server gửi \"Hello\" không che", pty.frame(1, b"Hello") == bytes.fromhex("810548656c6c6f"))
check("vector RFC 5.7: 256 byte nhị phân dùng độ dài 16 bit", pty.frame(2, bytes(256))[:4] == bytes.fromhex("827e0100"))
check("vector RFC 5.7: 64 KiB nhị phân dùng độ dài 64 bit", pty.frame(2, bytes(65536))[:10] == bytes.fromhex("827f0000000000010000"))
ws, _ = ws_over(client_frame(1, b"Hel", fin=False) + client_frame(0, b"lo"))
check("phân mảnh: hai mảnh ghép thành một tin", ws.recv() == (1, b"Hello"))
ws, out = ws_over(client_frame(2, b"ab", fin=False) + client_frame(9, b"pi") + client_frame(0, b"c", fin=False) + client_frame(10, b"x") + client_frame(0, b"d"))
r = ws.recv()
check("ping giữa các mảnh: trả pong cùng dữ liệu, tin vẫn ghép đủ, pong của trang bỏ qua", r == (2, b"abcd") and parse_server(out.getvalue()) == [(True, 10, b"pi", False)], f"{r} {out.getvalue()!r}")
for n in (0, 125, 126, 65535, 65536):
    data = bytes((i * 7) & 0xFF for i in range(n))
    ws, _ = ws_over(client_frame(2, data, key=bytes([1, 2, 3, 4])))
    r = ws.recv()
    sent = parse_server(pty.frame(2, data))
    check(f"độ dài {n}: trang → cầu bỏ che đúng, cầu → trang đúng đầu khung", r == (2, data) and sent == [(True, 2, data, False)])
ws, out = ws_over(client_frame(8, struct.pack(">H", 1000) + b"bye"))
check("đóng: cầu đáp khung đóng cùng mã 1000 rồi kết thúc", ws.recv() is None and parse_server(out.getvalue()) == [(True, 8, struct.pack(">H", 1000), False)])
ws, out = ws_over(client_frame(8))
check("đóng không mã: cầu đáp 1000", ws.recv() is None and parse_server(out.getvalue())[0][2] == struct.pack(">H", 1000))
for name, raw, code in (("khung không che", client_frame(1, b"hi", masked=False), 1002),
                        ("bit RSV bật", client_frame(1, b"hi", rsv=0x40), 1002),
                        ("mảnh tiếp mà chưa có mở đầu", client_frame(0, b"hi"), 1002),
                        ("tin mới khi tin cũ chưa xong", client_frame(1, b"a", fin=False) + client_frame(1, b"b"), 1002),
                        ("ping dài quá 125 byte", client_frame(9, bytes(126)), 1002),
                        ("ping phân mảnh", client_frame(9, b"x", fin=False), 1002),
                        ("mã lệnh dành riêng 3", client_frame(3, b"x"), 1002),
                        ("khung chữ không phải UTF-8", client_frame(1, b"\xff\xfe"), 1007)):
    ws, out = ws_over(raw)
    got = parse_server(out.getvalue()) if ws.recv() is None else None
    check(f"sai luật ({name}): cầu đóng {code}", got == [(True, 8, struct.pack(">H", code), False)], repr(got))
check("trang đứt giữa khung: kết thúc, không treo", ws_over(client_frame(2, b"abcdef")[:5])[0].recv() is None)
big = b"\x82\xff" + struct.pack(">Q", pty.WS_MAX + 1) + b"\0\0\0\0"
ws, out = ws_over(big)
check("khung lớn quá 16 MB: đóng 1009, không đọc vào bộ nhớ", ws.recv() is None and parse_server(out.getvalue()) == [(True, 8, struct.pack(">H", 1009), False)])


# --- 2. Cầu thật trên cổng tạm ---

TMUX = shutil.which("tmux")
srv = ThreadingHTTPServer(("127.0.0.1", PORT), server.Handler)
srv.daemon_threads = True
server.Handler.log_message = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
ORIGIN = f"http://127.0.0.1:{PORT}"


def http_get(path: str, headers: dict | None = None) -> tuple[str, dict]:
    with socket.create_connection(("127.0.0.1", PORT), 5) as s:
        h = {"Host": f"127.0.0.1:{PORT}", **(headers or {})}
        s.sendall((f"GET {path} HTTP/1.1\r\n" + "".join(f"{k}: {v}\r\n" for k, v in h.items()) + "Connection: close\r\n\r\n").encode())
        data = b""
        while chunk := s.recv(65536):
            data += chunk
    head = data.split(b"\r\n\r\n", 1)[0].decode()
    lines = head.split("\r\n")
    return lines[0], {k.lower(): v for k, _, v in (x.partition(": ") for x in lines[1:])}


status, hdr = http_get("/")
cookie = hdr.get("set-cookie", "")
check("GET / đặt cookie phiên HttpOnly; SameSite=Strict", " 200 " in status and "HttpOnly" in cookie and "SameSite=Strict" in cookie and cookie.startswith(pty.COOKIE + "="), cookie)
check("CSP của trang vẫn connect-src 'self' (WebSocket cùng origin)", "connect-src 'self'" in hdr.get("content-security-policy", ""))
GOOD = {"Origin": ORIGIN, "Cookie": cookie.split(";")[0], "Upgrade": "websocket", "Connection": "Upgrade", "Sec-WebSocket-Version": "13", "Sec-WebSocket-Key": "dGhlIHNhbXBsZSBub25jZQ=="}


class Client:
    """Trang giả: WebSocket viết tay, che mọi khung như trình duyệt."""

    def __init__(self, query: str, headers: dict | None = None, host: str | None = None):
        self.s = socket.create_connection(("127.0.0.1", PORT), 5)
        h = {"Host": host or f"127.0.0.1:{PORT}", **GOOD, **(headers or {})}
        h = {k: v for k, v in h.items() if v is not None}
        self.s.sendall((f"GET /ssh/pty?{query} HTTP/1.1\r\n" + "".join(f"{k}: {v}\r\n" for k, v in h.items()) + "\r\n").encode())
        self.f = self.s.makefile("rb")
        self.status = self.f.readline().decode().strip()
        while self.f.readline() not in (b"\r\n", b""):
            pass
        self.buf, self.closed, self.lock = b"", False, threading.Lock()
        if " 101 " in self.status:
            threading.Thread(target=self._read, daemon=True).start()

    def _read(self):
        try:
            while True:
                h = self.f.read(2)
                if len(h) < 2:
                    break
                n = h[1] & 0x7F
                n = struct.unpack(">H", self.f.read(2))[0] if n == 126 else struct.unpack(">Q", self.f.read(8))[0] if n == 127 else n
                d = self.f.read(n)
                if h[0] & 0x0F == 8:
                    break
                with self.lock:
                    self.buf += d
        except OSError:
            pass
        self.closed = True

    def send(self, op: int, data: bytes):
        self.s.sendall(client_frame(op, data, key=os.urandom(4)))

    def type(self, text: str):
        self.send(2, text.encode())

    def ctl(self, **o):
        self.send(1, json.dumps(o).encode())

    def text(self) -> str:
        with self.lock:
            return self.buf.decode("utf-8", "replace")

    def screen(self, pane: str) -> str:
        return subprocess.run([TMUX, "-L", config.SSH_SOCK, "capture-pane", "-p", "-t", pane], capture_output=True, text=True).stdout

    def close(self):
        try:
            self.send(8, struct.pack(">H", 1000))
        except OSError:
            pass
        self.s.close()


def tm(*a) -> subprocess.CompletedProcess:
    return subprocess.run([TMUX, "-L", config.SSH_SOCK, *a], capture_output=True, text=True, timeout=5)


def new_base() -> None:
    """Dựng lại phiên gốc sau khi test vừa kill-session phiên cuối. Phiên cuối mất thì server tmux tự thoát, không đồng bộ với lệnh kill:
    new-session gọi ngay có thể nối vào server đang thoát và nhận "server exited unexpectedly" (đo: 6/30 lần ở tmux 3.6). tmux không hứa
    thứ tự đó, nên thử lại tới khi phiên gốc có thật; không có thì báo HONG ở đây, không để ca sau đọc nhầm là lỗi của cầu."""
    ok = wait(lambda: tm("new-session", "-d", "-s", BASE, "-n", "t", *SH).returncode == 0 or tm("has-session", "-t", "=" + BASE).returncode == 0, 3)
    if not ok:
        check("dựng lại phiên gốc tmux cho ca sau", False, tm("list-sessions").stderr)


if not TMUX:
    print("HONG AC-131 không có tmux trên máy này: phần tmux thật không chạy")
    sys.exit(1)
C.TMUX = TMUX
C.SSH_SOCK = "jp-mac"
HOST = "srv"
BASE = machines.session_name(HOST)
try:
    SH = [shutil.which("bash") or "sh", "--norc", "--noprofile"]  # dash ở chế độ canonical cắt dòng ở 4096 byte; pane thật chạy ssh ở chế độ raw
    tm("new-session", "-d", "-s", BASE, "-n", "t", "-x", "120", "-y", "40", *SH)
    tm("new-window", "-d", "-t", f"={BASE}:", "-n", "t", *SH)
    wins = tm("list-windows", "-t", "=" + BASE, "-F", "#{window_id} #{pane_id}").stdout.split()
    (WA, PA), (WB, PB) = (wins[0], wins[1]), (wins[2], wins[3])
    tm("send-keys", "-t", PA, "clear; echo WIN-A", "Enter")
    tm("send-keys", "-t", PB, "clear; echo WIN-B", "Enter")
    sessions.ssh_sessions[HOST] = {"p": pty.Session(BASE), "cong": 0, "ma": "x", "phien": BASE, "het": time.time() + 3600, "han": 3600, "thay": True, "luc": time.time()}

    n0 = pty.view_count
    for name, extra, host in (("Host khác loopback", {}, "evil.example:80"), ("Host đúng tên nhưng sai cổng", {}, "127.0.0.1:1"),
                              ("Origin trang khác", {"Origin": "http://evil.example"}, None), ("Origin null (khung xem trước sandbox)", {"Origin": "null"}, None),
                              ("thiếu Origin", {"Origin": None}, None), ("thiếu cookie", {"Cookie": None}, None),
                              ("cookie sai", {"Cookie": pty.COOKIE + "=sai"}, None), ("cookie hỏng", {"Cookie": '"""'}, None)):
        c = Client(f"host={HOST}&tab={WA}", extra, host)
        check(f"chặn {name}: 403, không mở PTY", " 403 " in c.status and pty.view_count == n0, c.status)
        c.close()
    c = Client("host=khong-co&tab=" + WA)
    check("Host không có Phiên: 404 trước khi nâng cấp, không mở PTY", " 404 " in c.status and pty.view_count == n0, c.status)
    c.close()
    c = Client(f"host={HOST}&tab=;kill-server")
    check("tab không phải mã cửa sổ: 404, không chạy gì", " 404 " in c.status and pty.view_count == n0 and tm("has-session", "-t", "=" + BASE).returncode == 0, c.status)
    c.close()
    config.TERM_MODE = "ttyd"
    c = Client(f"host={HOST}&tab={WA}")
    check("cờ ttyd: /ssh/pty trả 403", " 403 " in c.status and pty.view_count == n0, c.status)
    c.close()
    config.TERM_MODE = "pty"

    # Hai khung xem hai cửa sổ của cùng một Phiên
    a = Client(f"host={HOST}&tab={WA}&c=100&r=30")
    b = Client(f"host={HOST}&tab={WB}&c=80&r=24")
    check("nâng cấp đúng: \"HTTP/1.1 101\" (trình duyệt không nhận HTTP/1.0 101)", a.status.startswith("HTTP/1.1 101 ") and b.status.startswith("HTTP/1.1 101 "), a.status + " / " + b.status)
    ok = wait(lambda: "WIN-A" in a.text() and "WIN-B" in b.text())
    check("hai khung cùng lúc: A thấy WIN-A, B thấy WIN-B", ok and "WIN-B" not in a.text() and "WIN-A" not in b.text(), f"A={a.text()[-200:]!r} B={b.text()[-200:]!r}")
    clients = tm("list-clients", "-F", "#{client_session} #{client_width}x#{client_height}").stdout.split("\n")
    check("mỗi khung một phiên nhóm của phiên gốc, đúng cỡ trang xin", sorted(x.split()[1] for x in clients if x) == ["100x30", "80x24"] and all(x.startswith(BASE + pty.VIEW_MARK) for x in clients if x), repr(clients))
    groups = tm("list-sessions", "-F", "#{session_name} #{session_group}").stdout.split("\n")
    check("phiên xem chung nhóm với phiên gốc", all(x.split()[1] == BASE for x in groups if x.startswith(BASE)), repr(groups))
    sizes = dict(x.split() for x in tm("list-windows", "-t", "=" + BASE, "-F", "#{window_id} #{window_width}x#{window_height}").stdout.split("\n") if x)
    CODE = "AC-186"
    check("mỗi cửa sổ tmux theo cỡ khung đang xem nó; khung mở sau (xem tab khác, nhỏ hơn) không làm co tab của khung trước", sizes.get(WA) == "100x30" and sizes.get(WB) == "80x24", repr(sizes))
    CODE = "AC-131"
    view_a = next(x.split()[0] for x in clients if x.endswith("100x30"))
    name_fmt = config.SSH_COPY_NAME
    copy_view = tm("display-message", "-p", "-t", "=" + view_a + ":", name_fmt).stdout.strip()
    check("AC-85 bộ đệm chép ở phiên xem mang tên phiên gốc và số cửa sổ", __import__("re").fullmatch(f"jig-{BASE}-@[0-9]+-", copy_view) is not None, copy_view)
    opts = tm("show-options", "-t", "=" + view_a + ":").stdout
    check("phiên xem: status off, mouse on, prefix None, destroy-unattached on", all(x in opts for x in ("status off", "mouse on", "prefix None", "destroy-unattached on")), opts)
    base_opts = tm("show-options", "-t", "=" + BASE + ":").stdout
    check("phiên gốc không có destroy-unattached (không client nào ở đường pty)", "destroy-unattached on" not in base_opts, base_opts)

    # Byte hai chiều qua khung nhị phân
    a.type("echo GO-$((40+2))\r")
    check("gõ ở A: byte tới PTY, kết quả về A", wait(lambda: "GO-42" in a.text()))
    time.sleep(0.3)
    check("gõ ở A không hiện ở B", "GO-42" not in b.text())
    a.type("printf %s '" + "a" * 10000 + "' | wc -c | sed 's/^ */LEN=/'\r")
    check("dán một dòng 10 000 byte: shell nhận đủ", wait(lambda: "LEN=10000" in a.screen(PA), 10), a.screen(PA)[-300:])
    a.type("printf '\\303\\242\\n'; echo việt-OK\r")
    check("UTF-8 hai chiều (chữ Việt)", wait(lambda: "việt-OK" in a.screen(PA) and "việt-OK" in a.text()))

    # Đổi cỡ
    a.ctl(t="r", c=90, r=20)
    time.sleep(0.3)
    a.type("clear; stty size | sed 's/^/SZ=/'\r")
    check("đổi cỡ {\"t\":\"r\"}: stty size trong pane khớp 20 90", wait(lambda: "SZ=20 90" in a.screen(PA)), a.screen(PA)[-200:])

    # Đổi cửa sổ đang xem
    a.ctl(t="w", w=WB)
    check("{\"t\":\"w\"} đổi cửa sổ khung đang xem, phiên gốc không đổi", wait(lambda: tm("display-message", "-p", "-t", "=" + view_a + ":", "#{window_id}").stdout.strip() == WB), "")
    a.ctl(t="w", w="; kill-server")
    a.ctl(t="zz")
    a.send(1, b"not json")
    time.sleep(0.3)
    check("lệnh sai của trang không đóng terminal, không chạy gì", not a.closed and tm("has-session", "-t", "=" + BASE).returncode == 0)
    a.ctl(t="w", w=WA)

    # Áp lực ngược
    big = Path(work) / "5mb.txt"
    big.write_bytes(("0123456789 abcdefghijklmnopqrstuvwxyz tiếng Việt\n".encode() * 120000)[:5 * 1024 * 1024])
    raw = Client("host=" + HOST + "&tab=" + WA)
    time.sleep(0.5)
    raw.ctl(t="p")
    time.sleep(0.2)
    with raw.lock:
        n_before = len(raw.buf)
    raw.type(f"cat {big}; echo DO''NE\r")
    time.sleep(1.0)
    with raw.lock:
        during = len(raw.buf) - n_before
    raw.ctl(t="g")
    finished = wait(lambda: "DONE" in raw.screen(PA) and "DONE" in raw.text(), 30)
    check("áp lực ngược: dừng thì không byte nào tới trong 1 s, đọc tiếp thì cat chạy xong", during == 0 and finished, f"during={during} finished={finished}")
    raw.close()

    # Lệnh dài của tab (FR-73): 10 000 byte đi thẳng argv, quá trần tmux thì qua tệp
    orig_script = C.script_host_tmux
    try:
        C.HOST_KEEP = True
        C.script_host_tmux = lambda h, d="", claude=False: "x='" + "a" * 9900 + "'; printf 'LONG-OK %s\\n' \"${#x}\"; exec sh"
        cmd = terminal.terminal_command(HOST)
        check("lệnh tab 10 000 byte ở đường pty: nằm ngay trong lệnh, không qua tệp lenh-", "lenh-" not in cmd and "a" * 9900 in cmd and len(cmd.encode()) <= terminal.PTY_COMMAND_MAX, str(len(cmd)))
        C.script_host_tmux = lambda h, d="", claude=False: "x='" + "a" * 20000 + "'; exec sh"
        cmd = terminal.terminal_command(HOST)
        check("lệnh tab quá trần ~16 KB của tmux: tự qua tệp lenh-<sha>", "lenh-" in cmd and len(cmd.encode()) < 2000, str(len(cmd)))
        config.TERM_MODE = "ttyd"
        check("cờ ttyd: lệnh vẫn qua tệp như cũ", "lenh-" in terminal.terminal_command(HOST))
        config.TERM_MODE = "pty"
        C.script_host_tmux = orig_script
        # AC-642/644: công tắc «Sign in to GitLab when a terminal opens» (AC-641) BẬT thì lệnh Host có pha đăng nhập, dài quá trần (~17 KB sau hai lớp nháy):
        # đi qua tệp lenh-<sha> như đã thiết kế (ssh_gitlab_login.py AC-646 quét tệp này không có token). Công tắc TẮT thì lệnh như trước AC-642: thẳng trong argv.
        gl_file = Path(os.environ["CAU_SSH_DK"]) / "gitlab-login.json"
        gl_file.parent.mkdir(parents=True, exist_ok=True)
        gl_file.write_text(json.dumps({HOST: False}), encoding="utf-8")
        cmd = terminal.terminal_command(HOST, "/tmp", True)
        check("lệnh thật của Jig (script_host_tmux, tab Claude, công tắc GitLab tắt) ở đường pty: thẳng trong argv, dưới trần", "lenh-" not in cmd and len(cmd.encode()) <= terminal.PTY_COMMAND_MAX, str(len(cmd)))
        gl_file.unlink()
        cmd = terminal.terminal_command(HOST, "/tmp", True)
        f = terminal.host_command_file(HOST, "/tmp", True)
        check("lệnh thật của Jig khi công tắc GitLab bật (mặc định): quá trần thì qua tệp lenh-<sha>, tệp là đúng lệnh Host có pha đăng nhập",
              str(f) in cmd and len(cmd.encode()) < 2000 and f.read_text(encoding="utf-8") == terminal.host_command_text(HOST, "/tmp", True)
              and C.GITLAB_LOGIN_COMMAND in f.read_text(encoding="utf-8"), str(len(cmd)))
    finally:
        C.script_host_tmux = orig_script
    pad = "x='" + "a" * 9930 + "'; printf 'LONG-OK %s\\n' \"${#x}\"; sleep 30"
    r = tm("new-window", "-d", "-P", "-F", "#{pane_id}", "-t", f"={BASE}:", "-n", "t", pad)
    pane = r.stdout.strip()
    check("tmux chạy đúng lệnh 10 000 byte (đo thật)", r.returncode == 0 and wait(lambda: "LONG-OK 9930" in a.screen(pane)), r.stderr)
    tm("kill-pane", "-t", pane)

    # AC-186 (FR-90): khung của cửa sổ phụ (tach=1) chỉ xem tab của nó; cầu ghi tab đó vào phien[h].tach, bỏ khi trang báo {"t":"ve"} hay sau TACH_GRACE khi đứt
    CODE = "AC-186"
    orig_machine, orig_grace = C.ssh_machine, pty.TACH_GRACE
    C.ssh_machine, pty.TACH_GRACE = (lambda: [{"ten": HOST}]), 0.6
    try:
        t1 = Client(f"host={HOST}&tab={WB}&c=80&r=24&tach=1")
        check("khung tách nối được (101) và thấy đúng tab của nó", t1.status.startswith("HTTP/1.1 101 ") and wait(lambda: "WIN-B" in t1.text()) and "WIN-A" not in t1.text(), t1.text()[-200:])
        check("cầu ghi tab đang ở cửa sổ riêng", wait(lambda: pty.detached_tabs(HOST) == [WB]), repr(pty.detached))
        v = C.ssh_view()["phien"][HOST]
        check("ảnh trạng thái có phien[h].tach = [tab], tab vẫn nằm trong tabs", v.get("tach") == [WB] and WB in [x["id"] for x in v["tabs"]], json.dumps(v)[:300])
        view_t = next(n for n, x in pty.views.items() if x.tach)
        t1.ctl(t="w", w=WA)
        time.sleep(0.4)
        check("khung tách không đổi tab theo {\"t\":\"w\"}", tm("display-message", "-p", "-t", "=" + view_t + ":", "#{window_id}").stdout.strip() == WB)
        t1.type("echo TACH-$((6*7))\r")
        check("gõ ở cửa sổ phụ: chữ tới đúng cửa sổ tmux của tab, chương trình vẫn là chương trình cũ", wait(lambda: "TACH-42" in t1.screen(PB)) and "TACH-42" not in t1.screen(PA))
        t2 = Client(f"host={HOST}&tab={WB}&tach=1")
        wait(lambda: len([x for x in pty.views.values() if x.tach]) == 2)
        t2.close()
        time.sleep(0.3)
        check("hai khung tách cùng tab, đóng một: tab vẫn ở cửa sổ riêng", pty.detached_tabs(HOST) == [WB], repr(pty.detached))
        t1.ctl(t="ve")
        check("{\"t\":\"ve\"} (cửa sổ phụ sắp đóng): tab về cửa sổ chính ngay, không chờ", wait(lambda: pty.detached_tabs(HOST) == [], 0.4), repr(pty.detached))
        t1.close()
        t3 = Client(f"host={HOST}&tab={WA}&tach=1")
        wait(lambda: pty.detached_tabs(HOST) == [WA])
        t3.s.shutdown(socket.SHUT_RDWR)  # đứt không báo (app chết, cửa sổ bị giết): không khung đóng; makefile còn giữ fd nên close() không đủ
        t3.s.close()
        time.sleep(0.25)
        still = pty.detached_tabs(HOST) == [WA]
        check("đứt không báo: dấu còn trong TACH_GRACE để trang phụ kịp nối lại", still, repr(pty.detached))
        check("đứt không báo: quá TACH_GRACE thì tab về cửa sổ chính", wait(lambda: pty.detached_tabs(HOST) == [], 2), repr(pty.detached))
        t4 = Client(f"host={HOST}&tach=1")
        time.sleep(0.3)
        check("tach=1 mà không có tab: không ghi dấu", pty.detached_tabs(HOST) == [], repr(pty.detached))
        t4.close()
        t5 = Client(f"host={HOST}&tab={WA}")
        time.sleep(0.3)
        check("khung thường (không tach) không ghi dấu", pty.detached_tabs(HOST) == [], repr(pty.detached))
        t5.close()
        # Lỗi 1.14.0: "chon" (bấm tab) phải đổi cửa sổ hiện hành của PHIÊN GỐC. select-window -t @id trần để tmux tự chọn phiên chứa cửa sổ đó:
        # có phiên xem (nhóm) vừa dùng thì nó chọn phiên xem, phiên gốc không đổi, cửa sổ chính thấy tab cũ mãi (đơ không chuyển tab được)
        act = lambda: next((x.split()[1] for x in tm("list-windows", "-t", "=" + BASE, "-F", "#{window_active} #{window_id}").stdout.split("\n") if x.startswith("1 ")), "")
        okc = []
        for w_ in (WA, WB, WA, WB):
            t1.type("true\r") if not t1.closed else None
            r_ = C.ssh_tabs(HOST, "chon", w_)
            okc.append((r_.get("ok"), act() == w_))
        check("bấm tab (chon) đổi cửa sổ hiện hành của phiên gốc, kể cả khi phiên xem vừa được dùng", all(a_ and b_ for a_, b_ in okc), repr(okc))
        pty.detached[(HOST, "@999")] = {"n": 1, "het": 0.0}
        check("ảnh trạng thái chỉ nhận tab còn trong Phiên", C.ssh_view()["phien"][HOST]["tach"] == [], repr(pty.detached))
        pty.drop_detached(HOST)
        check("Phiên đóng (drop_detached): bỏ mọi dấu của Host", pty.detached_tabs(HOST) == [] and not [k for k in pty.detached if k[0] == HOST])
        with socket.create_connection(("127.0.0.1", PORT), 5) as so:
            so.sendall(f"GET /ssh/tach?host={HOST}&tab={WB} HTTP/1.1\r\nHost: 127.0.0.1:{PORT}\r\nConnection: close\r\n\r\n".encode())
            raw = b""
            while chunk := so.recv(65536):
                raw += chunk
        head, _, body = raw.partition(b"\r\n\r\n")
        check("GET /ssh/tach: trang phụ 200, đặt cookie pty, có xterm.js của cầu và đường nhận trạng thái", b" 200 " in head.split(b"\r\n")[0] and pty.COOKIE.encode() + b"=" in head
              and b"/ssh/vendor/xterm.js" in body and b"jigTrangThai" in body and b"__" not in body.replace(b"__proto__", b""), head.decode()[:200])
    finally:
        C.ssh_machine, pty.TACH_GRACE = orig_machine, orig_grace
        pty.drop_detached(HOST)
        wait(lambda: len(pty.views) == 2)
    CODE = "AC-131"

    # Đóng khung: phiên nhóm tự tắt, phiên gốc và cửa sổ còn nguyên
    a.close()
    b.close()
    ok = wait(lambda: [x for x in tm("list-sessions", "-F", "#{session_name}").stdout.split() if pty.VIEW_MARK in x] == [] and not pty.views)
    check("đóng khung: phiên xem tự tắt, phiên gốc và hai cửa sổ còn", ok and len(tm("list-windows", "-t", "=" + BASE).stdout.splitlines()) == 2, tm("list-sessions").stdout)

    # Phiên tắt thì khung xem đóng theo (terminate của Session)
    c = Client(f"host={HOST}&tab={WA}")
    wait(lambda: bool(pty.views))
    sessions.ssh_sessions[HOST]["p"].terminate()
    check("Disconnect (Session.terminate): khung xem đóng, WebSocket đóng", wait(lambda: c.closed and not pty.views))
    c.close()
    check("Session.poll: None khi phiên gốc còn", pty.Session(BASE).poll() is None)
    tm("kill-session", "-t", "=" + BASE)
    check("Session.poll: khác None khi phiên gốc đã tắt", pty.Session(BASE).poll() is not None)

    # Cầu chết để lại phiên xem không client: dọn lúc khởi động, không đụng phiên gốc
    new_base()
    tm("new-session", "-d", "-t", "=" + BASE, "-s", BASE + pty.VIEW_MARK + "99")
    pty.clean_views()
    left = tm("list-sessions", "-F", "#{session_name}").stdout.split()
    check("dọn phiên xem mồ côi lúc khởi động, phiên gốc giữ", left == [BASE], repr(left))
    tm("kill-session", "-t", "=" + BASE)

    # FR-74: cầu khởi động lại (phiên tmux gốc còn, cầu mới chưa biết Phiên): trang đang nối lại (lai=1) thì cầu nhận lại Phiên
    new_base()
    sessions.ssh_sessions.pop(HOST, None)
    pty.started.discard(BASE)
    orig_machine, orig_keep, orig_log = C.ssh_machine, C.HOST_KEEP, C.log_event
    C.ssh_machine, C.HOST_KEEP, C.log_event = (lambda: [{"ten": HOST}]), False, (lambda *a: None)
    try:
        c = Client(f"host={HOST}&tab=")
        check("cầu mới, trang mở terminal lần đầu (không lai=1): 404, không tự mở Phiên (AC-93)", " 404 " in c.status and HOST not in sessions.ssh_sessions, c.status)
        c.close()
        opened, orig_open = [], sessions.ssh_open
        sessions.ssh_open = lambda h, d="": opened.append(orig_open(h, d)) or opened[-1]
        c = Client(f"host={HOST}&tab=&lai=1")
        sessions.ssh_open = orig_open
        check("cầu mới, trang nối lại (lai=1), phiên tmux còn: nhận lại Phiên, 101, không phiên tmux mới", c.status.startswith("HTTP/1.1 101 ") and isinstance(sessions.ssh_sessions.get(HOST, {}).get("p"), pty.Session)
              and len(tm("list-windows", "-t", "=" + BASE).stdout.splitlines()) == 1, f"{c.status} ssh_open={opened} started={pty.started}")
        c.close()
        sessions.ssh_sessions.pop(HOST, None)
        c = Client(f"host={HOST}&tab=&lai=1")
        check("Disconnect rồi trang nối lại ngay (phiên gốc chưa kịp tắt): không nhận lại Phiên vừa ngắt", " 404 " in c.status and HOST not in sessions.ssh_sessions, c.status)
        c.close()
        tm("kill-session", "-t", "=" + BASE)
        pty.started.discard(BASE)
        c = Client(f"host={HOST}&tab=&lai=1")
        check("phiên tmux gốc đã tắt: nối lại là 404, không dựng phiên mới", " 404 " in c.status and HOST not in sessions.ssh_sessions and tm("has-session", "-t", "=" + BASE).returncode != 0, c.status)
        c.close()
    finally:
        C.ssh_machine, C.HOST_KEEP, C.log_event = orig_machine, orig_keep, orig_log
        wait(lambda: not pty.views)

    # Mở Phiên ở đường pty: cầu tự dựng phiên tmux gốc, không ttyd
    fake = Path(work) / "ssh"
    fake.write_text("#!/bin/sh\n[ \"$1\" = -O ] && exit 0\necho FAKE-SSH-OK; exec sh\n")
    fake.chmod(0o755)
    orig_bin = C.SSH_BIN
    C.SSH_BIN = str(fake)
    try:
        p = pty.start_session(HOST, "ma", int(time.time()) + 3600, 3600)
        check("start_session: phiên gốc có một cửa sổ chạy lệnh terminal", isinstance(p, pty.Session) and wait(lambda: "FAKE-SSH-OK" in a.screen(f"={BASE}:")), tm("list-sessions").stdout)
        o = tm("show-options", "-t", "=" + BASE + ":").stdout
        check("start_session: bộ hẹn tắt (@jig_het) và tuỳ chọn như chuỗi ttyd", wait(lambda: "@jig_het" in tm("show-options", "-t", "=" + BASE + ":").stdout) and "mouse on" in o and "prefix None" in o, o)
        p2 = pty.start_session(HOST, "ma", int(time.time()) + 3600, 3600)
        check("start_session lần hai (cầu khởi động lại): giữ phiên và cửa sổ cũ", isinstance(p2, pty.Session) and len(tm("list-windows", "-t", "=" + BASE).stdout.splitlines()) == 1)
    finally:
        C.SSH_BIN = orig_bin
        tm("kill-server")
finally:
    srv.shutdown()
    subprocess.run([TMUX, "-L", "jp-mac", "kill-server"], capture_output=True)
    shutil.rmtree(work, ignore_errors=True)

print(f"pty_cau: {len(broken_set)} HONG" if broken_set else "pty_cau: XANH")
sys.exit(1 if broken_set else 0)
