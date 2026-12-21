"""Danh sách build của một env cho màn Jenkins Midnight (FR-179, FR-180; AC-272, AC-273): mỗi repo một hàng, build mới nhất, trạng thái
running / waiting / failed / rejected / success như prototype, stepper từ wfapi (stage thật, M-J1), dấu Replayed / helm only, nguyên nhân hỏng.

Đọc: bảng build mọi env (nguon/jenkins/client.status_table, đệm 8 giây), chi tiết từng build (nguon/jenkins/wf.details: wfapi, causes, đuôi log
của build hỏng; build đã xong đệm theo URL). Không ghi gì."""

from __future__ import annotations

import re
import time

import du_an
import to_chuc

from man.jenkins.cau import vi_sao
from nguon.jenkins import client as jk
from nguon.jenkins import wf

STEP = {"SUCCESS": "done", "UNSTABLE": "done", "IN_PROGRESS": "run", "PAUSED_PENDING_INPUT": "wait", "FAILED": "fail", "NOT_EXECUTED": "skip",
        "ABORTED": "fail", "NOT_BUILT": "skip"}
APPROVAL_STAGE = re.compile(r"approv", re.I)
HELM_STAGE = vi_sao.HELM_STAGE  # cùng luật với nút sửa (vi_sao.fix_of): stage Helm Deploy hay Deploy
SYNTH = re.compile(r"^Declarative: ")  # stage Jenkins tự thêm (Checkout SCM, Tool Install, Post Actions): không có trong mainScript, when không tắt được
SCANS = re.compile(r"security\s*scans?", re.I)
SONAR = re.compile(r"sonar", re.I)
REPLAYED = re.compile(r"Replayed #(\d+)")
REJECTED = re.compile(r"^Rejected by (.+)$")


def approval_env(env: str) -> bool:
    """Q-M14, M-W7: PT, UAT, PREPROD, PROD có bước Approval; chỉ SIT (và DEV) không có."""
    return str(env).upper() not in du_an.NOT_APPROVABLE


def group(repo: str) -> str:
    """Nhãn nhóm của hàng: web (experiences, static web) hay api (boundaries, Node)."""
    g = str(du_an.SERVICES.get(repo) or "")
    return "web" if re.search(r"web|experience|front", g + " " + repo, re.I) and not re.search(r"boundar|svc|api", g, re.I) else "api"


def skip_names(names: list[str], web: bool) -> list[str]:
    """Stage Replay tắt: pipeline Node có stage cha Security Scans (SonarQube và Trivy song song) thì tắt nó; static web chỉ tắt SonarQube."""
    scans = next((n for n in names if SCANS.search(n)), "")
    sonar = next((n for n in names if SONAR.search(n)), "")
    if scans and not web:
        return [scans]
    return [sonar or scans or "SonarQube"]


def status_of(kq: str, d: dict) -> tuple[str, str]:
    """(trạng thái của hàng, người từ chối). kq là kết quả của bảng (BUILDING khi đang chạy)."""
    stages = d.get("stages") or []
    if kq == "BUILDING":
        paused = d.get("tt") == "PAUSED_PENDING_INPUT" or any(s.get("tt") == "PAUSED_PENDING_INPUT" for s in stages)
        return ("waiting" if paused else "running"), ""
    if kq in ("SUCCESS", "UNSTABLE"):
        return "success", ""
    if kq == "ABORTED":
        who = next((m.group(1).strip() for x in d.get("ngat") or [] for m in [REJECTED.match(str(x).strip())] if m), "")
        if who or any(APPROVAL_STAGE.search(s.get("ten") or "") and s.get("tt") == "ABORTED" for s in stages):
            return "rejected", who
    return "failed", ""


def steps(env: str, tt: str, d: dict, names: list[str]) -> tuple[list[dict], int, str, int | None]:
    """(bước [{n, st, ms}], chỉ số bước hiện tại, chế độ replay|helm|'', số build gốc của Replay). Stage chưa tới lấy từ build đã xong của job (todo)."""
    stages = d.get("stages") or []
    prev = next((int(m.group(1)) for x in d.get("nguyen_nhan") or [] for m in [REPLAYED.search(str(x))] if m), None)
    ran = [s.get("ten") or "" for s in stages]
    helm_at = next((i for i, n in enumerate(ran) if HELM_STAGE.search(n)), -1)
    mode = ""
    if prev is not None:
        before = [s for s in stages[:helm_at] if not SYNTH.search(s.get("ten") or "")] if helm_at > 0 else []
        mode = "helm" if before and all(s.get("tt") == "NOT_EXECUTED" for s in before) else "replay"
    stop = next((i for i, s in enumerate(stages) if s.get("tt") in ("FAILED", "ABORTED")), len(stages))
    out = []
    for i, s in enumerate(stages):
        st = STEP.get(s.get("tt") or "", "todo")
        if st == "skip" and mode == "helm" and i < helm_at:
            st = "reuse"
        elif st == "skip" and i > stop:  # Declarative ghi NOT_EXECUTED cho stage sau chỗ hỏng: chưa tới (todo) như prototype, không phải bỏ qua do when
            st = "todo"
        if APPROVAL_STAGE.search(s.get("ten") or ""):
            if not approval_env(env) and st in ("skip", "todo"):
                st = "na"
            elif tt == "rejected" and s.get("tt") == "ABORTED":
                st = "rej"
        out.append({"n": s.get("ten") or "", "st": st, "ms": int(s.get("ms") or 0)})
    seen = set(ran)
    for n in names:
        if n not in seen:
            out.append({"n": n, "st": "na" if APPROVAL_STAGE.search(n) and not approval_env(env) else "todo", "ms": 0})
            seen.add(n)
    if tt == "success":  # build đã xong: bước còn todo (stage không chạy) là không có ở build này
        for s in out:
            if s["st"] == "todo":
                s["st"] = "na"
    cur = next((i for i, s in enumerate(out) if s["st"] in ("run", "wait", "fail", "rej")), len(out) - 1)
    return out, max(cur, 0), mode, prev


def make_row(repo: str, env: str, b: dict, d: dict | None, names: list[str]) -> dict:
    d = d or {}
    tt, who = status_of(str(b.get("kq") or ""), d)
    st, cur, mode, prev = steps(env, tt, d, names)
    web = group(repo) == "web"
    row = {"repo": repo, "nhom": "web" if web else "api", "so": b.get("so"), "url": b.get("url") or "", "tt": tt, "kq": b.get("kq") or "",
           "tag": b.get("rc") or b.get("sha") or "", "sha": b.get("sha") or "", "rc": b.get("rc") or "", "luc": b.get("luc"), "ms": b.get("ms"), "uoc": b.get("uoc"),
           "ai": b.get("ai") or "", "ai_id": b.get("ai_id") or "", "buoc": st, "cur": cur, "tu_choi": who,
           "dau": {"kieu": mode, "truoc": prev} if mode else None, "bo": skip_names([s["n"] for s in st], web), "hong": None, "cho_tu": None}
    if d.get("loi"):
        row["doc_loi"] = d["loi"]
    if tt == "waiting":
        w = next((s for s in d.get("stages") or [] if s.get("tt") == "PAUSED_PENDING_INPUT"), None)
        row["cho_tu"] = (w or {}).get("bd") or None
    if tt == "failed":
        f = next((s for s in st if s["st"] == "fail"), None) or (st[cur] if st else None)
        name = (f or {}).get("n") or ""
        why = vi_sao.explain(name, d.get("log") or [])
        row["hong"] = {"n": name, "loai": why["loai"], "sua": why["sua"]}
    return row


def rows(env: str, new: bool = False) -> dict:
    """{"hang": [...], "env", "luc", "cum", "thieu": [repo không có build ở env]} hay {"loi"} (lỗi đọc bảng; trang giữ bảng cũ và nói)."""
    env = str(env or "").upper()
    if env not in [str(e).upper() for e in jk.envs()]:  # AC-412 (D-80): env của màn Jenkins (PROD theo URL), không theo Project
        return {"loi": f"Environment {env} is not in this project."}
    t = jk.status_table(new, env)
    if not isinstance(t, dict) or t.get("loi"):
        return {"loi": (t or {}).get("loi") or "Jig could not read Jenkins.", **({"doc_luc": t.get("doc_luc")} if isinstance(t, dict) and t.get("doc_luc") else {}),
                "cum": (t or {}).get("cum") or jk.clusters()}
    table = t.get("bang") or {}
    builds = {r: (table.get(r) or {}).get(env) for r in du_an.SERVICES}
    have = {r: b for r, b in builds.items() if b and b.get("url")}
    # AC-452: log chỉ cần để phân loại hỏng ở stage quét (Sonar chạy trong Security Scans) hay khi không rõ stage hỏng; stage khác nhãn sửa theo tên stage
    # AC-691: ô bảng (số, kết quả, lời bắt đầu, lời ngắt) đi kèm để wf_cfm khỏi GET api/json từng build; ô thiếu nguyen_nhan (bản cũ) thì đi đường cũ
    items = [{"url": b["url"], "log": False, **({"log_neu": vi_sao.SCAN_STAGE.pattern} if b.get("kq") in ("FAILURE", "ABORTED", "NOT_BUILT") else {}),
              **({"bang": {k: b.get(k) for k in ("so", "kq", "nguyen_nhan", "ngat")}} if "nguyen_nhan" in b and "ngat" in b else {})} for b in have.values()]
    # build chưa xong hay hỏng giữa chừng: bước chưa tới vẽ todo theo danh sách stage của build thành công gần nhất của job (đọc một lần mỗi job)
    need = [b for b in have.values() if b.get("kq") not in ("SUCCESS", "UNSTABLE") and not wf.names_known(b["url"])]
    items += [{"url": wf.job_of(b["url"]) + "lastSuccessfulBuild/", "log": False} for b in need]
    det = wf.details(items)
    for b in need:
        x = det.get(wf.job_of(b["url"]) + "lastSuccessfulBuild/") or {}
        wf.remember_names(b["url"], x.get("stages") or [], bool(x.get("stages")) and not x.get("loi"))
        if not wf.names_known(b["url"]):
            wf.mark_tried(b["url"])
    out = [make_row(r, env, b, det.get(b["url"]), wf.stage_names(b["url"])) for r, b in have.items()]
    res = {"hang": out, "env": env, "luc": t.get("luc") or time.strftime("%H:%M:%S"), "cum": t.get("cum") or [],
           "thieu": sorted(r for r in du_an.SERVICES if r not in have)}
    if det.get("_loi"):
        res["chi_tiet_loi"] = det["_loi"]  # bảng đọc được, stage thì không: hàng vẫn hiện, stepper rỗng, trang nói vì sao
    return res


def why(url: str) -> dict:
    """Why failed? của một build hỏng của Project (đọc log nếu đệm chưa có)."""
    owned = owner_of(url)
    if not owned:
        return {"loi": "Only builds of the current project can be viewed."}
    d = wf.details([{"url": url, "log": True}]).get(url) or {}
    if d.get("loi"):
        return {"loi": d["loi"]}
    env, repo = owned
    tt, _ = status_of("BUILDING" if d.get("dang") else str(d.get("kq") or ""), d)
    st, cur, _, _ = steps(env, tt, d, wf.stage_names(url))
    f = next((s for s in st if s["st"] in ("fail", "rej")), None) or (st[cur] if st else {"n": ""})
    return {"url": url, "env": env, "repo": repo, "so": d.get("so"), "kq": d.get("kq") or "", "stage": f["n"], **vi_sao.explain(f["n"], d.get("log") or [])}


def owner_of(url: str) -> tuple[str, str] | None:
    """(env, repo) của URL build thuộc Project đang chọn, ở địa chỉ của cụm của env đó (FR-172: PROD có địa chỉ riêng)."""
    u = str(url or "")
    for e in jk.envs():  # AC-412: build PROD nhận được khi có URL, dù Project không khai PROD
        base = to_chuc.cluster_url("jenkins", to_chuc.cluster(e)) or ""
        if not base:
            continue
        for r in du_an.SERVICES:
            if re.fullmatch(re.escape(du_an.url_job(base, e, r)) + r"\d+/?", u):
                return str(e).upper(), r
    return None


def compare() -> dict:
    """Compare environments (FR-185): bảng mọi env cộng trạng thái từng ô như prototype (running, waiting, failed, rejected, success).
    Build đang chạy hay bị ngắt mới cần wfapi, causes (chờ duyệt hay chạy, bị từ chối hay hỏng); build đã xong khác lấy từ kết quả của bảng."""
    t = jk.status_table(False)
    if not isinstance(t, dict) or t.get("loi"):
        return t if isinstance(t, dict) else {"loi": "Jig could not read Jenkins."}
    table = t.get("bang") or {}
    ask = [b for r in table.values() for b in (r or {}).values() if b and b.get("url") and b.get("kq") in ("BUILDING", "ABORTED")]
    det = wf.details([{"url": b["url"], "log": False} for b in ask]) if ask else {}
    tt = {r: {e: status_of(str(b.get("kq") or ""), det.get(b.get("url") or "") or {})[0] for e, b in (envs or {}).items() if b} for r, envs in table.items()}
    return {**t, "tt": tt, **({"chi_tiet_loi": det["_loi"]} if det.get("_loi") else {})}
