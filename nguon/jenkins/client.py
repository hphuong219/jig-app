"""Đọc Jenkins từ cầu (FR-215, nguon/jenkins): bảng build mỗi env, người dùng của token mỗi cụm, build chờ duyệt kèm gate.
Mọi lời gọi đi qua jenkins_cfm.py (runner.run): token chỉ ở tiến trình con. Không có luật giao diện; câu lỗi là câu chung của nguồn (runner.classify, gate).

Hàm công khai: status_table(new), clusters(), me(new), pending(new), check_gate(b, new), gate_result(rc, log, ref);
prod_ready(ws, fresh), forget_prod() (AC-373: C-PROD-1 của Jenkins PROD, màn Jenkins đăng ký vào cau/prod_access);
prod_configured(ws), envs() (AC-412, D-80: tab PROD của Jenkins theo URL Jenkins PROD, không theo Project);
prod_user(), submit_overlays(project, builds), submit_overlay(b), learn_denied(url, id), submit_rights_forget() (AC-603, D-112: quyền submit build PROD, đệm 10 phút, kiểm nền).
job_rights(ws, env, fresh, project), learn_job_denied(env, repo, act, project) (AC-605, D-112: quyền Build, Replay theo job của màn Jenkins, cùng đệm và kiểm nền).
Hằng: END, GATE_PASS, GATE_FAIL, GATE_LINE. Màn Jenkins, Waiting, GitLab gọi qua đây, không gọi mã của nhau."""

from __future__ import annotations

import contextvars
import json
import re
import threading
import time

import du_an
import to_chuc
from du_an import AUTO_APPROVE

from cau import config, runner, workspaces

END = {"SUCCESS", "UNSTABLE", "FAILURE", "ABORTED", "NOT_BUILT"}
TABLE_TTL = 8  # PRD Midnight §7: màn Jenkins đọc mỗi 45 giây (D-F1, AC-684; trước 10), đệm /bang giữ 8 giây (trước là 30); một lời gọi tree mỗi thư mục env (SM-M3)


GATE_PASS = ("SUCCESS", "UNSTABLE")  # khớp skill jenkins: build ở env nguồn qua gate; lên PROD skill vẫn chỉ nhận SUCCESS


GATE_FAIL = re.compile(r"\|\s*(\w+): FAIL \S+ #(\d+) \S+ ([A-Z]+)")  # dòng ❌ của gate: env nguồn, số build, kết quả


GATE_LINE = re.compile(r"^✅ (\S+)\s+ref=.*?\s+sha=\S+\s+→\s+(.*?)\s+\|", re.M)


def prod_configured(ws: str = "") -> bool:
    """AC-412 (D-80, FR-242): Jenkins PROD «đã cấu hình» = có URL cụm prod (biến, Setup › General, devops.env kể cả mẫu skill; Q1-P7).
    Của cả máy nên bỏ qua ws. Chỉ đọc tệp: không mạng, không tiến trình con, không đệm (gỡ URL là thấy ngay)."""
    return bool(to_chuc.cluster_url("jenkins", "prod"))


def envs() -> list:
    """AC-412 (FR-243): env của màn Jenkins = env thấp của Project + PROD cuối khi Jenkins PROD đã cấu hình (du_an.envs_man, luật một chỗ)."""
    return du_an.envs_man(prod_configured())


def clusters() -> list[dict]:
    """FR-122: env của màn Jenkins đọc ở cụm nào, để màn Builds ghi đang đọc từ đâu (địa chỉ, không token). AC-412: theo envs(), không theo Project."""
    by: dict[str, list] = {}
    for e in envs():
        by.setdefault(to_chuc.cluster(e), []).append(e)
    # FR-172: cụm prod chưa có địa chỉ: url rỗng, not_set, chu nói đường về Setup › General (trang hiện Not set)
    return [{"cum": c, "url": to_chuc.cluster_url("jenkins", c), "env": envs, "not_set": not to_chuc.cluster_url("jenkins", c),
             **({"chu": to_chuc.cluster_state("jenkins", envs[0])["chu"]} if not to_chuc.cluster_url("jenkins", c) else {})} for c, envs in by.items()]


def recheck(new: bool) -> dict:
    """Refresh: tiến trình con gọi Jenkins dù cụm đang tạm ngừng vì vừa từ chối token (jenkins_cfm.PAUSE)."""
    return {"env": {"JIG_KIEM_LAI": "1"}} if new else {}


def status_table(new: bool, env: str = "") -> dict:
    """Bảng build mới nhất. `env`: chỉ env đó (tab Status), đệm riêng mỗi env; rỗng: mọi env (Compare, Secrets, Git)."""
    def fetch():
        rc, out = runner.run("bang", *([env] if env else []), limit=90, **recheck(new))
        try:
            return {"bang": json.loads(out), "luc": time.strftime("%H:%M:%S")} if rc == 0 else runner.classify(rc, out)
        except ValueError:
            return runner.classify(rc, out)
    k = runner.memo(f"bang:{env}" if env else "bang", TABLE_TTL, fetch, new)
    return {**k, "cum": clusters()} if isinstance(k, dict) else k


def me(new: bool = False) -> dict:
    """FR-161: người dùng của token Jenkins mỗi cụm, để lọc Triggered by me. Đọc một lần mỗi giờ; token không qua trang."""
    def fetch():
        rc, out = runner.run("toi", limit=60, **recheck(new))
        try:
            return {"toi": json.loads(out)} if rc == 0 else runner.classify(rc, out)
        except ValueError:
            return runner.classify(rc, out)
    return runner.memo("toi", 3600, fetch, new)


PROD_TTL_OK = 300  # AC-373: C-PROD-1 sẵn sàng giữ 5 phút; lỗi giữ 30 giây. runner.memo không đệm lỗi nên đệm riêng ở đây
PROD_TTL_BAD = 30
PROD_LIMIT = 8  # giây; tiến trình con tự dừng GET /me sau 7 giây (jenkins_cfm.ME_TIMEOUT)
_prod: dict = {}  # địa chỉ Jenkins PROD -> (hết hạn epoch, dòng C-PROD-1)
_prod_lock = threading.Lock()


def _row(tt: str, ly_do: str, ma: str | None = None) -> dict:
    return {"nguon": "jenkins", "trang_thai": tt, "ma": ma, "ly_do": ly_do, "danh_tinh": None, "sua": "setup:prod:jenkins", "luc": int(time.time())}


def _prod_project(ws: str) -> str:
    """Project để tiến trình con chạy `kiem san_sang` (chỉ GET /me, không cần job của Project): Project đầu của workspace, không có thì Project
    đang dùng. AC-412 (D-80): không còn lọc theo Project.envs — Project không khai PROD vẫn kiểm Jenkins PROD khi có URL."""
    w = workspaces.find(ws or "")
    for c in (w or {}).get("du_an") or []:
        if du_an.find(c):
            return c
    try:
        return str(du_an.current().get("ma") or "")
    except Exception:  # noqa: BLE001 — chưa có Project nào: tiến trình con không chạy được
        return ""


def ready_row(rc: int, out: str) -> dict:
    """Kết quả `kiem san_sang` → C-PROD-1. Hết giờ (124) là qua_gio, thiếu skill (127) là loi; dòng JSON cuối là của tiến trình con."""
    if rc == 124:
        return _row("loi", f"Jenkins PROD did not answer in {PROD_LIMIT} s.", "qua_gio")
    if rc == 127:
        return _row("loi", config.MISSING_SKILL.strip())
    for line in reversed((out or "").strip().splitlines()):
        try:
            d = json.loads(line)
        except ValueError:
            continue
        if isinstance(d, dict) and d.get("trang_thai"):
            return d
        break
    return _row("loi", "Jig could not check Jenkins PROD.")


def prod_ready(ws: str, fresh: bool = False) -> dict:
    """AC-373 (FR-235): phép kiểm C-PROD-1 của Jenkins PROD, đăng ký vào cau/prod_access. Một GET /me ở tiến trình con (token không qua đây).
    AC-412 (D-80): chưa có URL Jenkins PROD → khong_dung, không gọi gì; có URL thì kiểm dù Project không khai PROD.
    Đệm theo địa chỉ PROD: tốt 5 phút, lỗi 30 giây; fresh bỏ đệm."""
    if not prod_configured(ws):
        return _row("khong_dung", "Jenkins PROD: Not set. Add its address in Setup › General.")
    code = _prod_project(ws)
    if not code:
        return _row("khong_dung", "No project is open, so Jig cannot check Jenkins PROD.")
    key, now = to_chuc.cluster_url("jenkins", "prod"), time.time()
    with _prod_lock:
        hit = _prod.get(key)
        if hit and not fresh and hit[0] > now:
            return dict(hit[1])
    rc, out = runner.run("kiem", "san_sang", limit=PROD_LIMIT, project=code)
    row = ready_row(rc, out)
    with _prod_lock:
        _prod[key] = (time.time() + (PROD_TTL_OK if row.get("trang_thai") == "san_sang" else PROD_TTL_BAD), row)
    return dict(row)


def forget_prod() -> None:
    """Bỏ đệm C-PROD-1 (prod_access.forget("jenkins") gọi qua quen: lưu hay quên token PROD, Refresh của màn Jenkins).
    AC-603: bỏ luôn quyền submit đã đọc (submit_rights_forget); mục đã học 403 giữ (khoá theo id user, hết hạn sau LEARN_TTL).
    AC-605: bỏ cả quyền theo job đã đọc (Refresh màn Jenkins kiểm lại ở nền); mục job đã học 403 cũng giữ."""
    with _prod_lock:
        _prod.clear()
    submit_rights_forget()
    with _rights_lock:
        for k in [k for k in _rights if len(k) == 5 and k[2] == "job"]:
            del _rights[k]


# ── AC-603 (FR-235, FR-236, D-112, C-PROD-2): quyền submit của build PROD đệm ở cầu ──
# Lượt poll của Waiting (waiting_src.read) chỉ đọc đệm, không gọi Jenkins. Thiếu hay quá RIGHTS_STALE giây → một lượt nền `quyen-duyet`
# (single-flight theo địa chỉ PROD và id user Jenkins). Quá RIGHTS_TTL mà chưa kiểm lại được → null (Q-374-5). Cầu không giữ token (D-111):
# khoá là (địa chỉ PROD, id user, "duyet", url build, id input); id user lấy từ dòng C-PROD-1 (_prod) hay từ `toi` của lượt nền.
RIGHTS_TTL = 600
RIGHTS_STALE = 60
LEARN_TTL = 600
RIGHTS_LIMIT = 45  # giây cho một lệnh quyen-duyet ở nền
RIGHTS_MAX = 40  # cặp mỗi lệnh (jenkins_cfm.QUYEN_MAX)
NOT_YET = "Permission not checked yet."
DENIED = "Jenkins PROD refused this step for your account (403)."  # trùng câu của Waiting (man/cho/cau/board.py DENIED)
_now = time.time  # test thay đồng hồ
_rights: dict = {}  # (địa chỉ PROD, id user, "duyet", url, id input) -> (lúc đọc, {"submit", "ly_do"}); (địa chỉ PROD, "toi") -> (lúc, id user)
#                    AC-605: (địa chỉ PROD, id user, "job", Project, env) -> (lúc đọc, {"job": {repo: {quyen, ly_do}}, "duong"})
_hoc: dict = {}  # (địa chỉ PROD, id user, "duyet", url, id input) -> (lúc học, lý do 403); Refresh không xoá
#                 AC-605: (địa chỉ PROD, id user, "job", Project, env, repo, "build"|"replay") -> (lúc học, lý do 403)
_bay: dict = {}  # (địa chỉ PROD, id user) -> {(url, id input): Project} chờ lượt sau của luồng nền đang chạy (single-flight)
#                 AC-605: (địa chỉ PROD, id user, "job", Project, env) -> {} khi lượt nền `quyen <env>` đang chạy
_hoi: dict = {}  # (địa chỉ PROD, id user, url, id input) -> lúc xếp kiểm gần nhất: không xếp lại trong RIGHTS_STALE (AC-605: cả khoá job)
_rights_lock = threading.Lock()


def prod_user() -> str:
    """Id user Jenkins PROD của token đang dùng, không mạng: dòng C-PROD-1 gần nhất (hết hạn vẫn dùng), không có thì `toi` lượt nền gần nhất."""
    base = to_chuc.cluster_url("jenkins", "prod")
    with _prod_lock:
        hit = _prod.get(base)
    if hit and hit[1].get("id"):
        return str(hit[1]["id"])
    with _rights_lock:
        t = _rights.get((base, "toi"))
    return str(t[1]) if t else ""


def _right(submit, ly_do: str, luc: float) -> dict:
    return {"quyen": {"submit": submit}, "ly_do": {"submit": "" if submit is True else ly_do}, "quyen_luc": int(luc)}


def submit_overlays(project: str, builds: list) -> list:
    """Bản sao các build, build cụm prod có quyen/ly_do/quyen_luc từ đệm (mục đã học 403 đè). Build nonprod trả nguyên.
    Không gọi Jenkins: thiếu hay quá RIGHTS_STALE thì xếp một lượt nền cho cả lô."""
    base, user, now = to_chuc.cluster_url("jenkins", "prod"), prod_user(), _now()
    out, need = [], []
    with _rights_lock:
        for b in builds:
            if not isinstance(b, dict) or b.get("cum") != "prod":
                out.append(b)
                continue
            pair = (str(b.get("url") or ""), str(b.get("id") or ""))
            k = (base, user, "duyet", *pair)
            hoc, hit = _hoc.get(k), _rights.get(k)
            if hoc and now - hoc[0] < LEARN_TTL:
                out.append({**b, **_right(False, hoc[1], hoc[0])})
                continue
            if hit and now - hit[0] < RIGHTS_TTL:
                out.append({**b, **_right(hit[1].get("submit"), hit[1].get("ly_do") or "", hit[0])})
            else:
                out.append({**b, **_right(None, NOT_YET, 0)})
            if not hit or now - hit[0] >= RIGHTS_STALE:
                need.append(pair)
    if need:
        _queue_submit(project or next((str(b.get("du_an") or "") for b in builds if isinstance(b, dict)), ""), need)
    return out


def submit_overlay(b: dict, project: str = "") -> dict:
    """§2.2 plan AC-374: một build (Waiting gọi ở board.view). Như submit_overlays."""
    return submit_overlays(project, [b])[0]


def _queue_submit(project: str, pairs: list) -> None:
    """Xếp kiểm nền `quyen-duyet` cho các cặp (url, id input). Một luồng mỗi (địa chỉ PROD, id user): đang chạy thì cặp mới chờ lượt sau
    của chính luồng đó. Cặp đã xếp trong RIGHTS_STALE giây không xếp lại (lượt nền lỗi không thành vòng gọi mỗi lượt poll)."""
    base, user, now = to_chuc.cluster_url("jenkins", "prod"), prod_user(), _now()
    if not base:
        return
    with _rights_lock:
        for k in [k for k, t in _hoi.items() if now - t >= RIGHTS_STALE]:
            del _hoi[k]
        pairs = [p for p in dict.fromkeys(pairs) if (base, user, *p) not in _hoi]
        for p in pairs:
            _hoi[(base, user, *p)] = now
        if not pairs:
            return
        key = (base, user)
        if key in _bay:
            _bay[key].update({p: project for p in pairs})
            return
        _bay[key] = {}
    # Ngữ cảnh rỗng: không mang tác vụ của yêu cầu poll (Cancel không giết, không vào chỉ báo tác vụ); Project nêu đích danh cho tiến trình con
    threading.Thread(target=contextvars.Context().run, args=(_submit_loop, key, project, pairs), daemon=True, name="jig-quyen-duyet").start()


def _submit_loop(key: tuple, project: str, pairs: list) -> None:
    """Luồng nền của một (địa chỉ PROD, id user): đọc lô, rồi lấy cặp đã chờ trong lúc chạy; hết cặp thì rời _bay trong cùng khoá."""
    done = False
    try:
        while True:
            for i in range(0, len(pairs), RIGHTS_MAX):
                _submit_read(key[0], project, pairs[i:i + RIGHTS_MAX])
            with _rights_lock:
                rest = _bay.get(key) or {}
                if not rest:
                    _bay.pop(key, None)
                    done = True
                    return
                project = next(iter(rest.values()))
                pairs = [p for p, c in rest.items() if c == project]
                _bay[key] = {p: c for p, c in rest.items() if c != project}
    finally:
        if not done:
            with _rights_lock:
                _bay.pop(key, None)


def _submit_read(base: str, project: str, pairs: list) -> None:
    """Một lệnh `quyen-duyet` ở tiến trình con; ghi đệm theo `toi` con trả. Lỗi hay chưa san_sang: không ghi gì (mục cũ hết hạn tự nhiên)."""
    try:
        rc, out = runner.run("quyen-duyet", *[f"{u}#{i}" for u, i in pairs], limit=RIGHTS_LIMIT, project=project)
    except Exception:  # noqa: BLE001 — luồng nền không được chết vì một lượt hỏng
        return
    d = None
    for line in reversed((out or "").strip().splitlines()):
        try:
            d = json.loads(line)
        except ValueError:
            continue
        break
    if rc != 0 or not isinstance(d, dict) or not d.get("toi") or not isinstance(d.get("duyet"), dict):
        return
    toi, now = str(d["toi"]), _now()
    with _rights_lock:
        _rights[(base, "toi")] = (now, toi)
        for k in [k for k, v in _rights.items() if now - v[0] >= RIGHTS_TTL]:
            del _rights[k]
        for uid, v in d["duyet"].items():
            u, _, i = str(uid).rpartition("#")
            if isinstance(v, dict):
                s = v.get("submit")
                _rights[(base, toi, "duyet", u, i)] = (now, {"submit": s if isinstance(s, bool) else None, "ly_do": str(v.get("ly_do") or "")[:400]})


def learn_denied(url: str, id_input: str, ly_do: str = DENIED) -> None:
    """Jenkins PROD trả 403 khi gửi bước này: giữ LEARN_TTL giây, đè mọi kết quả đọc. Refresh (submit_rights_forget, forget_prod) không xoá."""
    base, user, now = to_chuc.cluster_url("jenkins", "prod"), prod_user(), _now()
    with _rights_lock:
        for k in [k for k, v in _hoc.items() if now - v[0] >= LEARN_TTL]:
            del _hoc[k]
        _hoc[(base, user, "duyet", str(url), str(id_input))] = (now, ly_do)


def submit_rights_forget() -> None:
    """Refresh của Waiting: bỏ quyền submit đã đọc (lượt overlay sau xếp kiểm nền ngay). Không bỏ mục đã học 403, không dừng luồng đang chạy."""
    with _rights_lock:
        for k in [k for k in _rights if len(k) == 5 and k[2] == "duyet"]:
            del _rights[k]
        _hoi.clear()


# ── AC-605 (FR-235, D-112, Q-374-3, C-PROD-2): quyền Build, Replay theo job ở màn Jenkins, cùng luật đệm với quyền submit ──
# /jenkins/quyen?env=PROD trả đệm ngay (không chờ Jenkins); thiếu hay quá RIGHTS_STALE → một lượt nền `quyen <env>` mỗi (địa chỉ, user, Project, env);
# quá RIGHTS_TTL → coi như chưa đọc (null, Q-374-5). Jenkins PROD trả 403 khi trigger, replay → học LEARN_TTL giây, Refresh không xoá.
JOB_ACTS = ("build", "replay")
JOB_DENIED = {"build": "Jenkins PROD refused to build this job for your account (403).",
              "replay": "Jenkins PROD refused to replay this job for your account (403)."}


def _job_key(env: str, project: str) -> tuple:
    return (to_chuc.cluster_url("jenkins", "prod"), prod_user(), "job", str(project or du_an.code()), str(env))


def _job_clean(job) -> dict:
    """Khuôn `job` của lệnh con → {repo: {"quyen": {build, replay}, "ly_do": {…}}}; giá trị lạ là null."""
    out = {}
    for repo, v in (job or {}).items() if isinstance(job, dict) else ():
        if not isinstance(v, dict):
            continue
        q, ly = v.get("quyen") if isinstance(v.get("quyen"), dict) else {}, v.get("ly_do") if isinstance(v.get("ly_do"), dict) else {}
        qq = {a: q.get(a) if isinstance(q.get(a), bool) else None for a in JOB_ACTS}
        out[str(repo)] = {"quyen": qq, "ly_do": {a: "" if qq[a] is True else str(ly.get(a) or ("" if qq[a] is False else NOT_YET))[:400] for a in JOB_ACTS}}
    return out


def job_rights(ws: str, env: str, fresh: bool = False, project: str = "") -> dict:
    """Quyền theo job của env cụm prod cho nút của màn Jenkins: {"job": {repo: {quyen, ly_do}}, "duong", "quyen_luc", "kiem_quyen"}.
    Chỉ đọc đệm (không gọi Jenkins ở luồng yêu cầu); repo chưa đọc thì không có trong `job` (trang coi là null, «Permission not checked»).
    Mục đã học 403 luôn đè thành false. fresh (Refresh): bỏ mục đọc của khoá này rồi kiểm nền ngay. kiem_quyen: lượt nền đang chạy (trang hỏi lại)."""
    k, now = _job_key(env, project), _now()
    with _rights_lock:
        if fresh:
            _rights.pop(k, None)
            _hoi.pop(k, None)
        hit = _rights.get(k)
        if hit and now - hit[0] >= RIGHTS_TTL:
            hit = None
        job = _job_clean(hit[1].get("job")) if hit else {}
        for hk, hv in _hoc.items():
            if len(hk) == 7 and hk[:5] == k and now - hv[0] < LEARN_TTL:
                m = job.setdefault(hk[5], {"quyen": {a: None for a in JOB_ACTS}, "ly_do": {a: NOT_YET for a in JOB_ACTS}})
                m["quyen"][hk[6]], m["ly_do"][hk[6]] = False, hv[1]
    if (not hit or now - hit[0] >= RIGHTS_STALE) and k[0] and k[3]:
        _queue_job(k)
    with _rights_lock:
        kiem = k in _bay
    return {"job": job, "duong": str(hit[1].get("duong") or "") if hit else "", "quyen_luc": int(hit[0]) if hit else 0, "kiem_quyen": kiem}


def _queue_job(k: tuple) -> None:
    """Một lượt nền `quyen <env>` cho khoá job: đang chạy, hay đã xếp trong RIGHTS_STALE giây (kể cả khi lượt đó lỗi), thì thôi."""
    now = _now()
    with _rights_lock:
        if k in _bay or (k in _hoi and now - _hoi[k] < RIGHTS_STALE):
            return
        _hoi[k], _bay[k] = now, {}
    # Ngữ cảnh rỗng như _queue_submit: không mang tác vụ của yêu cầu (Cancel không giết, không vào chỉ báo); Project nêu đích danh
    threading.Thread(target=contextvars.Context().run, args=(_job_read, k), daemon=True, name="jig-quyen-job").start()


def _job_read(k: tuple) -> None:
    """Lệnh `quyen <env>` ở tiến trình con; ghi đệm theo `toi` con trả. Lỗi hay chưa san_sang: không ghi (mục cũ hết hạn tự nhiên)."""
    base, _, _, project, env = k
    try:
        rc, out = runner.run("quyen", env, limit=RIGHTS_LIMIT, project=project)
        d = None
        for line in reversed((out or "").strip().splitlines()):
            try:
                d = json.loads(line)
            except ValueError:
                continue
            break
        if rc == 0 and isinstance(d, dict) and d.get("toi") and isinstance(d.get("job"), dict):
            toi, now = str(d["toi"]), _now()
            with _rights_lock:
                _rights[(base, "toi")] = (now, toi)
                _rights[(base, toi, "job", project, env)] = (now, {"job": _job_clean(d["job"]), "duong": str(d.get("duong") or "")})
    except Exception:  # noqa: BLE001 — luồng nền không được chết vì một lượt hỏng
        pass
    finally:
        with _rights_lock:
            _bay.pop(k, None)


def learn_job_denied(env: str, repo: str, act: str, project: str = "") -> None:
    """Jenkins PROD trả 403 khi trigger (act build) hay replay job này: giữ LEARN_TTL giây, đè kết quả đọc; Refresh, forget_prod không xoá."""
    if act not in JOB_ACTS:
        return
    k, now = _job_key(env, project), _now()
    with _rights_lock:
        for x in [x for x, v in _hoc.items() if now - v[0] >= LEARN_TTL]:
            del _hoc[x]
        _hoc[(*k, str(repo), act)] = (now, JOB_DENIED[act])


def check_gate(b: dict, new: bool = False) -> dict:
    """Gate của env đang chờ với đúng tag của build đó. Chưa qua thì không cho Approve."""
    ref = b["rc_tag"] if b["env"] not in ("PT",) else b["image_tag"]
    if not ref:
        return {"ok": False, "ly_do": "This build has no tag to check."}

    def fetch():
        rc, log = runner.run("gate", b["env"], f"{du_an.gitlab(b['repo']) or b['repo']}:{ref}", limit=90)
        return gate_result(rc, log, ref)
    return runner.memo(f"gate:{b['url']}:{ref}", 60, fetch, new)


def gate_result(rc: int, log: str, ref: str) -> dict:
    """"Gate not passed" chỉ khi gate đã chạy và trượt. Gate không chạy được thì nói vì sao, và không đệm (FR-36)."""
    if rc == 0 and len(GATE_LINE.findall(log)) == 1:
        return {"ok": True, "ly_do": ""}
    m = GATE_FAIL.search(log)
    if m:
        return {"ok": False, "ly_do": f"Gate not passed: {m.group(1)} #{m.group(2)} is {m.group(3)}."}
    if "KHÔNG tồn tại trên GitLab" in log:
        return {"ok": False, "ly_do": f"Gate not passed: {ref} does not exist on GitLab."}
    if re.search(r"không thấy job|không thấy / trùng tên", log):
        bridge = "Gate could not run: Jig did not find this repo's job or GitLab link in the current project. Update the project in Setup."
    elif re.search(r"^❌ .*\|\s*\w+: FAIL", log, re.M):
        return {"ok": False, "ly_do": "Gate not passed. Open the build in Jenkins for details."}
    else:
        bridge = "Gate could not run. " + runner.classify(rc, log)["loi"]
    return {"ok": False, "ly_do": bridge, "loi": bridge}


def pending(new: bool = False) -> dict:
    """Build chờ duyệt kèm kết quả gate. `duoc` chỉ đúng với env cao hơn SIT, một input, không có ô tham số."""
    def fetch():
        rc, out = runner.run("cho-duyet", limit=120, **recheck(new))
        try:
            items = json.loads(out.strip().splitlines()[-1]) if rc == 0 else None
        except (IndexError, ValueError):
            items = None
        if not isinstance(items, list):
            return {"build": [], **runner.classify(rc, out)}
        found = []
        for b in items:
            connect = du_an.of_build(b["url"])
            if connect:
                b["env"], b["repo"] = connect
                b["duoc"] = b["env"] in AUTO_APPROVE and b["so_input"] == 1 and not b["co_tham_so"]
                b["gate"] = check_gate(b, new) if b["duoc"] else {"ok": False, "ly_do": ""}
                found.append(b)
        return {"build": found, "luc": time.strftime("%H:%M:%S")}
    return runner.memo("cho-duyet", 20, fetch, new)
