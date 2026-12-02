"""Đẩy trạng thái Phiên bằng SSE `/ssh/su-kien` (FR-75, ADR-4, AC-140).

Một ảnh chụp đủ như `/ssh/trang-thai`, kèm `phien_ban`. Phiên bản chỉ tăng khi ảnh khác ảnh trước, nên sự kiện chỉ phát khi
trạng thái đổi. Phiên bản bắt đầu từ mili giây lúc cầu khởi động: cầu khởi động lại thì vẫn lớn hơn số trang đã thấy.
Một luồng nền cho cả cầu (chỉ chạy khi có trang đang nghe) tính lại ảnh mỗi STATUS_TICK giây để bắt việc xảy ra ngoài cầu
(tab thoát, `@jig_host` đổi), và ngay khi thư mục dấu đứt đổi (ssh thoát 255 ghi dấu ở đó) hay khi cầu gọi status_changed().
"""

from __future__ import annotations

import json
import select
import socket
import threading
import time

from cau import config
from man.ssh.cau import mac_tmux


STATUS_TICK = 1.0  # giây giữa hai lần hỏi tmux khi có trang nghe (ADR-4)
STATUS_WATCH_TICK = 0.1  # giây giữa hai lần xem mtime thư mục dấu đứt: không gọi tiến trình nào
STATUS_PING = 15  # nhịp giữ kết nối `: ping`; cũng là trần một trang đã đi mà TCP không báo
STATUS_STREAM_MAX = 4  # mỗi luồng SSE giữ một thread của ThreadingHTTPServer; quá trần thì 503, trang về hỏi định kỳ
STATUS_STREAM_LIFE = 600  # giây; hết thì đóng, trang nối lại và nhận ảnh đủ mới, không thread nào bị giữ mãi
STATUS_WRITE_LIMIT = 10  # giây chờ ghi tối đa khi trang không đọc

status_cond = threading.Condition()
status_compute_lock = threading.Lock()  # một lần tính một lúc: ảnh tính trước không được công bố sau ảnh tính sau
status_wake = threading.Event()
status_state = {"ban": int(time.time() * 1000), "chu": "", "anh": None, "nghe": 0, "nen": False}


def status_changed() -> None:
    """Cầu vừa đổi trạng thái Phiên (mở, đóng, gia hạn, nối lại, đổi tab): luồng nền tính lại ngay, không chờ nhịp."""
    status_wake.set()


def status_publish(view: dict) -> dict:
    """Ghi ảnh mới; khác ảnh trước thì tăng phiên bản và đánh thức mọi luồng SSE. Trả ảnh kèm phien_ban."""
    text = json.dumps(view, ensure_ascii=False, sort_keys=True)
    with status_cond:
        if text != status_state["chu"]:
            status_state["ban"] += 1
            status_state["chu"] = text
            status_state["anh"] = {**view, "phien_ban": status_state["ban"]}
            status_cond.notify_all()
        return status_state["anh"]


def status_snapshot() -> dict:
    """Ảnh đủ của /ssh/trang-thai, có phien_ban. Cả /ssh/trang-thai lẫn luồng nền đi qua đây nên phiên bản là một dãy."""
    with status_compute_lock:
        return status_publish(mac_tmux.ssh_view())


def status_dir_mark():
    try:
        return config.SSH_CONTROL_DIR.stat().st_mtime_ns
    except OSError:
        return None


def status_poll_loop() -> None:
    last_mark, last_at = status_dir_mark(), 0.0
    while True:
        with status_cond:
            if not status_state["nghe"]:
                status_state["nen"] = False
                return
        woke = status_wake.wait(STATUS_WATCH_TICK)
        mark, now = status_dir_mark(), time.monotonic()
        if not woke and mark == last_mark and now - last_at < STATUS_TICK:
            continue
        status_wake.clear()
        last_mark, last_at = mark, now
        try:
            status_snapshot()
        except Exception:  # noqa: BLE001  luồng nền không được làm chết cầu; nhịp sau tính lại
            pass


def status_join() -> bool:
    """Giữ một chỗ trong trần STATUS_STREAM_MAX; chỗ đầu tiên bật luồng nền."""
    with status_cond:
        if status_state["nghe"] >= STATUS_STREAM_MAX:
            return False
        status_state["nghe"] += 1
        if not status_state["nen"]:
            status_state["nen"] = True
            threading.Thread(target=status_poll_loop, daemon=True).start()
    return True


def status_leave() -> None:
    with status_cond:
        status_state["nghe"] = max(0, status_state["nghe"] - 1)


def status_client_gone(conn) -> bool:
    """Trang đã đóng kết nối: socket đọc được mà không có byte nào. GET không có thân nên mọi byte đọc được đều là lạ."""
    try:
        r, _, _ = select.select([conn], [], [], 0)
        return bool(r) and conn.recv(1, socket.MSG_PEEK) == b""
    except (OSError, ValueError):
        return True


def status_event(view: dict) -> bytes:
    return f"id: {view['phien_ban']}\nevent: trang-thai\ndata: {json.dumps(view, ensure_ascii=False)}\n\n".encode("utf-8")


def status_stream(handler) -> None:
    """Một luồng SSE: ảnh đủ ngay khi nối, rồi một sự kiện mỗi lần phiên bản tăng, `: ping` mỗi STATUS_PING giây.
    Thoát khi trang đóng (thấy EOF trong ≤ 1 s), ghi lỗi hay quá STATUS_WRITE_LIMIT, hoặc hết STATUS_STREAM_LIFE."""
    if not status_join():
        return handler._json({"loi": "Too many status streams"}, 503)
    try:
        handler.send_response(200)
        handler.send_header("Content-Type", "text/event-stream; charset=utf-8")
        handler.send_header("Cache-Control", "no-store")
        handler.send_header("X-Content-Type-Options", "nosniff")
        handler.end_headers()
        handler.close_connection = True
        conn = handler.connection
        conn.settimeout(STATUS_WRITE_LIMIT)
        view = status_snapshot()
        handler.wfile.write(b"retry: 1000\n\n" + status_event(view))
        sent, written, start = view["phien_ban"], time.monotonic(), time.monotonic()
        while time.monotonic() - start < STATUS_STREAM_LIFE:
            with status_cond:
                status_cond.wait_for(lambda: status_state["ban"] != sent, timeout=1.0)
                view = status_state["anh"] if status_state["ban"] != sent else None
            if status_client_gone(conn):
                return
            if view is not None:
                handler.wfile.write(status_event(view))
                sent, written = view["phien_ban"], time.monotonic()
            elif time.monotonic() - written >= STATUS_PING:
                handler.wfile.write(b": ping\n\n")
                written = time.monotonic()
    except OSError:  # trang đi giữa chừng, ghi quá hạn
        return
    finally:
        status_leave()
