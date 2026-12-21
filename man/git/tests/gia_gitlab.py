"""Đồ giả dùng chung cho test của màn GitLab (man/git/tests/*.py). Không mạng, không Keychain thật, HOME và DEVOPS_TOOL_HOME là thư mục tạm.

- moi_truong(ten): dựng thư mục tạm (tự xoá khi thoát), đặt biến môi trường, Project «pay» (nhóm GitLab g/pay, repo svc, web không link GitLab).
- KY_GIA: skill jenkins giả cho tiến trình con (gl_cmd.py, jenkins_cfm.py): GitLab.get trả theo bảng GL_GIA (khoá là đường, bỏ updated_after),
  GL_TRE (giây) làm mỗi lời gọi đọc chậm như mạng thật; http() ghi mọi lời gọi ghi vào tệp HTTP_LOG và trả theo bảng HTTP_GIA (đường → mã);
  POST …/api/graphql (AC-346) trả từ chính bảng GL_GIA, ghi {"gql": biến} vào HTTP_LOG, GL_GQL=0 thì trả 404, quá GL_GQL_MAX project một lời gọi thì trả lỗi complexity.
  AC-695: headPipeline.id dạng gid:// (REST là số).
  AC-505: GL_GQL_BO="iid,iid" thì GraphQL bỏ các MR đó khỏi nodes; lời gọi đọc và GraphQL ghi thêm t0 (lúc bắt đầu, time.time()); chay_gl bỏ t0, t1, loi_goi giữ.
- chay_gl(T, *lệnh, gl=…, http=…): chạy nguon/gitlab/gl_cmd.py thật với skill giả → (mã, stdout, stderr, các lời gọi ghi).
- kiem(ma, ten, ok, them): in một dòng ok/HONG; sai() trả số dòng hỏng.
"""
from __future__ import annotations

import atexit
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parents[3]
GL_PY = G / "nguon/gitlab/gl_cmd.py"
_sai = [0]


def kiem(ma: str, ten: str, ok: bool, them=None) -> None:
    print(("ok   " if ok else "HONG ") + ma + " " + ten + ("" if ok else " " + json.dumps(them, ensure_ascii=False, default=str)[:900]))
    _sai[0] += not ok


def sai() -> int:
    return _sai[0]


KY_GIA = r'''
import json, os, time, urllib.parse
class HttpError(Exception):
    def __init__(self, code, url="", body=""):
        super().__init__(f"HTTP {code} {url}"); self.code, self.url, self.body = code, url, body
def findjobs(*a): return []
def glproj(gl, repo): return [repo]
def enc(s): return urllib.parse.quote(s, safe="")
def cfg_url(key): return (os.environ.get(key) or "https://gitlab.gia.invalid").rstrip("/")
def need(k): return "khong-that"
def main(): print("OK")
GL = json.loads(os.environ.get("GL_GIA", "{}"))
HTTP = json.loads(os.environ.get("HTTP_GIA", "{}"))
def _log(x):
    p = os.environ.get("HTTP_LOG")
    if p:
        with open(p, "a") as f: f.write(json.dumps(x) + "\n")
class GitLab:
    def __init__(self): self._tok = "khong-that"
    def get(self, path):
        k = path.split("&updated_after=")[0]
        _log({"get": k, "t0": time.time()})  # AC-505: t0 lúc bắt đầu (chay_gl bỏ; loi_goi giữ)
        time.sleep(float(os.environ.get("GL_TRE") or 0))  # AC-347: mỗi lời gọi GitLab giả chậm GL_TRE giây, để đo đọc song song
        code, body = GL.get(k, [404, None])
        if code != 200: raise HttpError(code, path, "")
        return body
def _gql(data):
    """GraphQL giả (AC-346): trả pipeline, người duyệt, quyền của MR từ chính bảng GL (chi tiết, /approvals); GL_GQL=0 là GitLab không trả được."""
    v = json.loads(data)["variables"]
    _log({"gql": v, "t0": time.time()})
    time.sleep(float(os.environ.get("GL_TRE") or 0))
    if os.environ.get("GL_GQL") == "0":
        raise HttpError(404, "graphql", "")
    if len([k for k in v if k.startswith("p")]) > int(os.environ.get("GL_GQL_MAX") or 99):  # như max complexity của GitLab: lỗi 200 kèm errors
        return 200, {}, json.dumps({"errors": [{"message": "Query has complexity of 457, which exceeds max complexity of 250"}]}).encode()
    out = {"me": {"username": (GL.get("user", [0, {}])[1] or {}).get("username")}}
    for k in [k for k in v if k.startswith("p")]:
        nodes = []
        for iid in v["i" + k[1:]]:
            if iid in (os.environ.get("GL_GQL_BO") or "").split(","):  # AC-505: GraphQL không trả các iid này (như MR GitLab bỏ khỏi nodes)
                continue
            ct = next((b for key, (c, b) in GL.items() if c == 200 and isinstance(b, dict) and (b.get("references") or {}).get("full") == f"{v[k]}!{iid}"
                       and key.endswith("/merge_requests/" + iid)), None)
            if ct is None:
                continue
            ap = GL.get(f"projects/{ct['project_id']}/merge_requests/{iid}/approvals", [404, None])[1] or {}
            hp = ct.get("head_pipeline") or {}
            st = hp.get("status")
            hp_gql = {"status": st.upper(), **({"id": f"gid://gitlab/Ci::Pipeline/{hp['id']}"} if hp.get("id") else {})} if st else None  # AC-695: id kiểu gid như GitLab thật
            nodes.append({"iid": iid, "headPipeline": hp_gql, "approvalsRequired": ap.get("approvals_required"),
                          "approvedBy": {"nodes": [x["user"] for x in ap.get("approved_by") or []]},
                          "userPermissions": {"canApprove": bool(ap.get("user_can_approve")), "canMerge": bool((ct.get("user") or {}).get("can_merge"))}})
        out[k] = {"mergeRequests": {"nodes": nodes}}
    return 200, {}, json.dumps({"data": out}).encode()
def http(method, url, headers, data=None, timeout=60):
    if url.endswith("/api/graphql"):
        return _gql(data)
    path = url.split("/api/v4/", 1)[-1]
    t0 = time.time()
    time.sleep(float(os.environ.get("GL_TRE") or 0))  # AC-519: lời gọi ghi cũng chậm GL_TRE, để đo ghi song song; t0, t1: lúc bắt đầu, lúc trả
    _log({"m": method, "path": path, "data": urllib.parse.parse_qs((data or b"").decode()), "t0": t0, "t1": time.time()})
    code, body = HTTP.get(method + " " + path, [200, {"state": "closed"}])
    if code >= 400: raise HttpError(code, url, json.dumps(body))
    return code, {}, json.dumps(body).encode()
'''

PAY = {"ma": "pay", "ten": "Pay", "sm_tag": "tag-pay", "envs": ["SIT", "UAT"], "gitlab_nhom": "g/pay",
       "repos": {"svc": {"nhom": "svc", "jenkins": "pay/{env}/svc", "gitlab": "g/pay/svc"}, "web": {"nhom": "web", "jenkins": "pay/{env}/web", "gitlab": ""}}}
OLD = {"ma": "old", "ten": "Old", "sm_tag": "tag-old", "envs": ["SIT"], "gitlab_nhom": "",
       "repos": {"api": {"nhom": "svc", "jenkins": "old/{env}/api", "gitlab": "g/old/api"}, "ui": {"nhom": "web", "jenkins": "old/{env}/ui", "gitlab": ""}}}


def moi_truong(ten: str) -> Path:
    T = Path(tempfile.mkdtemp(prefix=f"jig-{ten}-"))
    atexit.register(shutil.rmtree, T, True)
    for k in ("JENKINS_PROD_URL", "ARGO_PROD_URL", "JENKINS_NONPROD_URL", "ARGO_URL", "ARGO_NONPROD_URL", "GITLAB_URL", "JIG_DU_AN"):
        os.environ.pop(k, None)
    os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"), HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"),
                      CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                      CAU_KHOA_APP_TEP=str(T / "cfg/app.khoa"), GITLAB_URL="https://gitlab.gia.invalid")
    for d in ("goc/.skills/jenkins/scripts", "cfg", "gia"):
        (T / d).mkdir(parents=True, exist_ok=True)
    (T / "goc/.skills/jenkins/scripts/jenkins.py").write_text(KY_GIA)
    (T / "goc/du-an.json").write_text(json.dumps({"dang": "pay", "ds": [PAY, OLD], "ghi_de": {}}), encoding="utf-8")
    return T


LIST = "groups/g%2Fpay/merge_requests?state={s}&scope=all&order_by=updated_at&sort=desc&per_page={n}"
SHA = "a" * 40


def mr(iid: int, pid: int = 5, **k) -> dict:
    """Một MR kiểu API GitLab (danh sách và chi tiết dùng chung khuôn)."""
    return {"project_id": pid, "iid": iid, "title": f"MR {iid}", "web_url": f"https://gitlab.gia.invalid/g/pay/svc/-/merge_requests/{iid}", "sha": SHA,
            "source_branch": f"f/{iid}", "target_branch": "develop", "author": {"name": "Cong Nguyen", "username": "congnt"}, "updated_at": f"2026-11-30T10:{iid % 60:02d}:00Z",
            "draft": False, "has_conflicts": False, "state": "opened", "references": {"full": f"g/pay/svc!{iid}"}, "squash": False, "force_remove_source_branch": True,
            "head_pipeline": {"status": "success"}, "detailed_merge_status": "mergeable", "user": {"can_merge": True}, **k}


def bang_gl(ds: list, approvals: dict | None = None, merged: list | None = None, closed: list | None = None) -> dict:
    """Bảng GitLab giả cho danh sách MR mở ds (dict theo mr()), approvals theo iid (mặc định: chưa ai duyệt, cần 1, tôi duyệt được)."""
    approvals = approvals or {}
    out = {LIST.format(s="opened", n=100): [200, ds], LIST.format(s="merged", n=20): [200, merged or []], LIST.format(s="closed", n=20): [200, closed or []],
           "user": [200, {"username": "khoalv", "name": "Khoa Le Van"}]}
    for m in [*ds, *(merged or []), *(closed or [])]:
        p = f"projects/{m['project_id']}/merge_requests/{m['iid']}"
        out[p] = [200, m]
        out[p + "/approvals"] = [200, approvals.get(m["iid"], {"approved_by": [], "approvals_required": 1, "user_has_approved": False, "user_can_approve": True})]
        out[p + "/discussions?per_page=100"] = [200, []]
    return out


def mo_cau(T: Path):
    """Cầu thật (server.Handler) trên cổng loopback tự chọn, trong luồng nền. Trả http(đường, thân=None, du_an="pay") → (mã, JSON).
    Đồ giả GitLab đặt qua dat_gitlab(gl, http) (biến môi trường mà tiến trình con đọc)."""
    import socket
    import threading
    import urllib.error
    import urllib.request
    from http.server import ThreadingHTTPServer
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    os.environ["CAU_PORT"] = str(port)
    sys.path.insert(0, str(G))
    from cau import server  # noqa: E402  (đọc biến môi trường lúc nạp)

    class Cau(ThreadingHTTPServer):
        daemon_threads = True
    srv = Cau(("127.0.0.1", port), type("H", (server.Handler,), {"log_message": lambda self, *a: None}))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{port}"

    def http(path: str, body=None, du_an: str | None = "pay"):
        r = urllib.request.Request(base + path, data=None if body is None else json.dumps(body).encode(), method="GET" if body is None else "POST")
        if body is not None:
            r.add_header("Content-Type", "application/json")
            r.add_header("Origin", base)
        if du_an is not None:
            r.add_header("X-Jig-Project", du_an)
        try:
            with urllib.request.urlopen(r, timeout=90) as f:
                c, d = f.status, f.read().decode()
        except urllib.error.HTTPError as e:
            c, d = e.code, e.read().decode()
        try:
            return c, json.loads(d or "{}")
        except ValueError:
            return c, {"_tho": d[:300]}
    return http, srv


def dat_gitlab(T: Path, gl: dict | None = None, http: dict | None = None) -> None:
    """Bảng GitLab giả cho mọi tiến trình con (jenkins_cfm.py, gl_cmd.py) chạy sau lệnh này; xoá nhật ký lời gọi."""
    os.environ.update(GL_GIA=json.dumps(gl or {}), HTTP_GIA=json.dumps(http or {}), HTTP_LOG=str(T / "http.log"))
    (T / "http.log").unlink(missing_ok=True)


def loi_goi(T: Path) -> list:
    p = T / "http.log"
    return [json.loads(x) for x in p.read_text().splitlines()] if p.exists() else []


def ghi(T: Path) -> list:
    """Chỉ các lời gọi ghi (POST, PUT) tới GitLab giả, bỏ lúc gọi (t0, t1; xem ghi_luc)."""
    return [{k: v for k, v in c.items() if k not in ("t0", "t1")} for c in loi_goi(T) if "m" in c]


def ghi_luc(T: Path) -> list:
    """AC-519: lời gọi ghi kèm t0 (bắt đầu), t1 (trả), xếp theo t0."""
    return sorted([c for c in loi_goi(T) if "m" in c], key=lambda c: c["t0"])


def chong_nhau(calls: list) -> int:
    """AC-519: số lời gọi ghi chạy cùng lúc nhiều nhất (theo t0, t1)."""
    ev = sorted([(c["t0"], 1) for c in calls] + [(c["t1"], -1) for c in calls], key=lambda e: (e[0], e[1]))
    n = top = 0
    for _, d in ev:
        n += d
        top = max(top, n)
    return top


def chay_gl(T: Path, *lenh: str, gl: dict | None = None, http: dict | None = None, du_an: str = "pay") -> tuple[int, str, str, list]:
    log = T / "http.log"
    log.unlink(missing_ok=True)
    env = {**os.environ, "GL_GIA": json.dumps(gl or {}), "HTTP_GIA": json.dumps(http or {}), "HTTP_LOG": str(log), "JIG_DU_AN": du_an}
    p = subprocess.run([sys.executable, str(GL_PY), *lenh], capture_output=True, text=True, timeout=60, cwd=str(G), env=env)
    calls = [{k: v for k, v in json.loads(x).items() if k not in ("t0", "t1")} for x in log.read_text().splitlines()] if log.exists() else []  # lúc gọi: ghi_luc(T)
    return p.returncode, p.stdout, p.stderr, calls
