#!/usr/bin/env python3
"""keychain_con.py — AC-503 bước 1: tiến trình con đọc mỗi token một lần (keychain._con, _con_bat, _con_bo, _con_khoa; E-K6, E-K9, E-K10).

    python3 man/setup/tests/keychain_con.py

security giả có log (tests/fake_security.py, FAKE_SECURITY_LOG): đếm số lần tiến trình con gọi `security`, theo tên (-a). Ca: con Argo nonprod ≤ 4,
prod ≤ 5, không tên nào đọc hai lần; 6 luồng read_token("prod") chỉ một dòng -a ARGO_PROD_TOKEN (E-K6); biến đặt sẵn và NO_EXPORT không vào _con từ
export_env, get tên có biến đặt sẵn vẫn đọc Keychain (E-K9); cầu không bật _con (E-K10); 16 tổ hợp có/không của 4 tên export khớp bản cũ chụp
trước AC-503 (golden); put/delete trong con thấy ngay. HOME tạm, không mạng, không trình duyệt. KEYCHAIN_CON_CHUP=1: chỉ in golden của mã hiện có."""
from __future__ import annotations

import base64
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

G = Path(__file__).resolve().parents[3]
T = Path(tempfile.mkdtemp(prefix="jig-keychain-con-"))
for k in ("JENKINS_NONPROD_URL", "JENKINS_PROD_URL", "ARGO_URL", "ARGO_NONPROD_URL", "ARGO_PROD_URL", "GITLAB_URL", "AWS_SSO_START_URL", "JIG_PREPROD_USES", "JIG_KEYCHAIN_SERVICE",
          "FAKE_SECURITY_DENY", "FAKE_SECURITY_CHAM", *("GITLAB_PAT", "JENKINS_NONPROD_TOKEN", "JENKINS_PROD_TOKEN", "ARGO_NONPROD_TOKEN", "ARGO_PROD_TOKEN")):
    os.environ.pop(k, None)
LOG = T / "security.log"
KC = T / "jig.keychain"
os.environ.update(HOME=str(T / "nha"), CAU_PORT="8604", DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"),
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
NAMES = ("GITLAB_PAT", "JENKINS_NONPROD_TOKEN", "JENKINS_PROD_TOKEN", "ARGO_NONPROD_TOKEN", "ARGO_PROD_TOKEN")
EXP4 = NAMES[:4]  # bốn tên export_env đặt vào biến (ARGO_PROD_TOKEN là NO_EXPORT, D-18)
TOKENS = {"GITLAB_PAT": "glpat-CON-KHONG-LO-1234", "JENKINS_NONPROD_TOKEN": "phuong:0123456789abcdef0123", "JENKINS_PROD_TOKEN": "phuong:fedcba9876543210fedc",
          "ARGO_NONPROD_TOKEN": jwt(7200, "np"), "ARGO_PROD_TOKEN": jwt(3600, "prod")}

# Golden (D-124): chụp bằng KEYCHAIN_CON_CHUP=1 trên keychain.py trước AC-503 (958d54a). Khoá: bit của 4 tên export có trong Keychain (GL JK JP AN, 1 = có).
# Giá trị: biến môi trường sau export_env cho 5 tên, rồi get() cho 5 tên; T = đúng token, - = rỗng/không có.
GOLDEN = {"0000": "-----|----T", "0001": "---T-|---TT", "0010": "--T--|--T-T", "0011": "--TT-|--TTT", "0100": "-T---|-T--T", "0101": "-T-T-|-T-TT", "0110": "-TT--|-TT-T", "0111": "-TTT-|-TTTT", "1000": "T----|T---T", "1001": "T--T-|T--TT", "1010": "T-T--|T-T-T", "1011": "T-TT-|T-TTT", "1100": "TT---|TT--T", "1101": "TT-T-|TT-TT", "1110": "TTT--|TTT-T", "1111": "TTTT-|TTTTT"}

bad = 0


def check(code: str, what: str, ok: bool, extra: object = "") -> None:
    global bad
    bad += not ok
    print(("ok   " if ok else "SAI  ") + f"{code} {what}" + ("" if ok else f"  → {extra}"))


def seed(d: dict) -> None:
    KC.write_text(json.dumps({S + n: v for n, v in d.items()}))


def names() -> list:
    out = []
    for a in ([json.loads(x) for x in LOG.read_text().splitlines()] if LOG.is_file() else []):
        out.append(a[a.index("-a") + 1] if "-a" in a else "-i")
    return out


PRE = "import sys, json, os; sys.path.insert(0, sys.argv[1]); import keychain, to_chuc, argo_token as A\n"


def con(code: str, **env) -> tuple:
    """Chạy một tiến trình con, log security làm mới. Trả (dòng JSON cuối của stdout, danh sách tên theo -a)."""
    LOG.unlink(missing_ok=True)
    e = {**os.environ, **env}
    r = subprocess.run([sys.executable, "-c", PRE + code, str(G)], cwd=G, capture_output=True, text=True, timeout=90, env=e)
    out = r.stdout.strip().splitlines()
    try:
        return json.loads(out[-1]), names()
    except (IndexError, ValueError):
        return {"loi": r.stderr[-400:]}, names()


def golden_now() -> dict:
    g = {}
    code = ("to_chuc.export_env()\n"
            "m = lambda n, v: 'T' if v == T[n] else ('-' if not v else '?')\n"
            "env = ''.join(m(n, os.environ.get(n, '')) for n in N)\n"
            "got = ''.join(m(n, keychain.get(n)) for n in N)\n"
            "print(json.dumps(env + '|' + got))")
    pre = f"T = {TOKENS!r}\nN = {NAMES!r}\n"
    for bits in range(16):
        k = format(bits, "04b")
        seed({**{n: TOKENS[n] for n, b in zip(EXP4, k) if b == "1"}, "ARGO_PROD_TOKEN": TOKENS["ARGO_PROD_TOKEN"]})
        g[k], _ = con(pre + code)
    return g


try:
    if os.environ.get("KEYCHAIN_CON_CHUP"):
        print(json.dumps(golden_now(), sort_keys=True))
        sys.exit(0)

    # ── 1. con Argo: nonprod ≤ 4, prod ≤ 5, không tên nào đọc hai lần (NHỎ-2) ────────────────────────
    seed(TOKENS)
    out, nm = con("to_chuc.export_env(); s = A.status('nonprod'); A.scope('nonprod'); print(json.dumps(s['co']))")
    print(f"     con Argo nonprod: {len(nm)} lần security (trước AC-503: 6) {nm}")
    check("AC-503", f"con Argo nonprod (export_env, status, scope) gọi security {len(nm)} lần ≤ 4, mỗi tên ≤ 1", out is True and len(nm) <= 4 and len(set(nm)) == len(nm), (out, nm))
    out, nm = con("to_chuc.export_env(); s = A.status('prod'); A.scope('prod'); print(json.dumps([s['co'], os.environ.get('ARGO_PROD_TOKEN') == keychain.get('ARGO_PROD_TOKEN')]))")
    print(f"     con Argo prod: {len(nm)} lần security (trước AC-503: 6) {nm}")
    check("AC-503", f"con Argo prod gọi security {len(nm)} lần ≤ 5, mỗi tên ≤ 1; scope vẫn đặt đúng token prod", out == [True, True] and len(nm) <= 5 and len(set(nm)) == len(nm), (out, nm))
    out, nm = con("to_chuc.export_env(); to_chuc.export_env(); print(json.dumps([sorted(keychain._con), sorted(keychain._con_bo)]))")
    check("AC-503", f"con export_env hai lần: {len(nm)} lần = 4, _con có đúng 4 tên export, biến do lần đầu đặt không thành «đặt sẵn»",
          len(nm) == 4 and out == [sorted(EXP4), []], (out, nm))

    # ── 2. E-K6: 6 luồng read_token("prod") cùng lúc, một dòng -a ARGO_PROD_TOKEN ──────────────────────
    out, nm = con("import threading\nto_chuc.export_env()\nb = threading.Barrier(6); r = []\n"
                  "def f():\n    b.wait(); r.append(A.read_token('prod'))\n"
                  "ts = [threading.Thread(target=f) for _ in range(6)]\n[t.start() for t in ts]; [t.join() for t in ts]\n"
                  "print(json.dumps([len(r), len(set(r)), r[0] == keychain.get('ARGO_PROD_TOKEN')]))", FAKE_SECURITY_CHAM="0.2")
    n = nm.count("ARGO_PROD_TOKEN")
    check("AC-503", f"E-K6: 6 luồng read_token('prod') chồng nhau (CHAM 0.2 s): {n} dòng -a ARGO_PROD_TOKEN = 1, cả 6 cùng token", out == [6, 1, True] and n == 1, (out, nm))

    # ── 3. E-K9: biến đặt sẵn và NO_EXPORT ─────────────────────────────────────────────────────────────
    out, nm = con("to_chuc.export_env()\n"
                  "a = [os.environ['JENKINS_PROD_TOKEN'], 'JENKINS_PROD_TOKEN' in keychain._con, 'JENKINS_PROD_TOKEN' in keychain._con_bo,"
                  " 'ARGO_PROD_TOKEN' in os.environ, 'ARGO_PROD_TOKEN' in keychain._con]\n"
                  "n0 = len(open(os.environ['FAKE_SECURITY_LOG']).read().splitlines())\n"
                  "a += [keychain.get('JENKINS_PROD_TOKEN') == json.loads(open(os.environ['JIG_KEYCHAIN']).read())['vn.classforme.jig/JENKINS_PROD_TOKEN'], keychain.get('JENKINS_PROD_TOKEN') != 'DAT-SAN']\n"
                  "a.append(len(open(os.environ['FAKE_SECURITY_LOG']).read().splitlines()) - n0)\n"
                  "print(json.dumps(a))", JENKINS_PROD_TOKEN="DAT-SAN")
    check("AC-503", "E-K9: biến đặt sẵn giữ nguyên, tên không vào _con, nằm trong _con_bo; ARGO_PROD_TOKEN không vào os.environ, không vào _con",
          out[:5] == ["DAT-SAN", False, True, False, False] if isinstance(out, list) else False, (out, nm))
    check("AC-503", "E-K9: get tên có biến đặt sẵn vẫn đọc Keychain mỗi lần (2 lần get = 2 lần security), trả token trong Keychain",
          isinstance(out, list) and out[5:] == [True, True, 2] and "JENKINS_PROD_TOKEN" not in nm[:3], (out, nm))

    # ── 4. E-K10: cầu không gọi export_env, _con luôn tắt ─────────────────────────────────────────────
    seed(TOKENS)
    import devops_cau  # noqa: E402,F401  nạp mọi module cầu
    import keychain  # noqa: E402
    from cau import connections, tools  # noqa: E402
    from man.setup.cau import midnight  # noqa: E402
    midnight.view()
    connections.try_token = lambda item, name, value: {"ok": True, "ten": "phuong"}
    midnight.save_token("gitlab", TOKENS["GITLAB_PAT"])
    midnight.check = lambda u: {"ok": True}
    scan = tools.scan_tools
    tools.scan_tools = lambda *a, **k: None
    try:
        midnight.check_all()
    finally:
        tools.scan_tools = scan
    if midnight._ver_busy.acquire(timeout=15):
        midnight._ver_busy.release()
    check("AC-503", "E-K10: trong cầu sau view, save_token, check_all: _con_bat False, _con rỗng, jenkins_cfm chưa nạp (nạp là gọi export_env)",
          getattr(keychain, "_con_bat", None) is False and getattr(keychain, "_con", None) == {} and "jenkins_cfm" not in sys.modules,
          (getattr(keychain, "_con_bat", None), getattr(keychain, "_con", None), "jenkins_cfm" in sys.modules))
    check("AC-503", "E-K10: token không vào os.environ của cầu", not any(n in os.environ for n in NAMES), [n for n in NAMES if n in os.environ])

    # ── 5. golden: 16 tổ hợp có/không của 4 tên export ─────────────────────────────────────────────────
    g = golden_now()
    diff = {k: (v, GOLDEN.get(k)) for k, v in g.items() if GOLDEN is None or GOLDEN.get(k) != v}
    check("AC-503", "golden: 16 tổ hợp, biến sau export_env và get sau đó khớp bản cũ (958d54a)", GOLDEN is not None and len(GOLDEN) == 16 and not diff, diff)

    # ── 6. put/delete trong con thấy ngay ─────────────────────────────────────────────────────────────
    seed(TOKENS)
    out, nm = con("to_chuc.export_env(); a = [keychain.get('GITLAB_PAT')]\nkeychain.put('GITLAB_PAT', 'glpat-MOI-CON-5678'); a.append(keychain.get('GITLAB_PAT'))\n"
                  "keychain.delete('GITLAB_PAT'); a.append(keychain.get('GITLAB_PAT')); print(json.dumps(a))")
    check("AC-503", "trong con: put rồi get trả giá trị mới (đọc lại của put không qua _con); delete rồi get trả rỗng",
          out == [TOKENS["GITLAB_PAT"], "glpat-MOI-CON-5678", ""], (out, nm))
finally:
    shutil.rmtree(T, ignore_errors=True)

print("XANH" if not bad else f"ĐỎ: {bad} chỗ sai")
sys.exit(1 if bad else 0)
