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
"""
import base64
import json
import os
import shutil
import sys
import tempfile
import time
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
finally:
    shutil.rmtree(T, ignore_errors=True)

print("HONG" if sai else "OK", sai)
sys.exit(1 if sai else 0)
