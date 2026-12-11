"""Khởi động cầu: luồng nền, khoá app, server. Gọi từ vỏ devops_cau.py. Việc khởi động và lúc thoát của từng màn khai ở STARTUP, SHUTDOWN
của man/<màn>/cau/__init__.py (FR-215), cau/routes.py gom lại theo thứ tự màn."""

from __future__ import annotations

import os
import signal
import sys
import threading
from http.server import ThreadingHTTPServer as _HTTPServer

import cai_dat

from cau import codes, config, routes, server, tools


class ThreadingHTTPServer(_HTTPServer):
    """Server của cầu: trang đóng kết nối trước khi cầu trả lời (Cancel, đóng màn) thì không in traceback (D-104, AC-474).
    Lớp con trong module này, không vá lớp của thư viện; giữ tên để dòng nghe loopback của AD-1 (tests/bat_bien.py) không đổi."""

    def handle_error(self, request, client_address):
        if isinstance(sys.exc_info()[1], (BrokenPipeError, ConnectionResetError)):
            return
        super().handle_error(request, client_address)


def main() -> None:
    if sys.argv[1:2] == ["dat-ma"]:
        codes.set_code()
        sys.exit(0)
    def stop_bridge(*_):  # app thoát: đóng các khung xem (đường ttyd: tắt ttyd), phiên tmux gốc giữ lại để mở app là vào lại được
        codes.forget_code("thoat")  # FR-88: mã nhớ chỉ sống trong bộ nhớ tiến trình; ghi rõ ra đây để quên trước mọi việc dọn khác
        for stop in routes.SHUTDOWN:  # SSH: chụp không gian, đóng Phiên, đóng tunnel
            stop()
        os._exit(0)
    signal.signal(signal.SIGTERM, stop_bridge)
    codes.make_app_key()
    threading.Thread(target=cai_dat.migrate_tokens, daemon=True).start()  # FR-100: token dạng tệp của bản cũ vào Keychain, rồi xoá tệp
    cai_dat.restore_venv()  # FR-140: vừa chuyển thư mục dữ liệu thì dựng lại venv boto3 ở thư mục mới, chạy nền
    threading.Thread(target=tools.scan_tools, daemon=True).start()  # FR-83: dò công cụ, login shell có hạn 3 s, không chặn server
    config.ROOT.mkdir(mode=0o700, parents=True, exist_ok=True)  # skill chạy với cwd ở đây, máy mới chưa có thư mục này
    for start in routes.STARTUP:  # Jenkins: nạp job đã lưu; SSH: dọn khung xem mồ côi, nhớ thư mục, luồng cwd và mạng
        start()
    sys.stderr.write(f"Jenkins bridge · 127.0.0.1:{config.PORT} · env {' '.join(config.ENV_ORDER)}\n")
    ThreadingHTTPServer.request_queue_size = 128  # FR-270, AC-500: hàng chờ 5 làm rớt SYN khi trang gọi dồn, gửi lại sau 1 s
    ThreadingHTTPServer(("127.0.0.1", config.PORT), server.Handler).serve_forever()
