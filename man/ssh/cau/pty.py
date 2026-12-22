"""Terminal bằng PTY của cầu + WebSocket `/ssh/pty` (ADR-1, FR-73). Mặc định từ FR-89; CAU_TERM=ttyd lui về đường ttyd.

Mỗi khung terminal của trang là một WebSocket: khung nhị phân là byte của PTY (hai chiều), khung chữ là lệnh JSON
{"t":"r","c":cột,"r":hàng} đổi cỡ · {"t":"p"} dừng đọc PTY · {"t":"g"} đọc tiếp · {"t":"w","w":"@id"} đổi cửa sổ đang xem
· {"t":"ve"} cửa sổ phụ sắp đóng, tab về cửa sổ chính (FR-90).
PTY chạy `tmux new-session -t <phiên Host>`: mỗi khung xem là một phiên nhóm riêng, thấy được cửa sổ riêng, tự tắt khi khung đóng.
Phiên gốc vẫn là machines.session_name(host) như đường ttyd, nên mọi chỗ đọc list-windows, @jig_host, móc, bộ hẹn không đổi.
"""

from __future__ import annotations

import base64
import fcntl
import hashlib
import json
import os
import re
import secrets
import signal
import struct
import subprocess
import termios
import threading
import time
import warnings
from http.cookies import SimpleCookie
from pathlib import Path

from cau import config
from man.ssh.cau import files, host_tmux, mac_tmux, machines, remote_run, terminal


WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"  # RFC 6455 mục 1.3
WS_MAX = 1 << 24  # một tin từ trang tối đa 16 MB: dán lớn vẫn qua, khung bất thường thì đóng
COOKIE = "jig_pty"
TOKEN = secrets.token_urlsafe(32)  # đổi mỗi lần cầu khởi động; trang lấy lại qua /ssh/pty/cookie khi nối lại
VIEW_MARK = "~v"  # tên phiên xem: <phiên gốc>~v<n>. Tên phiên gốc chỉ có [\w-] nên không bao giờ trùng
WINDOW_ID = re.compile(r"@\d+")
READ_CHUNK = 65536

views: dict = {}  # tên phiên xem -> View
started: set = set()  # phiên gốc tiến trình cầu này đã dựng hay nhận: chỉ phiên của lần cầu trước mới được nhận lại (FR-74)
views_lock = threading.Lock()
view_count = 0
# FR-90: tab terminal đang ở cửa sổ riêng của app. (host, @id) -> {"n": số khung tách đang nối, "het": lúc dấu hết sau khi khung cuối đóng}.
# Khung tách là khung có tach=1; đóng có {"t":"ve"} thì dấu bỏ ngay, đứt không báo (app chết, cầu đóng) thì dấu còn TACH_GRACE giây để trang phụ kịp nối lại.
detached: dict = {}
TACH_GRACE = 5.0


# --- WebSocket RFC 6455 ---

class Closed(Exception):
    """Trang đóng hoặc khung sai luật: kết nối phải kết thúc."""


def accept_key(key: str) -> str:
    return base64.b64encode(hashlib.sha1((key + WS_GUID).encode()).digest()).decode()


def frame(op: int, data: bytes = b"", fin: bool = True) -> bytes:
    """Khung của server: không che (RFC 6455 mục 5.1)."""
    n = len(data)
    head = bytes([(0x80 if fin else 0) | op])
    if n < 126:
        head += bytes([n])
    elif n < 65536:
        head += bytes([126]) + struct.pack(">H", n)
    else:
        head += bytes([127]) + struct.pack(">Q", n)
    return head + data


def mask(data: bytes, key: bytes) -> bytes:
    """Che và bỏ che là một phép XOR. Làm theo từng khối 8 byte bằng int cho nhanh với khung lớn."""
    n = len(data)
    k8 = int.from_bytes((key * 2), "little")
    full = n - n % 8
    out = bytearray(n)
    for i in range(0, full, 8):
        out[i:i + 8] = (int.from_bytes(data[i:i + 8], "little") ^ k8).to_bytes(8, "little")
    for i in range(full, n):
        out[i] = data[i] ^ key[i & 3]
    return bytes(out)


class WS:
    """Một đầu WebSocket phía server trên cặp tệp của socket. recv() trả (op, dữ liệu) của một tin đã ghép đủ mảnh,
    tự trả lời ping, bỏ qua pong, đáp lại khung đóng rồi trả None. Khung sai luật thì gửi đóng 1002 và trả None."""

    def __init__(self, rfile, wfile):
        self.r, self.w = rfile, wfile
        self.lock = threading.Lock()
        self.closed = False

    def send(self, op: int, data: bytes = b"") -> None:
        with self.lock:
            if self.closed and op != 8:
                raise OSError("websocket closed")
            self.w.write(frame(op, data))
            self.w.flush()

    def close(self, code: int = 1000) -> None:
        with self.lock:
            if self.closed:
                return
            self.closed = True
            try:
                self.w.write(frame(8, struct.pack(">H", code)))
                self.w.flush()
            except (OSError, ValueError):
                pass

    def _read(self, n: int) -> bytes:
        b = self.r.read(n) if n else b""
        if len(b) < n:
            raise Closed("eof")
        return b

    def _frame(self) -> tuple[bool, int, bytes]:
        h = self._read(2)
        fin, rsv, op, masked, n = bool(h[0] & 0x80), h[0] & 0x70, h[0] & 0x0F, h[1] & 0x80, h[1] & 0x7F
        if rsv or not masked or op in (3, 4, 5, 6, 7) or op > 10:
            raise ValueError("protocol")  # không có phần mở rộng nào được thoả thuận; khung từ trình duyệt luôn che (mục 5.3)
        if n == 126:
            n = struct.unpack(">H", self._read(2))[0]
        elif n == 127:
            n = struct.unpack(">Q", self._read(8))[0]
        if op >= 8 and (n > 125 or not fin):
            raise ValueError("protocol")  # khung điều khiển: tối đa 125 byte, không phân mảnh (mục 5.5)
        if n > WS_MAX:
            raise OverflowError("too big")
        key = self._read(4)
        return fin, op, mask(self._read(n), key)

    def recv(self) -> tuple[int, bytes] | None:
        buf, first = bytearray(), None
        try:
            while True:
                fin, op, data = self._frame()
                if op == 8:  # đóng: đáp lại cùng mã (mục 5.5.1)
                    code = struct.unpack(">H", data[:2])[0] if len(data) >= 2 else 1000
                    self.close(code if 1000 <= code < 5000 and code not in (1004, 1005, 1006, 1015) else 1002)
                    return None
                if op == 9:
                    self.send(10, data)
                    continue
                if op == 10:
                    continue
                if (op == 0) == (first is None):
                    raise ValueError("protocol")  # mảnh tiếp mà chưa có mở đầu, hoặc tin mới khi tin cũ chưa xong
                if first is None:
                    first = op
                buf += data
                if len(buf) > WS_MAX:
                    raise OverflowError("too big")
                if fin:
                    if first == 1:
                        bytes(buf).decode("utf-8")  # khung chữ phải là UTF-8 hợp lệ (mục 8.1)
                    return first, bytes(buf)
        except Closed:
            self.closed = True
            return None
        except UnicodeDecodeError:
            self.close(1007)
        except OverflowError:
            self.close(1009)
        except (ValueError, struct.error):
            self.close(1002)
        except OSError:
            self.closed = True
        return None


# --- Xác thực nâng cấp ---

COOKIE_PATHS = ("/", "/ssh", "/ssh/tach", "/ssh/pty/cookie")  # shell.html, trang SSH, cửa sổ phụ của một tab (FR-90), và chỗ trang lấy lại cookie sau khi cầu khởi động lại


def cookie_header() -> str:
    return f"{COOKIE}={TOKEN}; HttpOnly; SameSite=Strict; Path=/"


def upgrade_refusal(headers, allowed_host: set, allowed_origin: set) -> str:
    """Lý do từ chối yêu cầu nâng cấp, rỗng là cho qua. Host chặn DNS rebinding; Origin chặn trang khác và khung xem trước
    sandbox (Origin "null"); cookie HttpOnly SameSite=Strict chỉ trang của cầu có (ADR-1)."""
    if headers.get("Host", "") not in allowed_host:
        return "host"
    if headers.get("Origin", "") not in allowed_origin:
        return "origin"
    jar = SimpleCookie()
    try:
        jar.load(headers.get("Cookie", ""))
    except Exception:  # noqa: BLE001  cookie hỏng là không có cookie
        return "cookie"
    got = jar.get(COOKIE)
    if not got or not secrets.compare_digest(got.value.encode(), TOKEN.encode()):
        return "cookie"
    if headers.get("Upgrade", "").lower() != "websocket" or "upgrade" not in headers.get("Connection", "").lower() or headers.get("Sec-WebSocket-Version", "") != "13" or not headers.get("Sec-WebSocket-Key", ""):
        return "upgrade"
    return ""


# --- PTY ---

def child_env() -> dict:
    env = remote_run.clean_env(TERM="xterm-256color")  # như ttyd đặt cho tiến trình con; AC-747: không mang biến của app
    env.pop("TMUX", None)
    return env


def spawn(argv: list[str], cols: int, rows: int) -> tuple[int, int]:
    """forkpty = setsid + tty điều khiển, để TIOCSWINSZ phát SIGWINCH cho tmux client. Con exec ngay, không đụng khoá Python
    nên an toàn trong cầu nhiều luồng; Python 3.12+ chỉ cảnh báo DeprecationWarning."""
    env = child_env()
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", DeprecationWarning)
        pid, fd = os.forkpty()
    if pid == 0:  # pragma: no cover  tiến trình con
        try:
            os.execve(argv[0], argv, env)
        finally:
            os._exit(127)
    set_size(fd, cols, rows)
    return pid, fd


def set_size(fd: int, cols: int, rows: int) -> None:
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", min(max(2, rows), 1000), min(max(2, cols), 1000), 0, 0))


def write_all(fd: int, b: bytes) -> None:
    """os.write vào PTY có thể ghi thiếu với chuỗi dài (dán 10 KB): ghi tới hết."""
    while b:
        b = b[os.write(fd, b):]


def tmux(*a: str) -> list[str]:
    return [config.TMUX, "-u", "-L", config.SSH_SOCK, *a]


def view_options(view: str) -> list[str]:
    """Tuỳ chọn của phiên mà client đang nối, như chuỗi ttyd chạy mỗi lần nối: thanh trạng thái tắt, chuột bật, không có prefix."""
    s = "=" + view + ":"  # set-option nhận đích pane: "=tên" trần không tìm thấy phiên, "=tên:" là đúng phiên đó
    return [";", "set", "-t", s, "status", "off", ";", "set", "-t", s, "mouse", "on", ";", "set", "-t", s, "prefix", "None", ";", "set", "-t", s, "destroy-unattached", "on"]


def view_argv(base: str, view: str, window: str) -> list[str]:
    """Phiên nhóm `new-session -t`: chung cửa sổ với phiên gốc nhưng cửa sổ hiện hành riêng, nên hai khung xem hai tab khác nhau được.
    destroy-unattached chỉ đặt trên phiên xem: phiên gốc không có client nào ở đường pty, đặt trên nó là mất Phiên.
    Dựng phiên tách rời (-d), chọn cửa sổ, rồi mới attach: client không bao giờ đứng ở cửa sổ hiện hành của phiên gốc, kẻo tmux coi nó là
    client mới nhất của cửa sổ đó (window-size latest) và co tab mà khung khác đang xem về cỡ của khung này (FR-90, đo trên Mac 18/11)."""
    return tmux("new-session", "-d", "-t", "=" + base, "-s", view, *view_options(view), *([";", "select-window", "-t", f"={view}:{window}"] if window else []),
                ";", "attach-session", "-t", "=" + view)


class View:
    """Một khung xem: một PTY chạy tmux client, một WebSocket. Áp lực ngược: trang xin dừng khi byte chưa vẽ quá 1 MB."""

    def __init__(self, ws: WS, host: str, base: str, window: str, cols: int, rows: int, tach: bool = False):
        global view_count
        with views_lock:
            view_count += 1
            self.name = f"{base}{VIEW_MARK}{view_count}"
            views[self.name] = self
        self.ws, self.host, self.base, self.window, self.tach = ws, host, base, window, False
        self.go = threading.Event()
        self.go.set()
        self.pid, self.fd = spawn(view_argv(base, self.name, window), cols, rows)
        if tach and window:
            self.tach = True
            detach_mark(host, window, 1)

    def pump(self) -> None:
        """PTY → WebSocket. send chặn khi trang chậm; PTY đầy thì tmux client tự chờ, nên bộ nhớ cầu không tăng theo đầu ra."""
        try:
            while True:
                if not self.go.wait(timeout=1):
                    continue
                b = os.read(self.fd, READ_CHUNK)
                if not b:
                    break
                while not self.go.wait(timeout=1):  # trang xin dừng lúc đang chờ đọc: giữ khúc vừa đọc tới khi trang xin tiếp
                    pass
                self.ws.send(2, b)
        except OSError:
            pass
        self.ws.close(1000)

    def command(self, data: bytes) -> None:
        c = json.loads(data)
        t = c.get("t") if isinstance(c, dict) else None
        if t == "r":
            set_size(self.fd, int(c["c"]), int(c["r"]))
        elif t == "p":
            self.go.clear()
        elif t == "g":
            self.go.set()
        elif t == "w" and isinstance(c.get("w"), str) and WINDOW_ID.fullmatch(c["w"]) and not self.tach:  # khung tách chỉ xem đúng một tab
            subprocess.run(tmux("select-window", "-t", f"={self.name}:{c['w']}"), capture_output=True, timeout=5)
        elif t == "ve" and self.tach:
            self.tach = False
            detach_mark(self.host, self.window, -1, 0)

    def run(self) -> None:
        threading.Thread(target=self.pump, daemon=True).start()
        try:
            while (m := self.ws.recv()) is not None:
                op, data = m
                if op == 2:
                    write_all(self.fd, data)
                elif op == 1:
                    try:
                        self.command(data)
                    except (ValueError, KeyError, TypeError, OSError, subprocess.TimeoutExpired):
                        pass  # lệnh sai của trang không đóng terminal
        except OSError:
            pass
        finally:
            self.stop()

    def stop(self) -> None:
        self.go.set()
        with views_lock:
            if views.get(self.name) is not self:
                return
            del views[self.name]
        if self.tach:
            self.tach = False
            detach_mark(self.host, self.window, -1, TACH_GRACE)
        self.ws.close(1000)
        try:
            os.kill(self.pid, signal.SIGHUP)
        except ProcessLookupError:
            pass
        try:
            os.waitpid(self.pid, 0)
        except ChildProcessError:
            pass
        try:
            os.close(self.fd)
        except OSError:
            pass


def detach_mark(host: str, window: str, delta: int, grace: float = 0.0) -> None:
    """Đếm khung tách của một tab. Khung cuối đóng thì dấu còn thêm `grace` giây (0: bỏ ngay). Trạng thái đổi: SSE tính lại ngay."""
    from man.ssh.cau import events  # events → mac_tmux → (muộn) pty: nhập trong thân hàm để không vòng
    with views_lock:
        d = detached.setdefault((host, window), {"n": 0, "het": 0.0})
        d["n"] = max(0, d["n"] + delta)
        if d["n"] == 0:
            d["het"] = time.monotonic() + grace if grace else 0.0
            if not grace:
                detached.pop((host, window), None)
    events.status_changed()


def detached_tabs(host: str) -> list[str]:
    """Tab của Host đang ở cửa sổ riêng (FR-90): có khung tách đang nối, hay khung cuối vừa đứt chưa quá TACH_GRACE giây."""
    now = time.monotonic()
    with views_lock:
        for k in [k for k, d in detached.items() if not d["n"] and d["het"] <= now]:
            del detached[k]
        return sorted(w for (h, w) in detached if h == host)


def drop_detached(host: str) -> None:
    """Phiên của Host đóng: không còn tab nào để tách."""
    with views_lock:
        for k in [k for k in detached if k[0] == host]:
            del detached[k]


def serve(handler, q: dict) -> None:
    """Đã qua kiểm Host, Origin, cookie. ?host=&tab=@id&c=&r=: nối WebSocket với một khung xem của Phiên `host`; không có Phiên thì 404 trước khi nâng cấp.
    tach=1 (FR-90): khung của cửa sổ phụ, chỉ xem tab `tab`; tab đó thôi hiện ở cửa sổ chính (ảnh trạng thái có phien[host].tach)."""
    from man.ssh.cau import sessions  # sessions import module này: nhập trong thân hàm để không vòng
    host, window = q.get("host", [""])[0], q.get("tab", [""])[0]
    try:
        cols, rows = int(q.get("c", ["80"])[0]), int(q.get("r", ["24"])[0])
    except ValueError:
        cols, rows = 80, 24
    with sessions.ssh_lock:
        k = sessions.ssh_sessions.get(host)
    if not k and q.get("lai", [""])[0] == "1" and machines.session_name(host) not in started and has_base(host):
        # FR-74: cầu vừa khởi động lại, trang đang mở terminal này nối lại. Phiên tmux gốc còn (không có ttyd để mất), nên nhận lại như nút
        # Reopen làm: không mở kết nối mới tới Host. Chỉ trang đã nối Host này mới gửi lai=1; mở app mới thì vẫn hỏi như cũ (AC-93).
        sessions.ssh_open(host)
        with sessions.ssh_lock:
            k = sessions.ssh_sessions.get(host)
    if not k or not isinstance(k["p"], Session):
        return handler._json({"loi": "The Session has closed."}, 404)
    if window and not WINDOW_ID.fullmatch(window):
        return handler._json({"loi": "This terminal no longer exists."}, 404)
    handler.protocol_version = "HTTP/1.1"  # Handler của cầu trả HTTP/1.0; trình duyệt chỉ nhận bắt tay WebSocket là "HTTP/1.1 101" (RFC 6455 mục 4.2.2)
    handler.send_response(101)
    handler.send_header("Upgrade", "websocket")
    handler.send_header("Connection", "Upgrade")
    handler.send_header("Sec-WebSocket-Accept", accept_key(handler.headers["Sec-WebSocket-Key"]))
    handler.end_headers()
    handler.wfile.flush()
    handler.close_connection = True
    ws = WS(handler.rfile, handler.wfile)
    try:
        view = View(ws, host, k["phien"], window, cols, rows, q.get("tach", [""])[0] == "1")
    except OSError:
        return ws.close(1011)
    view.run()


def has_base(host: str) -> bool:
    """Phiên tmux gốc của Host còn trong server tmux của cầu."""
    try:
        return subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "has-session", "-t", "=" + machines.session_name(host)], capture_output=True, timeout=5).returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return False


def close_views(base: str) -> None:
    """Phiên tắt: đóng mọi khung xem của nó. Phiên xem còn thì cửa sổ còn, kể cả khi phiên gốc đã bị kill-session."""
    with views_lock:
        mine = [v for n, v in views.items() if v.base == base]
    for v in mine:
        try:
            subprocess.run(tmux("kill-session", "-t", "=" + v.name), capture_output=True, timeout=5)
        except (OSError, subprocess.TimeoutExpired):
            pass
        v.stop()


# --- Phiên ở đường pty ---

class Session:
    """Chỗ của Popen ttyd trong sessions.ssh_sessions[host]["p"]: poll, terminate, wait, kill. Phiên sống khi phiên tmux gốc còn."""

    def __init__(self, base: str):
        self.base = base

    def poll(self):
        try:
            r = subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "has-session", "-t", "=" + self.base], capture_output=True, timeout=5)
        except (OSError, subprocess.TimeoutExpired):
            return None  # không hỏi được thì chưa coi là đã thoát
        return None if r.returncode == 0 else 0

    def terminate(self) -> None:
        close_views(self.base)

    def wait(self, timeout=None) -> int:
        return 0

    def kill(self) -> None:
        close_views(self.base)


def start_session(host: str, code: str, expire: int, limit: int, directory: str = "") -> Session | None:
    """Như start_ttyd nhưng không có ttyd: cầu tự dựng phiên tmux gốc (một cửa sổ), rồi đặt bộ hẹn và móc như chuỗi ttyd chạy lúc nối.
    Phiên đã có (cầu khởi động lại, hay chuyển cờ từ ttyd) thì giữ nguyên cửa sổ và chương trình, chỉ chạy lại phần tuỳ chọn."""
    config.SSH_CONTROL_DIR.mkdir(parents=True, exist_ok=True, mode=0o700)
    mac_tmux.timer_file(host).write_text(mac_tmux.script_timer(host, code), encoding="utf-8")
    base = machines.session_name(host)
    command = terminal.terminal_command(host, directory if directory.startswith("/") and files.valid_path(directory) else "")
    s = "=" + base + ":"  # đích pane của set-option, như view_options
    try:
        terminal.scrub_server_env()  # AC-747: server dựng từ bản cũ còn biến của app trong env toàn cục; phải trước new-session để pane đầu không mang biến cũ
        if subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "has-session", "-t", "=" + base], capture_output=True, timeout=5).returncode:
            r = subprocess.run(tmux("new-session", "-d", "-s", base, "-n", "t", "-x", "120", "-y", "40", command), capture_output=True, timeout=5, env=child_env())
            if r.returncode:
                return None
        r = subprocess.run(tmux("set", "-t", s, "status", "off", ";", "set", "-t", s, "mouse", "on", ";", "set", "-t", s, "prefix", "None",
                                *config.SSH_SCROLL, *config.SSH_COPY_BINDINGS, ";", *host_tmux.HOST_MARK_HOOK, ";",
                                "run-shell", "-b", mac_tmux.timer_command(host, "mo", expire, limit)), capture_output=True, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        return None
    if r.returncode:
        return None
    started.add(base)  # Disconnect rồi trang nối lại giữa lúc đóng khung xem và kill-session: không được nhận lại Phiên vừa ngắt
    return Session(base)


def clean_views() -> None:
    """Cầu chết giữa chừng có thể để lại phiên xem (PRD mục 8). Lúc khởi động, phiên xem không có client thì bỏ; phiên gốc không đụng."""
    try:
        r = subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "list-sessions", "-F", "#{session_name} #{session_attached}"], capture_output=True, text=True, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        return
    for line in r.stdout.splitlines() if r.returncode == 0 else ():
        name, _, attached = line.rpartition(" ")
        if VIEW_MARK in name and attached == "0":
            subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "kill-session", "-t", "=" + name], capture_output=True, timeout=5)


# --- Tệp tĩnh: xterm.js vendor và bộ gõ ---

VENDOR_DIR = Path(config.BRIDGE_FILE).resolve().parent / "man" / "ssh" / "trang" / "vendor"
IME_FILE = Path(config.BRIDGE_FILE).resolve().parent / "app" / "terminal_ime.js"
STATIC = {"/ssh/vendor/xterm.js": VENDOR_DIR / "xterm.js", "/ssh/vendor/addon-fit.js": VENDOR_DIR / "addon-fit.js", "/ssh/vendor/addon-unicode11.js": VENDOR_DIR / "addon-unicode11.js", "/ssh/terminal_ime.js": IME_FILE}


def page_head() -> str:
    """Phần chèn vào trang SSH ở đường pty: CSS của xterm nội tuyến (CSP chỉ cho style nội tuyến), rồi script nạp từ cầu, không gọi mạng."""
    if config.TERM_MODE != "pty":
        return ""
    css = (VENDOR_DIR / "xterm.css").read_text(encoding="utf-8")
    return (f"<style>{css}</style><script>window.JIG_TERM='pty'</script>"
            '<script src="/ssh/vendor/xterm.js"></script><script src="/ssh/vendor/addon-fit.js"></script><script src="/ssh/vendor/addon-unicode11.js"></script><script src="/ssh/terminal_ime.js"></script>')
