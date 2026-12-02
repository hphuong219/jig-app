#!/usr/bin/env python3
"""touch_id.py — FR-102 Touch ID thay mã xác nhận ở cầu: cau/codes.touch_id, POST /ma/touch-id; và phần app (app/main.swift) đọc bằng chữ.

    python3 tests/touch_id.py

Không gọi mạng; HOME, CAU_MA_TEP trỏ vào thư mục tạm; đồng hồ giả cho mốc hết hạn (D-15: 15 phút).
"""
import json
import os
import re
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-tid-"))
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"))
(T / "goc").mkdir()
from cau import codes  # noqa: E402

sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:400] if not ok else ""))
    sai += not ok


now = [1_000_000.0]
codes.code_clock = lambda: now[0]
codes.APP_KEY = "khoa-app-thu"  # FR-215: khoá app ở lõi (codes)
check("FR-102", "chưa đặt mã: Touch ID không thay được mã chưa có", "No confirmation code" in codes.touch_id("khoa-app-thu").get("loi", ""))
codes.save_code("ma-xac-nhan-1")
check("FR-102", "khoá sai (trang tự gọi, không có khoá của app): từ chối, không nhớ", codes.touch_id("").get("loi") == "Use Touch ID from the Jig app." and codes.touch_id("doan") .get("loi")
      and codes.check_code("") == "Type the confirmation code.")
k = codes.touch_id("khoa-app-thu")
check("FR-102", "Touch ID qua: cầu nhớ như gõ đúng mã, cùng hạn 15 phút (FR-88, D-15), trả giờ hết hạn cho trang", k.get("ok") and k.get("nho") and k.get("den") == int(now[0] + codes.REMEMBER_SECONDS) and codes.REMEMBER_SECONDS == 900 and codes.check_code("") is None, k)
nk = (T / "nk.log").read_text(encoding="utf-8")
check("FR-102", "nhật ký ghi nhớ mã bằng Touch ID, không có khoá", "touch-id" in nk and "khoa-app-thu" not in nk, nk[-300:])
now[0] += 300
codes.touch_id("khoa-app-thu")
check("FR-102", "đang nhớ thì Touch ID không gia hạn (như gõ lại khi đang nhớ)", codes.code_memory_view()["den"] == int(1_000_000 + codes.REMEMBER_SECONDS))
now[0] += codes.REMEMBER_SECONDS - 300 + 1
check("FR-102", "hết hạn nhớ thì phải xác nhận lại", codes.check_code("") == "Type the confirmation code.")
for _ in range(codes.WRONG_MAX):
    codes.check_code("sai-ma-mot-lan")
check("FR-102", "đang khoá vì gõ sai nhiều lần: Touch ID cũng không qua", "Locked" in codes.touch_id("khoa-app-thu").get("loi", ""))
src = (G / "cau/core.py").read_text(encoding="utf-8")  # FR-215: đường của khung
check("FR-102", "cầu có POST /ma/touch-id đọc khoá ở header X-Jig-App", '"/ma/touch-id"' in src and 'codes.touch_id(h.headers.get("X-Jig-App", ""))' in src)
sw = (G / "app/main.swift").read_text(encoding="utf-8")
blk = sw[sw.index("// MARK: touch-id"):sw.index("// MARK: het-touch-id")]
check("FR-102", "app: chỉ sinh trắc (không lui về mật khẩu máy), chỉ nhận khung cùng origin của cầu, gửi khoá app ở header, trang nhận câu trả lời",
      blk.count(".deviceOwnerAuthenticationWithBiometrics") == 2 and ".deviceOwnerAuthentication," not in blk and "securityOrigin.host == cau.host" in blk
      and 'forHTTPHeaderField: "X-Jig-App"' in blk and "WKScriptMessageHandlerWithReply" in blk
      and re.search(r'addScriptMessageHandler\(TouchIdNhan\(cau: GOC, tepKhoa: TEP_KHOA_APP\), contentWorld: \.page, name: "touchId"\)', sw))
print("XANH" if not sai else f"HONG {sai}")
sys.exit(1 if sai else 0)
