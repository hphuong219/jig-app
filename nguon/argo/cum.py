"""Nguồn Argo theo cụm (FR-172, FR-199, phía cầu): trạng thái token của cụm mà một env đi tới, cho chip token ở đầu màn Argo (M-A7).
Không có token nào đi qua tệp này: cầu chỉ biết có token không và còn bao nhiêu phút (argo_token.status đọc Keychain; cụm PROD là ARGO_PROD_TOKEN, FR-237).
Không có câu chữ của màn ngoài câu Not set chung của cụm (to_chuc.NOT_SET) và lý do C-PROD-1 của Argo PROD (AC-379, prod_ready).
prod_ready(ws): phép kiểm C-PROD-1 của Argo PROD, đăng ký vào cau/prod_access ở cuối tệp (ai nạp nguon.argo.cum cũng có đăng ký). Token chỉ ở tiến trình con
argo_token.py san-sang (FR-122); bộ đệm là của prod_access.view() (tốt 60 s, lỗi 15 s), ở đây không đệm riêng."""

from __future__ import annotations

import json
import subprocess
import sys
import time
from pathlib import Path

import argo_token
import to_chuc
from argo_token import status as argo_status
from cau import owner, prod_access, workspaces

NOT_SET_TEXT = "Argo PROD: Not set. Add its address in Setup › General."


def token_state(env: str) -> dict:
    """{cum, co, con_phut, not_set}: token Argo của cụm của env. Cụm PROD: Keychain ARGO_PROD_TOKEN (Q-M10, FR-237)."""
    which = to_chuc.cluster(env)
    if which == "prod" and not to_chuc.cluster_url("argo", "prod"):
        return {"cum": which, "co": False, "con_phut": 0, "not_set": True}
    k = argo_status(which)
    return {"cum": which, "co": bool(k.get("co")) and k.get("con_phut", 0) > 0, "con_phut": int(k.get("con_phut") or 0), "not_set": False}


# ── AC-379 (FR-237, C-PROD-1): Argo PROD có sẵn sàng cho workspace này không ──
READY_LIMIT = 8  # giây: tiến trình con tự dừng ở 7 s (argo_token.READY_LIMIT)
SETUP_FIX = "setup:prod:argo"
SIGN_IN = "Sign in to Argo PROD in Setup."
READY_TEXT = {  # (trang_thai, ma) → ly_do; bảng §4 của xet/jig-svc-argo.md (PRD bỏ phiên PROD)
    ("thieu", "chua_dat"): NOT_SET_TEXT, ("thieu", "thieu_token"): "No Argo PROD token. " + SIGN_IN,
    ("thieu", "sai_dang"): "The saved Argo PROD token is not a sign-in token. " + SIGN_IN,
    "het_phien": "Your Argo PROD sign-in has ended. " + SIGN_IN, "tu_choi": "Argo PROD refused this token.",
    ("loi", "qua_gio"): "Cannot reach Argo PROD. Check your VPN or network.", ("loi", "khong_toi"): "Cannot reach Argo PROD. Check your VPN or network.",
    "loi": "Argo PROD answered with an error. Try again.",
}


def _ready_row(trang_thai: str, ma: str | None = None, danh_tinh: str | None = None) -> dict:
    ly = "" if trang_thai == "san_sang" else READY_TEXT.get((trang_thai, ma)) or READY_TEXT.get(trang_thai) or READY_TEXT["loi"]
    return {"nguon": "argo", "trang_thai": trang_thai, "ma": ma, "ly_do": ly, "danh_tinh": danh_tinh, "sua": SETUP_FIX, "luc": int(time.time())}


def prod_configured(ws: str = "") -> bool:
    """AC-413 (D-80, FR-242, FR-246): Argo PROD «đã cấu hình» = có URL Argo PROD (biến ARGO_PROD_URL, Setup, devops.env; của cả máy, ws không tính).
    Một luật cho tab PROD của màn (argo.envs) và «co» của C-PROD-1 (prod_access). Chỉ đọc tệp, biến: không mạng, không tiến trình con."""
    return bool(to_chuc.cluster_url("argo", "prod"))


def _prod_project(ws: str) -> str:
    """Project đầu tiên của workspace (chỉ để đặt JIG_DU_AN cho tiến trình con; địa chỉ, token Argo PROD là của cả máy); không có thì rỗng."""
    for c in (workspaces.find(ws or "") or {}).get("du_an") or []:
        if c:
            return str(c)
    return ""


def _child_env(project: str) -> dict:
    """FR-122: tiến trình con không mang token Argo từ cầu; argo_token.py tự đọc ARGO_PROD_TOKEN ở Keychain."""
    return {k: v for k, v in owner.child_env(project).items() if k not in argo_token.TOKEN_VAR.values()}


def prod_ready(ws: str) -> dict:
    """C-PROD-1 của Argo PROD. AC-413 (D-80): Project khai PROD hay không không tính; khong_dung do prod_access sinh khi co (prod_configured) sai.
    Chưa có địa chỉ Argo PROD: thieu/chua_dat, không gọi gì (phòng hờ). Có địa chỉ: một tiến trình con argo_token.py san-sang prod (≤ READY_LIMIT giây;
    quá thì loi/qua_gio). Trả đúng khoá C-PROD-1, không token."""
    if not prod_configured(ws):
        return _ready_row("thieu", "chua_dat")
    code = _prod_project(ws)
    try:
        r = subprocess.run([sys.executable, str(Path(argo_token.__file__).resolve()), "san-sang", "prod"], capture_output=True, text=True,
                           timeout=READY_LIMIT, env=_child_env(code))
        k = json.loads((r.stdout or "").strip().splitlines()[-1])
    except subprocess.TimeoutExpired:
        return _ready_row("loi", "qua_gio")
    except (OSError, subprocess.SubprocessError, IndexError, ValueError):
        return _ready_row("loi")
    if not isinstance(k, dict) or k.get("trang_thai") not in ("san_sang", "thieu", "het_phien", "tu_choi", "loi"):
        return _ready_row("loi")
    ma = k.get("ma") if isinstance(k.get("ma"), str) else None
    who = k.get("danh_tinh") if isinstance(k.get("danh_tinh"), str) and k["danh_tinh"].strip() else None
    return _ready_row(k["trang_thai"], ma, who if k["trang_thai"] == "san_sang" else None)


prod_access.register("argo", prod_ready, co=prod_configured)  # AC-413: một luật «đã cấu hình» với argo.envs()
