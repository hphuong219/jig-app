#!/usr/bin/env python3
"""argo_prod.py — AC-379 (FR-237, C-PROD-1) phần cầu: phép kiểm Argo PROD nguon/argo/cum.prod_ready(ws), đăng ký vào cau/prod_access; tiến trình con
argo_token.py san-sang; src của GET /argo/bang; dang-nhap ở cụm prod làm prod_access quên dòng Argo.

    python3 man/argo/tests/argo_prod.py

Argo PROD giả trên 127.0.0.1 (/api/v1/session/userinfo điều khiển được, đếm lời gọi, ghi header Authorization); `security` giả đọc token ở tệp tạm.
Không mạng ngoài 127.0.0.1, không Keychain thật: HOME, CAU_TO_CHUC_TEP, JIG_SECURITY_BIN trỏ vào thư mục tạm (xoá khi xong).
Falsifier: thiếu token, JWT hết hạn, 401, 403, treo mà trạng thái là san_sang thì sai; JWT hết hạn mà khác het_phien, hay có lời gọi userinfo, thì sai;
Project không có env cụm prod mà prod_ready chạy tiến trình con hay gọi Argo thì sai.
"""
import base64
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

G = Path(__file__).resolve().parent.parent.parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-argo-prod-"))
GOI = []  # (đường, header Authorization)
MODE = {"m": "200", "ten": {"username": "lan@cfm", "loggedIn": True}}


class Argo(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        GOI.append((self.path, self.headers.get("Authorization") or ""))
        m = MODE["m"]
        if self.path != "/api/v1/session/userinfo":
            return self._send(404, {})
        if m == "treo":
            time.sleep(15)
            return None
        if m == "200":
            return self._send(200, MODE["ten"])
        if m == "200-false":
            return self._send(200, {"loggedIn": False})
        return self._send(int(m), {"error": "x", "message": "token Bearer " + "secret"})

    def _send(self, code, body):
        b = json.dumps(body).encode()
        try:
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(b)))
            self.end_headers()
            self.wfile.write(b)
        except OSError:
            pass


sv = ThreadingHTTPServer(("127.0.0.1", 0), Argo)
sv.daemon_threads = True
threading.Thread(target=sv.serve_forever, daemon=True).start()
URL_P = f"http://127.0.0.1:{sv.server_port}"
with socket.socket() as s_:
    s_.bind(("127.0.0.1", 0))
    URL_DONG = f"http://127.0.0.1:{s_.getsockname()[1]}"  # cổng đã đóng: kết nối bị từ chối

TOKF = T / "tok"
(T / "bin").mkdir()
(T / "bin/security").write_text(f'#!/bin/sh\ncase "$*" in *ARGO_PROD_TOKEN*) if [ -s "{TOKF}" ]; then cat "{TOKF}"; echo; exit 0; fi;; esac\nexit 44\n')
(T / "bin/security").chmod(0o755)
for k in ("ARGO_PROD_URL", "ARGO_URL", "ARGO_NONPROD_URL", "ARGO_PROD_TOKEN", "ARGO_NONPROD_TOKEN", "HTTPS_PROXY", "HTTP_PROXY", "https_proxy", "http_proxy", "JIG_PREPROD_USES", "JIG_DU_AN"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_ARGO_TOKEN=str(T / "argo.token"), JIG_SECURITY_BIN=str(T / "bin/security"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"),
                  PATH=str(T / "bin") + ":" + os.environ["PATH"], NO_PROXY="127.0.0.1")
(T / "goc").mkdir()
(T / "goc/devops.env").write_text("")

import argo_token  # noqa: E402
from cau import prod_access, workspaces  # noqa: E402
from man.argo.cau import argo  # noqa: E402
from nguon.argo import cum  # noqa: E402

sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:900] if not ok else ""))
    sai += not ok


def jwt(exp: float, **them) -> str:
    return "x." + base64.urlsafe_b64encode(json.dumps({"exp": exp, "sub": "lan-sub", **them}).encode()).decode().rstrip("=") + ".sig-bi-mat"


def tok(t: str) -> None:
    TOKF.write_text(t)


CON = []  # mỗi lần prod_ready chạy tiến trình con
_run = cum.subprocess.run


def dem_run(*a, **k):
    CON.append(a[0] if a else k.get("args"))
    return _run(*a, **k)


cum.subprocess.run = dem_run


def ready(mo=None):
    """(dòng C-PROD-1, số tiến trình con, số lời gọi userinfo, giây) của một lượt prod_ready."""
    if mo is not None:
        MODE["m"] = mo
    c0, g0, t0 = len(CON), len(GOI), time.time()
    r = cum.prod_ready("")
    return r, len(CON) - c0, len(GOI) - g0, time.time() - t0


WS = ""  # All projects: Project ClassForMe (SIT, PT, UAT, PREPROD); cụm prod chỉ khi PREPROD uses PROD
try:
    # ── đăng ký ──
    reg = prod_access._dang_ky.get("argo")
    check("AC-379", "nạp nguon.argo.cum là đăng ký argo vào prod_access, fn = cum.prod_ready, kiểm ở nền", bool(reg) and reg[0] is cum.prod_ready and reg[1] is True, reg)

    # ── Project không có env cụm prod: khong_dung, không tiến trình con, không gọi Argo ──
    os.environ["ARGO_PROD_URL"] = URL_P
    tok(jwt(time.time() + 3600))
    r, n_con, n_goi, _ = ready("200")
    check("AC-379", "Project chỉ có SIT/PT/UAT và PREPROD không dùng cụm prod: khong_dung, 0 tiến trình con, 0 lời gọi Argo",
          r["trang_thai"] == "khong_dung" and n_con == 0 and n_goi == 0, [r, n_con, n_goi])
    prod_access.forget("argo")
    v = prod_access.one(WS, "argo")
    check("AC-379", "prod_access: workspace không dùng cụm prod thì dòng argo khong_dung", v["trang_thai"] == "khong_dung", v)

    os.environ["JIG_PREPROD_USES"] = "prod"
    # ── thiếu địa chỉ ──
    os.environ.pop("ARGO_PROD_URL")
    r, n_con, n_goi, _ = ready("200")
    check("AC-379", "chưa có địa chỉ Argo PROD: thieu/chua_dat, câu Not set, 0 tiến trình con", r["trang_thai"] == "thieu" and r["ma"] == "chua_dat"
          and r["ly_do"] == cum.NOT_SET_TEXT and n_con == 0 and n_goi == 0, [r, n_con])
    os.environ["ARGO_PROD_URL"] = URL_P

    # ── thiếu token, sai dạng, JWT hết hạn: không gọi Argo ──
    tok("")
    r, n_con, n_goi, _ = ready("200")
    check("AC-379", "thiếu token: thieu/thieu_token, lý do dẫn về Setup, 0 lời gọi userinfo", r["trang_thai"] == "thieu" and r["ma"] == "thieu_token"
          and "Sign in to Argo PROD in Setup" in r["ly_do"] and n_goi == 0 and r["sua"] == "setup:prod:argo", [r, n_goi])
    tok("khong-phai-jwt")
    r, n_con, n_goi, _ = ready("200")
    check("AC-379", "token sai dạng: thieu/sai_dang, 0 lời gọi userinfo", r["trang_thai"] == "thieu" and r["ma"] == "sai_dang" and n_goi == 0, [r, n_goi])
    het = jwt(time.time() - 60)
    tok(het)
    r, n_con, n_goi, _ = ready("200")
    check("AC-379", "JWT exp đã qua: het_phien (không phải san_sang), 0 lời gọi userinfo dù Argo giả trả 200",
          r["trang_thai"] == "het_phien" and n_goi == 0 and "has ended" in r["ly_do"], [r, n_goi])

    # ── token còn hạn: một GET userinfo, Bearer ──
    T_OK = jwt(time.time() + 3600)
    tok(T_OK)
    r, n_con, n_goi, _ = ready("401")
    check("AC-379", "401: het_phien/401, đúng 1 GET userinfo mang Bearer token Argo PROD", r["trang_thai"] == "het_phien" and r["ma"] == "401" and n_goi == 1
          and GOI[-1] == ("/api/v1/session/userinfo", "Bearer " + T_OK), [r, n_goi])
    r, *_ = ready("200-false")
    check("AC-379", "200 + loggedIn:false: het_phien", r["trang_thai"] == "het_phien", r)
    r, *_ = ready("403")
    check("AC-379", "403: tu_choi/403, «Argo PROD refused this token.»", r["trang_thai"] == "tu_choi" and r["ma"] == "403" and r["ly_do"] == "Argo PROD refused this token.", r)
    r, *_ = ready("503")
    check("AC-379", "503: loi/503, «answered with an error»", r["trang_thai"] == "loi" and r["ma"] == "503" and "answered with an error" in r["ly_do"], r)
    r, n_con, n_goi, giay = ready("treo")
    check("AC-379", f"Argo treo 15 s: loi/qua_gio trong ≤ 9 s ({giay:.1f} s), lý do VPN/mạng", r["trang_thai"] == "loi" and r["ma"] == "qua_gio" and giay <= 9
          and "VPN" in r["ly_do"], [r, giay])
    os.environ["ARGO_PROD_URL"] = URL_DONG
    r, n_con, n_goi, _ = ready("200")
    check("AC-379", "kết nối bị từ chối: loi/khong_toi", r["trang_thai"] == "loi" and r["ma"] == "khong_toi", r)
    os.environ["ARGO_PROD_URL"] = URL_P

    # ── 200 + loggedIn: san_sang, danh_tinh ──
    MODE["ten"] = {"loggedIn": True, "username": "lan@cfm", "email": "e@cfm"}
    r, *_ = ready("200")
    check("AC-379", "200 + loggedIn: san_sang, danh_tinh = username, ly_do rỗng", r["trang_thai"] == "san_sang" and r["danh_tinh"] == "lan@cfm" and r["ly_do"] == "", r)
    MODE["ten"] = {"loggedIn": True, "username": "", "email": "e@cfm"}
    r, *_ = ready("200")
    check("AC-379", "username rỗng: danh_tinh = email", r["trang_thai"] == "san_sang" and r["danh_tinh"] == "e@cfm", r)
    MODE["ten"] = {"loggedIn": True, "username": "lan@cfm"}

    # ── không lộ token: dòng trả về, stdout của tiến trình con ──
    env = {k: v for k, v in os.environ.items() if k not in ("ARGO_PROD_TOKEN", "ARGO_NONPROD_TOKEN")}
    for mo in ("200", "401", "403"):
        MODE["m"] = mo
        p = subprocess.run([sys.executable, str(G / "argo_token.py"), "san-sang", "prod"], capture_output=True, text=True, timeout=15, env=env)
        r = cum.prod_ready(WS)
        check("AC-379", f"token không có trong dòng C-PROD-1 hay stdout/stderr tiến trình con ({mo})", T_OK not in json.dumps(r) and T_OK not in p.stdout + p.stderr
              and "sig-bi-mat" not in p.stdout + p.stderr and set(r) == set(prod_access.KHOA), [p.stdout[-200:], r])

    # ── qua prod_access (một đường đọc cho Setup, Connections, màn Argo) ──
    tok(het)
    prod_access.forget("argo")
    v = prod_access.one(WS, "argo", fresh=True, wait=True)
    check("AC-379", "prod_access.one(fresh, wait): JWT hết hạn → het_phien, nguon argo, sua setup:prod:argo", v["trang_thai"] == "het_phien" and v["nguon"] == "argo"
          and v["sua"] == "setup:prod:argo", v)
    tok(T_OK)
    MODE["m"] = "200"
    prod_access.forget("argo")
    v = prod_access.one(WS, "argo", fresh=True, wait=True)
    check("AC-379", "prod_access.one: token còn hạn, Argo nhận → san_sang kèm danh_tinh", v["trang_thai"] == "san_sang" and v["danh_tinh"] == "lan@cfm", v)

    # ── màn Argo: src của /argo/bang theo cụm; dang-nhap ở cụm prod làm prod_access quên dòng argo ──
    _sub = argo.subprocess.run
    tra = {"out": '{"apps": [], "khong": []}'}
    argo.subprocess.run = lambda *a, **k: subprocess.CompletedProcess(a[0] if a else [], 0, tra["out"], "")
    try:
        ws = str(workspaces.active().get("ma") or "")
        prod_access.put(ws, "argo", {"trang_thai": "tu_choi", "ma": "403", "ly_do": "Argo PROD refused this token."})
        t = argo.table("PREPROD", True)
        check("AC-379", "GET /argo/bang env cụm prod (PREPROD uses PROD) có src = dòng argo của prod_access, không token",
              (t.get("src") or {}).get("trang_thai") == "tu_choi" and (t.get("src") or {}).get("nguon") == "argo" and T_OK not in json.dumps(t), t)
        t2 = argo.table("PREPROD")
        prod_access.put(ws, "argo", {"trang_thai": "san_sang", "danh_tinh": "lan@cfm"})
        t3 = argo.table("PREPROD")
        check("AC-379", "src nằm ngoài đệm 20 s của bảng: đổi dòng prod_access là lần đọc kế tiếp thấy ngay", (t2.get("src") or {}).get("trang_thai") == "tu_choi"
              and (t3.get("src") or {}).get("trang_thai") == "san_sang", [t2.get("src"), t3.get("src")])
        t = argo.table("SIT", True)
        check("AC-379", "env cụm nonprod: không có src", "src" not in t and t.get("cum") == "nonprod", t)
        tra["out"] = '{"loi": "dang-nhap"}'
        argo.child("why", "preprod", "preprod-cfm-x")
        check("AC-379", "child trả dang-nhap ở cụm prod: prod_access quên dòng argo (lượt sau kiểm lại → het_phien)", prod_access.peek("argo", ws) is None, prod_access.peek("argo", ws))
        prod_access.put(ws, "argo", {"trang_thai": "san_sang", "danh_tinh": "lan@cfm"})
        argo.child("why", "sit", "sit-cfm-x")
        check("AC-379", "dang-nhap ở cụm nonprod không đụng dòng Argo PROD", (prod_access.peek("argo", ws) or {}).get("trang_thai") == "san_sang", prod_access.peek("argo", ws))
    finally:
        argo.subprocess.run = _sub
finally:
    cum.subprocess.run = _run
    prod_access.forget("argo")
    prod_access.register("argo", cum.prod_ready)  # trả lại đăng ký thật (bẫy setup_cau.py: _cache 60 s, fn giả sống sót sang test khác)
    sv.shutdown()
    shutil.rmtree(T, ignore_errors=True)

print("argo_prod: " + ("đúng" if not sai else f"hỏng {sai}"))
sys.exit(1 if sai else 0)
