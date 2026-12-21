"""FR-166, AC-256 đến AC-258: Actions trong khung Why? của một app Argo nonprod. GHI: xoá Secret do ExternalSecret sinh, xoá pod.
Chốt như mọi Đường ghi: app phải thuộc bảng Argo của Project đang chọn (env lấy từ bảng của cầu, không tin trang), kế hoạch đọc từ lệnh `delete` không --yes
của skill, hết hạn 10 phút, gõ đúng tên env, mã xác nhận, một kế hoạch một lần gửi. Không chặn theo vai của Jig: quyền thật là token Argo (can-i, 403).
can-i đệm ≤ 60 s ở đường ghi (AC-514, Q1-9 của 12-10): một Restart hỏi can-i nhiều nhất một lần; 403 lúc xoá học False.
Ghi bằng `delete --yes --names <đúng tên đã duyệt>` của skill (force=false, orphan=false); danh sách đổi (mã 5) thì không xoá gì.
Việc chạy nền, từng bước một: xoá Secret, chờ Secret có lại, xoá từng pod, chờ pod mới Ready rồi mới xoá pod kế. Bước chờ có trần; quá trần, 403 hay pod mới
cũng crash thì dừng trước bước kế và nói đã làm tới đâu."""

from __future__ import annotations

import re
import secrets
import threading
import time

import du_an
import to_chuc

from cau import activity, config, owner, runner

from man.argo.cau import argo, argo_log
KINDS = {"nap": "Reload secrets", "secret": "Delete Secret only", "pod": "Delete a pod", "restart": "Restart pods one by one", "rs": "Restart pods"}  # rs: FR-195 xoá ReplicaSet
PLAN_TTL = 600
SECRET_WAIT = 60
POD_WAIT = 180
POLL = 3
JOBS_KEPT = 50
TEXT = {"tay": "Secret {0} was made by hand, not by ExternalSecret. Deleting it would lose it, so Jig does not.", "quyen": argo.DELETE_NO,
        "quyen-?": argo.DELETE_UNKNOWN + " Nothing was deleted.", "khong-pod": "This pod is not in this app any more. Refresh Why?.", "khong-pods": "This app has no pods right now.",
        "khong-secret": "This app has no Secret.", "chon-secret": "This app has more than one Secret made by ExternalSecret. Pick one.", "viec": "Jig does not know this action.",
        "het-han": "This box has expired. Open it again.", "dang-chay": "Another action is still running for this app. Wait for it to finish.",
        "doi": "The pods or the Secret changed since you opened this. Nothing was deleted. Check the new plan.", "khong-viec": "Jig does not know this action. Open Why? again.",
        "khong-rs": "This app has no ReplicaSet with pods right now."}
CRASH = re.compile(r"CrashLoopBackOff|Error|OOMKilled", re.I)
CAUSE = re.compile(r"(?i)error|exception|fatal|panic|refused|denied|invalid|missing|not found|unauthori[sz]ed|failed")

delete_plans = owner.Plans()
jobs: dict = {}  # mã việc -> tiến độ (mang du_an); chỉ đọc được từ đúng Project
running: set = set()  # (mã Project, app) đang có việc chạy: một việc mỗi app
jobs_lock = threading.Lock()


def refusal(kind: str, *a) -> dict:
    text = TEXT.get(kind) or argo.READ_TEXT.get(kind) or argo.READ_TEXT["argo"]
    return {"loi": "quyen" if kind == "quyen-?" else "khong-pod" if kind == "khong-pods" else kind if kind in TEXT or kind in argo.READ_TEXT else "argo", "cau": text.format(*a)}


WRITE_CANI = 60  # AC-514 (FR-275, Q1-9 của 12-10): đường ghi dùng câu can-i delete đã đệm (argo-cani) ≤ 60 s; 403 lúc xoá vẫn học False


def _known(env: str, app: str, ai: str | None = None):
    """can-i delete từ đệm chung argo-cani (≤ WRITE_CANI giây): True, False, None (chưa biết). ai: danh tính đã chụp (AC-734), None là đọc lúc này."""
    return argo.can_i_get(env, app, "delete", WRITE_CANI, ai)


def _snap(env: str) -> tuple:
    """AC-734: (đệm argo-cani, danh tính) chụp TRƯỚC tiến trình con. Đệm trước danh tính: đổi token giữa hai bước thì đệm đã bị thay, câu bị bỏ.
    can_i_put(..., ai=ai, dem=dem) chỉ ghi khi khoá argo-cani vẫn là dict này: lượt bắt đầu trước đăng nhập, dán token, Sign in PROD không ghi vào đệm mới."""
    with du_an.guard:
        dem = argo._cani()
    return dem, argo._who(env)


def _why_pods(app: str) -> list:
    """Thứ tự pod của Why? đang hiện: chỉ đọc mục đệm argo-why:<app> còn hạn, không chạy Why?."""
    hit = runner.memory.get(runner.counter_lock("argo-why:" + app))
    if not hit or hit[0] <= time.time() or not isinstance(hit[1], dict):
        return []
    return [p["ten"] for p in hit[1].get("pods") or [] if isinstance(p, dict) and p.get("ten")]


def open_plan(app: str, kind: str, pod: str = "", secret: str = "") -> dict:
    """POST /argo/xoa/mo: kế hoạch, chỉ đọc. Tên lấy từ `delete --kind Secret|Pod` không --yes của skill; ExternalSecret và đường AWS từ resource-tree (Why?).
    AC-514 (FR-275): Restart, Restart pods, Delete a pod không chạy Why? (một tiến trình con xoa-ke-hoach, ReplicaSet từ `cay` của nó); Reload, Delete Secret
    đọc Why? qua đệm 10 s. can-i delete đọc đệm argo-cani ≤ 60 s: True thì con không hỏi (--biet), False thì từ chối ngay, chưa biết thì con hỏi và ghi đệm."""
    if kind not in KINDS:
        return refusal("viec")
    env, refuse = argo.read_target(app)
    if refuse:
        return refuse
    repo = (argo.find_app(app) or ("", ""))[0]
    dem, ai = _snap(env)
    w: dict = {}
    if kind in ("nap", "secret"):  # cần ExternalSecret, đường AWS của Secret (Why?); đệm Why? còn thì không đọc lại
        w = argo.why(app)
        if w.get("loi"):
            return w
        # AC-735: không nạp w["quyen_xoa"] vào argo-cani ở đây: đệm Why? 10 s sống qua đăng nhập, dán token, Sign in PROD. Lượt Why? mới đã tự ghi
        # can-i lúc đọc (argo.why fetch, gắn đệm chụp trước con); Why? lấy từ đệm của token cũ thì _known là None và con xoa-ke-hoach tự hỏi.
    yes = _known(env, app, ai)
    if yes is False:
        return refusal("quyen")
    k = argo.child("xoa-ke-hoach", env.lower(), app, *(["cay"] if kind == "rs" else []), *(["--biet"] if yes else []))
    if k.get("loi"):
        return refusal(str(k["loi"]))
    if k.get("co_xoa") is not True:
        argo.can_i_put(env, app, "delete", k.get("co_xoa"), ai=ai, dem=dem)  # AC-380: can-i «no» vào đệm chung, màn tắt nút của app này
        return refusal("quyen" if k.get("co_xoa") is False else "quyen-?")
    if not yes:
        argo.can_i_put(env, app, "delete", True, ai=ai, dem=dem)  # AC-514: gửi trong 60 s không hỏi lại
    info = {s["ten"]: s for s in w.get("secrets") or []}
    names, chosen = [argo.clean(x, 253) for x in k.get("secret") or []], None
    if kind in ("nap", "secret"):
        made = [n for n in names if (info.get(n) or {}).get("es")]
        if secret:
            chosen = secret if secret in names else None
        elif len(made) == 1:
            chosen = made[0]
        elif len(made) > 1:
            return {**refusal("chon-secret"), "secrets": made}  # trang cho chọn một trong các Secret do ExternalSecret sinh
        elif names:
            chosen = names[0]
        if not chosen:
            return refusal("khong-secret")
        if not (info.get(chosen) or {}).get("es"):
            return refusal("tay", chosen)
    rs = ""
    if kind == "rs":  # FR-195: ReplicaSet đang chạy của Deployment (RS có pod), đọc từ resource-tree lúc lập kế hoạch (cay của xoa-ke-hoach, AC-514)
        cay = k.get("cay") if isinstance(k.get("cay"), dict) else {}
        rs = argo.clean(cay.get("rs"), 253)
        if not rs or not cay.get("pods"):
            return refusal("khong-rs")
    live = [argo.clean(x, 253) for x in k.get("pod") or []]
    shown = [x["ten"] for x in w.get("pods") or []] if w else _why_pods(app)
    order = [x for x in shown if x in live] + [x for x in live if x not in shown]
    if kind == "pod":
        if pod not in live:
            return refusal("khong-pod")
        pods = [pod]
    else:
        pods = [] if kind in ("secret", "rs") else order
    if kind == "restart" and not pods:
        return refusal("khong-pods")
    warn = {"nap": ["Pods get the values that are on AWS now."], "secret": ["Pods keep the old values until they restart."],
            "pod": ["Kubernetes makes a new pod in its place."], "restart": ["Kubernetes makes a new pod for each pod Jig deletes."],
            "rs": ["The service is unavailable until the new pods are Ready (usually 20–60 s)."]}[kind]
    if pods and len(live) == 1:
        warn.append("This app has one pod, so it is down until the new pod is Ready.")
    warn.append("Jig cannot undo this.")
    now = time.time()
    for c in [c for c, p in list(delete_plans.items()) if now - p["luc"] > PLAN_TTL]:
        delete_plans.pop(c, None)
    code = secrets.token_hex(8)
    go = argo.type_env(env)  # FR-237: cụm PROD gõ «PROD», kể cả PREPROD uses PROD
    delete_plans[code] = {"app": app, "repo": repo, "env": env, "go": go, "viec": kind, "secret": chosen, "pods": pods, "tat_ca": live, "rs": rs, "luc": now}
    s = info.get(chosen) if chosen else None
    return {"ma": code, "env": env, "go": go, "cum": to_chuc.cluster(env), "app": app, "repo": repo, "viec": kind, "secret": {f: s.get(f, "") for f in ("ten", "ns", "es", "aws")} if s else None, "pods": pods,
            "rs": rs, "so_pod": len(live), "canh": warn, "co_ma": True, "day_luc": w["day_luc"] if "day_luc" in w else argo.last_push(env),  # co_ma: Argo không hỏi mã (Q-M2), trang 1.22 cũ đọc trường này
            "han": PLAN_TTL}  # AC-325 (FR-217): thời hạn kế hoạch (giây), trang mở lại kế hoạch giữa lô trước khi hết hạn


def run(code: str, confirm_text: str, confirm_code: str) -> dict:
    """POST /argo/xoa: GHI. Kiểm lại tên ngay trước khi ghi, can-i đệm ≤ 60 s (AC-514); rồi chạy nền, trả mã việc để hỏi tiến độ."""
    foreign = delete_plans.refusal(code)
    if foreign:
        return foreign
    p = delete_plans.get(code)
    if not p or time.time() - p["luc"] > PLAN_TTL:
        return refusal("het-han")
    go = p.get("go") or argo.type_env(p["env"])
    if confirm_text != go:  # FR-171, FR-237: Reload, Restart, Delete pod gõ đúng env của kế hoạch ở mọi env; cụm PROD gõ «PROD» (JIG.confirm phân biệt hoa thường)
        return {"loi": "sai-env", "cau": f"Type {go} to confirm.", "giu": True}
    if to_chuc.cluster_state("argo", p["env"])["not_set"]:
        return refusal("chua-dat")
    # Q-M2, FR-171: Argo không hỏi mã xác nhận (confirm_code bỏ qua)
    if not delete_plans.pop(code, None):  # một kế hoạch một lần gửi
        return refusal("het-han")
    owner.need_scope()
    key = (du_an.code(), p["app"])
    with jobs_lock:
        if key in running:
            return refusal("dang-chay")
        running.add(key)
    started = False
    try:
        dem, ai = _snap(p["env"])
        yes = _known(p["env"], p["app"], ai)  # AC-514: đệm can-i ≤ 60 s (thường là câu của lúc mở hộp): True thì con không hỏi lại
        if yes is False:
            return refusal("quyen")
        k = argo.child("xoa-kiem", p["env"].lower(), p["app"], p["secret"] or "", ",".join(p["pods"]), p.get("rs") or "", *(["--biet"] if yes else []))
        changed = k.get("loi") == "doi" or not k.get("loi") and (p["secret"] and p["secret"] not in (k.get("secret") or [])
                                                                 or p["viec"] in ("nap", "restart") and set(k.get("pod") or []) != set(p["tat_ca"]))
        if changed:  # skill thoát mã 5, hay có pod mới mà kế hoạch không có: không xoá gì, hiện kế hoạch mới
            return {**refusal("doi"), "ke_hoach": open_plan(p["app"], p["viec"], (p["pods"] or [""])[0], p["secret"] or "")}
        if k.get("loi"):
            return refusal(str(k["loi"]))
        if k.get("co_xoa") is not True:
            argo.can_i_put(p["env"], p["app"], "delete", k.get("co_xoa"), ai=ai, dem=dem)  # AC-380
            return refusal("quyen" if k.get("co_xoa") is False else "quyen-?")
        if not yes:
            argo.can_i_put(p["env"], p["app"], "delete", True, ai=ai, dem=dem)
        job_id = secrets.token_hex(8)
        steps = ([{"ten": f"Delete Secret {p['secret']}", "tt": "cho", "giay": None, "chu": ""}, {"ten": f"Secret {p['secret']} is back", "tt": "cho", "giay": None, "chu": ""}]
                 if p["secret"] else [])
        for x in p["pods"]:
            steps += [{"ten": f"Delete pod {x}", "tt": "cho", "giay": None, "chu": ""}, {"ten": "New pod is Ready", "tt": "cho", "giay": None, "chu": ""}]
        if p["viec"] == "rs":  # FR-195: Delete ReplicaSet → New ReplicaSet created (cùng tên: made again, M-A2) → Pod i/n Ready
            n = max(1, len(p["tat_ca"]))
            steps = [{"ten": "Delete ReplicaSet", "tt": "cho", "giay": None, "chu": ""}, {"ten": "New ReplicaSet created", "tt": "cho", "giay": None, "chu": ""}]
            steps += [{"ten": f"Pod {i}/{n} Ready", "tt": "cho", "giay": None, "chu": ""} for i in range(1, n + 1)]
        with jobs_lock:
            for old in list(jobs)[:-JOBS_KEPT]:
                jobs.pop(old, None)
            jobs[job_id] = {"du_an": du_an.code(), "app": p["app"], "xong": False, "ket_qua": "", "cau": "", "buoc": steps, "nguyen_nhan": None}
        owner.spawn(work, job_id, p, key)
        started = True
        return {"ok": True, "id": job_id}
    finally:
        if not started:
            with jobs_lock:
                running.discard(key)


def progress(job_id: str) -> dict:
    """GET /argo/xoa/tien-do: chỉ đọc; việc của Project khác thì như không có."""
    with jobs_lock:
        j = jobs.get(str(job_id or ""))
        if not j or j["du_an"] != du_an.code():
            return refusal("khong-viec")
        return {k: ([dict(x) for x in v] if k == "buoc" else dict(v) if isinstance(v, dict) else v) for k, v in j.items() if k not in ("du_an",)}


class Stop(Exception):
    """Dừng trước bước kế: ket_qua là dung (trần, 403, pod mới cũng crash) hay loi (Argo hỏng).
    AC-389: refused=True khi Argo từ chối danh tính này (403, phiên hết): Activity ghi tu_choi, khung tiến độ giữ ket_qua cũ."""

    def __init__(self, result: str, text: str, refused: bool = False):
        super().__init__(text)
        self.result, self.text, self.refused = result, text, refused


def work(job_id: str, p: dict, key: tuple) -> None:
    j, done = jobs[job_id], []
    env, app = p["env"].lower(), p["app"]

    want = [False]  # AC-513: bước vừa đổi thì lần look() kế đọc thêm health của app (một GET app); giữa bước chỉ tree

    def step(i: int, func):
        s, t = j["buoc"][i], time.time()
        with jobs_lock:
            s["tt"] = "dang"
        want[0] = True
        try:
            text = func(s)
        except Stop as e:
            with jobs_lock:
                s.update(tt="loi", giay=round(time.time() - t, 1), chu=e.text)
            raise
        with jobs_lock:
            s.update(tt="xong", giay=round(time.time() - t, 1), chu=text or "")
        done.append(s["ten"])

    def look() -> dict:
        health, want[0] = want[0], False
        k = argo.child("xoa-xem", env, app, *(["app"] if health else []))
        if k.get("loi") == "quyen":
            raise Stop("dung", "Argo refused to show this app (HTTP 403).", True)
        if isinstance(k.get("cay"), dict):  # AC-513 (FR-193): trang vẽ dòng từ tiến độ, không đọc bảng giữa bước; thay cả object dưới khoá
            cay = argo.tree_row(k["cay"])
            x = k.get("app") if isinstance(k.get("app"), dict) else {}
            with jobs_lock:
                j["cay"] = cay
                if x.get("health"):
                    j["app"] = {"health": argo.clean(x.get("health"), 60), "sync": argo.clean(x.get("sync"), 60)}
        return k

    def delete(kind: str, name: str):
        def go(s):
            dem, ai = _snap(p["env"])
            yes = _known(p["env"], app, ai)  # AC-514: can-i đệm ≤ 60 s; việc dài quá 60 s thì con hỏi lại một lần rồi đệm tiếp
            k = argo.child("xoa", env, app, kind, name, *(["--biet"] if yes else []), limit=90)
            if k.get("loi") == "quyen":  # AC-380: 403 lúc xoá (can-i «yes» chưa chắc với RBAC chi tiết): học delete=False 5 phút, trang tắt nút ngay
                argo.can_i_put(p["env"], app, "delete", False, hoc=True, ai=ai, dem=dem)
                with jobs_lock:
                    j["thieu_quyen"] = True
                raise Stop("dung", "Argo refused the delete: your token cannot delete this (HTTP 403).", True)
            if k.get("loi") == "doi":
                raise Stop("dung", f"{kind} {name} is no longer in this app, so Jig did not delete it.")
            if k.get("loi"):
                raise Stop("loi", "Argo did not answer, so Jig does not know if it was deleted." if k["loi"] == "qua-gio" else "Argo did not delete it.", k["loi"] == "dang-nhap")
            if not yes:
                argo.can_i_put(p["env"], app, "delete", True, ai=ai, dem=dem)  # con vừa hỏi can-i «yes» rồi xoá được
            return ""
        return go

    def secret_back(old_uid: str):
        def go(s):
            end = time.time() + SECRET_WAIT
            while time.time() < end:
                time.sleep(POLL)
                if any(x["ten"] == p["secret"] and x.get("uid") != old_uid for x in look().get("secrets") or []):
                    return ""
            raise Stop("dung", f"Secret {p['secret']} did not come back within {SECRET_WAIT} s.")
        return go

    def pod_ready(seen: set):
        def go(s):
            end = time.time() + POD_WAIT
            while time.time() < end:
                time.sleep(POLL)
                new = [x for x in look().get("pods") or [] if x["ten"] not in seen]
                ready = next((x for x in new if x.get("health") == "Healthy"), None)
                if ready:
                    seen.add(ready["ten"])
                    with jobs_lock:
                        s["ten"] = f"New pod {argo.clean(ready['ten'], 253)} is Ready"
                    return ""
                bad = next((x for x in new if x.get("health") == "Degraded" and (CRASH.search(str(x.get("ly_do")) + " " + str(x.get("chu"))) or int(x.get("khoi_dong") or 0) > 0)), None)
                if bad:
                    with jobs_lock:
                        s["ten"] = f"New pod {argo.clean(bad['ten'], 253)} is Ready"
                        j["nguyen_nhan"] = {"cau": "The cause is not the pod", "ly_do": cause(app, bad["ten"]),
                                            "goi_y": "Fix the secret in Secrets, Push it, then use Reload secrets."}
                    raise Stop("dung", "The new pod crashed too.")
            raise Stop("dung", f"The new pod was not Ready within {POD_WAIT} s.")
        return go

    def rs_back(old_rs: str, seen: set):
        def go(s):
            end = time.time() + POD_WAIT
            while time.time() < end:
                time.sleep(POLL)
                cay = look().get("cay") or {}
                new = [x for x in cay.get("pods") or [] if x["ten"] not in seen]
                if cay.get("rs") and new:
                    with jobs_lock:
                        s["ten"] = f"ReplicaSet {argo.clean(cay['rs'], 253)} made again" if cay["rs"] == old_rs else f"New ReplicaSet {argo.clean(cay['rs'], 253)} created"
                    return ""
            raise Stop("dung", f"Deployment {app} did not make a new ReplicaSet within {POD_WAIT} s.")
        return go

    def rs_ready(i: int, seen: set):
        def go(s):
            end = time.time() + POD_WAIT
            while time.time() < end:
                cay = look().get("cay") or {}
                new = [x for x in cay.get("pods") or [] if x["ten"] not in seen]
                if sum(1 for x in new if x.get("ready")) >= i:
                    return ""
                if any(CRASH.search(str(x.get("tt"))) for x in new):
                    raise Stop("dung", "A new pod crashed.")
                time.sleep(POLL)
            raise Stop("dung", f"Pod {i} was not Ready within {POD_WAIT} s.")
        return go

    result, text, refused = "ok", "", False
    try:
        i = 0
        state = look()
        if p["viec"] == "rs":
            seen = {x["ten"] for x in state.get("pods") or []}
            step(0, delete("ReplicaSet", p["rs"]))
            step(1, rs_back(p["rs"], seen))
            for k in range(2, len(j["buoc"])):
                step(k, rs_ready(k - 1, seen))
            raise Stop("ok", "Done.")
        if p["secret"]:
            old = next((x.get("uid") for x in state.get("secrets") or [] if x["ten"] == p["secret"]), "")
            step(0, delete("Secret", p["secret"]))
            step(1, secret_back(old))
            i = 2
        seen = {x["ten"] for x in state.get("pods") or []}
        for x in p["pods"]:
            seen |= {y["ten"] for y in look().get("pods") or []}
            step(i, delete("Pod", x))
            step(i + 1, pod_ready(seen))
            i += 2
        text = {"secret": f"Secret {p['secret']} is back. Pods keep the old values until they restart."}.get(p["viec"], "Done.")
    except Stop as e:
        result, text, refused = e.result, e.text, e.refused
    except Exception:  # noqa: BLE001 — luồng nền không được chết im: báo lỗi trên khung, ghi Activity
        result, text = "loi", "Jig stopped because of an unexpected error."
    finally:
        with jobs_lock:
            for s in j["buoc"]:
                if s["tt"] in ("cho", "dang"):
                    s["tt"] = "bo"
            far = ("Done so far: " + "; ".join(done) + ".") if done else "Nothing was deleted."
        # Activity và bỏ đệm TRƯỚC khi báo xong: trang thấy xong thì đọc lại bảng, Why? ngay (đệm cũ còn thì Why? vẽ pod đã xoá), Activity đã có dòng của việc
        try:
            activity.log_action("argo-delete", "tu_choi" if refused else result, env=p["env"], repo=p["repo"], doi_tuong=app, ref=", ".join(([p["secret"]] if p["secret"] else []) + p["pods"] + ([p["rs"]] if p.get("rs") else [])),
                                ghi_chu=KINDS[p["viec"]], **argo.write_source(p["env"]))
            runner.delete_buffer("argo-app")
            argo.drop_tables(p["env"])  # AC-706: cả bảng, mọi khoá một repo, một app của env
            runner.delete_buffer("argo-why:" + app)
            runner.delete_buffer("argo-aws:" + app)  # AC-707: khoá AWS của dòng (Reload secrets) đọc lại
            runner.delete_buffer("argo-logdich:" + app)  # AC-512: pod đã xoá không còn là đích của Pod logs
        finally:
            with jobs_lock:
                j.update(xong=True, ket_qua=result, cau=text if result == "ok" else f"{text} Jig stopped. {far}")
                running.discard(key)


def cause(app: str, pod: str) -> str:
    """Lý do pod mới crash cho người đọc: dòng lỗi cuối trong log của lần chạy vừa chết, không có thì câu của event Warning. Đã che."""
    runner.delete_buffer("argo-why:" + app)
    w = argo.why(app, True)
    row = next((x for x in w.get("pods") or [] if x["ten"] == pod), None)
    if row and row["containers"]:
        for previous in (True, False):
            t = {"env": w["env"], "app": app, "pod": pod, "ns": row["ns"], "c": row["containers"][0]}
            got, end = [], "argo"
            for kind, x in argo_log.lines(t, previous, 50):
                if kind == "het":
                    end = x
                    break
                if x.strip():
                    got.append(x)
            if not end and got:
                line = next((x for x in reversed(got) if CAUSE.search(x)), got[-1])
                return argo_log.shown(line)[0][:300]
    ev = next((x for x in w.get("canh") or [] if x.get("ten") == pod), None)
    return ev["chu"] if ev else (row or {}).get("chu") or ""
