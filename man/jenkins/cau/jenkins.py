"""Màn Jenkins (FR-215, man/jenkins): kế hoạch trigger, chạy lô, theo dõi build, log, Why failed?. Đọc bảng, gate, người dùng của token qua nguon/jenkins."""

from __future__ import annotations

import json
import os
import re
import secrets
import time

import cai_dat
import du_an
import to_chuc
from du_an import AUTO_APPROVE

from cau import activity, codes, config, owner, runner
from nguon.jenkins.client import END, GATE_LINE
from nguon.jenkins.client import envs as jk_envs
from nguon.jenkins.client import learn_job_denied as jk_learn

TICK = int(os.environ.get("CAU_NHIP", "60"))


REPO_MAX = 20


SPEC = re.compile(r"^[A-Za-z0-9][\w./-]*(:[A-Za-z0-9][\w.+/-]*)?$")


PARAM = re.compile(r"^[A-Z][A-Z0-9_]*=[\w.:/+-]*$")
PARAM_SEQ = ("IMAGE_TAG", "RC_TAG", "GIT_TAG", "SHORT_COMMIT")  # thứ tự hiện trong hộp Rebuild (FR-224)
PARAM_ORDER = set(PARAM_SEQ)  # job còn APP_REPO_URL, GIT_CREDENTIALS_ID… không được đổi từ trang
GATE_KEYS = {"RC_TAG", "IMAGE_TAG"}  # Rebuild ở env có gate: chỉ tag phải là giá trị gate đã kiểm; GIT_TAG, SHORT_COMMIT giữ của build gốc


JOB_DIR = config.CODE_FILE.parent / "viec"


KEEP_JOBS = 30
plans = owner.Plans()


jobs: dict[str, dict] = {}


job_lock = owner.JobLock("Trigger")  # mỗi lúc một lô trigger


def save_jobs(job_code: str) -> None:
    JOB_DIR.mkdir(mode=0o700, parents=True, exist_ok=True)
    fd = os.open(JOB_DIR / f"{job_code}.json", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(jobs[job_code], f, ensure_ascii=False)


def load_jobs() -> None:
    if not JOB_DIR.is_dir():
        return
    items = sorted(JOB_DIR.glob("*.json"), key=lambda p: p.stat().st_mtime)
    for p in items[:-KEEP_JOBS]:
        p.unlink()
    for p in items[-KEEP_JOBS:]:
        d = json.loads(p.read_text(encoding="utf-8"))
        if d.get("trang_thai") == "dang_chay":  # tiến trình đã restart giữa lô: không biết kết quả
            d["trang_thai"] = "mat_lien_lac"
            d["log"] += "⚠ Bridge restarted mid-batch. Check the result on Jenkins.\n"
        d["du_an"] = d.get("du_an") or job_owner(d)
        jobs[p.stem] = d


def job_owner(d: dict) -> str:
    """Job của bản trước không ghi Project: suy từ URL build, không suy được thì ClassForMe."""
    for p in du_an.all_items():
        with du_an.scope(p["ma"]):
            if any(du_an.build_correct(u) for u in d.get("build") or []):
                return p["ma"]
    return du_an.CFM["ma"]


def view_job(job_code: str, named: bool) -> dict | None:
    """Job của Project khác: yêu cầu nêu đích danh Project thì từ chối; trang chưa gửi header thì vẫn đọc được (log chạy tiếp khi đã đổi Project), kèm tên Project."""
    v = jobs.get(job_code)
    if v and named and v.get("du_an") != du_an.code():
        return owner.wrong_job(v.get("du_an") or "")
    return v


def history() -> list:
    items = [{"id": k, **{x: v.get(x) for x in ("luc", "env", "repo", "trang_thai", "build")}} for k, v in list(jobs.items()) if v.get("du_an") == du_an.code()]
    return sorted(items, key=lambda x: x["luc"] or "", reverse=True)


def view_log(url: str, only_errors: bool) -> dict:
    if not du_an.build_correct(url):
        return {"loi": "Only builds of the current project can be viewed."}
    _, out = runner.run("log", url, "--tail", "150", *(["--errors"] if only_errors else []), limit=60)
    return {"log": out}


ERROR_LINE = re.compile(r"\bERROR\b|\berror:|FAILED|FAILURE|Caused by|Exception|Traceback|fatal:|exit code [1-9]|returned exit code|npm ERR!")


WHY_LINE = 40  # FR-111: ≤ 40 dòng log cuối (trước là 50)


def why_failed(url: str, k: dict) -> dict:
    """Build không SUCCESS: stage hỏng đầu tiên và WHY_LINE dòng log cuối, đánh dấu dòng giống lỗi. Đọc log lỗi thì nói rõ, không đoán."""
    broken_set = next((x["ten"] for x in k.get("stage") or [] if x.get("tt") in ("FAILED", "UNSTABLE", "ABORTED")), "")
    rc, out = runner.run("log", url, "--tail", str(WHY_LINE), limit=60)
    if rc != 0:
        return {"stage": broken_set, "dong": [], "loi": runner.classify(rc, out)["loi"]}
    line = [d[:400] for d in out.splitlines()[-WHY_LINE:]]
    return {"stage": broken_set, "dong": [{"chu": d, "loi": bool(ERROR_LINE.search(d))} for d in line]}


def view_build(url: str) -> dict:
    """Trạng thái một build của project đang chọn cho màn theo dõi. Chỉ đọc."""
    owned = du_an.of_build(url)
    if not owned:
        return {"loi": "Only builds of the current project can be viewed.", "url": url}  # trang dựng khối build theo url kể cả khi lỗi
    rc, out = runner.run("build-xem", url, limit=30)
    try:
        k = json.loads(out.strip().splitlines()[-1]) if rc == 0 else None
    except (IndexError, ValueError):
        k = None
    if not isinstance(k, dict):
        return {"url": url, "env": owned[0], "repo": owned[1], **runner.classify(rc, out)}
    k.update(url=url, env=owned[0], repo=owned[1])
    if not k.get("dang") and k.get("kq") and k["kq"] != "SUCCESS":
        k["vi_sao"] = why_failed(url, k)
    return k


KE_HOACH_L = 720  # B-11 (Q1-8): một hạn cho cả lệnh ke-hoach-doc = ⌈20/6⌉ × 3 × 60 s; mỗi GET 60 s, tham-so 30 s
TOKEN_HINT = "Jenkins or GitLab token is missing or rejected. Open Setup."  # như runner.run cũ áp cho từng lệnh


def _trim(r: dict | None) -> str:
    """Đầu ra một lệnh trong ke-hoach-doc như runner.run cũ trả cho lệnh đó: stdout rồi stderr, hướng dẫn token thành một câu (theo từng lệnh, E-J5)."""
    return cai_dat.trim_guide(r["out"] + r["err"], TOKEN_HINT) if r else ""


def build_plan(env: str, line: list[str], param_swap: list[str], gated: set[str] | None = None) -> dict:
    """gated: tên param mà giá trị (khác rỗng) phải là giá trị gate đã kiểm ở env có gate; None = mọi param (Trigger).
    AC-690: gate một tiến trình con (spec song song), rồi một tiến trình con ke-hoach-doc đọc mọi repo song song; log, chan, ly_do như bản tuần tự."""
    if env not in jk_envs():  # AC-412 (D-80): env của màn Jenkins (PROD khi có URL Jenkins PROD), không theo Project; Trigger, lô, Replay/Helm/Rebuild
        return {"loi": f"Environment {env} is not allowed here."}
    specs = [s.strip() for s in line if s.strip()]
    if not specs or len(specs) > REPO_MAX:
        return {"loi": f"Select 1 to {REPO_MAX} repos."}
    wrong = [s for s in specs if not SPEC.match(s)] + [p for p in param_swap if not PARAM.match(p)]
    if wrong:
        return {"loi": "Invalid: " + ", ".join(wrong)}
    forbidden = [p for p in param_swap if p.split("=", 1)[0] not in PARAM_ORDER]
    if forbidden:
        return {"loi": "Only these can be set: " + ", ".join(sorted(PARAM_ORDER)) + ". Rejected: " + ", ".join(forbidden)}
    unknown = [s for s in specs if s.split(":", 1)[0] not in config.SERVICES]
    if unknown:
        return {"loi": "Not in the current project: " + ", ".join(unknown)}
    if env in du_an.NOT_APPROVABLE:
        if any(":" in s for s in specs):
            return {"loi": "SIT always builds HEAD main and takes no ref. For GIT_TAG, use the param box."}
        log, item = "SIT has no gate: building HEAD main.\n", [(s, []) for s in specs]
    else:
        rc, log = runner.run("gate", env, *specs)
        item = [(name, p.split()) for name, p in GATE_LINE.findall(log)]
        if rc != 0 or len(item) != len(specs):
            return {"chan": True, "log": log, "ly_do": "Gate not passed. Nothing is triggered until every repo passes the gate."}
    send, stop = [], None
    for name, root in item:  # is_value không có I/O: chỉ gửi các repo đứng trước repo hỏng đầu tiên
        checked = {p.split("=", 1)[1] for p in root}
        is_value = [p for p in param_swap if env not in du_an.NOT_APPROVABLE and p.split("=", 1)[1] not in checked
                    and (gated is None or (p.split("=", 1)[0] in gated and p.split("=", 1)[1]))]
        if is_value:
            stop = f"{name}: {', '.join(is_value)} is not a value the gate checked. Params can change the name, not the tag."
            break
        send.append({"ten": name, "params": param_swap or root, "swap": bool(param_swap)})
    items = []
    if send:
        owner.need_scope()  # E-J1: trước đây có nhờ lệnh trigger thuộc runner.WRITES
        rc, out = runner.run("ke-hoach-doc", env, json.dumps({"muc": send}), limit=KE_HOACH_L)
        if rc == 124:
            return {"chan": True, "log": log, "ly_do": out.split(":", 1)[0] + f": ke-hoach-doc {env}."}
        try:
            got = json.loads(out.strip().splitlines()[-1])["muc"] if rc == 0 else None
        except (IndexError, ValueError, TypeError, KeyError):
            got = None
        if not isinstance(got, list) or len(got) != len(send):
            return {"chan": True, "log": log, "ly_do": runner.classify(rc or 1, out)["loi"]}
        for (name, root), r in zip(item, got):
            if not isinstance(r, dict):  # chỉ repo sau repo hỏng mới bị bỏ: tới đây là con trả sai
                return {"chan": True, "log": log, "ly_do": runner.classify(1, out)["loi"]}
            log += "\n" + _trim(r["trigger"])
            if r["trigger"]["rc"] != 0:
                return {"chan": True, "log": log, "ly_do": f"{name}: the job rejected these params. See the actual param list above."}
            status = _trim(r["state"])
            log += status
            target = r["dich"]
            duplicate = bool(target) and status.split(" ", 1)[0] == "SUCCESS"
            items.append({"ten": name, "params": r["params"], "dich": target, "gate": root, "trung": duplicate})
    if stop:
        return {"chan": True, "log": log, "ly_do": stop}
    code = secrets.token_urlsafe(16)
    plans[code] = {"env": env, "muc": items, "specs": specs, "het": time.time() + config.PLAN_TTL}
    return {"ma": code, "env": env, "muc": items, "log": log, "duyet_tu_dong": env in AUTO_APPROVE and env not in du_an.MANUAL_APPROVE, "co_ma": config.CODE_FILE.is_file()}


def prod_source(env: object) -> str | None:
    """AC-389: việc ghi ở cụm Jenkins PROD (PROD, PREPROD uses = prod) ghi Activity kèm nguon=jenkins để activity điền danh tính C-PROD-1."""
    return "jenkins" if to_chuc.cluster(str(env or "")) == "prod" else None


def wait_done(url: list[str], add) -> bool:
    """Chờ đúng các build vừa trigger (theo URL, vì push GitLab có thể đẻ build mới hơn). UNSTABLE vẫn là chạy xong."""
    child, good, expire = list(url), True, time.time() + 7200
    while child and time.time() < expire:
        time.sleep(TICK)
        for u in list(child):
            _, out = runner.run("ket-qua", u)
            res = out.strip()
            if res in END:
                add(f"{res}  {u}")
                good = good and res in ("SUCCESS", "UNSTABLE")
                child.remove(u)
    if child:
        add("ERROR: Not finished after 2 hours: " + " ".join(child))
    return good and not child


def drop_table() -> None:
    """AC-744 (P5): sau một lần ghi Jenkins (trigger, approve, Replay, Restart from Stage), bỏ đệm mọi khoá `bang` và `bang:<env>` của
    nguon/jenkins/client.status_table và tăng thế hệ của mẫu (runner.delete_buffer starts, AC-730): Refresh sau đó mở lượt đọc mới,
    không gộp vào lượt bang đã chạy từ trước POST. Cùng khoá với man/cho/cau/approve.drop_table (AC-739)."""
    runner.delete_buffer("bang", starts=True)


def run_batch(job_code: str, job_plan: dict) -> None:
    activity.memory_mark.on = bool(job_plan.get("ma_nho"))  # luồng nền: mang cờ mã nhớ của lượt bấm Trigger sang dòng nhật ký (FR-88)
    v = jobs[job_code]
    env, url = job_plan["env"], []
    v["build"] = url  # cùng một danh sách: trang thấy build ngay khi trigger xong từng repo

    def add(s: str) -> None:
        v["log"] += s if s.endswith("\n") else s + "\n"
        save_jobs(job_code)

    try:
        if env not in du_an.NOT_APPROVABLE:  # kế hoạch có thể cũ tới 10 phút: gate phải còn đúng tại lúc POST
            add("Rechecking the gate just before POST…")
            rc, log = runner.run("gate", env, *job_plan["specs"])
            new = {t: p.split() for t, p in GATE_LINE.findall(log)}
            if rc != 0 and not re.search(r"^[✅❌] ", log, re.M):  # gate không chạy được khác với gate đổi
                add(f"ERROR: Could not recheck the gate. {runner.classify(rc, log)['loi']} Nothing was POSTed.")
                v["trang_thai"] = "loi"
                return
            if rc != 0 or any(new.get(m["ten"]) != m["gate"] for m in job_plan["muc"]):
                add(log)
                add("ERROR: Gate changed since the plan. Nothing was POSTed. Build the plan again.")
                activity.log_event("TU_CHOI", "gate-doi", env)
                v["trang_thai"] = "loi"
                return
        for m in job_plan["muc"]:
            rc, out = runner.run("trigger", env, m["ten"], *m["params"], "--yes")
            add(out)
            search = re.search(r"build: (https?://\S+)", out)
            if search or (rc != 0 and (lambda k: k["kieu"] == "khong_ro" or k.get("khong_ro"))(runner.classify(rc, out, write=True))):
                drop_table()  # AC-744: build mới (hay có thể mới) trên bảng Status: Refresh sau đây không gộp vào lượt bang chạy trước POST
            activity.log_event("TRIGGER", env, m["ten"], *m["params"], "rc=%s" % rc, search.group(1) if search else "")
            activity.log_action("trigger", "ok" if search else activity.write_res(rc or 1, out), nguon=prod_source(env), env=env, repo=m["ten"], doi_tuong=search.group(1) if search else "",
                         ref=" ".join(m["params"]), gate=" ".join(m["gate"]) if env not in du_an.NOT_APPROVABLE else "no gate")
            if not search and prod_source(env) and runner.classify(rc or 1, out)["kieu"] == "quyen":  # AC-605: Jenkins PROD 403 → lần sau nút job này tắt
                jk_learn(env, m["ten"], "build", project=v.get("du_an") or "")
            if rc != 0 and not search and runner.classify(rc, out, write=True)["kieu"] == "khong_ro":
                add(f"UNKNOWN: No answer from Jenkins for {m['ten']}, so it may have been triggered. Batch stopped. Check Jenkins before running again.")
                v["trang_thai"] = "loi"
                return
            if rc != 0 or not search:
                add(f"ERROR: Batch stopped at {m['ten']}. Earlier repos were triggered. Check Jenkins before running again.")
                v["trang_thai"] = "loi"
                return
            url.append(search.group(1))
        v["build"] = url
        if env in du_an.MANUAL_APPROVE:  # không tự approve, và không giữ khoá trigger trong lúc chờ leader duyệt
            add("Triggered. Jig does not approve " + env + " builds: a lead with Jenkins access approves them in Waiting on me or in Jenkins.")
            v["trang_thai"] = "cho_duyet"
            return
        if env in AUTO_APPROVE:
            add("Waiting for the build to pause, then approving…")
            rc, out = runner.run("autoapprove", *url, limit=3900)
            add(out)
            activity.log_event("AUTOAPPROVE", env, "rc=%s" % rc, *url)
            activity.log_action("auto-approve", activity.write_res(rc, out), nguon=prod_source(env), env=env, doi_tuong=" ".join(url))
            drop_table()  # AC-744: approve đổi build từ chờ duyệt sang chạy tiếp (rc != 0 vẫn có thể đã duyệt một phần)
            if rc != 0:
                v["trang_thai"] = "loi"
                return
        target = [f"{m['ten']}:{m['dich']}" for m in job_plan["muc"] if m["dich"]]
        if target:
            add("Watching until done…")
            rc, out = runner.run("watch", env, *target, "--interval", "60", limit=7200)
            add(out)
            v["trang_thai"] = "xong" if rc == 0 else "loi"
        else:
            add("Watching until done…")
            v["trang_thai"] = "xong" if wait_done(url, add) else "loi"
    except Exception as e:  # noqa: BLE001 — luồng nền: phải hiện lỗi ra trang, không chết câm
        add(f"ERROR: {e}")
        v["trang_thai"] = "loi"
    finally:
        activity.log_event("XONG", env, v["trang_thai"])
        save_jobs(job_code)
        job_lock.release()


def begin(code: str, confirm: str, confirm_code: str) -> dict:
    foreign = plans.refusal(code)
    if foreign:
        return foreign
    job_plan = plans.get(code)
    if not job_plan or job_plan["het"] < time.time():
        plans.pop(code, None)
        return {"loi": "Plan expired or already used. Build the plan again."}
    refuse = codes.check_code(confirm_code)
    if refuse:  # gõ nhầm mã không làm mất kế hoạch
        return {"loi": refuse, "giu": True}
    job_plan = plans.pop(code, None)  # dùng một lần
    if not job_plan:
        return {"loi": "Plan already used. Build the plan again."}
    job_plan["ma_nho"] = getattr(activity.memory_mark, "on", False)
    if confirm != job_plan["env"]:
        return {"loi": "Environment name does not match. Build the plan again."}
    if not job_lock.acquire(blocking=False):
        return {"loi": job_lock.busy("A trigger batch is already running")}
    job_code = secrets.token_urlsafe(8)
    jobs[job_code] = {"du_an": du_an.code(), "trang_thai": "dang_chay", "log": "", "build": [], "env": job_plan["env"], "repo": [m["ten"] for m in job_plan["muc"]], "luc": time.strftime("%Y-%m-%d %H:%M:%S")}
    save_jobs(job_code)
    owner.spawn(run_batch, job_code, job_plan)
    return {"viec": job_code}


# ── Midnight (FR-181 đến FR-184): Replay bỏ Sonar, Retrigger Helm, Rebuild. Kế hoạch (chưa gửi gì) rồi duyệt; mã và gõ env kiểm ở server (D-77: không phiên PROD)
# (cau/confirm.CODE có /jenkins/replay, /jenkins/helm, /jenkins/rebuild; PLAN_ENV của màn đưa env của kế hoạch). ──
replay_plans = owner.Plans()
FIND_WAIT = 15  # D-03, D-33: giây chờ hàng đợi Jenkins cấp số build mới


def _replay_items(urls: list[str], kind: str) -> tuple[str, list[dict]] | dict:
    """Kiểm từng build. kind: replay (dựng mainScript đã sửa, bỏ Security Scans hay SonarQube) hay helm (Restart from Stage ở stage deploy hỏng)."""
    from man.jenkins.cau import bang
    from nguon.jenkins import replay as R
    from nguon.jenkins import wf

    urls = [str(u) for u in urls if str(u).strip()]
    if not urls or len(urls) > REPO_MAX or (kind == "helm" and len(urls) != 1):
        return {"loi": f"Select 1 to {REPO_MAX} builds." if kind == "replay" else "Retrigger Helm takes one build."}
    owned = {u: bang.owner_of(u) for u in urls}
    if not all(owned.values()):
        return {"loi": "Only builds of the current project can be replayed."}
    envs = {o[0] for o in owned.values()}
    if len(envs) != 1:
        return {"loi": "Replay builds of one environment at a time."}
    det = wf.details([{"url": u, "log": True} for u in urls])
    if det.get("_loi"):
        return {"loi": det["_loi"]}
    env, items = envs.pop(), []

    def kiem(u: str):
        """Kiểm thuần trên det (không gọi Jenkins): (câu từ chối | None, repo, d, failed, names, off)."""
        d, (e, repo) = det.get(u) or {}, owned[u]
        if d.get("loi"):
            return f"{repo}: {d['loi']}", repo, d, "", [], []
        if d.get("dang"):
            return f"{repo} #{d.get('so')} is still running. Replay only reruns a finished build.", repo, d, "", [], []
        tt, _ = bang.status_of(str(d.get("kq") or ""), d)
        st, cur, _, _ = bang.steps(e, tt, d, wf.stage_names(u))
        failed = next((s["n"] for s in st if s["st"] == "fail"), "")
        why = bang.vi_sao.explain(failed, d.get("log") or [])
        names = [s.get("ten") or "" for s in d.get("stages") or []]
        if kind == "replay":
            if tt != "failed" or why["loai"] not in ("lcov", "sonar"):
                return f"{repo} #{d.get('so')} did not fail at SonarQube, so Replay would not help. Rebuild it instead.", repo, d, failed, names, []
            return None, repo, d, failed, names, bang.skip_names(names, bang.group(repo) == "web")
        if tt != "failed" or why["sua"] != "helm" or failed not in names:
            return f"{repo} #{d.get('so')} did not fail at Helm Deploy, so Retrigger Helm is not offered.", repo, d, failed, names, []
        at = names.index(failed)  # cùng luật với nút trên hàng (vi_sao.fix_of): tắt mọi stage trước stage deploy hỏng
        off = [n for n in names[:at] if n and not bang.SYNTH.search(n)]
        if not off:
            return f"{repo} #{d.get('so')}: no stage before {failed} to reuse. Rebuild it instead.", repo, d, failed, names, off
        return None, repo, d, failed, names, off

    checked = {u: kiem(u) for u in urls}
    views: dict = {}
    if kind == "replay":  # AC-692: một tiến trình con đọc trang Replay của mọi build tới build đầu trượt kiểm (không đọc build sau nó)
        cut = next((i for i, u in enumerate(urls) if checked[u][0]), len(urls))
        views = wf.replay_views(urls[:cut]) if cut else {}
    for u in urls:  # lượt 2 theo thứ tự build: lỗi trả về là lỗi đầu tiên theo thứ tự như bản tuần tự (E-J17)
        refuse, repo, d, failed, names, off = checked[u]
        if refuse:
            return {"loi": refuse}
        if kind == "helm":
            v = wf.restart_view(u)  # cách của nút Restart from Stage: Jenkins dùng lại tham số và script của build gốc
            if v.get("loi"):
                return {"loi": f"{repo}: {v['loi']}"}
            if v.get("dang"):
                return {"loi": f"{repo} #{d.get('so')} is still running. Restart only reruns a finished build."}
            if failed not in (v.get("stages") or []):
                return {"loi": f"{repo} #{d.get('so')}: Jenkins does not offer Restart from stage «{failed}» for this build. Nothing was sent."}
            newest = v.get("moi_nhat") or 0
            items.append({"url": u, "repo": repo, "so": d.get("so"), "tag": "", "bo": off, "web": bang.group(repo) == "web", "diff": [], "tiep": v.get("tiep"),
                          "moi_hon": newest if newest and d.get("so") and newest > d["so"] else None, "nap_them": 0, "stage": failed})
            continue
        v = views.get(u) or {}
        if v.get("loi"):
            return {"loi": f"{repo}: {v['loi']}"}
        if v.get("loi_script") or not v.get("script"):
            return {"loi": f"{repo} #{d.get('so')}: Jenkins did not offer this build for Replay (no pipeline script). Nothing was sent."}
        if v.get("dang"):
            return {"loi": f"{repo} #{d.get('so')} is still running. Replay only reruns a finished build."}
        try:
            script, diff = R.disable(v["script"], off)
        except R.StageMissing as x:
            return {"loi": f"{repo}: the pipeline script has no stage «{x.name}» (it may come from a shared library). Nothing was sent."}
        except R.ScriptError:
            return {"loi": f"{repo}: Jig could not read the pipeline script. Nothing was sent."}
        newest = v.get("moi_nhat") or 0
        items.append({"url": u, "repo": repo, "so": d.get("so"), "tag": "", "bo": off, "web": bang.group(repo) == "web", "diff": diff, "tiep": v.get("tiep"),
                      "moi_hon": newest if newest and d.get("so") and newest > d["so"] else None, "nap_them": v.get("nap_them") or 0,
                      "script": script, "bam": R.digest(script)})
    return env, items


def replay_plan(urls: list[str], kind: str = "replay") -> dict:
    """Bước 1 (chưa gửi gì): stage bị tắt, diff mainScript, số build dự kiến (nextBuildNumber), build mới hơn. Kế hoạch sống PLAN_TTL, dùng một lần."""
    got = _replay_items(urls, kind)
    if isinstance(got, dict):
        return got
    env, items = got
    code = secrets.token_urlsafe(16)
    replay_plans[code] = {"env": env, "kieu": kind, "muc": items, "het": time.time() + config.PLAN_TTL}
    return {"ma": code, "env": env, "kieu": kind, "muc": [{k: v for k, v in m.items() if k != "script"} for m in items], "co_ma": config.CODE_FILE.is_file()}


def replay_begin(code: str, kind: str) -> dict:
    """Bước 2: Replay gửi đúng mainScript đã duyệt (so băm), mỗi build một POST {build}/replay/run, build mới mang cause «Replayed #n»;
    Retrigger Helm gửi POST {build}/restart/restart stageName=<stage hỏng>, build mới mang cause «Restarted from build #n, stage …».
    Mã, tên env (PREPROD, PROD) đã kiểm ở server theo env của kế hoạch (D-77: quyền nằm ở token Jenkins). Activity ghi một dòng mỗi build,
    cụm prod kèm nguon=jenkins; Jenkins từ chối (401, 403) là tu_choi (AC-389)."""
    from nguon.jenkins import replay as R
    from nguon.jenkins import wf

    foreign = replay_plans.refusal(code)
    if foreign:
        return foreign
    plan = replay_plans.pop(code, None)  # dùng một lần, kể cả khi lỗi giữa chừng: lập lại kế hoạch
    if not plan or plan["het"] < time.time() or plan.get("kieu") != kind:
        return {"loi": "Plan expired or already used. Build the plan again."}
    out = []
    for m in plan["muc"]:
        if kind == "replay" and R.digest(m["script"]) != m["bam"]:
            out.append({"repo": m["repo"], "so": m["so"], "loi": "The approved script changed. Nothing was sent."})
            continue
        r = wf.restart_run(m["url"], m["stage"]) if kind == "helm" else wf.replay_run(m["url"], m["script"])
        note = (f"Retrigger Helm of #{m['so']} · Approval of #{m['so']} is reused" if kind == "helm" else f"Replay of #{m['so']} · {', '.join(m['bo'])} disabled")
        if r.get("loi"):
            res = "khong_ro" if r.get("kieu") == "khong_ro" else "tu_choi" if r.get("kieu") in ("quyen", "het_han") else "loi"
            if r.get("kieu") == "quyen" and prod_source(plan["env"]):  # AC-605: học 403 theo job (Replay cần Configure; Restart from Stage cần Build)
                jk_learn(plan["env"], m["repo"], "replay" if kind == "replay" else "build")
            activity.log_action("trigger", res, nguon=prod_source(plan["env"]), env=plan["env"], repo=m["repo"], doi_tuong=m["url"], ref=f"#{m['so']}", ghi_chu=note)
            out.append({"repo": m["repo"], "so": m["so"], "loi": r["loi"]})
            continue
        found = {}
        for _ in range(FIND_WAIT):  # Replay vào hàng đợi rồi mới có số: chờ tối đa FIND_WAIT giây (D-03, D-33: toast có #n)
            found = (wf.find_restart if kind == "helm" else wf.find_replay)(m["url"], r.get("truoc") or 0)
            if found.get("build") or found.get("loi"):
                break
            time.sleep(1)
        activity.log_action("trigger", "ok", nguon=prod_source(plan["env"]), env=plan["env"], repo=m["repo"], doi_tuong=found.get("build") or m["url"], ref=f"#{m['so']}", ghi_chu=note)
        activity.log_event("REPLAY", plan["env"], m["repo"], m["url"], found.get("build") or "queued")
        out.append({"repo": m["repo"], "so": m["so"], "moi": found.get("so"), "url_moi": found.get("build") or "", "tiep": r.get("truoc")})
    return {"env": plan["env"], "kieu": kind, "ket_qua": out}


def original_params(url: str) -> dict:
    """FR-224 (AC-343): parameter của build gốc, lọc theo PARAM_ORDER, thứ tự PARAM_SEQ. {"params": ["K=V"…], "khac": [tên param khác của job],
    "giong": gửi lại đúng y build gốc} hay {"loi"}. Giá trị không qua PARAM (khoảng trắng…) thì không gửi lại được: báo lỗi, không đoán."""
    from nguon.jenkins import wf
    r = wf.build_params(url)
    if r.get("loi") or not isinstance(r.get("params"), list):
        return {"loi": "Jig could not read the parameters of this build. " + str(r.get("loi") or "") + " Nothing was sent.", "kieu": r.get("kieu") or ""}
    seen = {str(n): str(v) for n, v in r["params"]}
    params = [f"{k}={seen[k]}" for k in PARAM_SEQ if k in seen]
    bad = [p for p in params if not PARAM.match(p)]
    if bad:
        return {"loi": "This build has parameters Jig cannot send again: " + ", ".join(bad) + ". Rebuild it in Jenkins. Nothing was sent."}
    other = [n for n in seen if n not in PARAM_ORDER]
    return {"params": params, "khac": other, "giong": not other}


def rebuild_view(url: str) -> dict:
    """GET /jenkins/rebuild/tham-so: hộp xác nhận Rebuild liệt kê param sẽ gửi (chỉ đọc)."""
    from man.jenkins.cau import bang
    owned = bang.owner_of(url)
    if not owned:
        return {"loi": "Only builds of the current project can be rebuilt."}
    r = original_params(url)
    return r if r.get("loi") else {**r, "env": owned[0], "repo": owned[1]}


def rebuild(url: str, d: dict) -> dict:
    """FR-184, FR-224: Rebuild một build hỏng hay bị Rejected với ĐÚNG parameter của build gốc (PARAM_ORDER, đọc lại ở server, không tin trang).
    d["params"] (tuỳ chọn, AC-344): ["K=V"…] thay param gốc, cùng luật build_plan; env có gate vẫn chặn RC_TAG/IMAGE_TAG chưa qua gate (SIT: HEAD main, M-J4).
    Env chỉ biết sau khi tra URL nên hàm tự gọi chốt gõ env (PREPROD, PROD); mã đã kiểm ở server. D-77: không chốt phiên PROD."""
    from cau import confirm
    from man.jenkins.cau import bang

    owned = bang.owner_of(url)
    if not owned:
        return {"loi": "Only builds of the current project can be rebuilt."}
    env, repo = owned
    refuse = confirm.typed(env, d)
    if refuse:
        return refuse
    t = (bang.jk.status_table(False) or {}).get("bang") or {}
    b = (t.get(repo) or {}).get(env) or {}
    if b.get("kq") == "BUILDING":
        return {"loi": f"{repo} on {env} is building right now. Wait for it to finish."}
    if b.get("url") and str(b["url"]).rstrip("/") != str(url).rstrip("/"):  # hàng của trang đã cũ: tag và tham số là của build mới hơn
        return {"loi": f"{repo} on {env} has a newer build #{b.get('so')}. Refresh, then rebuild from its row. Nothing was sent."}
    ref = (b.get("sha") if env == "PT" else (b.get("rc") or b.get("sha"))) or ""
    spec = repo if env in du_an.NOT_APPROVABLE or not ref else f"{repo}:{ref}"
    orig = original_params(url)
    if orig.get("loi"):
        return orig
    given = d.get("params")
    params = [str(x) for x in given] if isinstance(given, list) else orig["params"]
    p = build_plan(env, [spec], params, GATE_KEYS)
    if p.get("loi") or p.get("chan"):
        return {"loi": p.get("loi") or p.get("ly_do") or "Gate not passed.", "log": p.get("log") or ""}
    k = begin(p["ma"], env, str(d.get("ma_xn") or ""))
    return {**k, "env": env, "repo": repo, "muc": p.get("muc") or []}


def log_from(url: str, start: int) -> dict:
    """Drawer log (FR-185): log chảy trực tiếp từ byte `start`."""
    from man.jenkins.cau import bang
    from nguon.jenkins import wf
    if not bang.owner_of(url):
        return {"loi": "Only builds of the current project can be viewed."}
    return wf.log_from(url, start)
