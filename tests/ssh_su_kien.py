#!/usr/bin/env python3
"""AC-140 (FR-75, ADR-4): luồng SSE /ssh/su-kien của cầu. Chạy Handler thật trên một cổng tạm, ssh_view giả, không cần Mac hay tmux.
Mỗi kiểm in một dòng theo mã đơn vị. `python3 tests/ssh_su_kien.py AC-140` chỉ đỏ theo AC-140."""
import atexit
import json
import os
import shutil
import socket
import sys
import tempfile
import threading
import time
from http.server import ThreadingHTTPServer
from pathlib import Path

import co_lap  # noqa: F401  nhật ký, ~/.config, socket tmux ở chỗ tạm; trước khi nạp cầu
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ["CAU_SSH_DK"] = tempfile.mkdtemp(prefix="jdk")  # không ghi ~/.config/fa-cau/ssh thật; socket cần đường ngắn
atexit.register(shutil.rmtree, os.environ["CAU_SSH_DK"], True)
import devops_cau as C  # noqa: E402
from cau import server  # noqa: E402
from man.ssh.cau import events  # noqa: E402

broken_set = []
only = sys.argv[1:]
HOST = f"127.0.0.1:{C.PORT}"  # Host phải là của cầu (chặn DNS rebinding); cổng nghe thật là cổng tạm


def check(code: str, name: str, correct: bool, more: str = "") -> None:
    print(("ok   " if correct else "HONG ") + f"{code} {name}" + (f"  ({more})" if more and not correct else ""))
    if not correct:
        broken_set.append(code)


view = {"may": [{"ten": "a"}], "phien": {"a": {"tabs": [{"id": "@1", "dang": True, "dut": False}], "dut": False, "con_phut": 200}}, "giu": [], "toi_da": 6, "han_phut": 240, "giu_host": True}
calls = [0]


def fake_view():
    calls[0] += 1
    return json.loads(json.dumps(view))


C.ssh_view = fake_view
server.Handler.log_message = lambda *a: None
tmp = tempfile.TemporaryDirectory()
C.SSH_CONTROL_DIR = Path(tmp.name)
httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
httpd.daemon_threads = True
PORT = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()


class Stream:
    """Một trang nghe SSE: socket thô, đọc từng sự kiện."""

    def __init__(self, headers=None):
        self.s = socket.create_connection(("127.0.0.1", PORT), timeout=5)
        h = {"Host": HOST, "Accept": "text/event-stream", **(headers or {})}
        self.s.sendall(("GET /ssh/su-kien HTTP/1.1\r\n" + "".join(f"{k}: {v}\r\n" for k, v in h.items() if v is not None) + "\r\n").encode())
        self.buf = b""
        while b"\r\n\r\n" not in self.buf:
            d = self.s.recv(65536)
            if not d:
                break
            self.buf += d
        head, _, self.buf = self.buf.partition(b"\r\n\r\n")
        self.head = head.decode("latin-1")
        self.code = int(self.head.split(" ", 2)[1]) if self.head else 0

    def block(self, limit: float):
        """Khối tiếp theo (sự kiện hay ping), None khi hết giờ, '' khi cầu đóng."""
        end = time.monotonic() + limit
        while b"\n\n" not in self.buf:
            left = end - time.monotonic()
            if left <= 0:
                return None
            self.s.settimeout(left)
            try:
                d = self.s.recv(65536)
            except socket.timeout:
                return None
            if not d:
                return ""
            self.buf += d
        b, _, self.buf = self.buf.partition(b"\n\n")
        return b.decode("utf-8")

    def event(self, limit: float):
        """Sự kiện kế tiếp (bỏ retry và ping): (id, dict) hoặc None."""
        end = time.monotonic() + limit
        while True:
            b = self.block(max(0.0, end - time.monotonic()))
            if not b:
                return None
            f = dict(line.split(": ", 1) for line in b.split("\n") if ": " in line and not line.startswith(":"))
            if "data" in f:
                return int(f["id"]), json.loads(f["data"]), f.get("event", "")

    def close(self):
        self.s.close()


def get(path: str, headers=None):
    s = socket.create_connection(("127.0.0.1", PORT), timeout=5)
    h = {"Host": HOST, **(headers or {})}
    s.sendall((f"GET {path} HTTP/1.0\r\n" + "".join(f"{k}: {v}\r\n" for k, v in h.items()) + "\r\n").encode())
    data = b""
    while True:
        d = s.recv(65536)
        if not d:
            break
        data += d
    s.close()
    head, _, body = data.partition(b"\r\n\r\n")
    return int(head.split(b" ", 2)[1]), body


def wait(cond, limit: float) -> bool:
    end = time.monotonic() + limit
    while time.monotonic() < end:
        if cond():
            return True
        time.sleep(0.02)
    return cond()


boot_ms = int(time.time() * 1000)
# ── phiên bản: chỉ tăng khi ảnh đổi ─────────────────────────────────────────────────────────────────────────────────────
a = events.status_publish({"x": 1})
b = events.status_publish({"x": 1})
c = events.status_publish({"x": 2})
check("AC-140", "ảnh trùng ảnh trước thì giữ phiên bản, ảnh khác thì tăng đúng một", a["phien_ban"] == b["phien_ban"] and c["phien_ban"] == a["phien_ban"] + 1)
check("AC-140", "phiên bản bắt đầu từ mili giây lúc cầu khởi động: cầu khởi động lại vẫn lớn hơn số trang đã thấy", boot_ms - 600000 < a["phien_ban"] <= boot_ms + 10)
code, body = get("/ssh/trang-thai")
tt = json.loads(body)
check("AC-140", "/ssh/trang-thai trả ảnh đủ như cũ kèm phien_ban", code == 200 and {k: v for k, v in tt.items() if k != "phien_ban"} == view and tt["phien_ban"] > c["phien_ban"])
code2, body2 = get("/ssh/trang-thai")
check("AC-140", "hỏi lại khi không có gì đổi: cùng phiên bản", json.loads(body2)["phien_ban"] == tt["phien_ban"])

# ── bảo mật: như các route khác, cộng Origin ────────────────────────────────────────────────────────────────────────────
s = Stream({"Host": "evil.example:8301"})
check("AC-140", "Host lạ (DNS rebinding) bị 403", s.code == 403); s.close()
for o in ("null", "http://evil.example", f"http://127.0.0.1:{C.PORT + 1}"):
    s = Stream({"Origin": o})
    check("AC-140", f"Origin {o} bị 403" + (" (khung xem trước sandbox)" if o == "null" else ""), s.code == 403); s.close()
s = Stream({"Sec-Fetch-Site": "cross-site"})
check("AC-140", "Sec-Fetch-Site cross-site bị 403", s.code == 403); s.close()
check("AC-140", "yêu cầu bị chặn không giữ chỗ nào trong trần", events.status_state["nghe"] == 0)

# ── luồng: ảnh đủ ngay khi nối, rồi chỉ khi đổi ────────────────────────────────────────────────────────────────────────
s = Stream({"Origin": f"http://127.0.0.1:{C.PORT}", "Sec-Fetch-Site": "same-origin"})
check("AC-140", "Origin của cầu, Sec-Fetch-Site same-origin: 200 text/event-stream, no-store", s.code == 200 and "text/event-stream" in s.head and "no-store" in s.head)
first = s.block(2)
check("AC-140", "khối đầu đặt retry cho EventSource", first == "retry: 1000", repr(first))
e = s.event(2)
check("AC-140", "sự kiện đầu là ảnh đủ, id là phiên bản, tên trang-thai", e is not None and e[0] == e[1]["phien_ban"] == tt["phien_ban"] and {k: v for k, v in e[1].items() if k != "phien_ban"} == view and e[2] == "trang-thai")
check("AC-140", "không đổi gì thì không phát sự kiện (1,5 s, luồng nền vẫn hỏi mỗi giây)", s.event(1.5) is None and calls[0] >= 3, str(calls[0]))
view["phien"]["a"]["tabs"].append({"id": "@2", "dang": False, "dut": False})
t0 = time.monotonic(); events.status_changed()
e2 = s.event(1)
check("AC-140", "cầu báo đổi (status_changed) thì sự kiện tới ngay, ảnh mới, id tăng", e2 is not None and e2[0] == e[0] + 1 and len(e2[1]["phien"]["a"]["tabs"]) == 2 and time.monotonic() - t0 < 0.5, f"{time.monotonic() - t0:.2f}s")

# Đứt mạng: ssh thoát 255 thì lệnh terminal ghi dấu đứt vào SSH_CONTROL_DIR. Luồng nền thấy thư mục đổi, không chờ nhịp hỏi.
events.STATUS_TICK = 30
time.sleep(0.3)
view["phien"]["a"]["dut"] = True; view["phien"]["a"]["tabs"][0]["dut"] = True; view["phien"]["a"]["ket_noi"] = "lai"
t0 = time.monotonic(); (C.SSH_CONTROL_DIR / "dut-a%1").write_text("")
e3 = s.event(2)
lag = time.monotonic() - t0
check("AC-140", "dấu đứt mới (ssh thoát 255) thì sự kiện tới trong ≤ 0,5 s dù nhịp hỏi 30 s", e3 is not None and e3[1]["phien"]["a"]["ket_noi"] == "lai" and lag <= 0.5, f"{lag:.2f}s")
print(f"     độ trễ dấu đứt → sự kiện (cầu): {lag * 1000:.0f} ms")
view["phien"]["a"]["con_phut"] = 199
check("AC-140", "việc ngoài cầu (tab thoát, phút còn lại) không có dấu: chờ tới nhịp hỏi, 30 s thì chưa thấy", s.event(1.2) is None)
events.STATUS_TICK = 1.0
e4 = s.event(2)
check("AC-140", "nhịp hỏi 1 s bắt được việc ngoài cầu", e4 is not None and e4[1]["phien"]["a"]["con_phut"] == 199)

# POST /ssh/* qua _json báo đổi; tự nối lại báo lúc bắt đầu và lúc xong.
woke = []
orig_wake = events.status_changed
events.status_changed = lambda: woke.append(1)


def post(path: str, body: bytes) -> None:
    p = socket.create_connection(("127.0.0.1", PORT), timeout=5)
    p.sendall(f"POST {path} HTTP/1.0\r\nHost: {HOST}\r\nOrigin: http://{HOST}\r\nContent-Type: application/json\r\nContent-Length: {len(body)}\r\n\r\n".encode() + body)
    while p.recv(65536):
        pass
    p.close()


post("/ssh/tab", b'{"host":"khong-co"}')
n_ssh = len(woke)
post("/sm/tep-khong-co", b"{}")
events.status_changed = orig_wake
check("AC-140", "POST /ssh/* (mở, đóng, tab, cổng, gia hạn) đánh thức luồng nền; POST ngoài SSH thì không", n_ssh == 1 and len(woke) == 1, str(woke))
seen = []
orig_tab = C.reconnect_tabs
events.status_changed = lambda: seen.append("bao")
C.reconnect_tabs = lambda h, tree, auto: seen.append("noi") or {"ok": True}
C.ssh_reconnect("a", "", auto=True)
C.reconnect_tabs, events.status_changed = orig_tab, orig_wake
C.ssh_auto_reconnect.pop("a", None)
check("AC-140", "tự nối lại bắt đầu thì báo đổi trước khi chạy lại tab, và báo lần nữa khi xong", seen == ["bao", "noi", "bao"], str(seen))

# ── nhịp giữ, trần, đóng khi trang đi ──────────────────────────────────────────────────────────────────────────────────
events.STATUS_PING = 0.5
ping = s.block(1.5)
check("AC-140", "không có gì đổi thì gửi `: ping` theo nhịp giữ", ping == ": ping", repr(ping))
events.STATUS_PING = 15
more = [Stream() for _ in range(events.STATUS_STREAM_MAX - 1)]
check("AC-140", f"tới trần {events.STATUS_STREAM_MAX} luồng: mọi luồng nhận 200", all(x.code == 200 for x in more) and events.status_state["nghe"] == events.STATUS_STREAM_MAX)
over = Stream()
check("AC-140", "luồng vượt trần nhận 503 (trang về hỏi định kỳ), không giữ thread", over.code == 503 and events.status_state["nghe"] == events.STATUS_STREAM_MAX); over.close()
t0 = time.monotonic(); more[0].close()
check("AC-140", "trang đóng thì luồng nhả chỗ trong ≤ 1,5 s, không đợi nhịp ping 15 s", wait(lambda: events.status_state["nghe"] == events.STATUS_STREAM_MAX - 1, 1.5), f"{time.monotonic() - t0:.2f}s")
again = Stream()
check("AC-140", "chỗ vừa nhả thì trang khác nối được", again.code == 200); more.append(again)
for x in [s, *more[1:]]:
    x.close()
check("AC-140", "mọi trang đi thì không còn luồng nào và luồng nền tự dừng", wait(lambda: events.status_state["nghe"] == 0 and not events.status_state["nen"], 3), str(events.status_state["nghe"]))
n = calls[0]; time.sleep(1.3)
check("AC-140", "không còn trang nghe thì không hỏi tmux nữa", calls[0] == n, f"{calls[0] - n} lần")

# Trang treo không đọc: ghi chặn tối đa STATUS_WRITE_LIMIT rồi luồng thoát, không giữ thread.
events.STATUS_WRITE_LIMIT = 0.5
lazy = Stream()
lazy.s.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 4096)
t0 = time.monotonic()
for i in range(400):
    events.status_publish({"to": "x" * 100000, "i": i})
    if events.status_state["nghe"] == 0:
        break
    time.sleep(0.005)
check("AC-140", "trang không đọc thì ghi quá hạn, luồng thoát và nhả chỗ", wait(lambda: events.status_state["nghe"] == 0, 3), f"{time.monotonic() - t0:.2f}s")
lazy.close()
events.STATUS_WRITE_LIMIT = 10
events.status_publish(fake_view())

events.STATUS_STREAM_LIFE = 1
s = Stream(); s.event(2); t0 = time.monotonic()
end = None
while time.monotonic() - t0 < 4:
    end = s.block(4)
    if end == "":
        break
check("AC-140", "luồng sống quá STATUS_STREAM_LIFE thì cầu đóng (trang tự nối lại, nhận ảnh đủ mới)", end == "" and time.monotonic() - t0 < 3)
s.close()
events.STATUS_STREAM_LIFE = 600
check("AC-140", "đóng xong trả chỗ", wait(lambda: events.status_state["nghe"] == 0, 2))

httpd.shutdown()
tmp.cleanup()
sys.exit(1 if [m for m in broken_set if not only or m in only] else 0)
