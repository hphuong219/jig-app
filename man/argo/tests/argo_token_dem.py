#!/usr/bin/env python3
"""argo_token_dem.py — AC-718 (phần Argo của AC-502, FR-271, D-111): argo_token.status lấy cờ có/không và exp qua keychain.info (đệm 20 s của cầu,
không value), thứ tự nguồn như read_token. Cầu thật (man/argo/cau/argo.table, nguon/argo/login), tiến trình con của bảng thay bằng hàm giả (chỉ đếm
`security` của cầu); `security` giả tests/fake_security.py ghi mỗi lần gọi một dòng (FAKE_SECURITY_LOG).

    python3 man/argo/tests/argo_token_dem.py

Không mạng, không Keychain thật: HOME, JIG_SECURITY_BIN, JIG_KEYCHAIN, CAU_ARGO_TOKEN trỏ vào thư mục tạm (xoá khi xong).
Falsifier:
  (a) GET /argo/bang?env=SIT (argo.table) lần hai trong 20 s mà cầu gọi `security` > 0 lần là sai (mã cũ: 1); /argo/trang-thai ngay sau cũng vậy;
  (b) con_phut khác cách tính cũ (int((exp - now) // 60), sàn 0) trên cùng JWT là sai; value không phải JWT, JWT hết hạn, không có mục: khác bản cũ là sai;
      prod: biến ARGO_PROD_TOKEN của tiến trình không đi trước Keychain là sai;
  (c) Keychain từ chối (Deny): không lui về tệp của bản cũ như read_token là sai; lượt từ chối nằm lại trong đệm (cho phép lại mà status vẫn theo tệp) là sai;
  (d) run_argo_login rc 0, tiến trình con ghi Keychain: argo_view() ngay sau (đệm «không có» còn ấm) vẫn co false là sai.

AC-719 (phần Argo của AC-503, D-127, E-K6): tiến trình con thật `argo_token.py` (skill argo của repo, Argo giả trên 127.0.0.1, `security` giả có log):
  (e) con Argo nonprod gọi `security` > 4 lần, prod (PROD, PREPROD theo cụm PROD) > 5 lần là sai (app-xem, why, app-bang, quyen, sync, app-ds);
  (f) một con đọc cùng một tên > 1 lần (log theo -a) là sai; kể cả khi ARGO_NONPROD_TOKEN đặt sẵn lúc gọi con (M-ST16: Keychain không vào _con, mã cũ 2)
      Keychain từ chối mọi lệnh (lượt lỗi không vào _con): ARGO_PROD_TOKEN > 1, ARGO_NONPROD_TOKEN > 2 dòng (export_env + một; có tệp bản cũ: mã cũ 3) là sai;
  (g) 16 tổ hợp có/không của 4 nguồn token (Keychain nonprod, tệp bản cũ, Keychain prod, biến ARGO_PROD_TOKEN đặt sẵn): JSON của app-xem SIT, app-xem PROD
      và lệnh trạng thái khác bảng chụp từ mã cũ (GOLDEN dưới đây) là sai;
  (h) cầu dựng biến cho con (man/argo/cau/argo.child_env) mà còn ARGO_NONPROD_TOKEN hay ARGO_PROD_TOKEN là sai;
  (i) why PROD (pool AC-708 mở 4 phần) mà log có > 1 dòng -a ARGO_PROD_TOKEN, hay pool không chạy (thiếu resource-tree, events, can-i) là sai.
ARGO_TOKEN_CON=<đường argo_token.py khác> chạy (e)–(i) trên bản đó (để thấy falsifier đỏ trên mã cũ).
"""
import base64
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

G = Path(__file__).resolve().parent.parent.parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-argo-dem-"))
FAKE = G / "tests/fake_security.py"
KC, LOG = T / "kc/jig-test.keychain", T / "security.jsonl"
KC.parent.mkdir()
(T / "goc").mkdir()
(T / "cfg").mkdir()
for k in ("ARGO_NONPROD_TOKEN", "ARGO_PROD_TOKEN", "FAKE_SECURITY_DENY", "FAKE_SECURITY_CHAM", "ARGO_PROD_URL"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_ARGO_TOKEN=str(T / "cfg/argo-nonprod.token"), CAU_MA_TEP=str(T / "cfg/ma.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"), CAU_AWS_PY=str(T / "khong-co.py"),
                  JIG_SECURITY_BIN=str(FAKE), JIG_KEYCHAIN=str(KC), FAKE_SECURITY_LOG=str(LOG), ARGO_NONPROD_URL="http://127.0.0.1:9")
FAKE.chmod(FAKE.stat().st_mode | 0o111)

import argo_token  # noqa: E402
import du_an  # noqa: E402
import keychain  # noqa: E402
from cau import runner  # noqa: E402
from man.argo.cau import argo  # noqa: E402
from nguon.argo import login  # noqa: E402

sai = 0
MA = "AC-718 (AC-502)"


def check(ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + MA + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:400] if not ok else ""))
    sai += not ok


def jwt(exp) -> str:
    return "h." + base64.urlsafe_b64encode(json.dumps({"exp": exp}).encode()).decode().rstrip("=") + ".s"


def calls() -> int:
    return len(LOG.read_text().splitlines()) if LOG.exists() else 0


def put(name: str, v: str) -> None:
    keychain.put(name, v)  # put tự forget (Setup, AC-502)


def old_status(t: str) -> dict:
    """Cách tính của status trước AC-718 trên một value (bản chép, để so)."""
    if not t:
        return {"co": False, "con_phut": 0}
    try:
        part = t.split(".")[1]
        e = json.loads(base64.urlsafe_b64decode(part + "=" * (-len(part) % 4)))["exp"]
    except (IndexError, KeyError, ValueError):
        return {"co": False, "con_phut": 0}
    return {"co": True, "con_phut": max(0, int((e - time.time()) // 60))}


BANG: list = []
CON = Path(os.environ.get("ARGO_TOKEN_CON") or G / "argo_token.py")
GOI: list = []  # (luồng, đường) của Argo giả
GOLDEN = {  # (g) chụp từ mã cũ (HEAD + AC-707/706/514/718 + keychain AC-503; kiểm lại bằng ARGO_TOKEN_CON): khoá «np tệp prod biến» (1 có, 0 không) -> [app-xem SIT, app-xem PROD, trạng thái]
    "0000": ["dang-nhap", "dang-nhap", False], "0001": ["dang-nhap", "ok", False], "0010": ["dang-nhap", "ok", False], "0011": ["dang-nhap", "ok", False],
    "0100": ["ok", "dang-nhap", True], "0101": ["ok", "ok", True], "0110": ["ok", "ok", True], "0111": ["ok", "ok", True],
    "1000": ["ok", "dang-nhap", True], "1001": ["ok", "ok", True], "1010": ["ok", "ok", True], "1011": ["ok", "ok", True],
    "1100": ["ok", "dang-nhap", True], "1101": ["ok", "ok", True], "1110": ["ok", "ok", True], "1111": ["ok", "ok", True]}


class ArgoGia(BaseHTTPRequestHandler):
    """Argo giả đủ cho app-xem, why, app-bang, quyen, sync, app-ds: mọi tên app đều có; ghi (luồng, đường) mỗi request."""
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def tra(self, body):
        b = json.dumps(body).encode()
        self.send_response(200)
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def app(self, ten):
        return {"metadata": {"name": ten}, "spec": {"project": "cfm", "destination": {"namespace": "sit"}, "source": {"targetRevision": "main", "path": "k8s"}},
                "status": {"sync": {"status": "Synced", "revision": "f" * 40}, "health": {"status": "Healthy"}, "summary": {"images": ["reg/x:rc-1"]}, "resources": []}}

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        GOI.append(u.path)
        time.sleep(0.05)
        if u.path == "/api/v1/applications":
            return self.tra({"items": [self.app("sit-cfm-x"), self.app("prod-cfm-x"), self.app("preprod-cfm-x")]})
        if u.path.startswith("/api/v1/account/can-i/"):
            return self.tra({"value": "yes"})
        n = u.path.removeprefix("/api/v1/applications/").split("/")
        tail = n[1] if len(n) > 1 else ""
        if tail == "resource-tree":
            return self.tra({"nodes": []})
        if tail in ("events", "managed-resources"):
            return self.tra({"items": []})
        if tail == "revisions":
            return self.tra({"author": "Lan <lan@example.test>", "message": "m"})
        return self.tra(self.app(n[0]))

    def do_POST(self):
        GOI.append(urllib.parse.urlparse(self.path).path)
        self.rfile.read(int(self.headers.get("Content-Length") or 0))
        return self.tra({})


def chay_con(*argv, them=None, bo=()):
    """Chạy con thật một lần trên log security sạch. Trả (dòng JSON cuối, danh sách tên -a theo thứ tự)."""
    LOG.write_text("")
    GOI.clear()
    env = {k: v for k, v in os.environ.items() if k not in bo}
    env.update(them or {})
    r = subprocess.run([sys.executable, str(CON), *argv], capture_output=True, text=True, timeout=60, env=env, cwd=str(G))
    names = []
    for line in LOG.read_text().splitlines():
        a = json.loads(line)
        a = a.get("argv", a) if isinstance(a, dict) else a
        names += [a[i + 1] for i, x in enumerate(a[:-1]) if x == "-a"]
    try:
        out = json.loads((r.stdout.strip().splitlines() or ["{}"])[-1])
    except ValueError:
        out = {"loi": "khong-json", "stdout": r.stdout[-200:], "stderr": r.stderr[-300:]}
    return out, names


def con_test():
    sv = ThreadingHTTPServer(("127.0.0.1", 0), ArgoGia)
    sv.daemon_threads = True
    threading.Thread(target=sv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{sv.server_port}"
    shutil.copytree(G / "bo-skill/argo", T / "goc/.skills/argo", ignore=shutil.ignore_patterns("__pycache__"))
    (T / "goc/devops.env").write_text("")
    os.environ.update(ARGO_NONPROD_URL=url, ARGO_PROD_URL=url, NO_PROXY="127.0.0.1")
    for k in ("HTTPS_PROXY", "HTTP_PROXY", "https_proxy", "http_proxy", "JIG_PREPROD_USES", "ARGO_URL"):
        os.environ.pop(k, None)
    f = Path(os.environ["CAU_ARGO_TOKEN"])
    f.unlink(missing_ok=True)
    full = {n: jwt(time.time() + 3600) for n in keychain.NAMES}
    for n, v in full.items():
        put(n, v)

    # (e) (f) số lần security mỗi con, theo cụm
    preprod = {"JIG_PREPROD_USES": "prod"}
    lenh = [("app-xem", "{e}", "{e}-cfm-x"), ("why", "{e}", "{e}-cfm-x"), ("app-bang", "t", "{e}", "x"), ("quyen", "{e}", "cfm/{e}-cfm-x"),
            ("sync", "{e}", "{e}-cfm-x", "f" * 40), ("app-ds", "t", "{e}", "x")]
    for e, them, tran in (("sit", None, 4), ("prod", None, 5), ("preprod", preprod, 5)):
        for l in lenh:
            out, names = chay_con(*[x.format(e=e) for x in l], them=them)
            lap = sorted({n for n in names if names.count(n) > 1})
            check(f"(e) con {l[0]} {e.upper()}: ≤ {tran} lần security", len(names) <= tran and not out.get("loi"), [len(names), names, out])
            check(f"(f) con {l[0]} {e.upper()}: mỗi tên Keychain tối đa một lần", not lap, [lap, names])
    out, names = chay_con("app-xem", "sit", "sit-cfm-x", them={"ARGO_NONPROD_TOKEN": "bien-dat-san"})
    check("(f) ARGO_NONPROD_TOKEN đặt sẵn lúc gọi con (M-ST16): Keychain ARGO_NONPROD_TOKEN một lần (mã cũ 2)", names.count("ARGO_NONPROD_TOKEN") == 1 and not out.get("loi"), [names, out])
    keychain.delete("ARGO_PROD_TOKEN")
    out, names = chay_con("app-xem", "prod", "prod-cfm-x")
    check("(f) PROD không có mục ARGO_PROD_TOKEN: đọc một lần, dang-nhap", names.count("ARGO_PROD_TOKEN") == 1 and out.get("loi") == "dang-nhap", [names, out])
    put("ARGO_PROD_TOKEN", full["ARGO_PROD_TOKEN"])
    out, names = chay_con("app-xem", "prod", "prod-cfm-x", them={"FAKE_SECURITY_DENY": "all"})
    check("(f) Keychain từ chối: ARGO_PROD_TOKEN một lần, dang-nhap", names.count("ARGO_PROD_TOKEN") == 1 and out.get("loi") == "dang-nhap", [names, out])
    out, names = chay_con("app-xem", "sit", "sit-cfm-x", them={"FAKE_SECURITY_DENY": "all"})
    check("(f) Keychain từ chối, không tệp: ARGO_NONPROD_TOKEN ≤ 2 (export_env + một), dang-nhap", names.count("ARGO_NONPROD_TOKEN") <= 2 and out.get("loi") == "dang-nhap", [names, out])
    f.write_text(jwt(time.time() + 3600) + "\n")
    out, names = chay_con("app-xem", "sit", "sit-cfm-x", them={"FAKE_SECURITY_DENY": "all"})
    check("(f) Keychain từ chối, có tệp bản cũ: dùng tệp như trước, ARGO_NONPROD_TOKEN ≤ 2 (mã cũ 3)", not out.get("loi") and names.count("ARGO_NONPROD_TOKEN") <= 2, [names, out])
    f.unlink()

    # (g) 16 tổ hợp
    lech = {}
    for bits in GOLDEN:
        for n in keychain.NAMES:
            keychain.delete(n)
        if bits[0] == "1":
            put("ARGO_NONPROD_TOKEN", full["ARGO_NONPROD_TOKEN"])
        if bits[1] == "1":
            f.write_text(jwt(time.time() + 1800) + "\n")
        else:
            f.unlink(missing_ok=True)
        if bits[2] == "1":
            put("ARGO_PROD_TOKEN", full["ARGO_PROD_TOKEN"])
        them = {"ARGO_PROD_TOKEN": jwt(time.time() + 900)} if bits[3] == "1" else None
        got = []
        for e in ("sit", "prod"):
            out, _ = chay_con("app-xem", e, e + "-cfm-x", them=them)
            got.append(out.get("loi") or ("ok" if out.get("ten") == e + "-cfm-x" else json.dumps(out)[:80]))
        out, _ = chay_con(them=them)
        got.append(out.get("co"))
        if got != GOLDEN[bits]:
            lech[bits] = got
    check("(g) 16 tổ hợp có/không: JSON như bảng chụp từ mã cũ", not lech, lech)
    f.unlink(missing_ok=True)
    for n in keychain.NAMES:
        keychain.delete(n)
    for ten, e, ma in (("Keychain nonprod hết hạn", "sit", ("ARGO_NONPROD_TOKEN", jwt(time.time() - 60))), ("Keychain prod không phải JWT", "prod", ("ARGO_PROD_TOKEN", "khong-phai-jwt")),
                       ("Keychain prod JWT thiếu exp", "prod", ("ARGO_PROD_TOKEN", "h." + base64.urlsafe_b64encode(b'{"sub":"x"}').decode().rstrip("=") + ".s"))):
        put(*ma)
        out, names = chay_con("app-xem", e, e + "-cfm-x")
        check(f"(g) {ten}: dang-nhap như mã cũ, không gọi Argo", out.get("loi") == "dang-nhap" and not GOI and names.count(ma[0]) == 1, [out, GOI, names])
        keychain.delete(ma[0])
    for n, v in full.items():
        put(n, v)

    # (h) cầu không đưa token cho con
    os.environ.update(ARGO_NONPROD_TOKEN="x", ARGO_PROD_TOKEN="y")
    try:
        ce = argo.child_env([])
    finally:
        os.environ.pop("ARGO_NONPROD_TOKEN")
        os.environ.pop("ARGO_PROD_TOKEN")
    check("(h) child_env của cầu bỏ ARGO_NONPROD_TOKEN và ARGO_PROD_TOKEN", "ARGO_NONPROD_TOKEN" not in ce and "ARGO_PROD_TOKEN" not in ce, sorted(k for k in ce if "ARGO" in k))

    # (i) E-K6: why PROD mở pool sau khi đã đọc token ở luồng chính
    out, names = chay_con("why", "prod", "prod-cfm-x")
    pool = [p for p in GOI if p.endswith(("/resource-tree", "/events")) or "/can-i/" in p]
    check("(i) why PROD: pool chạy (tree, events, can-i) và đúng một dòng -a ARGO_PROD_TOKEN", names.count("ARGO_PROD_TOKEN") == 1 and len(pool) >= 3 and not out.get("loi"), [names, GOI, out])
    sv.shutdown()


def fake_child(*params, limit=60, env=""):
    BANG.append(params[0])
    return {"apps": [], "trung": {}, "khong": []}


try:
    keychain.TTL = 20
    argo.child = fake_child  # chỉ đếm security của cầu; tiến trình con của bảng có đơn vị riêng (AC-719)
    du_an.pin()

    # (a) /argo/bang hai lần trong 20 s
    put("ARGO_NONPROD_TOKEN", jwt(time.time() + 3600))
    keychain.forget()
    c0 = calls()
    k1 = argo.table("SIT")
    c1, b1 = calls(), list(BANG)
    k2 = argo.table("SIT", new=True)
    c2 = calls()
    v = login.argo_view()
    c3 = calls()
    check("(a) /argo/bang lần một: token có, đọc Keychain đúng một lần", k1.get("token", {}).get("co") is True and c1 - c0 == 1 and b1 == ["app-bang"], [k1.get("token"), c1 - c0, b1])
    check("(a) /argo/bang lần hai trong 20 s: 0 lần security ở cầu (mã cũ 1)", k2.get("token", {}).get("co") is True and c2 - c1 == 0 and BANG == ["app-bang", "app-bang"], [k2.get("token"), c2 - c1])
    check("(a) /argo/trang-thai ngay sau: 0 lần security, co true", v.get("co") is True and v.get("con_phut", 0) >= 59 and c3 - c2 == 0, [v.get("co"), v.get("con_phut"), c3 - c2])
    keychain._nho["ARGO_NONPROD_TOKEN"] = (*keychain._nho["ARGO_NONPROD_TOKEN"][:2], time.time() - 21)
    c4 = calls()
    argo_token.status()
    check("(a) quá 20 s: đọc lại Keychain một lần", calls() - c4 == 1, calls() - c4)

    # (b) con_phut như cách tính cũ trên cùng value
    for ten, val in (("JWT còn 90 phút", jwt(time.time() + 90 * 60 + 30)), ("JWT exp thập phân", jwt(time.time() + 61.7)), ("JWT hết hạn", jwt(time.time() - 600)),
                     ("value không phải JWT", "glpat-khong-phai-jwt"), ("JWT thiếu exp", "h." + base64.urlsafe_b64encode(b'{"sub":"x"}').decode().rstrip("=") + ".s"),
                     ("JWT phần giữa hỏng", "h.@@@.s")):
        put("ARGO_NONPROD_TOKEN", val)
        check(f"(b) nonprod {ten}: status như bản cũ", argo_token.status("nonprod") == old_status(val), [argo_token.status("nonprod"), old_status(val)])
    keychain.delete("ARGO_NONPROD_TOKEN")
    check("(b) nonprod không có mục, không tệp: co false", argo_token.status("nonprod") == {"co": False, "con_phut": 0}, argo_token.status("nonprod"))
    put("ARGO_PROD_TOKEN", jwt(time.time() + 30 * 60 + 5))
    check("(b) prod từ Keychain: như bản cũ", argo_token.status("prod") == old_status(jwt(time.time() + 30 * 60 + 5)), argo_token.status("prod"))
    os.environ["ARGO_PROD_TOKEN"] = jwt(time.time() + 5 * 60 + 5)
    c5 = calls()
    st = argo_token.status("prod")
    check("(b) prod: biến ARGO_PROD_TOKEN của tiến trình đi trước Keychain, không gọi security", st == {"co": True, "con_phut": 5} and calls() == c5, [st, calls() - c5])
    os.environ.pop("ARGO_PROD_TOKEN")
    keychain.delete("ARGO_PROD_TOKEN")
    check("(b) prod không có mục: co false", argo_token.status("prod") == {"co": False, "con_phut": 0}, argo_token.status("prod"))

    # (c) Deny: lui về tệp như read_token, lượt từ chối không vào đệm
    f = Path(os.environ["CAU_ARGO_TOKEN"])
    f.write_text(jwt(time.time() + 15 * 60 + 5) + "\n")
    put("ARGO_NONPROD_TOKEN", jwt(time.time() + 45 * 60 + 5))
    keychain.forget()
    os.environ["FAKE_SECURITY_DENY"] = "all"
    st = argo_token.status("nonprod")
    check("(c) Keychain từ chối đọc: status theo tệp của bản cũ (như read_token)", st == {"co": True, "con_phut": 15} and argo_token.read_token() == f.read_text().strip(), st)
    os.environ.pop("FAKE_SECURITY_DENY")
    st = argo_token.status("nonprod")
    check("(c) cho phép lại: đọc Keychain ngay (lượt từ chối không nằm trong đệm)", st == {"co": True, "con_phut": 45}, st)
    keychain.delete("ARGO_NONPROD_TOKEN")
    check("(c) Keychain không có mục: lui về tệp", argo_token.status("nonprod") == {"co": True, "con_phut": 15}, argo_token.status("nonprod"))
    f.write_text("khong-phai-jwt\n")
    check("(c) tệp không phải JWT: co false", argo_token.status("nonprod") == {"co": False, "con_phut": 0}, argo_token.status("nonprod"))
    f.unlink()

    # (d) đăng nhập xong khi đệm «không có» còn ấm
    keychain.forget()
    check("(d) trước đăng nhập: co false (đệm ấm «không có»)", login.argo_view()["co"] is False and keychain._nho.get("ARGO_NONPROD_TOKEN", (None,))[0] is False, keychain._nho.get("ARGO_NONPROD_TOKEN"))
    con = T / "con_dang_nhap.py"
    con.write_text(f"import sys\nsys.path.insert(0, {str(G)!r})\nimport keychain\nkeychain.put('ARGO_NONPROD_TOKEN', {jwt(time.time() + 3600)!r})\n")
    login.AG_SSO = str(con)
    login.argo_lock.acquire()
    login.run_argo_login(False)
    v = login.argo_view()
    check("(d) run_argo_login rc 0, con ghi Keychain: argo_view ngay sau co true", v["co"] is True and v["con_phut"] >= 59 and login.argo_reports.get("bao") == "", [v.get("co"), v.get("con_phut"), login.argo_reports])
    # AC-719 (AC-503): tiến trình con thật
    MA = "AC-719 (AC-503)"
    con_test()
finally:
    shutil.rmtree(T, ignore_errors=True)

print("HONG" if sai else "OK", sai)
sys.exit(1 if sai else 0)
