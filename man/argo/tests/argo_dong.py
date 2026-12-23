#!/usr/bin/env python3
"""argo_dong.py — AC-706 + AC-513 (PRD giảm gọi, FR-317, FR-275): đọc lại một dòng chỉ đọc app đó; việc ghi đang chạy không đọc bảng giữa bước.

    python3 man/argo/tests/argo_dong.py

Cầu Argo (man/argo/cau) và argo_token.py (tiến trình con app-bang, app-xem, xoa-xem, xoa) chạy thật với skill argo của repo (bo-skill/argo) và một Argo giả
trên 127.0.0.1 đếm request theo đường (GET danh sách /api/v1/applications khác GET /api/v1/applications/<tên>). Không mạng ngoài 127.0.0.1, không Keychain
thật: HOME, DEVOPS_TOOL_HOME, PATH trỏ vào thư mục tạm (xoá khi xong).
- (a) argo-tv ấm: table(E, True, repo, app) có GET danh sách, > 2 request hay > 1 tiến trình con là sai; dòng khác dòng của cả bảng là sai;
      hard_refresh rồi đọc dòng: khác 1 GET ?refresh=hard + 2 là sai;
- (b) argo-tv rỗng (E-A2): đi đường cũ, đúng 1 GET danh sách, dòng đúng;
- (c) app= không khớp ánh xạ (repo khác, tên lạ): có GET theo tên hay tên vào argv là sai;
- (d) app bị xoá: 404 và 403 đều rơi về danh sách trong cùng con; loi là sai. 500 của GET theo tên: loi argo (không lùi);
- (e) sau hard_refresh, sync_run, argo_xoa cuối việc: còn argo-bang:E, argo-bang:E:repo, argo-bang:E:repo:app là sai; khoá env khác cùng đầu chữ mất là sai;
- (f) anh.rollout (JK-ARGO) có --ten trong argv là sai;
- (g) AC-513: xoa-xem … app có app.health; việc xoá pod: progress() giữa việc có cay (pod mới); GET app của xoa-xem khác 1 lần cho một lần đổi bước,
      hay có GET danh sách trong việc, là sai.
"""
import base64
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

G = Path(__file__).resolve().parent.parent.parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-argo-dong-"))
LOCK = threading.Lock()
GOI = []  # (phương thức, đường, query)
uid = [0]
LIST = "/api/v1/applications"


def iso(s):
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() - s))


def app(ten, health="Healthy"):
    return {"metadata": {"name": ten}, "spec": {"project": "cfm", "destination": {"namespace": "sit"}, "source": {"targetRevision": "main", "path": "k8s"}},
            "status": {"sync": {"status": "Synced", "revision": "f" * 40}, "health": {"status": health}, "summary": {"images": [f"reg/{ten.split('-', 2)[2]}:rc-1.0.0"]},
                       "operationState": {"phase": "Succeeded", "finishedAt": iso(300), "startedAt": iso(320), "operation": {"initiatedBy": {"username": "lan"}}}}}


def pod(ten, health="Healthy", rs="x"):
    uid[0] += 1
    return {"kind": "Pod", "version": "v1", "group": "", "name": ten, "namespace": "sit", "uid": f"u{uid[0]}", "createdAt": iso(60), "health": {"status": health},
            "parentRefs": [{"kind": "ReplicaSet", "name": rs, "namespace": "sit", "group": "apps"}], "info": [{"name": "Restart Count", "value": "0"}]}


def cay(base):
    uid[0] += 1
    return [{"kind": "Deployment", "version": "v1", "group": "apps", "name": base, "namespace": "sit", "uid": f"d{uid[0]}", "health": {"status": "Healthy"}},
            {"kind": "ReplicaSet", "version": "v1", "group": "apps", "name": base + "-7f9c", "namespace": "sit", "uid": f"r{uid[0]}", "createdAt": iso(600)},
            pod(base + "-7f9c-aaaaa", rs=base + "-7f9c")]


A1, A2, A3 = "sit-cfm-bff-portal", "sit-cfm-conversation", "sit-cfm-marketplace-web"
STORE, TREE = {}, {}
MODE = {}  # "khac": mã cho GET app không có trong STORE (mặc định 404); "app:<tên>": mã của GET app đó


def dung_lai():
    MODE.clear()
    with LOCK:
        for a in (A1, A2, A3):
            STORE[a] = app(a)
            TREE[a] = cay(a.split("-", 2)[2])


class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def tra(self, code, body):
        b = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        with LOCK:
            GOI.append(("GET", u.path, u.query))
        if u.path == LIST:
            return self.tra(200, {"items": list(STORE.values())})
        if u.path.startswith("/api/v1/account/can-i/"):
            return self.tra(200, {"value": "yes"})
        n = u.path.removeprefix(LIST + "/").split("/")
        tail = n[1] if len(n) > 1 else ""
        if not tail and MODE.get("app:" + n[0]):
            return self.tra(MODE["app:" + n[0]], {"message": "boom"})
        if n[0] not in STORE:
            return self.tra(MODE.get("khac", 404), {"message": "permission denied" if MODE.get("khac") == 403 else "not found"})
        if tail == "resource-tree":
            with LOCK:
                return self.tra(200, {"nodes": [dict(x) for x in TREE[n[0]]]})
        if tail in ("managed-resources", "events"):
            return self.tra(200, {"items": []})
        if tail == "resource":
            return self.tra(200, {"manifest": json.dumps({"spec": {"containers": [{"name": "app"}]}, "status": {"containerStatuses": []}})})
        return self.tra(200, STORE[n[0]])

    def do_DELETE(self):
        u = urllib.parse.urlparse(self.path)
        q = dict(urllib.parse.parse_qsl(u.query))
        n = u.path.removeprefix(LIST + "/").split("/")
        with LOCK:
            GOI.append(("DELETE", u.path, u.query))
            old = next((x for x in TREE[n[0]] if x["kind"] == q.get("kind") and x["name"] == q.get("resourceName")), None)
            if not old:
                return self.tra(404, {"message": "not found"})
            TREE[n[0]].remove(old)
            moi = pod(old["name"].rsplit("-", 1)[0] + "-moi" + str(uid[0]), "Progressing", old["parentRefs"][0]["name"])
            TREE[n[0]].append(moi)

        def san():
            time.sleep(0.6)
            with LOCK:
                moi["health"] = {"status": "Healthy"}
        threading.Thread(target=san, daemon=True).start()
        return self.tra(200, {})

    def do_POST(self):
        with LOCK:
            GOI.append(("POST", urllib.parse.urlparse(self.path).path, ""))
        self.rfile.read(int(self.headers.get("Content-Length") or 0))
        return self.tra(200, {})


sv = ThreadingHTTPServer(("127.0.0.1", 0), H)
sv.daemon_threads = True
threading.Thread(target=sv.serve_forever, daemon=True).start()

shutil.copytree(G / "bo-skill/argo", T / "goc/.skills/argo")
(T / "goc/devops.env").write_text("")
(T / "bin").mkdir()
(T / "bin/security").write_text("#!/bin/sh\nexit 44\n")
(T / "bin/security").chmod(0o755)
(T / "argo.token").write_text("x." + base64.urlsafe_b64encode(json.dumps({"exp": time.time() + 7200, "sub": "np"}).encode()).decode().rstrip("=") + ".y")
for k in ("ARGO_PROD_URL", "ARGO_URL", "ARGO_PROD_TOKEN", "ARGO_NONPROD_TOKEN", "HTTPS_PROXY", "HTTP_PROXY", "https_proxy", "http_proxy", "JIG_PREPROD_USES"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_AWS_PY=str(T / "khong-co.py"),
                  CAU_ARGO_TOKEN=str(T / "argo.token"), ARGO_NONPROD_URL=f"http://127.0.0.1:{sv.server_port}", JIG_SECURITY_BIN=str(T / "bin/security"),
                  CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"), PATH=str(T / "bin") + ":" + os.environ["PATH"], NO_PROXY="127.0.0.1")
CON = []
_popen = subprocess.Popen


class Popen(_popen):
    def __init__(self, a, *k, **kw):
        with LOCK:
            CON.append([str(x) for x in (a if isinstance(a, (list, tuple)) else [a])])
        super().__init__(a, *k, **kw)


subprocess.Popen = Popen

import du_an  # noqa: E402
from cau import runner  # noqa: E402
from man.argo.cau import argo, argo_xoa  # noqa: E402
from nguon.argo import anh  # noqa: E402

argo_xoa.POLL, argo_xoa.POD_WAIT = 0.05, 10
FAIL = []


def check(ok, msg):
    print(("ok  " if ok else "SAI ") + msg)
    if not ok:
        FAIL.append(msg)


def dem(f):
    """(kết quả, request Argo f gây ra, argv tiến trình con)."""
    with LOCK:
        g0, c0 = len(GOI), len(CON)
    k = f()
    with LOCK:
        return k, GOI[g0:], CON[c0:]


def ten_get(g, a):
    return [x for x in g if x[0] == "GET" and x[1] == LIST + "/" + a]


def ds(g):
    return [x for x in g if x[0] == "GET" and x[1] == LIST]


def bang_con(c):
    return [x for x in c if "app-bang" in x]


def co(key):
    got = runner.memory.get(runner.counter_lock(key))
    return bool(got)


def am():
    """Bảng cả env vừa đọc: argo-tv ấm (10 phút), rồi đệm bảng nguội như đã quá 20 giây."""
    argo.table("SIT", True)
    runner.delete_buffer("argo-bang:SIT")


try:
    with du_an.scope(du_an.code()):
        dung_lai()
        ca = argo.table("SIT", True)
        full = {x["ten"]: x for x in ca.get("apps") or []}
        check(set(full) >= {A1, A2, A3} and not ca.get("loi"), f"tiền đề: bảng SIT có {sorted(full)}")
        repo1 = full[A1]["repo"]

        # (a) argo-tv ấm: đúng 2 request (app, tree), 1 con có --ten, không GET danh sách
        runner.delete_buffer("argo-bang:SIT")
        k, g, c = dem(lambda: argo.table("SIT", True, repo1, A1))
        check(not k.get("loi") and [x["ten"] for x in k.get("apps") or []] == [A1], f"(a) đọc dòng theo tên ra đúng dòng {A1}: {[x.get('ten') for x in k.get('apps') or []]} {k.get('loi')}")
        check(len(g) == 2 and len(ten_get(g, A1)) == 1 and not ds(g), f"(a) argo-tv ấm: {len(g)} request {[x[1].rsplit('/', 1)[-1] for x in g]} (phải 2: app, tree; 0 danh sách)")
        c = bang_con(c)
        check(len(c) == 1 and "--ten" in c[0] and c[0][c[0].index("--ten") + 1:] == [A1, repo1], f"(a) một con app-bang có --ten {A1} rồi đúng repo: {[x[-4:] for x in c]}")
        row = (k.get("apps") or [{}])[0]
        check({f: row.get(f) for f in full[A1]} == full[A1], "(a) dòng theo tên giống dòng của cả bảng (mọi trường, kể cả es_ns, es_nhom, es_ban)")
        check(co(f"argo-bang:SIT:{repo1}:{A1}"), "(a) khoá đệm argo-bang:SIT:repo:app")
        k, g, _ = dem(lambda: argo.table("SIT", False, repo1, A1))
        check(len(g) == 0 and k.get("apps"), "(a) lần hai trong 20 s (không moi) trúng đệm, 0 request")
        k, g, c = dem(lambda: (argo.hard_refresh(A1), argo.table("SIT", True, repo1, A1)))
        hard = [x for x in g if "refresh=hard" in x[2]]
        check(len(g) == 3 and len(hard) == 1 and not ds(g), f"(a) Hard refresh rồi đọc dòng: {len(g)} request (phải 1 ?refresh=hard + 2), {len(ds(g))} danh sách")

        # (b) argo-tv rỗng: đường cũ, đúng 1 GET danh sách, dòng đúng
        runner.delete_buffer("argo-tv")
        runner.delete_buffer("argo-bang:SIT:", starts=True)
        k, g, c = dem(lambda: argo.table("SIT", True, repo1, A1))
        check(len(ds(g)) == 1 and not ten_get(g, A1) and not any("--ten" in x for x in c), f"(b) argo-tv rỗng: {len(ds(g))} GET danh sách, {len(ten_get(g, A1))} GET theo tên, argv {[x[-3:] for x in c]}")
        check([x["ten"] for x in k.get("apps") or []] == [A1] and not k.get("loi"), "(b) dòng đúng")

        # (c) app= không khớp ánh xạ: không GET theo tên, tên không vào argv
        am()
        repo2 = full[A2]["repo"]
        for nhan, rp, a in (("repo khác", repo2, A1), ("tên lạ", repo1, "sit-cfm-la"), ("tên của env khác", repo1, "pt-cfm-bff-portal")):
            k, g, c = dem(lambda rp=rp, a=a: argo.table("SIT", True, rp, a))
            check(not ten_get(g, a) and not any("--ten" in x or a in x for x in c) and len(ds(g)) == 1, f"(c) {nhan}: {len(ten_get(g, a))} GET theo tên, argv {[x[-3:] for x in c]}")

        # (d) app bị xoá: 404, 403 rơi về danh sách trong cùng con; 500 trả loi
        for code in (404, 403):
            dung_lai()
            am()
            repo3 = full[A3]["repo"]
            with LOCK:
                STORE.pop(A3)
            MODE["khac"] = code
            k, g, c = dem(lambda: argo.table("SIT", True, repo3, A3))
            check(not k.get("loi") and len(bang_con(c)) == 1 and len(ten_get(g, A3)) == 1 and len(ds(g)) == 1 and not k.get("apps"),
                  f"(d) app bị xoá ({code}): loi {k.get('loi')!r}, {len(bang_con(c))} con, {len(ten_get(g, A3))} GET tên, {len(ds(g))} danh sách, {len(k.get('apps') or [])} dòng")
        dung_lai()
        am()
        MODE["app:" + A1] = 500
        k, g, c = dem(lambda: argo.table("SIT", True, repo1, A1))
        check(k.get("loi") == "argo" and not ds(g), f"(d) GET theo tên 500: loi {k.get('loi')!r}, {len(ds(g))} danh sách (không lùi)")
        MODE.clear()

        # (e) sau ghi: bỏ mọi khoá bảng của env, giữ khoá env khác cùng đầu chữ
        def gieo():
            argo.table("SIT", True)
            argo.table("SIT", True, repo1)
            argo.table("SIT", True, repo1, A1)
            now = time.time()
            with du_an.guard:
                for key in ("argo-bang:SITX", "argo-bang:SITX:" + repo1, "argo-bang:PT", "argo-bang:PT:" + repo1):
                    runner.memory[runner.counter_lock(key)] = (now + 60, {"apps": []})

        def ghi_sync():
            p = argo.sync_plan(A1)
            return argo.sync_run(p.get("ma", ""), "SIT", "")

        def ghi_xoa():
            jid = "dong706"
            with argo_xoa.jobs_lock:
                argo_xoa.jobs[jid] = {"du_an": du_an.code(), "app": A1, "xong": False, "ket_qua": "", "cau": "", "buoc": [], "nguyen_nhan": None}
            argo_xoa.work(jid, {"env": "SIT", "app": A1, "repo": repo1, "viec": "pod", "secret": "", "pods": [], "tat_ca": [], "rs": ""}, (du_an.code(), A1))
            return argo_xoa.jobs[jid]

        for ten, ghi in (("Hard refresh", lambda: argo.hard_refresh(A1)), ("Sync", ghi_sync), ("argo_xoa cuối việc", ghi_xoa)):
            dung_lai()
            gieo()
            truoc = [co(x) for x in ("argo-bang:SIT", f"argo-bang:SIT:{repo1}", f"argo-bang:SIT:{repo1}:{A1}")]
            r = ghi()
            con = [x for x in ("argo-bang:SIT", f"argo-bang:SIT:{repo1}", f"argo-bang:SIT:{repo1}:{A1}") if co(x)]
            giu = [x for x in ("argo-bang:SITX", "argo-bang:SITX:" + repo1, "argo-bang:PT", "argo-bang:PT:" + repo1) if co(x)]
            check(all(truoc) and isinstance(r, dict) and (r.get("ok") or r.get("xong")) and not con, f"(e) {ten}: còn {con} (tiền đề {truoc})")
            check(len(giu) == 4, f"(e) {ten}: khoá env khác giữ {giu}")

        # (f) Jenkins cột Argo (anh.rollout) không đi đường theo tên
        am()
        k, g, c = dem(lambda: anh.rollout("SIT", [repo1], True))
        check(bang_con(c) and not any("--ten" in x for x in c) and len(ds(g)) == 1, f"(f) anh.rollout: argv {[x[-3:] for x in bang_con(c)]}, {len(ds(g))} danh sách")

        # (g) AC-513: xoa-xem … app; việc xoá pod mang cây trong tiến độ, một GET app cho một lần đổi bước
        dung_lai()
        x = argo.child("xoa-xem", "sit", A1, "app")
        check((x.get("app") or {}).get("health") == "Healthy" and x.get("cay", {}).get("pods"), f"(g) xoa-xem … app: app {x.get('app')}")
        x = argo.child("xoa-xem", "sit", A1)
        check("app" not in x, "(g) xoa-xem không app: không GET app, không trường app")
        old = TREE[A1][-1]["name"]
        jid = "dong513"
        steps = [{"ten": f"Delete pod {old}", "tt": "cho", "giay": None, "chu": ""}, {"ten": "New pod is Ready", "tt": "cho", "giay": None, "chu": ""}]
        with argo_xoa.jobs_lock:
            argo_xoa.jobs[jid] = {"du_an": du_an.code(), "app": A1, "xong": False, "ket_qua": "", "cau": "", "buoc": steps, "nguyen_nhan": None}
        with LOCK:
            g0, c0 = len(GOI), len(CON)
        th = threading.Thread(target=lambda: argo_xoa.work(jid, {"env": "SIT", "app": A1, "repo": repo1, "viec": "pod", "secret": "", "pods": [old], "tat_ca": [old], "rs": ""},
                                                           (du_an.code(), A1)), daemon=True)
        th.start()
        giua = None
        end = time.time() + 15
        while time.time() < end:
            t = argo_xoa.progress(jid)
            if not t.get("xong") and any("moi" in p["ten"] and not p["ready"] for p in (t.get("cay") or {}).get("pods") or []):
                giua = t
                break
            time.sleep(0.02)
        th.join(20)
        cuoi = argo_xoa.progress(jid)
        with LOCK:
            g, c = GOI[g0:], CON[c0:]
        check(giua is not None and (giua.get("app") or {}).get("health") == "Healthy", f"(g) progress() giữa việc có cay (pod mới chưa Ready) và app.health: {json.dumps(giua, ensure_ascii=False)[:200] if giua else None}")
        check(cuoi.get("ket_qua") == "ok", f"(g) việc xong: {cuoi.get('ket_qua')} {cuoi.get('cau')}")
        xem = [a for a in c if "xoa-xem" in a]
        xem_app = [a for a in xem if a[-1] == "app"]
        xoa = [a for a in c if "xoa" in a and "xoa-xem" not in a]
        check(len(xem) >= 3 and len(xem_app) == 1, f"(g) {len(xem)} lần xoa-xem, {len(xem_app)} có app (một lần đổi bước có look: 1)")
        check(len(ten_get(g, A1)) == len(xem_app) + len(xoa), f"(g) GET app: {len(ten_get(g, A1))} = xoa-xem app {len(xem_app)} + xoa {len(xoa)}")
        check(not ds(g) and not bang_con(c), f"(g) trong việc: {len(ds(g))} GET danh sách, {len(bang_con(c))} con app-bang")
finally:
    sv.shutdown()
    shutil.rmtree(T, ignore_errors=True)

print(f"\n{len(FAIL)} sai" if FAIL else "\nargo_dong.py: tất cả đúng")
sys.exit(1 if FAIL else 0)
