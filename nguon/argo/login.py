"""Đăng nhập Argo nonprod (AC-127, FR-84, FR-100): mở trang đăng nhập (Chrome của người dùng qua argo_sso.py, hay cửa sổ riêng qua argo_login.cjs),
nhận báo của app Mac, trạng thái token. Token không qua tệp này: tiến trình con ghi Keychain, cầu chỉ biết còn bao nhiêu phút (argo_token.status).
Dùng chung cho màn Argo và màn Setup (FR-215): không có câu chữ riêng của màn nào ngoài câu báo của chính bước đăng nhập."""

from __future__ import annotations

import os
import re
import subprocess
import sys
import threading
import time
from pathlib import Path

import cai_dat
import do_may
import to_chuc
from argo_token import status as argo_status

from cau import activity, config, owner, runner, tools

NODE = do_may.path_of("node")
AG_JS = str(Path(config.BRIDGE_FILE).resolve().parent / "argo_login.cjs")
AG_SSO = str(Path(config.BRIDGE_FILE).resolve().parent / "argo_sso.py")
argo_children: dict = {}
argo_lock = threading.Lock()
argo_reports: dict = {}
argo_app: dict = {}  # app Mac đang chờ đăng nhập Argo (tab Chrome hoặc cửa sổ riêng): kieu, luc tin cuối, lai lúc bấm lại
argo_app_lock = threading.Lock()
ARGO_APP_TTL = 330  # app nhắn lại mỗi 60 s; quá hạn này không có tin thì coi như app đã thôi chờ (app chết, thoát)
ARGO_APP_KIEU = ("chrome", "cua-so")
ARGO_REMIND_TTL = 20
ARGO_STEP = re.compile(r"^[a-z0-9-]{1,40}$")

tools.register("node", sys.modules[__name__], "NODE")  # FR-83: Setup dò lại node thì đổi đường ở đây


def argo_app_state() -> dict:
    """Bản sao trạng thái chờ của app; quá ARGO_APP_TTL không có tin thì xoá."""
    with argo_app_lock:
        if argo_app and time.time() - argo_app.get("luc", 0) > ARGO_APP_TTL:
            argo_app.clear()
        return dict(argo_app)


def argo_view() -> dict:
    """Trạng thái đăng nhập Argo cho màn Argo và Setup; `rieng`: có playwright-core đúng chỗ argo_login.cjs nạp.
    vd: không đặt CAU_PLAYWRIGHT, không có node_modules cạnh argo_login.cjs → rieng False."""
    own = Path(NODE).exists() and (bool(os.environ.get("CAU_PLAYWRIGHT")) or Path(AG_JS).with_name("node_modules").joinpath("playwright-core").is_dir())
    app, cau = argo_app_state(), argo_lock.locked()
    k = {**argo_status(), "dang": cau or bool(app), "kieu": "app" if app else "cau" if cau else "", "cach": app.get("kieu", ""), "bao": argo_reports.get("bao", ""), "rieng": own, "url": to_chuc.url("argo")}
    if app.get("lai") and time.time() - app["lai"] < ARGO_REMIND_TTL:
        k["nhac"] = "Still waiting for sign-in."
    return k


def argo_app_report(d: dict) -> dict:
    """App Mac báo đăng nhập Argo: dang (bắt đầu, nhắc lại mỗi 60 s, hoặc lai khi bấm lại), loi, huy, xong; buoc chỉ ghi nhật ký từng bước, không đổi trạng thái.
    Chỉ có trạng thái, tên bước và câu do app viết, không có token; chuỗi dạng token vẫn bị bỏ trước khi ghi."""
    trang, kieu = str(d.get("trang") or ""), str(d.get("kieu") or "")
    if trang == "buoc":
        if not ARGO_STEP.match(str(d.get("ten") or "")):
            return {"loi": "Unknown Argo sign-in step."}
        activity.log_event("ARGO-APP", d["ten"], activity.log_text(d.get("chi")))
        return {"ok": True}
    if trang not in ("dang", "loi", "huy", "xong") or (trang == "dang" and kieu not in ARGO_APP_KIEU):
        return {"loi": "Unknown Argo sign-in state."}
    with argo_app_lock:
        now, moi = time.time(), not argo_app
        if trang == "dang":
            if moi:
                argo_reports["bao"] = ""
            argo_app.update(kieu=kieu, luc=now)
            if d.get("lai"):
                argo_app["lai"] = now
        else:
            argo_app.clear()
            argo_reports["bao"] = (str(d.get("loi") or "").strip() or "Argo sign-in failed.")[:200] if trang == "loi" else ""
    if trang == "xong":
        runner.delete_buffer("argo-app", every=True)
        runner.delete_buffer("argo-cani", every=True)  # AC-514: đăng nhập lại có thể là người khác (nonprod không có danh tính trong khoá can-i)
    if trang != "dang" or moi or d.get("lai"):
        activity.log_event("ARGO-LOGIN", "kieu=app-%s trang=%s" % (kieu or "-", trang + ("-lai" if d.get("lai") else "")), *([activity.log_text(d.get("loi"))] if trang == "loi" else []))
    return {"ok": True}


def run_argo_login(own: bool) -> None:
    """Mặc định mở tab trong Chrome của người dùng; `rieng` là đường dự phòng: cửa sổ Chrome hồ sơ riêng."""
    try:
        p = argo_children["p"] = subprocess.Popen([NODE, AG_JS] if own else [sys.executable, AG_SSO], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True,
                                                env=owner.child_env(ARGO_URL=to_chuc.cluster_url("argo", "nonprod")))  # argo_login.cjs đọc ARGO_URL: Argo nonprod của Setup (FR-84); Argo PROD đăng nhập trong phiên PROD
        try:
            out = p.communicate(timeout=330)[0]
        except subprocess.TimeoutExpired:
            p.kill()
            out = p.communicate()[0]
        rc = p.returncode
        if rc == 0:
            error = cai_dat.migrate_argo_file()  # FR-100: argo_login.cjs ghi tệp 600; chuyển ngay vào Keychain rồi xoá tệp
            if error:
                out, rc = error, 1
            runner.delete_buffer("argo-app", every=True)  # tab Argo đọc mới ngay sau khi đăng nhập, không chờ hết đệm (FR-34)
            runner.delete_buffer("argo-cani", every=True)  # AC-514: can-i của token cũ không dùng cho token mới
        if not argo_children.pop("huy", False):
            argo_reports["bao"] = "" if rc == 0 else (out.strip() or "Argo sign-in failed.")[-200:]
        activity.log_event("ARGO-LOGIN", "kieu=%s rc=%s" % ("rieng" if own else "chrome", rc))
    except OSError as e:
        argo_reports["bao"] = "Could not open sign-in: " + type(e).__name__
    finally:
        argo_children.pop("p", None)
        argo_lock.release()


def argo_login(own: bool = False) -> dict:
    if not argo_lock.acquire(blocking=False):
        return {"loi": "Already waiting for Argo sign-in."}
    argo_reports.clear()
    owner.spawn(run_argo_login, own)
    return {"ok": True}


def argo_cancel() -> dict:
    p = argo_children.get("p")
    if p:
        argo_children["huy"] = True
        p.terminate()
    return {"ok": True}
