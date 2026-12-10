#!/usr/bin/env python3
"""phien_ban.py — FR-251, AC-406: /phien-ban báo số bản của app đã chạy cầu (JIG_SO), để bản sau nhận ra cầu mồ côi khác bản.

    python3 tests/phien_ban.py

Gọi thẳng cau.core.ROUTES với handler giả. Không gọi mạng, HOME trỏ vào thư mục tạm. Phần app (main.swift) ở tests/bat_bien.py AC-406.
"""
import atexit
import os
import shutil
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-phien-ban-"))
atexit.register(shutil.rmtree, T, True)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"))
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))
os.environ.pop("JIG_SO", None)

from cau import core  # noqa: E402

hong = 0


def kiem(ten: str, ok: bool, chi: object = "") -> None:
    global hong
    print(("ok   " if ok else "HONG ") + ten + (f" | {chi}" if not ok else ""))
    hong += not ok


class H:
    def __init__(self):
        self.ra = None

    def _json(self, d):
        self.ra = d


def phien_ban() -> dict:
    h = H()
    core.ROUTES[("GET", "/phien-ban")](h, {})
    return h.ra


d = phien_ban()
kiem("AC-406 không có JIG_SO (cầu chạy từ repo): so rỗng", isinstance(d, dict) and d.get("so") == "", d)
kiem("AC-406 giữ khoá ung_dung (main.swift kiemCau, tests/ma_nho.py đọc)", isinstance(d, dict) and d.get("ung_dung") == "cfm-devops", d)

os.environ["JIG_SO"] = "123"
d = phien_ban()
kiem("AC-406 JIG_SO=123: so == '123'", d.get("so") == "123" and d.get("ung_dung") == "cfm-devops", d)
os.environ["JIG_SO"] = "20261210120000"
d = phien_ban()
kiem("AC-406 so đọc env lúc trả lời, không chép lúc nạp module", d.get("so") == "20261210120000", d)
os.environ.pop("JIG_SO")

sys.exit(1 if hong else 0)
