"""Đọc cho màn Waiting ở nguồn Jenkins, GitLab (FR-174 đến FR-178): chạy nguon/jenkins/waiting_read.py trong tiến trình con như cau.runner.run
chạy jenkins_cfm.py, Project nêu đích danh qua JIG_DU_AN (owner.child_env). Token chỉ ở tiến trình con. Câu lỗi do cầu phân loại (runner.classify).

Hàm công khai: read(project, which) → dict, handled(project, urls) → dict, run(*params, limit, project) → (rc, out) (test thay được),
check_submit(project, pairs) → {(url, id input): {submit, ly_do, luc}} (AC-604: đọc mới quyền submit lúc POST Approve/Reject).
Tệp mới của màn Waiting (luật chia mã: màn không làm chủ nguồn thì chỉ tạo tệp mới trong nguồn)."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import cai_dat
import to_chuc

from cau import config, owner, runner
from nguon.jenkins import client

SCRIPT = Path(__file__).resolve().with_name("waiting_read.py")


def run(*params: str, limit: int = 120, project: str = "", new: bool = False) -> tuple[int, str]:
    if not (config.SKILLS / "jenkins/scripts/jenkins.py").is_file():
        return 127, config.MISSING_SKILL
    try:
        r = subprocess.run([sys.executable, str(SCRIPT), *params], capture_output=True, text=True, timeout=limit, cwd=str(config.ROOT),
                           env=owner.child_env(project, **({"JIG_KIEM_LAI": "1"} if new else {})))
    except subprocess.TimeoutExpired:
        return 124, f"Not finished after {limit} s: {' '.join(params[:2])}\n"
    return r.returncode, cai_dat.trim_guide(r.stdout + r.stderr, "Jenkins or GitLab token is missing or rejected. Open Setup.")


def last_json(out: str) -> dict | None:
    try:
        k = json.loads(out.strip().splitlines()[-1])
    except (IndexError, ValueError):
        return None
    return k if isinstance(k, dict) else None


def read(project: str, which: str = "all", new: bool = False) -> dict:
    """Một Project: build chờ duyệt (mọi env có Approval, cả cụm PROD), MR cần tôi và MR tôi đã duyệt. Lệnh hỏng thì mọi nguồn xin đọc đều lỗi.
    AC-603: build cụm prod có quyen.submit, ly_do.submit, quyen_luc từ đệm (client.submit_overlays): một tiến trình con (doc), không chờ kiểm nền."""
    rc, out = run("doc", which, project=project, new=new)
    k = last_json(out)
    if k is None or k.get("du_an") != project:
        err = runner.classify(rc or 1, out)
        return {"du_an": project, "build": [], "mr": [], "mr_da": [], "envs": [], "nhom": "", "chua_dat": [], "mot_phan": {},
                "nguon": ["jenkins", "gitlab"] if which == "all" else [which], "loi_lenh": err,
                "loi": {s: out for s in (["jenkins", "gitlab"] if which == "all" else [which])}, "rc": rc}
    if any(isinstance(b, dict) and b.get("cum") == "prod" for b in k.get("build") or []):
        k["build"] = client.submit_overlays(project, k["build"])  # AC-603 (D-112): quyền submit từ đệm của cầu, không gọi Jenkins trong lượt này
    return {**k, "rc": rc}


def handled(project: str, urls: list) -> dict:
    """Build đã rời hàng chờ: {url: {kq: approved|rejected|'', ai}}. Đọc lỗi thì kq rỗng (trang ghi «elsewhere»)."""
    _, out = run("xu-ly", *urls, limit=60, project=project)
    k = last_json(out)
    return (k or {}).get("xu_ly") or {u: {"kq": "", "ai": ""} for u in urls}


# ── AC-604 (FR-235, FR-236, D-112, C-PROD-2 phần 374c): kiểm lại quyền submit lúc POST Approve/Reject ──
CHECK_LIMIT = 20  # giây cho một lệnh quyen-duyet đồng bộ lúc POST
NOT_REPORTED = "Permission not checked: Jenkins PROD did not report who can approve."


def check_submit(project: str, pairs: list, limit: int = CHECK_LIMIT) -> dict:
    """Đọc MỚI quyền submit của đúng các cặp (url build, id input) đã tick (build cụm prod), một lệnh `quyen-duyet` ở tiến trình con mỗi
    client.RIGHTS_MAX cặp (POST thường chỉ một lệnh). Không đọc build khác, không dùng đệm để trả lời; ghi kết quả vào đệm của client
    (lượt poll sau thấy ngay), rồi mục đã học 403 (client.learn_denied) đè thành false.
    Trả {(url, id input): {"submit": True|False|None, "ly_do": str ("" khi True), "luc": epoch giây của lần đọc, 0 khi không đọc được}}.
    Lỗi, quá giờ, chưa san_sang, Jenkins không trả cặp đó → submit None (Q-A: Jenkins là chốt cuối), không ném. Đệm cũ của cặp lỗi giữ nguyên."""
    pairs = list(dict.fromkeys((str(u or ""), str(i or "")) for u, i in pairs or []))
    if not pairs:
        return {}
    base = to_chuc.cluster_url("jenkins", "prod")
    res = {p: {"submit": None, "ly_do": NOT_REPORTED, "luc": 0} for p in pairs}
    toi = ""
    for n in range(0, len(pairs) if base else 0, client.RIGHTS_MAX):
        lo = pairs[n:n + client.RIGHTS_MAX]
        try:
            rc, out = runner.run("quyen-duyet", *[f"{u}#{i}" for u, i in lo], limit=limit, project=project)
        except Exception:  # noqa: BLE001 — lúc POST: lỗi đọc là null, không làm hỏng yêu cầu
            continue
        d = last_json(out or "")
        if not isinstance(d, dict):
            continue
        why = str(((d.get("san_sang") or {}).get("ly_do") if isinstance(d.get("san_sang"), dict) else "") or NOT_REPORTED)[:400]
        if rc != 0 or not d.get("toi") or not isinstance(d.get("duyet"), dict):
            for p in lo:
                res[p]["ly_do"] = why
            continue
        toi, now = str(d["toi"]), client._now()
        with client._rights_lock:
            client._rights[(base, "toi")] = (now, toi)
            for (u, i) in lo:
                v = d["duyet"].get(f"{u}#{i}")
                if not isinstance(v, dict):
                    continue
                s = v.get("submit")
                r = {"submit": s if isinstance(s, bool) else None, "ly_do": str(v.get("ly_do") or "")[:400]}
                client._rights[(base, toi, "duyet", u, i)] = (now, r)
                res[(u, i)] = {"submit": r["submit"], "ly_do": "" if r["submit"] is True else (r["ly_do"] or NOT_REPORTED), "luc": int(now)}
    user, now = toi or client.prod_user(), client._now()
    with client._rights_lock:
        for p in pairs:
            hoc = client._hoc.get((base, user, "duyet", *p))
            if hoc and now - hoc[0] < client.LEARN_TTL:
                res[p] = {"submit": False, "ly_do": hoc[1], "luc": int(res[p]["luc"] or hoc[0])}
    return res
