#!/usr/bin/env python3
"""argo_cani.py — AC-720: dán token Argo nonprod ở Setup (setup.setup_argo, POST /cai-dat/argo) bỏ đệm can-i argo-cani ở MỌI Project.

    python3 man/setup/tests/argo_cani.py

Đảm bảo: khoá can-i ở nonprod không có danh tính (""), nên token người B vừa dán không được dùng câu «can-i delete = True» của token người A
(đường ghi Argo tin đệm ≤ 60 s, AC-514). Đường lỗi (sai khuôn, hết hạn, Argo từ chối, không tới được, Keychain từ chối) không đụng đệm.
Hồi quy: các đường đổi token Argo khác của Setup (_keep_argo_prod, forget argo:np, argo:prod) cũng làm mất câu can-i cũ.

Giả: argo_sso.fetch_json (không mạng), argo_sso.save và keychain.put/delete (không Keychain thật); JWT tự dựng cho argo_sso.still_valid thật.
Đệm ghi, đọc qua API thật của Argo (argo.can_i_put, argo.can_i_get) trong du_an.scope của hai Project. HOME tạm, xoá khi xong.
Falsifier: bỏ dòng runner.delete_buffer("argo-cani", every=True) ở setup_argo thì ca «token hợp lệ» đỏ (can_i_get vẫn True ở cả hai Project).
Tầng: check (≈1 s, không tiến trình con, không mạng). Mỗi dòng «ok» hay «SAI»; thoát 1 khi có dòng SAI."""
from __future__ import annotations

import base64
import json
import os
import shutil
import sys
import tempfile
import time
from pathlib import Path

G = Path(__file__).resolve().parents[3]
T = Path(tempfile.mkdtemp(prefix="jig-argo-cani-"))
for k in ("JENKINS_NONPROD_URL", "JENKINS_PROD_URL", "ARGO_URL", "ARGO_NONPROD_URL", "ARGO_PROD_URL", "ARGO_PROD_TOKEN", "ARGO_NONPROD_TOKEN", "GITLAB_URL",
          "JIG_PREPROD_USES", "JIG_SECURITY_BIN", "JIG_KEYCHAIN", "JIG_DU_AN", "HTTPS_PROXY", "HTTP_PROXY", "https_proxy", "http_proxy"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T / "nha"), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"),
                  CAU_SETUP_TEP=str(T / "cfg/setup.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_ARGO_TOKEN=str(T / "argo.token"),
                  JIG_SECURITY_BIN="/usr/bin/false", ARGO_URL="http://127.0.0.1:9/argo-np", ARGO_PROD_URL="http://127.0.0.1:9/argo-prod")
(T / "nha").mkdir(parents=True)
(T / "goc").mkdir()
(T / "goc/devops.env").write_text("")
sys.path.insert(0, str(G))

import argo_sso  # noqa: E402
import du_an  # noqa: E402
import keychain  # noqa: E402
from man.argo.cau import argo  # noqa: E402
from man.setup.cau import midnight, setup  # noqa: E402

bad = 0


def check(code: str, what: str, ok: bool, extra: object = "") -> None:
    global bad
    bad += not ok
    print(("ok   " if ok else "SAI  ") + f"{code} {what}" + ("" if ok else f"  → {extra}"))


def jwt(exp: float) -> str:
    b = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")  # noqa: E731
    return b({"alg": "none"}) + "." + b({"exp": int(exp), "sub": "nguoi-b"}) + ".chuky"


TOK_B = jwt(time.time() + 3600)
TOK_HET = jwt(time.time() - 10)
CF, PA = du_an.CFM["ma"], "pa"
PROJ = (CF, PA)
APP, ENV = "sit-app-x", "SIT"

# Argo giả: câu userinfo điều khiển được; Keychain giả: save/put/delete ghi vào sổ, hay ném KeychainError
ARGO = {"m": "ok"}
KC = {"loi": False, "ghi": []}


def fake_fetch(url, data=None, token=""):
    if ARGO["m"] == "mat":
        raise OSError("không tới được")
    return {"loggedIn": ARGO["m"] == "ok"}


def fake_save(t):
    if KC["loi"]:
        raise keychain.KeychainError("Keychain refused.")
    KC["ghi"].append(("ARGO_NONPROD_TOKEN", t))


def fake_put(name, t, *a, **k):
    if KC["loi"]:
        raise keychain.KeychainError("Keychain refused.")
    KC["ghi"].append((name, t))


def fake_delete(name, *a, **k):
    KC["ghi"].append((name, None))


argo_sso.fetch_json = fake_fetch
argo_sso.save = fake_save
keychain.put = fake_put
keychain.delete = fake_delete


def seed() -> None:
    """Token người A: can-i delete = True ở SIT, ở cả hai Project (khoá nonprod danh tính "")."""
    for ma in PROJ:
        with du_an.scope(ma):
            argo.can_i_forget()
            argo.can_i_put(ENV, APP, "delete", True)


def cani() -> dict:
    out = {}
    for ma in PROJ:
        with du_an.scope(ma):
            out[ma] = argo.can_i_get(ENV, APP, "delete")
    return out


try:
    du_an.write({"dang": CF, "ds": [{"ma": PA, "ten": "Pay A", "sm_tag": "pa", "envs": ["SIT", "UAT"],
                                     "repos": {"pa-svc": {"nhom": "boundaries", "jenkins": "X/{env}/pa-svc"}}}], "ghi_de": {}})

    # ── điều kiện của mọi ca: đệm đã có câu của token A ở cả hai Project (không có thì ca dưới xanh vô nghĩa) ──
    seed()
    check("AC-720", "tiền đề: can-i delete = True đã đệm ở hai Project", cani() == {CF: True, PA: True}, cani())

    # ── ca chính: token B hợp lệ, Argo nhận, Keychain nhận → câu can-i của A mất ở mọi Project ──
    seed()
    k = setup.setup_argo(TOK_B)
    check("AC-720", "setup_argo token hợp lệ trả ok và lưu token", k == {"ok": True} and KC["ghi"][-1] == ("ARGO_NONPROD_TOKEN", TOK_B), k)
    c = cani()
    check("AC-720", "sau khi dán token B: can-i delete của token A không còn ở Project đang dùng", c[CF] is None, c)
    check("AC-720", "sau khi dán token B: can-i delete của token A không còn ở Project khác (every)", c[PA] is None, c)

    # tiền tố số mảnh của cookie dài (1:<jwt>) cũng là token hợp lệ
    seed()
    k = setup.setup_argo("1:" + TOK_B)
    check("AC-720", "cookie có tiền tố mảnh «1:» cũng bỏ đệm can-i", k == {"ok": True} and cani() == {CF: None, PA: None}, (k, cani()))

    # ── đường lỗi: không lưu token thì không đụng đệm ──
    for ten, tok, m, kc_loi in (("sai khuôn", "khong-phai-jwt", "ok", False), ("hết hạn", TOK_HET, "ok", False),
                                ("Argo trả loggedIn false", TOK_B, "tu_choi", False), ("Argo không tới được", TOK_B, "mat", False),
                                ("Keychain từ chối", TOK_B, "ok", True)):
        seed()
        ARGO["m"], KC["loi"] = m, kc_loi
        n = len(KC["ghi"])
        k = setup.setup_argo(tok)
        ARGO["m"], KC["loi"] = "ok", False
        check("AC-720", f"lỗi «{ten}»: trả loi, không lưu, đệm can-i còn nguyên ở hai Project",
              bool(k.get("loi")) and len(KC["ghi"]) == n and cani() == {CF: True, PA: True}, (k, cani()))

    # ── hồi quy: các đường đổi token Argo khác của Setup cũng bỏ câu can-i cũ ──
    seed()
    k = midnight._keep_argo_prod(TOK_B)
    check("AC-720", "hồi quy: dán token Argo PROD (_keep_argo_prod) bỏ đệm can-i ở hai Project", k == {"ok": True} and cani() == {CF: None, PA: None}, (k, cani()))
    for u in ("argo:np", "argo:prod"):
        seed()
        k = midnight.forget(u)
        check("AC-720", f"hồi quy: Forget {u} bỏ đệm can-i ở hai Project", k.get("ok") is True and cani() == {CF: None, PA: None}, (k.get("loi"), cani()))
finally:
    shutil.rmtree(T, ignore_errors=True)

print(f"\n{'SAI ' + str(bad) if bad else 'ok'}: argo_cani")
sys.exit(1 if bad else 0)
