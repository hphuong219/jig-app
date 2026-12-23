#!/usr/bin/env python3
"""keychain_dem.py — AC-502: cầu đệm cờ có/không và exp của token (keychain.info, forget, _nho, _gen, _khoa), không đệm value (D-111).

    python3 man/setup/tests/keychain_dem.py

security giả có log (tests/fake_security.py, FAKE_SECURITY_LOG): đếm số lần cầu gọi `security`, theo tên (-a). Mỗi ca «không cũ» đi cùng một
assert đếm. Ca: /setup/m lạnh ≤ 5, ấm 0; Forget, Test and save, Check everything thấy ngay; E-K1 (con ghi rồi migrate_argo_file), E-K3 (lỗi không
vào đệm, TTL đồng hồ tường chặn lùi, quá TTL mà khoá thì bỏ mục), E-K4 (migrate_tokens đọc thật), E-K5 (thế hệ theo tên), E-K7 (value không phải
JWT khớp bản cũ), E-K8 (kho thử không đệm), D-111, AC-456 (waiting không đọc Keychain, cùng năm khoá chờ). HOME tạm, không mạng, không trình duyệt."""
from __future__ import annotations

import base64
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

G = Path(__file__).resolve().parents[3]
T = Path(tempfile.mkdtemp(prefix="jig-keychain-dem-"))
for k in ("JENKINS_NONPROD_URL", "JENKINS_PROD_URL", "ARGO_URL", "ARGO_NONPROD_URL", "ARGO_PROD_URL", "GITLAB_URL", "AWS_SSO_START_URL", "JIG_PREPROD_USES", "JIG_KEYCHAIN_SERVICE",
          "FAKE_SECURITY_DENY", "FAKE_SECURITY_CHAM", *("GITLAB_PAT", "JENKINS_NONPROD_TOKEN", "JENKINS_PROD_TOKEN", "ARGO_NONPROD_TOKEN", "ARGO_PROD_TOKEN")):
    os.environ.pop(k, None)
LOG = T / "security.log"
KC = T / "jig.keychain"
os.environ.update(HOME=str(T / "nha"), CAU_PORT="8603", DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"),
                  CAU_SETUP_TEP=str(T / "cfg/setup.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_CONG_CU_TEP=str(T / "cfg/cong-cu.json"), CAU_XUAT_TEP=str(T / "cfg/xuat.json"), CAU_DEVOPS_RA=str(T / "khong-co/devops.json"), CAU_ARGO_TOKEN=str(T / "argo.token"),
                  CAU_KHOA_APP_TEP=str(T / "cfg/khoa"), CAU_AWS_ENV_TEP=str(T / "cfg/aws-env.json"), AWS_CONFIG_FILE=str(T / "aws/config"), CAU_AWS="/usr/bin/false", CAU_BREW="/usr/bin/false",
                  JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(KC), FAKE_SECURITY_LOG=str(LOG))
(T / "nha").mkdir(parents=True)
(T / "goc").mkdir(parents=True)
sys.path.insert(0, str(G))


def jwt(sec: int, tag: str = "a") -> str:
    b = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
    return b({"alg": "none"}) + "." + b({"exp": int(time.time()) + sec, "t": tag}) + ".chu-ky-" + tag


S = "vn.classforme.jig/"
GL, JK, JP = "glpat-DEM-KHONG-LO-1234", "phuong:abcdef0123456789abcd", "phuong:fedcba9876543210fedc"
AN, AP = jwt(7200, "np"), jwt(3600, "prod")
TOKENS = {"GITLAB_PAT": GL, "JENKINS_NONPROD_TOKEN": JK, "JENKINS_PROD_TOKEN": JP, "ARGO_NONPROD_TOKEN": AN, "ARGO_PROD_TOKEN": AP}


def seed(d: dict) -> None:
    KC.write_text(json.dumps({S + n: v for n, v in d.items()}))


def store() -> dict:
    return json.loads(KC.read_text()) if KC.is_file() else {}


seed(TOKENS)

import cai_dat  # noqa: E402
import keychain  # noqa: E402
from cau import connections, routes, tools  # noqa: E402
from man.setup.cau import midnight  # noqa: E402

bad = 0


def check(code: str, what: str, ok: bool, extra: object = "") -> None:
    global bad
    bad += not ok
    print(("ok   " if ok else "SAI  ") + f"{code} {what}" + ("" if ok else f"  → {extra}"))


def lines() -> list:
    return [json.loads(x) for x in LOG.read_text().splitlines()] if LOG.is_file() else []


def calls(since: int = 0) -> int:
    return len(lines()) - since


def names(since: int = 0) -> list:
    out = []
    for a in lines()[since:]:
        out.append(a[a.index("-a") + 1] if "-a" in a else "-i")
    return out


class _H:
    out: dict = {}

    def _json(self, d, *a, **k):
        _H.out = json.loads(json.dumps(d))


def get(path: str) -> dict:
    routes.ROUTES[("GET", path)](_H(), {})
    return _H.out


def idle() -> None:
    if midnight._ver_busy.acquire(timeout=15):  # luồng hỏi phiên bản xong, nhịp đo không lẫn
        midnight._ver_busy.release()


def conn() -> dict:
    return midnight.view()["conn"]


try:
    # ── 1. /setup/m lạnh ≤ 5, ấm 0 ─────────────────────────────────────────────────────────────────
    midnight.view()
    idle()
    keychain.forget()
    n0 = calls()
    c = conn()
    cold = calls(n0)
    print(f"     /setup/m lạnh: {cold} lần security (trước AC-502: 9) {names(n0)}")
    check("AC-502", f"/setup/m lạnh gọi security {cold} lần ≤ 5, mỗi tên ≤ 1", cold <= 5 and len(set(names(n0))) == len(names(n0)), names(n0))
    check("AC-502", "ảnh lạnh: năm token đều có", c["gitlab"]["token"] and c["jenkins"]["np"]["token"] and c["jenkins"]["prod"]["token"] and c["argo"]["np"]["token"] and c["argo"]["prod"]["token"], c)
    n0 = calls()
    c2 = conn()
    check("AC-502", f"/setup/m ấm trong TTL: {calls(n0)} lần security = 0, ảnh không đổi", calls(n0) == 0 and json.dumps(c2, sort_keys=True) == json.dumps(c, sort_keys=True), names(n0))

    # ── 2. số lần của /ket-noi và /cai-dat/trang-thai (phần Argo, NHỎ-8): chỉ in ───────────────────
    try:
        keychain.forget()
        n0 = calls()
        connections.view(False)
        a = calls(n0)
        n0 = calls()
        get("/cai-dat/trang-thai")
        print(f"     connections.view(False) lạnh: {a} lần; GET /cai-dat/trang-thai ngay sau: {calls(n0)} lần (chưa assert, NHỎ-8)")
    except Exception as e:  # chỉ in, không chặn các ca khác
        print(f"     (không đo được /ket-noi, /cai-dat/trang-thai: {type(e).__name__})")
    idle()

    # ── 3. Forget, Test and save, Check everything thấy ngay ──────────────────────────────────────
    conn()
    n0 = calls()
    r = midnight.forget("gitlab")  # trả ảnh view() mới
    c = conn()
    check("AC-502", "Forget GitLab rồi /setup/m: token False ngay, chỉ GITLAB_PAT được đọc lại", r.get("loi") is None and r["conn"]["gitlab"]["token"] is False and c["gitlab"]["token"] is False
          and set(names(n0)) == {"GITLAB_PAT"}, (r.get("loi"), names(n0)))
    connections.try_token = lambda item, name, value: {"ok": True, "ten": "phuong"}
    r = midnight.save_token("gitlab", GL)
    n0 = calls()
    c = conn()
    check("AC-502", "Test and save rồi /setup/m: token True ngay, đọc lại đúng GITLAB_PAT", r.get("ok") and c["gitlab"]["token"] is True and names(n0) == ["GITLAB_PAT"], (r, names(n0)))
    midnight.check = lambda u: {"ok": True}
    scan = tools.scan_tools
    tools.scan_tools = lambda *a, **k: None
    try:
        n0 = calls()
        midnight.check_all()
        seen = set(names(n0))
    finally:
        tools.scan_tools = scan
    idle()
    check("AC-502", "Check everything sau lượt ấm: đọc Keychain thật cho cả năm tên (B-9)", set(keychain.NAMES) <= seen, sorted(seen))

    # ── 4. E-K1: con ghi Keychain rồi thoát 0, migrate_argo_file bỏ đệm ───────────────────────────
    seed({**TOKENS, "ARGO_NONPROD_TOKEN": jwt(-7200, "cu")})
    keychain.forget()
    c = conn()
    check("E-K1", "trước: Argo nonprod hết hạn 2 h", c["argo"]["np"]["ok"] is False and c["argo"]["np"]["exp"] == "2 h ago", c["argo"]["np"])
    moi = jwt(5400, "moi")
    p = subprocess.run([sys.executable, "-c", "import sys; sys.path.insert(0, sys.argv[1]); import keychain; keychain.put('ARGO_NONPROD_TOKEN', sys.argv[2])", str(G), moi],
                       capture_output=True, text=True, timeout=60)
    e = cai_dat.migrate_argo_file()
    n0 = calls()
    c = conn()
    check("E-K1", "con put jwt mới, thoát 0, migrate_argo_file: /setup/m thấy exp mới ngay", p.returncode == 0 and e == "" and c["argo"]["np"]["ok"] is True
          and c["argo"]["np"]["exp"].startswith("in ") and "ARGO_NONPROD_TOKEN" in names(n0), (p.returncode, p.stderr[-200:], e, c["argo"]["np"]))

    # ── 5. E-K3 ────────────────────────────────────────────────────────────────────────────────────
    seed(TOKENS)
    keychain.forget()
    os.environ["FAKE_SECURITY_DENY"] = "all"
    try:
        c = conn()
    finally:
        os.environ.pop("FAKE_SECURITY_DENY")
    check("E-K3", "(a) Keychain từ chối: token False, không mục nào vào đệm", c["gitlab"]["token"] is False and c["argo"]["prod"].get("token") is False and not keychain._nho, keychain._nho)
    n0 = calls()
    c = conn()
    check("E-K3", "(a) hết từ chối, gọi lại trong TTL: đọc lại và thấy token", c["gitlab"]["token"] and c["argo"]["prod"]["token"] and "GITLAB_PAT" in names(n0), names(n0))
    real_now, t0 = keychain._now, time.time()
    try:
        keychain._now = lambda: t0
        keychain.forget()
        keychain.info("GITLAB_PAT")
        seed({k: v for k, v in TOKENS.items() if k != "GITLAB_PAT"})
        keychain._now = lambda: t0 + keychain.TTL - 1
        check("E-K3", "(b) trong TTL: còn trúng đệm (chưa đọc)", keychain.info("GITLAB_PAT")["co"] is True)
        keychain._now = lambda: t0 + keychain.TTL + 1
        n0 = calls()
        check("E-K3", "(b) quá 20 s đồng hồ tường: trượt đệm, đọc lại, «không có»", keychain.info("GITLAB_PAT")["co"] is False and names(n0) == ["GITLAB_PAT"], names(n0))
        keychain._now = lambda: t0 + 100
        keychain.info("GITLAB_PAT")  # đệm «không có» lúc t0+100
        seed(TOKENS)
        keychain._now = lambda: t0 + 50  # đồng hồ lùi
        n0 = calls()
        check("E-K3", "(b) đồng hồ lùi (now < luc): trượt đệm, thấy token", keychain.info("GITLAB_PAT")["co"] is True and names(n0) == ["GITLAB_PAT"], names(n0))
        keychain._now = lambda: t0 + 200
        os.environ["FAKE_SECURITY_DENY"] = "khoa"
        try:
            n0 = calls()
            i = keychain.info("GITLAB_PAT")
        finally:
            os.environ.pop("FAKE_SECURITY_DENY")
        check("E-K3", "(c) mục quá TTL mà Keychain khoá (rc 36): «không có», mục bị bỏ", i == {"co": False, "exp": None} and "GITLAB_PAT" not in keychain._nho and calls(n0) == 1, (i, keychain._nho))
    finally:
        keychain._now = real_now
    keychain.forget()

    # ── 6. E-K4: migrate_tokens đọc thật (kịch bản tests/keychain.py:113-121) ─────────────────────
    conn()  # đệm GITLAB_PAT = có
    KC.unlink()  # DB xoá từ ngoài cầu, không forget
    cai_dat.env_file().write_text(f"GITLAB_URL=https://gitlab.acme.example\nGITLAB_PAT={GL}\n")
    n0 = calls()
    r = cai_dat.migrate_tokens()
    check("E-K4", "migrate_tokens đọc Keychain thật: token devops.env vào Keychain, không bị gỡ mất", "GITLAB_PAT" in r["chuyen"] and store().get(S + "GITLAB_PAT") == GL
          and names(n0)[:1] == ["GITLAB_PAT"], (r, names(n0)))
    cai_dat.env_file().unlink(missing_ok=True)
    seed(TOKENS)
    keychain.forget()

    # ── 7. E-K5: thế hệ theo tên ───────────────────────────────────────────────────────────────────
    def wait_for(pred, what: str) -> bool:
        end = time.time() + 5
        while time.time() < end:
            if pred():
                return True
            time.sleep(0.01)
        print(f"     (hết 5 s chờ {what})")
        return False

    cu, moi = jwt(600, "cu5"), jwt(9000, "moi5")
    seed({**TOKENS, "ARGO_NONPROD_TOKEN": cu})
    keychain.forget()
    got: dict = {}
    os.environ["FAKE_SECURITY_CHAM"] = "0.6"
    n0 = calls()
    a = threading.Thread(target=lambda: got.update(a=keychain.info("ARGO_NONPROD_TOKEN")))
    a.start()
    wait_for(lambda: "ARGO_NONPROD_TOKEN" in names(n0), "A mở security")
    time.sleep(0.15)  # A đã nạp bản cũ, đang ngủ
    os.environ["FAKE_SECURITY_CHAM"] = "0"
    keychain.put("ARGO_NONPROD_TOKEN", moi)
    a.join(10)
    os.environ.pop("FAKE_SECURITY_CHAM")
    i = keychain.info("ARGO_NONPROD_TOKEN")
    check("E-K5", "A đọc lạnh nạp bản cũ, B put giữa chừng: xong cả hai, info trả exp mới", got.get("a", {}).get("exp") == keychain._exp(cu) and i["exp"] == keychain._exp(moi), (got, i))

    cu, moi = jwt(600, "cu5b"), jwt(9600, "moi5b")
    seed({**TOKENS, "ARGO_NONPROD_TOKEN": cu})
    keychain.forget()
    os.environ["FAKE_SECURITY_CHAM"] = "0.6"
    n0 = calls()
    b = threading.Thread(target=lambda: keychain.put("ARGO_NONPROD_TOKEN", moi))
    b.start()
    wait_for(lambda: "-i" in names(n0), "B mở security -i")
    time.sleep(0.1)
    a = threading.Thread(target=lambda: got.update(a=keychain.info("ARGO_NONPROD_TOKEN")))
    a.start()
    wait_for(lambda: "ARGO_NONPROD_TOKEN" in names(n0), "A mở security")
    time.sleep(0.1)
    os.environ["FAKE_SECURITY_CHAM"] = "0"  # bước đọc lại của put nhanh, xong trước A
    b.join(10)
    a.join(10)
    os.environ.pop("FAKE_SECURITY_CHAM")
    i = keychain.info("ARGO_NONPROD_TOKEN")
    check("E-K5", "A bắt đầu khi B đang ghi, xong sau B: đệm không giữ bản cũ (forget chạy sau security)", i["exp"] == keychain._exp(moi), (got, i))
    seed(TOKENS)
    keychain.forget()

    # ── 8. E-K7: value không phải JWT, khớp bản cũ (golden chụp trên mã trước AC-502) ─────────────
    seed({**TOKENS, "ARGO_NONPROD_TOKEN": "argo-khong-phai-jwt", "ARGO_PROD_TOKEN": "argo-prod-khong-phai-jwt"})
    keychain.forget()
    c = conn()["argo"]
    np = {k: c["np"][k] for k in ("token", "ok", "err", "exp")}
    pr = {k: c["prod"][k] for k in ("token", "ok", "err", "exp", "who")}
    check("E-K7", "Argo np không JWT: token False như bản cũ", np == {"token": False, "ok": None, "err": "", "exp": ""}, np)
    check("E-K7", "Argo prod không JWT: token True, ok False, «Token expired. Sign in again.» như bản cũ",
          pr == {"token": True, "ok": False, "err": "Token expired. Sign in again.", "exp": "", "who": ""}, pr)
    seed(TOKENS)
    keychain.forget()

    # ── 9. E-K8: kho thử không đệm ─────────────────────────────────────────────────────────────────
    saved = {k: os.environ.pop(k) for k in ("JIG_SECURITY_BIN", "JIG_KEYCHAIN")}
    try:
        f = keychain.test_store()
        f.unlink(missing_ok=True) if f else None
        before = keychain.has("GITLAB_PAT")
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(json.dumps({"GITLAB_PAT": GL, "ARGO_PROD_TOKEN": AP}))  # ghi từ ngoài, như e2e
        after = keychain.has("GITLAB_PAT")
        i = keychain.info("ARGO_PROD_TOKEN")
        f.write_text(json.dumps({}))
        gone = keychain.has("GITLAB_PAT")
        check("E-K8", "kho thử: ghi/xoá từ ngoài thấy ngay, không vào đệm", f is not None and before is False and after is True and gone is False
              and i == {"co": True, "exp": keychain._exp(AP)} and not keychain._nho, (f, before, after, gone, i, keychain._nho))
    finally:
        os.environ.update(saved)

    # ── 10. D-111: đệm không chứa value ────────────────────────────────────────────────────────────
    keychain.forget()
    conn()
    leaf: list = []

    def walk(x) -> None:
        if isinstance(x, (tuple, list)):
            for y in x:
                walk(y)
        else:
            leaf.append(x)

    for v in keychain._nho.values():
        walk(v)
    rep = repr(keychain._nho)
    check("D-111", "đệm chỉ có tên → bool, float, None; không value token nào", len(keychain._nho) == 5 and set(keychain._nho) <= set(keychain.NAMES)
          and all(type(x) in (bool, float, type(None)) for x in leaf) and not any(t in rep for t in TOKENS.values()), rep)

    # ── 11. AC-456: waiting() không đọc Keychain, cùng năm khoá chờ với units() ───────────────────
    keychain.forget()
    n0 = calls()
    w = midnight.waiting()
    check("AC-456", "waiting() 0 lần security", calls(n0) == 0, names(n0))
    u = midnight.units()["argo"]["np"]
    check("AC-456", "units().argo.np có đủ 5 khoá chờ, cùng giá trị với waiting()", all(k in u and u[k] == w["argo"]["np"][k] for k in ("dang", "bao", "kieu", "cach", "nhac")), (u, w["argo"]["np"]))
finally:
    idle()
    shutil.rmtree(T, ignore_errors=True)
print(("✓" if not bad else "✗") + f" keychain_dem: {bad} sai")
sys.exit(1 if bad else 0)
