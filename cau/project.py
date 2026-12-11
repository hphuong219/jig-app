"""Đổi, xoá, dò và thêm project (du_an.py)."""

from __future__ import annotations

import json
import re
import os
import secrets
import subprocess
import sys
import threading
import time
from contextlib import nullcontext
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


def scan_code(paths: dict, line=lambda x: None, started=None) -> dict:
    """{repo: đường GitLab} → {"repos": {repo: mức gọn}, "tong": …}. Lỗi (token, mạng, quá giờ) thì repo chưa quét xong là «chưa đánh giá được», repo đã xong vẫn giữ;
    không chặn việc thêm Project. line nhận từng repo vừa xong."""
    if not paths:
        return {"repos": {}, "tong": {"dem": {}, "doi_chieu_goi_y": False, "khuon_goi_y": []}}
    got: dict = {}

    def each(x: dict) -> None:
        if x.get("repo") in paths and isinstance(x.get("kq"), dict):
            got[x["repo"]] = x["kq"]
            line(x)
    try:
        _, out, _ = runner.live([sys.executable, SCAN_PY, "--gitlab"], SCAN_TTL, each, started, json.dumps({"repos": paths}),
                                cwd=str(Path(SCAN_PY).parent), env=owner.child_env(PATH=config.PATH_ENV))
        k = json.loads(out.strip().splitlines()[-1])
    except (OSError, subprocess.SubprocessError, IndexError, ValueError):
        k = {"loi": "Could not scan the code"}
    if k.get("loi") or not isinstance(k.get("repos"), dict):
        why = str(k.get("loi") or "Could not scan the code")[:120]
        why = why if why.startswith("Could not ") else "Could not scan the code: " + why  # du_an.unscanned nhận ra lượt hỏng theo đầu câu này
        rows = {r: got.get(r) or {"muc": "chua_danh_gia", "khuon": "", "ngon_ngu": "", "khung": [], "ly_do": why, "bang_chung": [], "so_khai": 0, "trong": False} for r in paths}
        count: dict = {}
        for x in rows.values():
            count[x["muc"]] = count.get(x["muc"], 0) + 1
        return {"loi": why, "repos": rows, "tong": {"dem": count, "doi_chieu_goi_y": count.get("co_the", 0) > 0, "khuon_goi_y": []}}
    return k


def khuon_of(rows: dict) -> dict:
    """Khuôn lưu vào du-an.json từ kết quả quét của các repo được chọn."""
    return {"kieu": "node", "repos": {r: x for r, x in rows.items() if x}, "quet": {"luc": time.strftime("%Y-%m-%d %H:%M"), "phien_ban": 1}}


def suggested(rows: dict) -> bool:
    """Cờ doi_chieu đề xuất: có ít nhất một repo «có thể» mà khuôn Jig so được (node)."""
    return any(x.get("muc") == "co_the" and x.get("khuon") in du_an.KHUON_SO for x in rows.values() if x)


def rescan_of(target: str) -> dict:
    """Rescan code ở form All projects: Project được chọn có thể ngoài workspace đang dùng."""
    if not du_an.find(target):
        return {"loi": du_an.GONE}
    with du_an.scope(target):
        return rescan()


def rescan() -> dict:
    """FR-141: quét lại mã các repo của Project đang dùng ở Setup, ghi khuôn. ClassForMe dùng khuôn viết sẵn trong mã."""
    p = du_an.current()
    if p.get("co_san"):
        return {"loi": "ClassForMe uses its built-in code layout. Nothing to scan."}
    refuse = busy(p["ma"])
    if refuse:
        return refuse
    k = scan_code({r: m.get("gitlab") or "" for r, m in p["repos"].items()})
    if runner.cancelled():  # AC-486: quét bị giết vẫn trả phần repo đã xong mà không có loi; không ghi khuôn cụt
        return {"huy": True, "kieu": "huy", "loi": "Cancelled. Nothing was changed."}
    if k.get("loi"):
        return {"loi": k["loi"].rstrip(".") + ". Nothing was changed."}
    on = suggested(k["repos"])
    if not du_an.store_khuon(p["ma"], khuon_of(k["repos"]), on):
        return {"loi": du_an.GONE}
    activity.log_event("DU-AN", "quet-ma", p["ma"], "co_the=%d" % k["tong"]["dem"].get("co_the", 0))
    return {"ok": True, "kha_nang": k["repos"], "tong": k["tong"], "doi_chieu": on}


def store_rows(code: str, rows: dict) -> None:
    """Ghi khuôn của Project `code` từ kết quả quét `rows`; repo không có trong lượt quét giữ mức cũ, repo đã rời Project thì bỏ."""
    p = du_an.find(code)
    if not p or p.get("co_san"):
        return
    old = (du_an.khuon(p) or {}).get("repos") or {}
    new = {r: x for r in p["repos"] if (x := rows.get(r) or old.get(r))}
    du_an.store_khuon(code, khuon_of(new), suggested(new))


def scanned():
    """Trước Compare with code: đợi lượt quét nền của Project này nếu đang chạy, rồi quét các repo còn thiếu hay hỏng và ghi khuôn.
    Trả phạm vi thấy khuôn vừa ghi. Không ném lỗi: quét hỏng hay Project vừa bị xoá thì phép so tự nói lý do và trả khoá."""
    code = du_an.code()
    with finds_lock:
        running = [f.thread for f in finds.values() if code in f.saved and f.thread]
    for t in running:
        t.join(SCAN_TTL)
    p = du_an.find(code)
    missing = du_an.unscanned(p) if p else []
    try:
        if missing:
            k = scan_code({r: p["repos"][r].get("gitlab") or "" for r in missing})
            store_rows(code, k["repos"])
            activity.log_event("DU-AN", "quet-ma", code, "bu=%d" % len(missing), *(["loi"] if k.get("loi") else []))
        return du_an.scope(code)
    except Exception as e:  # noqa: BLE001
        activity.log_event("DU-AN", "quet-ma", code, "loi=%s" % type(e).__name__)
        return nullcontext()


class Find:
    """Một lượt Find: tiến độ cho trang, các tiến trình con để Cancel giết hết, và lượt quét mã chạy song song với Jenkins.
    Project lưu trước khi quét mã xong thì chờ ở `saved`; quét xong tự ghi khuôn cho nó."""

    def __init__(self):
        self.lock = threading.RLock()
        self.stopped, self.start, self.end = False, time.time(), 0.0
        self.procs: list = []
        self.repos, self.env, self.wide = 0, {}, {}
        self.code: dict = {"xong": 0, "tong": 0, "het": False}
        self.thread, self.result, self.rows, self.saved = None, None, {}, {}

    def started(self, p) -> None:
        with self.lock:
            self.procs.append(p)
            if self.stopped:
                runner.kill_group(p)

    def stop(self) -> None:
        with self.lock:
            self.stopped = True
            for p in self.procs:
                if p.poll() is None:
                    runner.kill_group(p)

    def line(self, x: dict) -> None:
        step = x.get("buoc")
        if step == "gitlab" and isinstance(x.get("repos"), dict):
            self.repos = len(x["repos"])
            self.scan(x["repos"])
        elif step == "jenkins" and x.get("env") in du_an.KNOWN_ENVS:
            self.env[x["env"]] = {k: x[k] for k in ("dang", "thay", "thieu", "loi") if k in x}
        elif step == "rong":
            self.wide = {k: x.get(k) for k in ("xong", "tong", "repo")}

    def scan(self, paths: dict) -> None:
        with self.lock:
            if self.thread or self.stopped:
                return
            self.code["tong"] = len(paths)
            self.thread = owner.spawn(self._scan, dict(paths))

    def _scan(self, paths: dict) -> None:
        def one(x):
            self.code["xong"] += 1
        try:
            with runner.task(""):  # AC-486: rời tác vụ của /du-an/tim — Cancel không giết quét; Project đã lưu chạy nốt (find_stop chay_not), chưa lưu thì f.stop() giết
                k = scan_code(paths, one, self.started)
        except Exception:  # trang chờ `het`: hỏng thì vẫn phải báo hết
            with self.lock:
                self.code["het"] = True
            raise
        with self.lock:
            todo = {} if self.stopped else dict(self.saved)
            if not self.stopped:
                self.result = k
                self.fill()
            self.code["het"] = True
        for code, names in todo.items():  # ngoài self.lock: store_rows lấy du_an.guard, còn updated() giữ guard rồi mới lấy self.lock
            store_rows(code, {r: k["repos"].get(r) for r in names})
            activity.log_event("DU-AN", "quet-ma", code, "co_the=%d" % k["tong"]["dem"].get("co_the", 0))
        activity.log_event("TIM", "quet-ma", "repo=%d" % len(paths), "giay=%.1f" % (time.time() - self.start), *(["huy"] if self.stopped else []))

    def fill(self) -> None:
        """Mức quét mã vào các hàng của bảng (last_scan giữ cùng đối tượng hàng)."""
        for r, h in self.rows.items():
            h["kha_nang"] = (self.result or {}).get("repos", {}).get(r)

    def keep(self, code: str, names) -> None:
        """Project vừa lưu từ lượt này: quét mã xong thì ghi khuôn cho nó. Quét xong rồi thì added(), _updated() đã ghi."""
        with self.lock:
            if not self.code["het"]:
                self.saved.setdefault(code, set()).update(names)

    def view(self) -> dict:
        with self.lock:
            return {"giay": round((self.end or time.time()) - self.start), "repos": self.repos, "env": {e: self.env[e] for e in du_an.KNOWN_ENVS if e in self.env}, "rong": self.wide,
                    "ma": dict(self.code), "huy": self.stopped, **({"kha_nang": self.result["repos"], "tong": self.result["tong"]} if self.result else {})}


finds: dict[str, Find] = {}  # mã lượt do trang đặt -> Find
finds_lock = threading.Lock()
FIND_ID = re.compile(r"^[a-z0-9]{8,40}$")
FIND_MAX = 8
LINK_BAD = "Paste a link from your GitLab, for a repo or a group."
UNG_VIEN_MAX = 10  # như jenkins_cfm.UNG_VIEN_MAX: trang không nhận quá bấy nhiêu ứng viên


def find_of(code: str, new: bool = False) -> Find | None:
    with finds_lock:
        f = finds.get(code)
        if not f and new:
            while len(finds) >= FIND_MAX:
                finds.pop(next(iter(finds)))
            f = finds[code] = Find()
        return f


def find_view(code: str) -> dict:
    f = find_of(code)
    return f.view() if f else {"cho": True}


def find_stop(code: str) -> dict:
    """Cancel: giết mọi tiến trình con của lượt, không lưu gì. Lượt chưa kịp tới cầu thì tới nơi là dừng. Đã lưu Project từ lượt này thì quét mã chạy nốt."""
    if not FIND_ID.match(code):
        return {"loi": "Unknown search."}
    f = find_of(code, True)
    with f.lock:
        if f.saved:
            return {"ok": True, "chay_not": True}
        f.stop()
    activity.log_event("TIM", "huy", "giay=%.1f" % (time.time() - f.start))
    return {"ok": True}


def searched(link: str, find_code: str = "", target: str = "") -> dict:
    """Từ link GitLab dò job Jenkins, song song với quét mã. Chỉ đọc, chưa lưu gì: người dùng duyệt bảng rồi mới gọi added. Argo không dò ở đây: màn Argo tự đọc app.
    Có mã lượt (trang): trả ngay khi Jenkins xong, quét mã chạy tiếp, trang đọc ở find_view. Không có mã lượt: chờ quét mã.
    target: Project sẽ nhận bảng này (form workspace có thể sửa workspace khác workspace đang dùng); trống là Project của phạm vi."""
    if find_code and not FIND_ID.match(find_code):
        return {"loi": "Unknown search."}
    f = find_of(find_code, True) if find_code else Find()
    if f.stopped:
        return {"loi": "Cancelled.", "huy": True}
    link = link.strip()
    if not link.startswith(("http://", "https://")) and (not du_an.REPO_NAME.match(link) or ".." in link):  # AC-554: tên trần, kiểm trước khi chạy tiến trình
        f.stop()
        return {"loi": LINK_BAD}
    rc, out, err = runner.run_live("tim-du-an", link, limit=240, line=f.line, started=f.started)
    f.end = time.time()
    activity.log_event("TIM", "jenkins", "repo=%d" % f.repos, "giay=%.1f" % (f.end - f.start), "rc=%s" % rc)
    if f.stopped:
        return {"loi": "Cancelled.", "huy": True}
    if rc in (runner.HUY_TRUOC, runner.HUY_DO) or runner.cancelled():  # AC-486: tác vụ bị Cancel (/tac-vu/huy)
        f.stop()
        return {"loi": "Cancelled.", "huy": True}
    if rc in (124, 127):
        f.stop()
        return {"loi": out.strip() if rc == 127 else "The search did not finish in 4 minutes. Check your VPN or network."}
    try:
        k = json.loads(out.strip().splitlines()[-1])
    except (IndexError, ValueError):
        f.stop()
        return {"loi": "GitLab or Jenkins token is missing. Set them below first."}
    if k.get("loi") == "nhieu":  # AC-554: tên trùng nhiều repo, trang chọn một rồi Find lại bằng link của nó
        f.stop()
        raw = k.get("ung_vien") if isinstance(k.get("ung_vien"), list) else []
        cand = [{"gitlab": c["gitlab"], "link": c["link"]} for c in raw if isinstance(c, dict) and isinstance(c.get("gitlab"), str) and 0 < len(c["gitlab"]) <= 255
                and isinstance(c.get("link"), str) and c["link"].startswith("https://") and len(c["link"]) <= 500]
        return {"loi": f"More than one GitLab repo is named {link}. Pick one.", "nhieu": True, "ung_vien": cand[:UNG_VIEN_MAX], "con": bool(k.get("con")) or len(cand) > UNG_VIEN_MAX}
    if k.get("loi") == "khong-ten":
        f.stop()
        return {"loi": f"GitLab has no repo named {link}, or your token cannot see it."}
    if k.get("loi"):
        f.stop()
        return {"loi": {"link": LINK_BAD, "khong-thay": "GitLab cannot find this link, or your token cannot see it.", "mang": "Cannot reach the server. Check your VPN or network.", "token": "Token was rejected."}.get(k["loi"], "Could not read this link.")}
    own = (du_an.find(target) or {"repos": {}})["repos"] if target else config.SERVICES
    have = set(((du_an.find(target) if target else du_an.current()) or {}).get("envs") or [])
    for h in k["hang"]:
        h["trong"], h["kha_nang"] = h["repo"] in own, None
        h["env_moi"] = [e for e in h.get("envs") or [] if e != "PROD" and e not in have]  # AC-554: env Project đích sẽ nhận thêm khi Add
    last_scan.clear()
    last_scan.update({h["repo"]: h for h in k["hang"]})
    last_group.update(nhom=k.get("gitlab_nhom") or "", du_an=du_an.code(), tim=f)  # kết quả quét chỉ dùng cho Project lúc quét (FR-39)
    f.scan({h["repo"]: h.get("gitlab") or "" for h in k["hang"]})  # jenkins_cfm không báo danh sách repo (bản giả): quét từ bảng
    if not find_code and f.thread:
        f.thread.join()
    with f.lock:
        f.rows = last_scan._d.copy()
        f.fill()
        k["kha_nang"] = (f.result or {}).get("tong") or {}
        return {**k, "hang": [dict(h) for h in k["hang"]], "dang_quet": not f.code["het"]}


SM_CANCELLED = {"huy": True, "kieu": "huy", "loi": "Cancelled."}


def sm_done(env: str, profile: str, tag: str) -> dict:
    """Bước đầu `locate` chứng minh profile có secret của env. Người dùng chọn profile, bước sau `match` chỉ đếm tên key theo repo."""
    if env.upper() not in du_an.KNOWN_ENVS or not du_an.CODE_RE.match(tag) or not last_scan:
        return {"loi": "Find repos first."}
    if not profile:
        rc, log = aws.run_sm("locate", "--env", env, limit=120)
        if rc in (runner.HUY_TRUOC, runner.HUY_DO) or runner.cancelled():  # AC-486: không xoá profile đã đo
            return dict(SM_CANCELLED)
        m = re.search(r"RESULT=FOUND .*?: (.+)", log)
        aws.measured[env] = {p.strip() for p in m.group(1).split(",")} if m else set()
        return {"profile": sorted(aws.measured[env])} if m else {"loi": "No signed-in AWS profile has secrets for this environment. Sign in to AWS below."}
    if not config.PROFILE.match(profile) or profile not in aws.measured.get(env, ()):
        return {"loi": "Find profiles again."}
    file = config.ROOT / "plans" / f".jig-du-an-{secrets.token_hex(4)}.json"
    file.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    try:
        rc, log = aws.run_sm("match", "--profile", profile, "--env", env, "--project", tag, "--services", ",".join(sorted(last_scan)), "--out", str(file))
        if rc in (runner.HUY_TRUOC, runner.HUY_DO) or runner.cancelled():  # AC-486
            return dict(SM_CANCELLED)
        if rc != 0 or not file.is_file():
            return {"loi": "Could not read secret names from AWS."}
        job_plan = json.loads(file.read_text(encoding="utf-8"))
    finally:
        file.unlink(missing_ok=True)
    number = {r: sum(1 for i in job_plan.get("items", []) if i.get("service") == r.lower()) for r in last_scan}
    return {"so": number, "account": job_plan.get("account"), "khac": sum(1 for i in job_plan.get("items", []) if not i.get("service"))}


def updated(selected: list, target: str = "") -> dict:
    """Chọn lại repo sau lượt quét: repo được tick vào project, repo đã có mà bỏ tick thì ra. Repo ngoài lượt quét giữ nguyên.
    Bảng quét lấy ở phạm vi của yêu cầu; target là Project được ghi (Setup sửa được workspace khác workspace đang dùng, như /du-an/xoa)."""
    wrong, rows, group = scan_elsewhere(), dict(last_scan._d), dict(last_group._d)
    if target and target != du_an.code():
        if not du_an.find(target):
            return {"loi": du_an.GONE}
        with du_an.scope(target):
            return _update(selected, rows, group, wrong)
    return _update(selected, rows, group, wrong)


def _update(selected: list, rows: dict, group: dict, wrong: dict | None) -> dict:
    with du_an.guard:  # không job nào của Project này bắt đầu chen giữa lúc kiểm và lúc ghi
        refuse = busy(du_an.code())
        if refuse:
            return refuse
        if du_an.state().outdated():
            return {"loi": du_an.CHANGED.format(ten=du_an.current()["ten"])}
        return wrong or _updated({str(r) for r in selected}, rows, group)


def scan_elsewhere() -> dict | None:
    """FR-39: bảng quét chỉ dùng cho đúng Project lúc quét, tức Project của phạm vi yêu cầu (bảng quét tách theo Project, và vẫn so mã ghi lúc quét)."""
    if last_scan.only_elsewhere() or last_scan and last_group.get("du_an") not in (None, du_an.code()):
        return {"loi": "This scan was made while another project was selected. Find again."}
    return None


def _updated(selected: set, last_scan: dict, last_group: dict) -> dict:
    if not last_scan or not selected <= set(last_scan) or any(not last_scan[r]["jenkins"] for r in selected):
        return {"loi": "Tick repos from the list that have a Jenkins job."}
    old = du_an.current()["repos"]
    new = {r: m for r, m in old.items() if r not in last_scan or r in selected}
    new.update({r: {"nhom": last_scan[r]["nhom"], "jenkins": last_scan[r]["jenkins"], "gitlab": last_scan[r]["gitlab"]} for r in selected if r not in old})
    if not du_an.set_repos(new, group_of(new, last_group.get("nhom", "")), [e for r in selected for e in last_scan[r]["envs"]]):
        return {"loi": "A project needs at least one repo."}
    after_save(du_an.code(), {r: last_scan[r] for r in selected}, last_group.get("tim"))
    runner.after_project_switch()
    activity.log_event("DU-AN", "cap-nhat", du_an.code(), "repo=%d" % len(new))
    return {"ok": True, "so": len(new)}


def group_of(repos: dict, group: str) -> str:
    """Q1-9 (AC-554): Project chưa có nhóm GitLab chỉ nhận nhóm của lượt quét khi mọi repo có link đều nằm dưới nhóm đó.
    Thêm repo nhóm khác thì giữ nhóm rỗng, MR đọc theo từng repo. Project đã có nhóm thì du_an.set_repos giữ nhóm cũ."""
    pre = group.strip("/").lower() + "/"
    return group if group and all(str(m.get("gitlab") or "").lower().startswith(pre) for m in repos.values() if m.get("gitlab")) else ""


def after_save(code: str, picked: dict, f: Find | None) -> None:
    """FR-141: khuôn từ lượt quét mã của Find; Compare bật khi có repo «có thể». Quét chưa xong thì Find ghi sau.
    picked là các hàng của bảng quét, lấy trước khi Project đang dùng đổi (last_scan tách theo Project)."""
    with f.lock if f else nullcontext():
        rows = {r: x for r, h in picked.items() if (x := h.get("kha_nang"))}
        if f and not f.stopped:
            f.keep(code, picked)
    if rows:
        store_rows(code, rows)


def repos_used(code: str, off: list) -> dict:
    """Setup › Workspaces «Repos in use»: repo bỏ tick thì Secrets không đọc; repo vẫn thuộc Project. Project đang chạy việc thì từ chối."""
    p = du_an.find(code)
    if not p:
        return {"loi": du_an.GONE}
    if p.get("co_san"):
        return {"loi": f"{p['ten']} is built in: its repos cannot be turned off."}
    refuse = busy(code)
    if refuse:
        return refuse
    if not du_an.set_unused(code, [str(r) for r in off]):
        return {"loi": "Keep at least one repo in use."}
    runner.after_project_switch(code)
    activity.log_event("DU-AN", "repo-dung", code, "tat=%d" % len(off))
    return {"ok": True}


def prod_set(codes: list, on: bool) -> dict:
    """Bật hay tắt env PROD cho các Project của form workspace. Project đang có việc chạy thì từ chối, không đổi Project nào."""
    with du_an.guard:
        change = [p for c in codes if (p := du_an.find(str(c))) and ("PROD" in p["envs"]) != on]
        for p in change:
            refuse = busy(p["ma"])
            if refuse:
                return refuse
        for p in change:
            if not du_an.set_prod(p["ma"], on):
                return {"loi": f"{p['ten']} needs at least one environment."}
            runner.after_project_switch(p["ma"])
            activity.log_event("DU-AN", "prod", p["ma"], "bat" if on else "tat")
    return {"ok": True, "doi": [p["ma"] for p in change]}


def added(name: str, code: str, tag: str, repos: list, select: bool = True, join: bool = False) -> dict:
    """Đường job lấy từ lần dò trên cầu, không nhận từ trang. select=False (FR-129): thêm từ form workspace, không đổi Project đang dùng,
    không tự vào workspace đang dùng, trừ khi join (cửa sổ phụ, FR-137: không đổi Project của app mà Project mới vẫn vào workspace của cửa sổ). Job đang chạy không chặn (FR-134), kế hoạch của Project khác không bị đụng."""
    refuse = scan_elsewhere()
    if refuse:
        return refuse
    selected = [last_scan[str(r)] for r in repos if str(r) in last_scan and last_scan[str(r)]["jenkins"]]
    if not selected or len(selected) != len(repos):
        return {"loi": "Tick at least one repo that has a Jenkins job."}
    envs = sorted({e for h in selected for e in h["envs"] if e != "PROD"}, key=du_an.KNOWN_ENVS.index)  # PROD chỉ bật khi người dùng tick ở form workspace (set_prod)
    if not envs:
        return {"loi": "These repos only have a PROD job. Jig needs at least one lower environment."}
    p = {"ma": code, "ten": name.strip()[:60], "sm_tag": tag, "doi_chieu": False, "gitlab_nhom": last_group.get("nhom", ""), "envs": envs,
         "repos": {h["repo"]: {"nhom": h["nhom"], "jenkins": h["jenkins"], "gitlab": h["gitlab"]} for h in selected}}
    ws, f = workspaces.active()["ma"], last_group.get("tim")
    if not du_an.add(p, select):
        return {"loi": "Check the project name and AWS tag: lowercase letters, numbers and dashes. The name must be new."}
    after_save(code, {h["repo"]: h for h in selected}, f)
    activity.log_event("DU-AN", "them", code, "repo=%d" % len(selected))
    runner.after_project_switch(code)
    name = workspaces.joined(code, ws) if select or join else ""
    return {"ok": True, **({} if select else {"ma": code}), **({"workspace": name} if name else {})}
