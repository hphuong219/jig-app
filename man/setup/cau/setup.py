"""Màn Setup: trạng thái, token, khoá app, kiểm dịch vụ, Argo."""

from __future__ import annotations

import re

import argo_sso
import cai_dat
import do_may
import du_an
import keychain
import to_chuc

from cau import activity, config, connections, export, owner, runner, tools, workspaces  # khoá app ở codes, kiểm dịch vụ ở connections, dò công cụ ở tools (lõi, FR-215)
from nguon.argo import login


def setup_status() -> dict:
    """Màn Setup và thanh báo của Jenkins, Secret. Chỉ có cờ và tên, không có value."""
    p = du_an.current()
    k = {**cai_dat.status(), "cong_cu": tool_rows(), "to_chuc": to_chuc.rows(), "lien_ket": cai_dat.links(), "ma": config.CODE_FILE.is_file(), "argo": login.argo_view(), "xuat": export.export_view(), "du_an": {"ma": p["ma"], "ten": p["ten"], "doi_chieu": du_an.compare_on(p), "khuon": du_an.khuon(p)},
         "du_an_ds": [{"ma": x["ma"], "ten": x["ten"], "mau": x["mau"], "so_repo": len(x["repos"]), "envs": x["envs"], "co_san": bool(x.get("co_san"))} for x in du_an.all_items()], "ws": workspaces.view(), "dang_chay": owner.running()}
    shared = [] if k["ma"] else ["confirmation code"]
    k["thieu"] = {"jenkins": shared + [t for t, has in (("GitLab token", k["gitlab"]), ("Jenkins token", k["jenkins"])) if not has],
                  "secret": shared + [t for t, has in (("AWS tools", k["aws_cli"] and k["boto3"]), ("AWS profile", k["aws_profile"])) if not has]}
    return k


def setup_token(lock: str, value: str) -> dict:
    """M-ST16: thử token với đúng dịch vụ trước, dịch vụ nhận thì mới lưu. Thử hỏng thì Keychain giữ nguyên token cũ."""
    value = value.strip()
    if lock not in cai_dat.TOKEN_PATTERN or not cai_dat.TOKEN_PATTERN[lock].match(value):
        return {"loi": "This does not look like a token. Check for missing characters."}
    item = {"GITLAB_PAT": "gitlab", "JENKINS_PROD_TOKEN": "jenkins_prod"}.get(lock, "jenkins")
    k = connections.try_token(item, lock, value)
    if k.get("loi"):
        return k
    try:
        cai_dat.save_token(lock, value)
    except keychain.KeychainError as e:  # FR-100: không âm thầm ghi ra tệp
        return {"loi": "Token not saved: " + str(e) + " Nothing was written to disk."}
    activity.log_event("CAI-DAT", "token", lock)
    runner.memory.clear()
    connections.note(item, True)
    return k


def setup_argo(t: str) -> dict:
    """Đường dự phòng khi đăng nhập SSO không qua được: dán cookie argocd.token. Argo xác nhận rồi mới lưu."""
    t = re.sub(r"^\d+:", "", t.strip())  # mảnh đầu của cookie dài mang tiền tố số mảnh
    if not re.fullmatch(r"[\w-]+\.[\w-]+\.[\w-]+", t) or not argo_sso.still_valid(t):
        return {"loi": "This is not an Argo token, or it has expired."}
    try:
        if not argo_sso.fetch_json(to_chuc.url("argo") + "/api/v1/session/userinfo", token=t).get("loggedIn"):
            return {"loi": "Argo did not accept this token."}
    except (OSError, ValueError):
        return {"loi": "Argo did not accept this token, or cannot be reached."}
    try:
        argo_sso.save(t)
    except keychain.KeychainError as e:  # FR-100: không âm thầm ghi ra tệp
        return {"loi": str(e) + " Nothing was written to disk."}
    runner.delete_buffer("argo-app", every=True)  # tab Argo không được báo chưa đăng nhập ngay sau khi vừa đăng nhập
    runner.delete_buffer("argo-cani", every=True)  # AC-720: như đăng nhập (AC-514), can-i của token cũ không dùng cho token vừa dán
    activity.log_event("CAI-DAT", "argo")
    return {"ok": True}


# ---------------------------------------------------------------- công cụ trên máy (FR-83, AC-170): dò và đổi đường ở cau/tools.py (dùng chung với SSH, Argo)

def tool_rows() -> list[dict]:
    """Hàng công cụ của Setup. FR-89: ở đường pty (mặc định) ttyd không cần, nên thiếu nó không thành lỗi và không được đếm là thiếu."""
    ds = do_may.status()
    if config.TERM_MODE != "ttyd":
        for r in ds:
            if r["ten"] == "ttyd":
                r["khong_can"] = True
                r["dung"] = "Only with CAU_TERM=ttyd. Terminals use Jig's built-in PTY"
    return ds


def setup_tools(new: bool = False) -> dict:
    if new:
        tools.scan_tools(True)
    return {"ds": tool_rows()}


def setup_tool_check(name: str, path: str) -> dict:
    k = do_may.check(name, path)
    if k.get("ok"):
        tools.apply_tools(force=(name,))
        activity.log_event("CAI-DAT", "cong-cu", name)
    return k


# ---------------------------------------------------------------- địa chỉ của tổ chức (FR-84, AC-171)

def setup_org_save(values: dict) -> dict:
    """Lưu các ô của mục Organization. Sai thì không lưu ô nào. Đúng thì bỏ bộ đệm đọc của Jenkins, GitLab, Argo: lần đọc sau đi tới địa chỉ mới."""
    k = to_chuc.save(values)
    if k.get("ok"):
        runner.memory.clear()
        activity.log_event("CAI-DAT", "to-chuc", *k["doi"])
        k["lien_ket"] = cai_dat.links()
    return k


def setup_org_check(name: str, text: str) -> dict:
    return to_chuc.check(name, text)
