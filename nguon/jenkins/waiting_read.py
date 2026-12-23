#!/usr/bin/env python3
"""nguon/jenkins/waiting_read.py — lệnh đọc của màn Waiting (FR-174 đến FR-178), chạy trong tiến trình con như jenkins_cfm.py (token chỉ ở đây).
Project theo JIG_DU_AN (du_an.py đọc biến này). Chỉ đọc, không ghi gì. Cầu gọi qua nguon/jenkins/waiting_src.py.

    python3 nguon/jenkins/waiting_read.py doc [all|jenkins|gitlab]   build chờ duyệt ở mọi env có Approval của Project, cả cụm PROD (FR-172, FR-175),
                                                                    kèm stage (wfapi), lúc dừng ở Approval, người chạy; MR cần tôi duyệt và MR tôi đã duyệt
    python3 nguon/jenkins/waiting_read.py xu-ly <url build>…          build đã rời hàng chờ: ai duyệt hay từ chối (FR-177)

In một dòng JSON ở cuối. Mỗi nguồn (Jenkins, GitLab) và mỗi cụm lỗi riêng: lỗi ghi «JIG_LOI <kiểu> <mã>» trong `loi` để cầu phân loại.
Cụm Jenkins PROD không đọc được (thiếu hay sai dạng token, 401, 403, mạng) ghi `cum_loi.prod` theo khuôn C-PROD-1 (FR-231), không vào `loi.jenkins`;
PROD chưa đặt địa chỉ vẫn vào `chua_dat` (FR-172).
Quyền submit của build PROD không đọc ở đây: gắn ở cầu từ đệm (D-112, AC-603: nguon/jenkins/client.submit_overlays, kiểm nền bằng `quyen-duyet`).
AC-506 (FR-273): `doc all` đọc Jenkins ∥ GitLab; Jenkins đọc hai cụm song song, trong một cụm /me ∥ danh sách build đang chạy rồi WAIT_PAR build
cùng lúc (inputs → api/json → stage nối tiếp trong mỗi build). Kết quả như bản tuần tự: build ghép theo cụm (nonprod trước) rồi URL; lỗi một build
giữ tiền tố tới build lỗi đầu; tạm ngừng 401/403 (set_pause) ghi lại theo luồng rồi phát theo thứ tự, build sau chỗ cắt không gửi.
"""
import copy
import json
import os
import re
import sys
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = Path(os.environ.get("CAU_JENKINS_PY") or HERE.parent.parent / "jenkins_cfm.py").resolve().parent
sys.path[:] = [str(ROOT)] + [p for p in sys.path if p and Path(p).resolve() != HERE]

import jenkins_cfm as K  # noqa: E402  dựng skill Jenkins, du_an của JIG_DU_AN, hai cụm (FR-122, FR-172)
import to_chuc  # noqa: E402

J, P = K.J, K.P
STAGE = {"SUCCESS": "done", "UNSTABLE": "done", "IN_PROGRESS": "run", "PAUSED_PENDING_INPUT": "wait", "FAILED": "fail", "ABORTED": "rej",
         "NOT_EXECUTED": "todo", "SKIPPED": "skip", "NOT_BUILT": "skip"}  # trạng thái stage của wfapi → bước của stepper (JIG.stepper)
MR_KEEP = ("pid", "iid", "repo", "tieu_de", "url", "sha", "nguon", "dich", "tac_gia", "luc", "nhap", "xung_dot", "pipeline", "nguoi_duyet", "can",
           "da_duyet", "duoc", "gop", "quyen_gop")
URL_MAX = 40
DEAD = "JIG_LOI het_han 401"  # nguồn thoát (need() của skill thiếu token): runner.classify «token is missing, expired or rejected»
ODD = "JIG_LOI loi 0"  # ngoại lệ lạ: runner.classify «returned an unexpected error»


def approval_envs() -> list:
    """Env có bước Approval (Q-M14: chỉ DEV, SIT không có), theo thứ tự của màn Jenkins. AC-412 (D-80): env thấp của Project + PROD khi có URL
    Jenkins PROD (K.envs); không dựa P.AUTO_APPROVE. Không URL → không PROD: không chua_dat PROD, không gọi Jenkins PROD."""
    return [e for e in K.envs() if e not in P.NOT_APPROVABLE]


def owner_of(url: str, base: str, envs: list) -> tuple | None:
    """(env, repo) khi URL là build của Project dưới địa chỉ của cụm đó (du_an.of_build chỉ biết địa chỉ nonprod)."""
    if not base:
        return None
    return next(((e, r) for r in P.SERVICES for e in envs if re.fullmatch(re.escape(P.url_job(base, e, r)) + r"\d+/?", url)), None)


def stages(jk, b: str) -> tuple:
    """Stage thật của build (M-J1) và lúc build dừng ở Approval (FR-176): đầu stage đang chờ input cộng phần đã chạy trước khi dừng."""
    try:
        w = jk.get(b.rstrip("/") + "/wfapi/describe") or {}
    except (J.HttpError, OSError):
        return [], 0
    out, since = [], 0
    for x in (w.get("stages") or [])[:40]:
        if not isinstance(x, dict):
            continue
        tt = str(x.get("status") or "")
        out.append({"ten": str(x.get("name") or "")[:80], "tt": STAGE.get(tt, "todo")})
        if tt == "PAUSED_PENDING_INPUT" and not since:
            start = int(x.get("startTimeMillis") or 0)
            since = start + max(0, int(x.get("durationMillis") or 0) - int(x.get("pauseDurationMillis") or 0)) if start else 0
    return out, since


WAIT_PAR = 6  # AC-506 (D-126 «mỗi cụm»): số build của một cụm đọc cùng lúc


class _Bo(BaseException):
    """Build nằm sau chỗ cắt: không gửi GET nào nữa (BaseException để J.inputs, stages không nuốt)."""


class _Cat:
    """Chỉ số build hỏng nhỏ nhất của một cụm (dưới khoá): lỗi ném ra hay tạm ngừng 401/403 đã ghi lại."""

    def __init__(self, n: int):
        self.v, self._k = n, threading.Lock()

    def dat(self, i: int) -> None:
        with self._k:
            self.v = min(self.v, i)

    def qua(self, i: int) -> bool:
        return i > self.v


class _Tay:
    """Client của build thứ i trong pool. Trước mỗi GET: build sau chỗ cắt thì bỏ. Sau mỗi GET: luồng vừa ghi tạm ngừng 401/403 thì đặt chỗ cắt,
    vì J.inputs của skill và stages() nuốt HttpError (E-JW1): bản tuần tự dừng nhờ tệp tạm ngừng chặn các GET sau, không nhờ ngoại lệ.
    AC-731: Refresh (JIG_KIEM_LAI, held=False) không đặt chỗ cắt theo tạm ngừng: bản tuần tự khi đó vẫn gửi build sau (Guarded không chặn)."""

    def __init__(self, jk, cat: _Cat, i: int, held: bool = True):
        self._jk, self._cat, self._i, self._held = jk, cat, i, held

    def get(self, *a, **k):
        if self._cat.qua(self._i):
            raise _Bo()
        try:
            return self._jk.get(*a, **k)
        finally:
            if self._held and _held(getattr(K._PAUSE_REC, "log", None)):
                self._cat.dat(self._i)

    def __getattr__(self, name):
        return getattr(self._jk, name)


def _held(log) -> bool:
    return any(code for _, code in log or [])


def one_build(jk, b: str, k: tuple, mine: set, which: str) -> dict | None:
    """Một build đang chạy của cụm: None khi không chờ input. Lời gọi nối tiếp như bản tuần tự: inputs → api/json → wfapi."""
    i = J.inputs(jk, b)
    if not i:
        return None
    info = jk.get(b + "api/json", "number,timestamp,actions[parameters[name,value],causes[userId,userName]]") or {}
    st, since = stages(jk, b)
    who = K.started_by(info)
    rc, img = J.param(info, "RC_TAG") or "", J.param(info, "IMAGE_TAG") or ""
    return {"url": b, "id": i[0].get("id") or "", "env": k[0], "repo": k[1], "so": info.get("number"), "ai": who["ai"], "ai_id": who["ai_id"],
            "cua_toi": bool(who["ai"] in mine or who["ai_id"] in mine), "luc": info.get("timestamp") or 0, "cho_tu": since or info.get("timestamp") or 0,
            "rc_tag": rc, "image_tag": img, "tag": rc or img, "stage": st, "so_input": len(i), "co_tham_so": bool(i[0].get("inputs")),
            "hoi": str(i[0].get("message") or "")[:200], "cum": which,
            "duoc": len(i) == 1 and not i[0].get("inputs")}


def read_cum(which: str, cum_envs: list, jk) -> tuple:
    """(build, lỗi, log tạm ngừng) của một cụm, như vòng tuần tự cũ: /me rồi danh sách đang chạy (song song; lỗi /me nêu trước),
    rồi mọi build của Project theo thứ tự URL trong pool WAIT_PAR. Build trước chỗ cắt giữ, build ở chỗ cắt giữ theo kết quả của nó,
    build sau bỏ; log chỉ gồm phần tới chỗ cắt (luồng sau đó đọc được 200 không xoá tạm ngừng).
    AC-731: Refresh (JIG_KIEM_LAI) chỉ cắt ở ngoại lệ ném ra; 401/403 bị nuốt ở build k không bỏ build k+1…, log đủ mọi build nên 200 sau xoá tạm ngừng."""
    held = not os.environ.get("JIG_KIEM_LAI")  # cùng điều kiện Guarded dùng để chặn theo tệp tạm ngừng (jenkins_cfm.Guarded)
    log, builds = [], []
    with ThreadPoolExecutor(2) as tp:
        got = [tp.submit(K.recorded, jk.get, jk.url.rstrip("/") + "/me/api/json", "id,fullName"), tp.submit(K.recorded, J.running, jk)]
        got = [f.result() for f in got]
    for _, e, lg in got:
        log += lg
        if e is not None:
            return builds, e, log
    me = got[0][0] or {}
    mine = {x for x in (me.get("id"), me.get("fullName")) if x}
    base = to_chuc.cluster_url("jenkins", which) or jk.url
    todo = [(b, k) for b in sorted(got[1][0]) for k in [owner_of(b, base, cum_envs)] if k]
    cat = _Cat(len(todo))

    def task(n: int):
        v, e, lg = K.recorded(one_build, _Tay(jk, cat, n, held), todo[n][0], todo[n][1], mine, which)
        if e is not None and not isinstance(e, _Bo):
            cat.dat(n)
        return v, e, lg
    with ThreadPoolExecutor(WAIT_PAR) as tp:
        res = list(tp.map(task, range(len(todo))))
    for v, e, lg in res:
        if isinstance(e, _Bo):
            break
        log += lg
        if e is not None:
            return builds, e, log
        if v:
            builds.append(v)
        if held and _held(lg):  # bản tuần tự: tệp tạm ngừng chặn mọi GET sau, inputs nuốt lỗi → build sau không vào, không có lỗi
            break
    return builds, None, log


def read_jenkins(out: dict) -> None:
    envs = approval_envs()
    by = {}
    for e in envs:
        by.setdefault(to_chuc.cluster(e), []).append(e)
    todo = []  # (cụm, client, lỗi lúc dựng client): token PROD và client kiểm ở luồng chính, trước pool
    for which, cum_envs in sorted(by.items()):
        if not K.live(which):  # FR-172: cụm PROD chưa có địa chỉ: Not set, không đọc bằng địa chỉ nonprod
            out["chua_dat"] += cum_envs
            continue
        if which == "prod" and K.token_state(which):  # FR-231: thiếu hay sai dạng token PROD chỉ hỏng cụm PROD, không gọi Jenkins PROD
            out["cum_loi"]["prod"] = K.prod_state(K.token_state(which))
            continue
        jk, e, _ = K.recorded(K.jenkins_of, which)
        todo.append((which, jk, e))

    def cum(t):
        which, jk, e = t
        if e is not None:
            return [], e, []
        try:
            return read_cum(which, by[which], jk)
        except BaseException as x:  # noqa: BLE001 — E-JW5: một cụm hỏng lạ không làm chết cụm kia
            return [], x, []
    with ThreadPoolExecutor(2) as tp:
        got = list(tp.map(cum, todo))
    la = None
    for (which, _, _), (builds, e, log) in zip(todo, got):  # E-JW3: ghép theo thứ tự cụm đã sắp (nonprod trước) rồi URL
        K.replay(log)
        out["build"] += builds
        if e is None:
            continue
        if isinstance(e, (J.HttpError, OSError, K.WrongCluster)):
            if which == "prod":  # FR-231: lỗi cụm PROD đi khoá riêng (C-PROD-1), loi.jenkins chỉ còn lỗi nonprod
                out["cum_loi"]["prod"] = K.prod_state(e)
            else:
                out["loi"].setdefault("jenkins", K.error_kind(e))
        elif isinstance(e, SystemExit):  # FR-231: need() của skill thoát ở một cụm thì cụm kia vẫn đọc
            if which == "prod":
                out["cum_loi"]["prod"] = K.prod_state(K.token_state(which) or "thieu_token")
            else:
                out["loi"].setdefault("jenkins", DEAD)
        elif la is None:
            la = e
    if la is not None:
        raise la  # E-JW5: lỗi lạ đi tới run_part sau khi cụm kia đã ghép


def read_gitlab(out: dict) -> None:
    try:
        d = K.mr_read()
    except (J.HttpError, OSError) as e:
        out["loi"]["gitlab"] = K.error_kind(e)
        return
    except SystemExit:  # FR-231: J.GitLab() gọi need("GITLAB_PAT"): thiếu PAT thì skill thoát, chỉ hỏng nguồn GitLab
        out["loi"]["gitlab"] = DEAD
        return
    for m in d["mr"]:
        if m.get("nhap") or m.get("loi"):
            continue
        row = {x: m.get(x) for x in MR_KEEP}
        if m.get("da_duyet"):
            out["mr_da"].append(row)  # tôi đã duyệt: trang chỉ giữ MR vừa duyệt trong phiên để Merge ngay (FR-178)
        elif m.get("duoc") is True:
            out["mr"].append(row)
    unresolved(out["mr"] + out["mr_da"])
    out["nhom"] = d.get("nhom") or ""
    if d.get("loi_repo"):
        out["mot_phan"]["gitlab"] = sorted(d["loi_repo"])


def unresolved(rows: list) -> None:
    """Số thread chưa giải quyết (prototype «N threads», lý do khoá Merge «N unresolved threads»): chỉ đọc cho MR GitLab báo
    discussions_not_resolved, mỗi MR một lời gọi. Đọc lỗi thì threads None (trang ghi «unresolved threads», L2)."""
    gl = None
    for row in rows:
        if row.get("gop") != "discussions_not_resolved":
            continue
        try:
            gl = gl or J.GitLab()
            ds = gl.get(f"projects/{int(row['pid'])}/merge_requests/{int(row['iid'])}/discussions?per_page=100") or []
            row["threads"] = sum(1 for x in ds if any((n or {}).get("resolvable") and not (n or {}).get("resolved") for n in (x or {}).get("notes") or []))
        except (J.HttpError, OSError, ValueError, TypeError, AttributeError):
            row["threads"] = None


def run_part(src: str, fn, out: dict) -> None:
    """FR-231 (AC-360): một nguồn chết (SystemExit, ngoại lệ lạ) chỉ ghi lỗi của nguồn đó, nguồn kia vẫn đọc và JSON vẫn in.
    Không bắt KeyboardInterrupt. Build sắp theo lúc chờ cả khi read_jenkins dừng giữa chừng."""
    try:
        fn(out)
    except SystemExit:
        out["loi"].setdefault(src, DEAD)
    except Exception:  # noqa: BLE001  lỗi lạ của một nguồn không được kéo nguồn kia
        out["loi"].setdefault(src, ODD)
    if src == "jenkins":
        out["build"].sort(key=lambda x: x.get("cho_tu") or 0)


def load_tokens() -> None:
    """AC-743 (P2): J.tokens() của skill gán _TOKENS={} trước khi đọc xong devops.env, nên luồng song song có thể thấy dict rỗng
    (need() thoát, nguồn đó báo DEAD dù có token). Nạp một lần ở luồng chính trước pool; không sửa skill (D-131).
    Lỗi đọc tệp không chặn ở đây: nguồn nào cần token sẽ tự báo lỗi của nó trong run_part.
    Vòng 2: chỉ gọi khi devops.env đã có — tokens() tạo tệp mẫu nếu chưa có (token từ biến/Keychain), làm Jenkins PROD thành «đã cấu hình»."""
    fn = getattr(J, "tokens", None)
    env_file = getattr(J, "ENV_FILE", None)
    if callable(fn) and env_file and os.path.exists(env_file):
        try:
            fn()
        except Exception:  # noqa: BLE001
            pass


def read(which: str) -> dict:
    out = {"du_an": P.code(), "ten": P.current()["ten"], "envs": approval_envs(), "build": [], "mr": [], "mr_da": [], "nhom": "", "loi": {}, "mot_phan": {},
           "chua_dat": [], "cum_loi": {}, "nguon": ["jenkins", "gitlab"] if which == "all" else [which]}
    parts = [(src, fn) for src, fn in (("jenkins", read_jenkins), ("gitlab", read_gitlab)) if which in ("all", src)]
    if len(parts) == 1:
        run_part(*parts[0], out)
        return out
    load_tokens()  # AC-743: nạp devops.env ở luồng chính, trước pool Jenkins ∥ GitLab
    goc = copy.deepcopy(out)  # AC-506: Jenkins ∥ GitLab, mỗi bên ghi bản riêng rồi ghép theo thứ tự cũ (Jenkins trước)
    rieng = [copy.deepcopy(out) for _ in parts]
    with ThreadPoolExecutor(len(parts)) as tp:
        list(tp.map(lambda x: run_part(x[0][0], x[0][1], x[1]), zip(parts, rieng)))
    for o in rieng:
        for k, v in o.items():
            if isinstance(v, list):
                out[k] += v[len(goc[k]):]
            elif isinstance(v, dict):
                out[k].update({kk: vv for kk, vv in v.items() if kk not in goc[k] or goc[k][kk] != vv})
            elif v != goc[k]:
                out[k] = v
    return out


def handled_one(u: str) -> dict:
    """Build đã rời hàng chờ: approved khi có ApproverAction hay build chạy tiếp; rejected khi bị huỷ ở input. ai rỗng khi Jenkins không ghi tên."""
    envs = K.envs()  # AC-412: build PROD nhận được khi có URL Jenkins PROD, dù Project không khai PROD
    k = owner_of(u, to_chuc.cluster_url("jenkins", "nonprod"), envs) or owner_of(u, to_chuc.cluster_url("jenkins", "prod"), envs)
    if not k:
        return {"kq": "", "ai": ""}
    jk = K.jenkins_of(to_chuc.cluster(k[0]))
    if J.inputs(jk, u):
        return {"kq": "", "ai": ""}  # vẫn đang chờ
    d = jk.get(u.rstrip("/") + "/api/json", "building,result,actions[_class,userId,userName,causes[_class,userId,userName,shortDescription]]") or {}
    for a in d.get("actions") or []:
        a = a or {}
        if str(a.get("_class") or "").endswith("ApproverAction"):
            return {"kq": "approved", "ai": str(a.get("userName") or a.get("userId") or "")[:80]}
        for c in a.get("causes") or []:
            cls = str((c or {}).get("_class") or "")
            if "Rejection" in cls or "UserInterruption" in cls:
                name = c.get("userName") or c.get("userId") or ""
                if not name:
                    m = re.search(r"(?:Rejected|Aborted) by (.+)$", str(c.get("shortDescription") or ""))
                    name = m.group(1) if m else ""
                return {"kq": "rejected", "ai": str(name)[:80]}
    return {"kq": "rejected" if d.get("result") in ("ABORTED", "NOT_BUILT") else "approved", "ai": ""}


def handled(urls: list) -> dict:
    res = {}
    for u in urls[:URL_MAX]:
        try:
            res[u] = handled_one(u)
        except (SystemExit, Exception):  # noqa: BLE001  FR-231: thiếu token PROD (need() thoát) hay lỗi lạ chỉ làm build đó chưa rõ, xu-ly không chết
            res[u] = {"kq": "", "ai": ""}
    return res


def main() -> None:
    cmd = sys.argv[1:2]
    if cmd == ["doc"]:
        K.PAUSE = True  # Waiting đọc nền: cụm vừa từ chối token thì tạm ngừng như màn Jenkins
        which = (sys.argv[2:3] or ["all"])[0]
        if which not in ("all", "jenkins", "gitlab"):
            sys.exit("JIG_LOI tu_choi 400")
        print(json.dumps(read(which)))
        return
    if cmd == ["xu-ly"]:
        print(json.dumps({"xu_ly": handled(sys.argv[2:])}))
        return
    sys.exit("JIG_LOI tu_choi 400")


if __name__ == "__main__":
    try:
        main()
    except K.WrongCluster as e:
        print(K.error_kind(e), file=sys.stderr)
        sys.exit(1)
