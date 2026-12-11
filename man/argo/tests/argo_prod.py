#!/usr/bin/env python3
"""argo_prod.py — AC-379 (FR-237, C-PROD-1) phần cầu: phép kiểm Argo PROD nguon/argo/cum.prod_ready(ws), đăng ký vào cau/prod_access; tiến trình con
argo_token.py san-sang; src của GET /argo/bang; dang-nhap ở cụm prod làm prod_access quên dòng Argo.

    python3 man/argo/tests/argo_prod.py

Argo PROD giả trên 127.0.0.1 (/api/v1/session/userinfo điều khiển được, đếm lời gọi, ghi header Authorization); `security` giả đọc token ở tệp tạm.
Không mạng ngoài 127.0.0.1, không Keychain thật: HOME, CAU_TO_CHUC_TEP, JIG_SECURITY_BIN trỏ vào thư mục tạm (xoá khi xong).
Falsifier: thiếu token, JWT hết hạn, 401, 403, treo mà trạng thái là san_sang thì sai; JWT hết hạn mà khác het_phien, hay có lời gọi userinfo, thì sai;
Project không có env cụm prod mà prod_ready chạy tiến trình con hay gọi Argo thì sai.
AC-380 (C-PROD-2 theo app): GET /argo/quyen hỏi can-i sync, delete từng app của bảng cầu (argo_token.py quyen, tiến trình con thật, Argo giả).
Falsifier: app sync được mà delete không lại ra delete true; can-i 500 ra true/false; hai lần trong 5 phút hỏi lại Argo; > 6 hay chỉ 1 lời gọi cùng lúc;
403 lúc Sync mà lần sau vẫn sync true hay sync_plan vẫn mở; env nonprod hay app ngoài bảng có lời gọi can-i.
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
CAN: dict = {}  # AC-380: app -> {act: "yes"|"no"|"500"}
CAN_GOI: list = []  # (act, project, app) mỗi lời gọi can-i
CAN_DANG = [0, 0]  # đang chạy, cao nhất
CAN_CHAM = [0.0]
CAN_MODE = [""]
CAN_LOCK = threading.Lock()


class Argo(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        GOI.append((self.path, self.headers.get("Authorization") or ""))
        m = MODE["m"]
        if self.path.startswith("/api/v1/account/can-i/"):  # AC-380: …/can-i/applications/<act>/<project>/<app>
            return self._can_i(self.path.split("/")[6:])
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

    def _can_i(self, part):
        act, proj, app = (part + ["", "", ""])[:3]
        with CAN_LOCK:
            CAN_GOI.append((act, proj, app))
            CAN_DANG[0] += 1
            CAN_DANG[1] = max(CAN_DANG[1], CAN_DANG[0])
        try:
            time.sleep(CAN_CHAM[0])
            v = CAN.get(app, {}).get(act)
            if CAN_MODE[0] == "401":
                return self._send(401, {"message": "expired"})
            if v is None or v == "500":
                return self._send(500, {"message": "boom"})
            return self._send(200, {"value": v})
        finally:
            with CAN_LOCK:
                CAN_DANG[0] -= 1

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
    # ── AC-421 (FR-246, D-80): prod_access áp dụng argo theo URL Argo PROD, không theo «Project khai PROD» ──
    # prod_ready giả đếm lượt gọi (cum.prod_ready thật còn trả khong_dung theo Project tới AC-413); trả lại đăng ký thật ngay sau khối.
    GIA = []

    def ready_gia(ws):
        GIA.append(ws)
        return cum._ready_row("het_phien")

    try:
        prod_access.register("argo", ready_gia)
        prod_access.forget("argo")
        c0 = len(CON)
        v = prod_access.one(WS, "argo", fresh=True, wait=True)
        check("AC-421", "Project không khai PROD, có URL Argo PROD: dòng argo khác khong_dung, co True, prod_ready được gọi đúng 1 lần, 0 tiến trình con thật",
              v["trang_thai"] != "khong_dung" and v.get("co") is True and len(GIA) == 1 and len(CON) == c0 and prod_access.cau_hinh(WS, "argo") is True, [v, GIA])
        os.environ.pop("ARGO_PROD_URL")
        prod_access.forget("argo")
        GIA.clear()
        c0 = len(CON)
        v = prod_access.one(WS, "argo", fresh=True, wait=True)
        check("AC-421", "không URL Argo PROD (biến, Setup, devops.env rỗng): dòng argo khong_dung, co False, prod_ready không được gọi, 0 tiến trình con",
              v["trang_thai"] == "khong_dung" and v.get("co") is False and not GIA and len(CON) == c0 and prod_access.cau_hinh(WS, "argo") is False, [v, GIA])
    finally:
        os.environ["ARGO_PROD_URL"] = URL_P
        prod_access.forget("argo")
        prod_access.register("argo", cum.prod_ready)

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

    # ── AC-380 (C-PROD-2 theo app): GET /argo/quyen qua argo_token.py quyen (tiến trình con thật), đệm argo-cani 5 phút, học 403 ──
    import du_an  # noqa: E402
    from cau import runner  # noqa: E402
    from man.argo import cau as man_argo  # noqa: E402

    shutil.copytree(G / "bo-skill/argo", T / "goc/.skills/argo")  # skill thật (req, die) cho tiến trình con argo_token.py quyen
    tok(T_OK)
    MODE["m"] = "200"
    ws = str(workspaces.active().get("ma") or "")
    E = "PREPROD"  # Project ClassForMe; PREPROD uses PROD (JIG_PREPROD_USES=prod) → cụm prod
    PA, PB, PC, PD, PE = (f"preprod-cfm-{x}-svc" for x in ("a", "b", "c", "d", "e"))
    CAN.clear()
    CAN.update({PA: {"sync": "yes", "delete": "no"}, PB: {"sync": "yes", "delete": "yes"}, PC: {"sync": "500", "delete": "500"},
                PD: {"sync": "no", "delete": "yes"}, PE: {"sync": "yes", "delete": "yes"}})
    row = lambda ten, proj: {"ten": ten, "repo": ten[12:], "sync": "OutOfSync", "health": "Healthy", "du_an_argo": proj, "pods": []}
    bang = {"apps": [row(PA, "cfm"), row(PB, "cfm"), row(PC, "cfm-x"), row(PD, "cfm"), row(PE, "cfm")], "khong": []}
    _sub = argo.subprocess.run
    argo.subprocess.run = lambda *a, **k: (subprocess.CompletedProcess(a[0], 0, json.dumps(bang), "") if "app-bang" in a[0] else _sub(*a, **k))
    try:
        one = argo_token.one_app(None, {"metadata": {"name": PA}, "spec": {"project": "cfm"}, "status": {}}, "a-svc")
        check("AC-380", "argo_token.one_app có du_an_argo = spec.project (đã có trong GET /applications)", one.get("du_an_argo") == "cfm", one)
        t = argo.table(E, True)
        check("AC-380", "GET /argo/bang chép du_an_argo của từng app vào dòng", [a.get("du_an_argo") for a in t.get("apps") or []] == ["cfm", "cfm", "cfm-x", "cfm", "cfm"], t)
        check("AC-380", "route GET /argo/quyen, SCOPE project_get", ("GET", "/argo/quyen") in man_argo.ROUTES and man_argo.SCOPE.get(("GET", "/argo/quyen")) == "project_get")

        # src chưa san_sang: không hỏi Argo, mọi quyền rỗng, ly_do của nguồn
        prod_access.put(ws, "argo", {"trang_thai": "het_phien", "ma": "401", "ly_do": "Argo CD PROD sign-in has expired."})
        n0 = len(CAN_GOI)
        r = argo.quyen(E)
        check("AC-380", "Argo PROD chưa san_sang: 0 can-i, quyen rỗng, ly_do của C-PROD-1", len(CAN_GOI) == n0 and r.get("quyen") == {} and "expired" in r.get("ly_do", "")
              and (r.get("src") or {}).get("trang_thai") == "het_phien", r)

        prod_access.put(ws, "argo", {"trang_thai": "san_sang", "danh_tinh": "lan@cfm"})
        argo.can_i_forget()
        CAN_CHAM[0] = 0.25
        n0 = len(CAN_GOI)
        r = argo.quyen(E)
        CAN_CHAM[0] = 0.0
        qa = lambda r, app: ((r.get("quyen") or {}).get(app) or {}).get("quyen")
        ly = lambda r, app: ((r.get("quyen") or {}).get(app) or {}).get("ly_do")
        check("AC-380", "A sync yes, delete no → {sync:true, delete:false}, lý do DELETE_NO", qa(r, PA) == {"sync": True, "delete": False} and ly(r, PA)["delete"] == argo.DELETE_NO
              and ly(r, PA)["sync"] == "", r)
        check("AC-380", "B cả hai yes → {true, true}; D sync no → lý do «cannot sync»", qa(r, PB) == {"sync": True, "delete": True} and qa(r, PD) == {"sync": False, "delete": True}
              and ly(r, PD)["sync"] == "Your Argo account cannot sync this app.", r)
        check("AC-380", "C can-i 500 → {null, null}, lý do «Permission not checked» (không đoán true/false)", qa(r, PC) == {"sync": None, "delete": None}
              and ly(r, PC) == {"sync": "Permission not checked", "delete": "Permission not checked"}, r)
        moi = CAN_GOI[n0:]
        check("AC-380", "đúng 10 can-i (5 app × sync, delete) theo project của từng app", len(moi) == 10 and ("sync", "cfm-x", PC) in moi and ("delete", "cfm", PA) in moi, moi)
        check("AC-380", f"song song: cao nhất {CAN_DANG[1]} lời gọi cùng lúc, > 1 và ≤ 6 (pool TREE_PAR)", 1 < CAN_DANG[1] <= 6, CAN_DANG)
        check("AC-380", "không token trong kết quả", T_OK not in json.dumps(r) and "sig-bi-mat" not in json.dumps(r))

        n0 = len(CAN_GOI)
        r2 = argo.quyen(E)
        check("AC-380", "lần hai trong 5 phút: 0 can-i cho app đã có câu chắc (chỉ C lỗi được hỏi lại), cùng kết quả",
              all(x[2] == PC for x in CAN_GOI[n0:]) and qa(r2, PA) == qa(r, PA) and qa(r2, PB) == qa(r, PB), CAN_GOI[n0:])
        CAN[PA]["delete"] = "yes"
        n0 = len(CAN_GOI)
        r3 = argo.quyen(E, True)
        check("AC-380", "Refresh (moi): bỏ đệm của env, hỏi lại cả 5 app, thấy quyền mới", len(CAN_GOI) - n0 == 10 and qa(r3, PA) == {"sync": True, "delete": True}, CAN_GOI[n0:])
        CAN[PA]["delete"] = "no"
        prod_access.put(ws, "argo", {"trang_thai": "san_sang", "danh_tinh": "khac@cfm"})
        n0 = len(CAN_GOI)
        r4 = argo.quyen(E)
        check("AC-380", "danh tính Argo đổi (token người khác): khoá đệm đổi, hỏi lại", len(CAN_GOI) - n0 == 10 and qa(r4, PA) == {"sync": True, "delete": False}, CAN_GOI[n0:])
        prod_access.put(ws, "argo", {"trang_thai": "san_sang", "danh_tinh": "lan@cfm"})

        # App trang nêu mà không có trong bảng của cầu: không hỏi (trang chỉ gửi env)
        n0 = len(CAN_GOI)
        r5 = man_argo.ROUTES[("GET", "/argo/quyen")]
        got = {}
        r5(type("H", (), {"_json": lambda self, d: got.update(d)})(), {"env": [E], "app": ["preprod-cfm-la-svc"], "moi": ["1"]})
        check("AC-380", "route: app lạ trong query không được hỏi, chỉ app của bảng", "preprod-cfm-la-svc" not in {x[2] for x in CAN_GOI[n0:]} and "preprod-cfm-la-svc" not in got.get("quyen", {})
              and set(got.get("quyen", {})) == {PA, PB, PC, PD, PE}, [CAN_GOI[n0:], got])

        # env nonprod: không có lời gọi can-i
        n0 = len(CAN_GOI)
        r6 = argo.quyen("SIT", True)
        check("AC-380", "env nonprod: không hỏi can-i, cum nonprod, src null", len(CAN_GOI) == n0 and r6 == {"env": "SIT", "cum": "nonprod", "src": None, "quyen": {}}, r6)
        check("AC-380", "env lạ: từ chối", argo.quyen("XYZ").get("loi") == "env")

        # 403 lúc Sync (can-i nói yes): lần sau quyen A sync false, sync_plan(A) từ chối ở cầu
        argo.subprocess.run = lambda *a, **k: (subprocess.CompletedProcess(a[0], 0, json.dumps(bang), "") if "app-bang" in a[0]
                                               else subprocess.CompletedProcess(a[0], 0, '{"loi": "quyen"}', "") if "sync" in a[0] or "app-ds" in a[0] else _sub(*a, **k))
        argo.table(E, True)
        argo.sync_plans["ma-thu-380"] = {"app": PB, "repo": "b-svc", "env": E, "go": "PROD", "ban": "abc", "luc": time.time()}
        du_an.pin()  # đường ghi đòi phạm vi Project (owner.need_scope) như request có header
        k = argo.sync_run("ma-thu-380", "PROD", "")
        n0 = len(CAN_GOI)
        r7 = argo.quyen(E)
        check("AC-380", "Sync bị 403 (can-i nói yes): lần sau quyen B sync false, không hỏi lại Argo mới biết", k.get("kieu") == "quyen" and qa(r7, PB) == {"sync": False, "delete": True}
              and not [x for x in CAN_GOI[n0:] if x[2] == PB], [k, qa(r7, PB)])
        r8 = argo.quyen(E, True)
        check("AC-380", "Refresh không xoá điều học từ 403 (giữ 5 phút)", qa(r8, PB)["sync"] is False, qa(r8, PB))
        sp = argo.sync_plan(PB)
        check("AC-380", "sync_plan(B) sau 403: cầu từ chối kieu quyen (POST thẳng không qua), không mở kế hoạch", sp.get("kieu") == "quyen" and "ma" not in sp, sp)
        sp = argo.sync_plan(PD)
        check("AC-380", "sync_plan(D) can-i sync «no» trong đệm: từ chối", sp.get("kieu") == "quyen", sp)

        # can-i 401: cả lệnh dang-nhap, prod_access quên dòng argo, quyền null
        argo.can_i_forget()
        CAN_MODE[0] = "401"
        r9 = argo.quyen(E)
        CAN_MODE[0] = ""
        check("AC-380", "can-i 401: loi_quyen dang-nhap, mọi quyền null, prod_access quên dòng argo", r9.get("loi_quyen") == "dang-nhap" and qa(r9, PA) == {"sync": None, "delete": None}
              and prod_access.peek("argo", ws) is None, [r9.get("loi_quyen"), qa(r9, PA)])
    finally:
        argo.subprocess.run = _sub
        argo.can_i_forget()
finally:
    cum.subprocess.run = _run
    prod_access.forget("argo")
    prod_access.register("argo", cum.prod_ready)  # trả lại đăng ký thật (bẫy setup_cau.py: _cache 60 s, fn giả sống sót sang test khác)
    sv.shutdown()
    shutil.rmtree(T, ignore_errors=True)

print("argo_prod: " + ("đúng" if not sai else f"hỏng {sai}"))
sys.exit(1 if sai else 0)
