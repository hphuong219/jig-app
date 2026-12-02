"""Đổi, xoá, dò và thêm project (du_an.py)."""

from __future__ import annotations

import json
import re
import os
import secrets
import subprocess
import sys
import time
from pathlib import Path

import du_an

from cau import activity, config, owner, runner, workspaces


from nguon.aws import client as aws
last_scan = owner.PerProject(True)  # kết quả dò gần nhất trên cầu, repo -> job, repo GitLab. Lưu repo xong vẫn dùng tiếp bảng quét đó
last_group = owner.PerProject(True)  # nhóm GitLab của lượt dò đó


def busy(code: str) -> dict | None:
    """FR-134: chỉ việc đang chạy của chính Project đó chặn xoá và sửa repo của nó."""
    w = owner.busy_in(code)
    return {"loi": f"{w['ten']} is running a job ({w['viec']}). Wait for it to finish."} if w else None


def changed(code: str, any_workspace: bool = False) -> dict:
    """Chỉ đổi Project đang dùng: kế hoạch, bộ đệm, bảng quét của mỗi Project theo mã của nó nên giữ nguyên (FR-133).
    any_workspace: chỉ workspaces.py dùng, khi đang đổi workspace (FR-130). Trang chỉ đổi trong workspace đang dùng."""
    if not any_workspace and code not in workspaces.active()["du_an"] and code in workspaces.known():
        return {"loi": "This project is not in the workspace you are using. Switch workspace first."}
    if not du_an.swap(code):
        return {"loi": "Unknown project."}
    activity.log_event("DU-AN", "doi", code)
    return {"ok": True}


def deleted(code: str) -> dict:
    with du_an.guard:
        refuse = busy(code)
        if refuse:
            return refuse
        if not du_an.delete(code):
            return {"loi": "This project cannot be removed."}
        runner.after_project_switch(code)
    workspaces.left(code)
    last_scan.drop(code)
    last_group.drop(code)
    activity.log_event("DU-AN", "xoa", code)
    return {"ok": True}


# FR-141: bộ quét khả năng Compare with code, cùng lượt Find và khi quét lại ở Setup. Chỉ đọc GitLab, nhánh mặc định, giới hạn ở quet_kha_nang.GIOI_HAN.
SCAN_PY = os.environ.get("CAU_QUET_PY", str(Path(config.BRIDGE_FILE).resolve().parent / "quet_kha_nang.py"))
SCAN_TTL = 120


def scan_code(paths: dict) -> dict:
    """{repo: đường GitLab} → {"repos": {repo: mức gọn}, "tong": …}. Lỗi (token, mạng, quá giờ) thì mọi repo «chưa đánh giá được», không chặn việc thêm Project."""
    if not paths:
        return {"repos": {}, "tong": {"dem": {}, "doi_chieu_goi_y": False, "khuon_goi_y": []}}
    try:
        r = subprocess.run([sys.executable, SCAN_PY, "--gitlab"], input=json.dumps({"repos": paths}), capture_output=True, text=True, timeout=SCAN_TTL,
                           cwd=str(Path(SCAN_PY).parent), env=owner.child_env(PATH=config.PATH_ENV))
        k = json.loads(r.stdout.strip().splitlines()[-1])
    except (OSError, subprocess.SubprocessError, IndexError, ValueError):
        k = {"loi": "Could not scan the code"}
    if k.get("loi") or not isinstance(k.get("repos"), dict):
        why = str(k.get("loi") or "Could not scan the code")[:120]
        return {"loi": why, "repos": {r: {"muc": "chua_danh_gia", "khuon": "", "ngon_ngu": "", "khung": [], "ly_do": why, "bang_chung": [], "so_khai": 0, "trong": False} for r in paths},
                "tong": {"dem": {"chua_danh_gia": len(paths)}, "doi_chieu_goi_y": False, "khuon_goi_y": []}}
    return k


def khuon_of(rows: dict) -> dict:
    """Khuôn lưu vào du-an.json từ kết quả quét của các repo được chọn."""
    return {"kieu": "node", "repos": {r: x for r, x in rows.items() if x}, "quet": {"luc": time.strftime("%Y-%m-%d %H:%M"), "phien_ban": 1}}


def suggested(rows: dict) -> bool:
    """Cờ doi_chieu đề xuất: có ít nhất một repo «có thể» mà khuôn Jig so được (node)."""
    return any(x.get("muc") == "co_the" and x.get("khuon") in du_an.KHUON_SO for x in rows.values() if x)


def rescan() -> dict:
    """FR-141: quét lại mã các repo của Project đang dùng ở Setup, ghi khuôn. ClassForMe dùng khuôn viết sẵn trong mã."""
    p = du_an.current()
    if p.get("co_san"):
        return {"loi": "ClassForMe uses its built-in code layout. Nothing to scan."}
    refuse = busy(p["ma"])
    if refuse:
        return refuse
    k = scan_code({r: m.get("gitlab") or "" for r, m in p["repos"].items()})
    if k.get("loi"):
        return {"loi": "Could not scan the code: " + k["loi"] + ". Nothing was changed."}
    on = suggested(k["repos"])
    if not du_an.store_khuon(p["ma"], khuon_of(k["repos"]), on):
        return {"loi": du_an.GONE}
    activity.log_event("DU-AN", "quet-ma", p["ma"], "co_the=%d" % k["tong"]["dem"].get("co_the", 0))
    return {"ok": True, "kha_nang": k["repos"], "tong": k["tong"], "doi_chieu": on}


def searched(link: str) -> dict:
    """Từ link GitLab dò job Jenkins và app Argo. Chỉ đọc, chưa lưu gì: người dùng duyệt bảng rồi mới gọi da_them."""
    rc, out = runner.run("tim-du-an", link.strip(), limit=240)
    if rc == 127 or rc == 124:
        return {"loi": out.strip()}
    try:
        k = json.loads(out.strip().splitlines()[-1])
    except (IndexError, ValueError):
        return {"loi": "GitLab or Jenkins token is missing. Set them below first."}
    if k.get("loi"):
        return {"loi": {"link": "Paste a link from your GitLab, for a repo or a group.", "khong-thay": "GitLab cannot find this link, or your token cannot see it.", "mang": "Cannot reach the server. Check your VPN or network.", "token": "Token was rejected."}.get(k["loi"], "Could not read this link.")}
    last_scan.clear()
    last_scan.update({h["repo"]: h for h in k["hang"]})
    last_group.update(nhom=k.get("gitlab_nhom") or "", du_an=du_an.code())  # kết quả quét chỉ dùng cho Project lúc quét (FR-39)
    for h in k["hang"]:
        h["trong"] = h["repo"] in config.SERVICES
    kn = scan_code({h["repo"]: h.get("gitlab") or "" for h in k["hang"]})
    for h in k["hang"]:
        h["kha_nang"] = kn["repos"].get(h["repo"])
    k["kha_nang"] = kn["tong"]
    envs = [e for h in k["hang"] for e in h["envs"]]
    k["argo"] = "khong"
    if envs:
        env = min(envs, key=du_an.KNOWN_ENVS.index).lower()
        try:
            r = subprocess.run([sys.executable, str(Path(config.BRIDGE_FILE).resolve().parent / "argo_token.py"), "doi-chieu", env, *last_scan], capture_output=True, text=True, timeout=60, env=owner.child_env(PATH=config.PATH_ENV))
            a = json.loads(r.stdout.strip().splitlines()[-1])
            k["argo"] = a.get("loi") or "ok"
            for h in k["hang"]:
                h["argo"] = (a.get("app") or {}).get(h["repo"]) or []
        except (OSError, subprocess.SubprocessError, IndexError, ValueError):
            k["argo"] = "argo"
    return k


def sm_done(env: str, profile: str, tag: str) -> dict:
    """Bước đầu `locate` chứng minh profile có secret của env. Người dùng chọn profile, bước sau `match` chỉ đếm tên key theo repo."""
    if env.upper() not in du_an.KNOWN_ENVS or not du_an.CODE_RE.match(tag) or not last_scan:
        return {"loi": "Find repos first."}
    if not profile:
        rc, log = aws.run_sm("locate", "--env", env, limit=120)
        m = re.search(r"RESULT=FOUND .*?: (.+)", log)
        aws.measured[env] = {p.strip() for p in m.group(1).split(",")} if m else set()
        return {"profile": sorted(aws.measured[env])} if m else {"loi": "No signed-in AWS profile has secrets for this environment. Sign in to AWS below."}
    if not config.PROFILE.match(profile) or profile not in aws.measured.get(env, ()):
        return {"loi": "Find profiles again."}
    file = config.ROOT / "plans" / f".jig-du-an-{secrets.token_hex(4)}.json"
    file.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    try:
        rc, log = aws.run_sm("match", "--profile", profile, "--env", env, "--project", tag, "--services", ",".join(sorted(last_scan)), "--out", str(file))
        if rc != 0 or not file.is_file():
            return {"loi": "Could not read secret names from AWS."}
        job_plan = json.loads(file.read_text(encoding="utf-8"))
    finally:
        file.unlink(missing_ok=True)
    number = {r: sum(1 for i in job_plan.get("items", []) if i.get("service") == r.lower()) for r in last_scan}
    return {"so": number, "account": job_plan.get("account"), "khac": sum(1 for i in job_plan.get("items", []) if not i.get("service"))}


def updated(selected: list) -> dict:
    """Chọn lại repo sau lượt quét: repo được tick vào project, repo đã có mà bỏ tick thì ra. Repo ngoài lượt quét giữ nguyên."""
    with du_an.guard:  # không job nào của Project này bắt đầu chen giữa lúc kiểm và lúc ghi
        refuse = busy(du_an.code())
        if refuse:
            return refuse
        if du_an.state().outdated():
            return {"loi": du_an.CHANGED.format(ten=du_an.current()["ten"])}
        return _updated({str(r) for r in selected})


def scan_elsewhere() -> dict | None:
    """FR-39: bảng quét chỉ dùng cho đúng Project lúc quét, tức Project của phạm vi yêu cầu (bảng quét tách theo Project, và vẫn so mã ghi lúc quét)."""
    if last_scan.only_elsewhere() or last_scan and last_group.get("du_an") not in (None, du_an.code()):
        return {"loi": "This scan was made while another project was selected. Find again."}
    return None


def _updated(selected: set) -> dict:
    refuse = scan_elsewhere()
    if refuse:
        return refuse
    if not last_scan or not selected <= set(last_scan) or any(not last_scan[r]["jenkins"] for r in selected):
        return {"loi": "Tick repos from the list that have a Jenkins job."}
    old = du_an.current()["repos"]
    new = {r: m for r, m in old.items() if r not in last_scan or r in selected}
    new.update({r: {"nhom": last_scan[r]["nhom"], "jenkins": last_scan[r]["jenkins"], "gitlab": last_scan[r]["gitlab"]} for r in selected if r not in old})
    if not du_an.set_repos(new, last_group.get("nhom", "")):
        return {"loi": "A project needs at least one repo."}
    p = du_an.find(du_an.code()) or {}
    if not p.get("co_san") and any(last_scan[r].get("kha_nang") for r in selected):  # FR-141: repo mới nhận mức của lượt Find, repo bỏ ra rời khuôn
        old_k = (du_an.khuon(p) or {}).get("repos") or {}
        rows = {r: (last_scan[r].get("kha_nang") if r in selected and r in last_scan else old_k.get(r)) for r in new}
        rows = {r: x for r, x in rows.items() if x}
        du_an.store_khuon(p["ma"], khuon_of(rows), suggested(rows))
    runner.after_project_switch()
    activity.log_event("DU-AN", "cap-nhat", du_an.code(), "repo=%d" % len(new))
    return {"ok": True, "so": len(new)}


def added(name: str, code: str, tag: str, repos: list, select: bool = True, join: bool = False) -> dict:
    """Đường job lấy từ lần dò trên cầu, không nhận từ trang. select=False (FR-129): thêm từ form workspace, không đổi Project đang dùng,
    không tự vào workspace đang dùng, trừ khi join (cửa sổ phụ, FR-137: không đổi Project của app mà Project mới vẫn vào workspace của cửa sổ). Job đang chạy không chặn (FR-134), kế hoạch của Project khác không bị đụng."""
    refuse = scan_elsewhere()
    if refuse:
        return refuse
    selected = [last_scan[str(r)] for r in repos if str(r) in last_scan and last_scan[str(r)]["jenkins"]]
    if not selected or len(selected) != len(repos):
        return {"loi": "Tick at least one repo that has a Jenkins job."}
    p = {"ma": code, "ten": name.strip()[:60], "sm_tag": tag, "doi_chieu": False, "gitlab_nhom": last_group.get("nhom", ""), "envs": sorted({e for h in selected for e in h["envs"]}, key=du_an.KNOWN_ENVS.index),
         "repos": {h["repo"]: {"nhom": h["nhom"], "jenkins": h["jenkins"], "gitlab": h["gitlab"]} for h in selected}}
    rows = {h["repo"]: h.get("kha_nang") for h in selected if h.get("kha_nang")}
    if rows:  # FR-141: khuôn từ lượt quét khả năng của Find; Compare bật khi có repo «có thể»
        p.update(khuon=khuon_of(rows), doi_chieu=suggested(rows))
    ws = workspaces.active()["ma"]
    if not du_an.add(p, select):
        return {"loi": "Check the project name and AWS tag: lowercase letters, numbers and dashes. The name must be new."}
    activity.log_event("DU-AN", "them", code, "repo=%d" % len(selected))
    runner.after_project_switch(code)
    name = workspaces.joined(code, ws) if select or join else ""
    return {"ok": True, **({} if select else {"ma": code}), **({"workspace": name} if name else {})}
