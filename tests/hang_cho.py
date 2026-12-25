#!/usr/bin/env python3
"""AC-500 (FR-270): cầu đặt hàng chờ kết nối 128. Tĩnh: cau/main.py đặt request_queue_size >= 128 trước ThreadingHTTPServer((.
Động: cầu thật (devops_cau.py, HOME tạm), 5 vòng × 20 luồng cùng GET /phien-ban, request nào > 500 ms là HONG."""
import atexit
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from pathlib import Path

import co_lap  # noqa: F401  cầu thật khởi động thì dọn phiên xem trong tmux: TMUX_TMPDIR phải là chỗ tạm, không phải socket của Jig đang mở

G = Path(__file__).resolve().parent.parent
UNIT = "AC-500"
NGUONG_MS = 500
LUONG, VONG = 20, 5
broken = []


def check(name: str, correct: bool, more: object = "") -> None:
    print(("ok   " if correct else "HONG ") + f"{UNIT} {name}" + (f"  ({str(more)[:300]})" if more != "" and not correct else ""))
    if not correct:
        broken.append(name)


src = (G / "cau/main.py").read_text()
m = re.search(r"request_queue_size\s*=\s*(\d+)", src)
i_srv = src.find("ThreadingHTTPServer((")
check("AC-500 tĩnh: request_queue_size >= 128", bool(m) and int(m.group(1)) >= 128, m and m.group(1))
check("AC-500 tĩnh: đặt trước ThreadingHTTPServer((", bool(m) and 0 <= i_srv and m.start() < i_srv)

T = Path(tempfile.mkdtemp(prefix="jig-hc-"))
proc: subprocess.Popen | None = None


def don():
    if proc and proc.poll() is None:
        proc.kill()
        proc.wait()
    shutil.rmtree(T, ignore_errors=True)


atexit.register(don)
with socket.socket() as s:
    s.bind(("127.0.0.1", 0))
    PORT = s.getsockname()[1]
(T / "h/cfg").mkdir(parents=True)
(T / "goc").mkdir()
env = {**os.environ, "HOME": str(T / "h"), "CAU_PORT": str(PORT), "CAU_NHIP": "0", "CAU_MA_TEP": str(T / "h/cfg/ma.json"), "CAU_KHOA_APP_TEP": str(T / "h/cfg/khoa-app"),
       "CAU_NHAT_KY": str(T / "h/nk.log"), "CAU_THAO_TAC": str(T / "h/tt.jsonl"), "CAU_TO_CHUC_TEP": str(T / "h/cfg/to-chuc.json"),
       "CAU_CONG_CU_TEP": str(T / "h/cfg/cong-cu.json"), "CAU_SSH_DK": str(T / "h/dk"), "DEVOPS_TOOL_HOME": str(T / "goc")}
proc = subprocess.Popen([sys.executable, str(G / "devops_cau.py")], cwd=G, env=env, stdout=subprocess.DEVNULL, stderr=open(T / "cau.err", "w"))
URL = f"http://127.0.0.1:{PORT}/phien-ban"
up = False
for _ in range(300):
    try:
        up = b"ung_dung" in urllib.request.urlopen(URL, timeout=2).read()
        if up:
            break
    except OSError:
        time.sleep(0.05)
check("AC-500 động: cầu thật lên", up)
if up:
    cham = []
    for v in range(VONG):
        bar = threading.Barrier(LUONG)
        ms = []

        def goi():
            bar.wait()
            t = time.perf_counter()
            try:
                urllib.request.urlopen(URL, timeout=10).read()
            except OSError:
                pass
            ms.append((time.perf_counter() - t) * 1000)

        ths = [threading.Thread(target=goi) for _ in range(LUONG)]
        [t.start() for t in ths]
        [t.join() for t in ths]
        print(f"     vòng {v + 1}: chậm nhất {max(ms):.0f} ms")
        cham.append(max(ms))
    check(f"AC-500 động: {VONG} vòng × {LUONG} GET đồng thời, không request nào > {NGUONG_MS} ms", max(cham) <= NGUONG_MS, f"max {max(cham):.0f} ms")
sys.exit(1 if broken else 0)
