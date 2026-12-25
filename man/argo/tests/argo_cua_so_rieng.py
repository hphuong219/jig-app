#!/usr/bin/env python3
"""argo_cua_so_rieng.py — AC-778: đăng nhập Argo bằng cửa sổ riêng (`rieng: true`) chỉ nạp playwright-core từ CAU_PLAYWRIGHT hay từ node_modules cạnh argo_login.cjs.

    python3 man/argo/tests/argo_cua_so_rieng.py [gốc mã]

Cầu thật qua HTTP (127.0.0.1, cổng trống), node thật chạy argo_login.cjs; HOME, Keychain, Argo, playwright-core đều là đồ giả trong thư mục tạm.
Mỗi gói giả tự ghi tên của nó, nên biết đúng gói nào đã được nạp. Đăng nhập thường chỉ ghi lại lời gọi, không mở trình duyệt.
Thiếu test này thì mất: cửa sổ riêng chỉ chạy mã của Jig hay của người cài chỉ định, và cờ `rieng` khớp với chỗ argo_login.cjs nạp.
Mỗi dòng in «ok» hay «SAI» kèm mã AC; thoát 1 khi có dòng SAI."""
from __future__ import annotations

import base64
import http.client
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
import types
from http.server import ThreadingHTTPServer
from pathlib import Path

G = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[3]
# Đường node thật, hỏi trước khi đổi HOME: shim của mise, asdf không chạy được dưới HOME giả
NODE = subprocess.run(["node", "-p", "process.execPath"], capture_output=True, text=True).stdout.strip()
with socket.socket() as s:
    s.bind(("127.0.0.1", 0))
    PORT = s.getsockname()[1]
T = Path(tempfile.mkdtemp(prefix="jig-argo-rieng-")).resolve()
DAU, NHA, APP = T / "dau", T / "nha", T / "goi/app"
for k in ("CAU_PLAYWRIGHT", "NODE_PATH", "NODE_OPTIONS", "ARGO_NONPROD_URL", "JIG_DU_AN"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(NHA), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_PORT=str(PORT), CAU_NODE=NODE, CAU_ARGO_TOKEN=str(T / "cfg/argo.token"), CAU_ARGO_PROFILE=str(T / "ho-so"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_TO_CHUC_TEP=str(T / "cfg/tc.json"), CAU_SETUP_TEP=str(T / "cfg/s.json"),
                  CAU_CONG_CU_TEP=str(T / "cfg/cc.json"), JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "k.json"),
                  GITLAB_URL="http://127.0.0.1:9", JENKINS_NONPROD_URL="http://127.0.0.1:9", ARGO_URL="http://127.0.0.1:9")
for d in ("nha", "goc", "cfg", "goi/app"):
    (T / d).mkdir(parents=True)
(T / "goc/devops.env").write_text("")
sys.path.insert(0, str(G))

import devops_cau  # noqa: E402,F401 — nạp mọi route như cầu thật
from cau import server  # noqa: E402
from nguon.argo import login  # noqa: E402

bad = 0
HAI_DUONG = ("/argo/dang-nhap", "/setup/argo/dang-nhap")
HONG = "Argo sign-in failed."
THUONG: list = []  # lời gọi của đăng nhập thường: (tệp chạy, ARGO_URL)


def check(what: str, ok: object, extra: object = "") -> None:
    global bad
    bad += not ok
    print(("ok   " if ok else "SAI  ") + f"AC-778 {what}" + ("" if ok else f"  → {extra}"), flush=True)


def popen(argv, **kw):
    """Chỉ tiến trình node của cửa sổ riêng được chạy thật; đăng nhập thường ghi lại rồi coi như xong."""
    if argv[0] == NODE:
        return subprocess.Popen(argv, **kw)
    THUONG.append((Path(argv[1]).name, kw["env"].get("ARGO_URL")))
    return types.SimpleNamespace(communicate=lambda timeout=None: ("", None), returncode=0, terminate=lambda: None, kill=lambda: None)


login.subprocess = types.SimpleNamespace(Popen=popen, PIPE=subprocess.PIPE, DEVNULL=subprocess.DEVNULL, TimeoutExpired=subprocess.TimeoutExpired)


def goi_gia(noi: Path, ten: str, js: str = "process.exit(3)") -> Path:
    """Đặt một playwright-core giả; được nạp thì ghi ten vào tệp dấu. vd: (<HOME>/node_modules, "nha") → <HOME>/node_modules/playwright-core"""
    m = noi / "playwright-core"
    m.mkdir(parents=True)
    (m / "index.js").write_text(f"require('fs').appendFileSync({json.dumps(str(DAU))}, {json.dumps(ten + chr(10))});\n{js}")
    return m


def dau() -> list[str]:
    return DAU.read_text().split() if DAU.exists() else []


def gui(duong: str, than: dict, origin: str = f"http://127.0.0.1:{PORT}") -> tuple:
    """POST như trang của Jig, chờ lượt đăng nhập nhả khoá. vd: ("/argo/dang-nhap", {}) → (200, {"ok": True})"""
    DAU.unlink(missing_ok=True)
    THUONG.clear()
    c = http.client.HTTPConnection("127.0.0.1", PORT, timeout=30)
    c.request("POST", duong, json.dumps(than), {"Origin": origin, "Content-Type": "application/json"})
    r = c.getresponse()
    out = (r.status, json.loads(r.read()))
    c.close()
    if not login.argo_lock.acquire(timeout=30):
        return (0, "khoá đăng nhập còn giữ")
    login.argo_lock.release()
    return out


def cookie() -> str:
    p = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")  # noqa: E731
    return f"{p({'alg': 'none'})}.{p({'exp': int(time.time()) + 7200, 'sub': 'gia'})}.chuky"


server.Handler.log_message = lambda *a: None
srv = ThreadingHTTPServer(("127.0.0.1", PORT), server.Handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
shutil.copy(G / "argo_login.cjs", APP)  # bản chép, để đặt gói cạnh tệp mà không đụng repo
login.AG_JS = str(APP / "argo_login.cjs")
try:
    # Gói đặt ngoài hai chỗ được phép: các thư mục node_modules trong HOME, và cạnh thư mục cha
    ngoai = [goi_gia(NHA / d, f"nha{i}") for i, d in enumerate(("node_modules", ".node_modules", ".node_libraries", "cfm-bmv/bug-sheet/node_modules"))] + [goi_gia(T / "goi/node_modules", "cha")]
    for m in ngoai:
        subprocess.run([NODE or "node", "-e", f"require({json.dumps(str(m))})"], check=False)
    check("đối chứng: node này chạy được mọi gói giả dưới HOME giả", dau() == ["nha0", "nha1", "nha2", "nha3", "cha"], (NODE, dau()))

    for duong in HAI_DUONG:
        r = gui(duong, {"rieng": True})
        check(f"{duong} rieng: không có gói ở hai chỗ được phép thì không gói nào khác được nạp", r == (200, {"ok": True}) and not dau() and not THUONG, (r, dau(), THUONG))
        v = login.argo_view()
        check(f"{duong} rieng: báo «{HONG}», khoá đã nhả, cờ rieng là false", v["bao"] == HONG and v["dang"] is False and v["rieng"] is False, v)
    r = gui(HAI_DUONG[0], {"rieng": "co"})
    check("rieng không phải kiểu bool: vẫn không nạp gói ngoài", r == (200, {"ok": True}) and not dau(), (r, dau()))
    os.environ["CAU_PLAYWRIGHT"] = str(T / "khong-co")
    gui(HAI_DUONG[0], {"rieng": True})
    check("CAU_PLAYWRIGHT trỏ vào chỗ không có: lượt hỏng, không tìm sang chỗ khác", not dau() and login.argo_view()["bao"] == HONG, dau())
    del os.environ["CAU_PLAYWRIGHT"]

    for duong in HAI_DUONG:
        for than in ({}, {"rieng": False}):
            r = gui(duong, than)
            check(f"{duong} {json.dumps(than)}: đăng nhập thường, chạy argo_sso.py một lần với địa chỉ Argo của Setup", r == (200, {"ok": True}) and THUONG == [("argo_sso.py", "http://127.0.0.1:9")] and not dau() and login.argo_view()["bao"] == "", (r, THUONG, dau()))
        r = gui(duong, {"rieng": True}, "http://127.0.0.1:1")
        check(f"{duong}: Origin không phải của cầu thì từ chối, không lượt nào chạy", r[0] == 403 and not dau() and not THUONG, (r, dau()))

    # Hai chỗ được phép. Cạnh tệp: playwright giả đăng nhập xong, token vào Keychain (giả)
    canh = goi_gia(APP / "node_modules", "canh", f"""
const pg = {{ goto: async (u) => {{ require('fs').writeFileSync({json.dumps(str(T / 'mo'))}, u); }}, url: () => 'http://127.0.0.1:9/applications' }};
exports.chromium = {{ launchPersistentContext: async () => ({{ on() {{}}, pages: () => [pg], close: async () => {{}}, cookies: async () => [{{ name: 'argocd.token', value: {json.dumps(cookie())} }}] }}) }};
""")
    check("có gói cạnh argo_login.cjs: cờ rieng là true", login.argo_view()["rieng"] is True, login.argo_view())
    for duong in HAI_DUONG:
        (T / "k.json").unlink(missing_ok=True)
        login.cai_dat.keychain.forget("ARGO_NONPROD_TOKEN")
        gui(duong, {"rieng": True})
        v = login.argo_view()
        check(f"{duong} rieng: nạp đúng gói cạnh tệp, mở địa chỉ Argo của Setup, đăng nhập xong, tệp token không nằm lại",
              dau() == ["canh"] and v["co"] is True and v["bao"] == "" and (T / "mo").read_text().startswith("http://127.0.0.1:9/auth/login") and not (T / "cfg/argo.token").exists(), (dau(), v))
    os.environ["CAU_PLAYWRIGHT"] = str(goi_gia(T / "chi-dinh", "chi-dinh"))
    gui(HAI_DUONG[0], {"rieng": True})
    check("đặt CAU_PLAYWRIGHT: nạp đúng gói được chỉ định, không nạp gói cạnh tệp", dau() == ["chi-dinh"], dau())
    shutil.rmtree(canh)
    check("chỉ có CAU_PLAYWRIGHT: cờ rieng là true", login.argo_view()["rieng"] is True)
finally:
    srv.shutdown()
    shutil.rmtree(T, ignore_errors=True)
print(("✓" if not bad else "✗") + f" argo_cua_so_rieng: {bad} sai")
sys.exit(1 if bad else 0)
