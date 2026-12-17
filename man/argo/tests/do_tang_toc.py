#!/usr/bin/env python3
"""do_tang_toc.py — số đo PRD tăng tốc Nhóm 2, phần Argo (D-110). ĐẾM, không đo hệ thật.

    python3 man/argo/tests/do_tang_toc.py [AC-5xx]

Cầu Argo (man/argo/cau) và argo_token.py chạy thật với skill argo của repo (bo-skill/argo) và một Argo giả trên 127.0.0.1 có đếm, trễ 0,15 s mỗi request
(khuôn của argo_cau_midnight.py). `security` giả có đếm (JIG_SECURITY_BIN). Tiến trình con: bọc subprocess.Popen (subprocess.run đi qua nó) trong tiến trình này
(chỉ con trực tiếp của cầu; cháu do app-ds tự mở không đếm). In bảng, một dòng mỗi thao tác:
GET danh sách app (/api/v1/applications), mọi request Argo, tiến trình con, app-ds, lời gọi security, can-i, ms.
Không mạng ngoài 127.0.0.1, không Keychain thật: HOME, DEVOPS_TOOL_HOME, PATH trỏ vào thư mục tạm (xoá khi xong).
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
T = Path(tempfile.mkdtemp(prefix="jig-argo-do-"))
LOCK = threading.Lock()
GOI = []  # (phương thức, đường)
CON = []  # argv tiến trình con trực tiếp
DELAY = 0.15
uid = [0]


def iso(s):
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() - s))


def node(kind, ten, parent=None, health="Healthy"):
    uid[0] += 1
    return {"kind": kind, "version": "v1", "group": "apps" if kind == "ReplicaSet" else "", "name": ten, "namespace": "sit", "uid": f"u{uid[0]}", "health": {"status": health},
            "createdAt": iso(600), "info": [{"name": "Restart Count", "value": "0"}], **({"parentRefs": [{"kind": "ReplicaSet", "name": parent, "namespace": "sit", "group": "apps"}]} if parent else {})}


def app(ten):
    return {"metadata": {"name": ten}, "spec": {"project": "cfm", "destination": {"namespace": "sit"}, "source": {"targetRevision": "main", "path": "k8s"}},
            "status": {"sync": {"status": "OutOfSync", "revision": "f" * 40}, "health": {"status": "Healthy"}, "summary": {"images": [f"reg/{ten.split('-', 2)[2]}:rc-1.0.0"]},
                       "resources": [{"kind": "Deployment", "name": ten, "namespace": "sit", "status": "OutOfSync"}],
                       "operationState": {"phase": "Succeeded", "finishedAt": iso(300), "startedAt": iso(320), "operation": {"initiatedBy": {"username": "lan"}}}}}


APPS = ["sit-cfm-bff-portal", "sit-cfm-conversation", "sit-cfm-marketplace-web"]
STORE = {a: app(a) for a in APPS}
TREE = {a: [node("ReplicaSet", a.split("-", 2)[2] + "-7f9c"), node("Pod", a.split("-", 2)[2] + "-7f9c-aaaaa", a.split("-", 2)[2] + "-7f9c")] for a in APPS}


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
            GOI.append(("GET", u.path))
        time.sleep(DELAY)
        if u.path == "/api/v1/applications":
            return self.tra(200, {"items": list(STORE.values())})
        if u.path.startswith("/api/v1/account/can-i/"):
            return self.tra(200, {"value": "yes"})
        n = u.path.removeprefix("/api/v1/applications/").split("/")
        if n[0] not in STORE:
            return self.tra(404, {"message": "not found"})
        tail = n[1] if len(n) > 1 else ""
        if tail == "resource-tree":
            return self.tra(200, {"nodes": TREE[n[0]]})
        if tail in ("managed-resources", "events"):
            return self.tra(200, {"items": []})
        if tail == "resource" and "kind=ExternalSecret" in u.query:  # AC-707: khoá AWS của ExternalSecret
            return self.tra(200, {"manifest": json.dumps({"spec": {"dataFrom": [{"extract": {"key": "sit/cfm/" + n[0]}}]}})})
        if tail == "resource" and "kind=Pod" in u.query:  # AC-512: manifest pod, hai container
            return self.tra(200, {"manifest": json.dumps({"spec": {"containers": [{"name": "app"}, {"name": "istio-proxy"}]}, "status": {"containerStatuses": []}})})
        if tail == "logs":
            return self.tra(200, {"result": {"content": "started", "timeStampStr": iso(1)}})
        if tail == "revisions":
            return self.tra(200, {"author": "Lan <lan@example.test>", "message": "m"})
        return self.tra(200, STORE[n[0]])

    def do_POST(self):
        with LOCK:
            GOI.append(("POST", urllib.parse.urlparse(self.path).path))
        self.rfile.read(int(self.headers.get("Content-Length") or 0))
        time.sleep(DELAY)
        return self.tra(200, {})

    def do_DELETE(self):  # AC-514: xoá ReplicaSet thì Deployment dựng lại RS cùng tên kèm một pod mới Ready (ngay)
        u = urllib.parse.urlparse(self.path)
        with LOCK:
            GOI.append(("DELETE", u.path))
        time.sleep(DELAY)
        q = {k: v[0] for k, v in urllib.parse.parse_qs(u.query).items()}
        a = u.path.removeprefix("/api/v1/applications/").split("/")[0]
        if a in TREE and q.get("kind") == "ReplicaSet":
            rs = q.get("resourceName", "")
            TREE[a] = [node("ReplicaSet", rs), node("Pod", f"{rs}-n{uid[0] + 1}", rs)]
        return self.tra(200, {})


sv = ThreadingHTTPServer(("127.0.0.1", 0), H)
sv.daemon_threads = True
threading.Thread(target=sv.serve_forever, daemon=True).start()

shutil.copytree(G / "bo-skill/argo", T / "goc/.skills/argo")
(T / "goc/devops.env").write_text("")
(T / "bin").mkdir()
(T / "bin/security").write_text(f"#!/bin/sh\necho x >> {T}/security.dem\nexit 44\n")
(T / "bin/security").chmod(0o755)
(T / "argo.token").write_text("x." + base64.urlsafe_b64encode(json.dumps({"exp": time.time() + 7200, "sub": "np"}).encode()).decode().rstrip("=") + ".y")
for k in ("ARGO_PROD_URL", "ARGO_URL", "ARGO_PROD_TOKEN", "ARGO_NONPROD_TOKEN", "HTTPS_PROXY", "HTTP_PROXY", "https_proxy", "http_proxy", "JIG_PREPROD_USES"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_AWS_PY=str(T / "khong-co.py"),
                  CAU_ARGO_TOKEN=str(T / "argo.token"), ARGO_NONPROD_URL=f"http://127.0.0.1:{sv.server_port}", JIG_SECURITY_BIN=str(T / "bin/security"),
                  CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"), PATH=str(T / "bin") + ":" + os.environ["PATH"], NO_PROXY="127.0.0.1")

_popen = subprocess.Popen


def _ghi(a):
    with LOCK:
        CON.append([str(x) for x in (a if isinstance(a, (list, tuple)) else [a])])


class Popen(_popen):
    def __init__(self, a, *k, **kw):
        _ghi(a)
        super().__init__(a, *k, **kw)


subprocess.Popen = Popen  # subprocess.run cũng đi qua Popen: đếm một lần

import du_an  # noqa: E402
import keychain  # noqa: E402
from cau import runner  # noqa: E402
from man.argo.cau import argo, argo_log, argo_xoa  # noqa: E402
from nguon.argo import login  # noqa: E402

DONG = []


def dem(ten, f):
    """Một dòng bảng: chạy f rồi đếm những gì nó gây ra."""
    sec = T / "security.dem"
    with LOCK:
        g0, c0 = len(GOI), len(CON)
    s0 = len(sec.read_text().splitlines()) if sec.is_file() else 0
    t0 = time.time()
    kq = f()
    ms = int((time.time() - t0) * 1000)
    with LOCK:
        g, c = GOI[g0:], CON[c0:]
    DONG.append((ten, sum(1 for x in g if x == ("GET", "/api/v1/applications")), len(g), len(c), sum(1 for x in c if "app-ds" in x),
                 (len(sec.read_text().splitlines()) if sec.is_file() else 0) - s0, sum(1 for x in g if "/can-i/" in x[1]), ms,
                 "" if isinstance(kq, dict) and not kq.get("loi") else "LOI " + json.dumps(kq, ensure_ascii=False)[:120]))
    return kq


def qua_20s():
    """Như 20 giây đã trôi: đệm bảng mọi env (argo-app) và bảng SIT (argo-bang:SIT) hết hạn; Why?, links đệm theo app nên cũng nguội."""
    for k in ("argo-app", "argo-bang:SIT"):
        runner.delete_buffer(k)
    for k in [k for k in list(runner.memory) if "|argo-why:" in k or "|argo-links:" in k]:
        runner.memory.pop(k, None)


def ac_511():
    with du_an.scope(du_an.code()):
        dem("bảng SIT (nạp)", lambda: argo.table("SIT"))
        A = APPS[0]
        for ten, f in (("Why?", lambda: argo.why(A)), ("Links", lambda: argo.links(A)), ("Sync mở", lambda: argo.sync_plan(A)),
                       ("Hard refresh", lambda: argo.hard_refresh(A)), ("Restart mở", lambda: argo_xoa.open_plan(A, "rs"))):
            qua_20s()
            dem(f"{ten} (đệm bảng nguội)", f)
        qua_20s()
        k1 = dem("lô Sync: mở app 1", lambda: argo.sync_plan(APPS[0]))
        dem("lô Sync: gửi app 1", lambda: argo.sync_run(k1.get("ma", ""), "SIT", ""))
        dem("lô Sync: mở app 2", lambda: argo.sync_plan(APPS[1]))
        dem("lô Sync: mở app 3", lambda: argo.sync_plan(APPS[2]))


def ac_512():
    """Mở Pod logs từ menu dòng, app 20 pod. Cách cũ: trang GET /argo/vi-sao (Why? đầy đủ) rồi /argo/log trúng đệm Why?. Cách mới: /argo/log/c rồi /argo/log.
    Cột request Argo kể cả GET /logs (1 mỗi lần đọc log)."""
    A = APPS[0]
    base = A.split("-", 2)[2]
    old = TREE[A]
    TREE[A] = [node("ReplicaSet", base + "-7f9c")] + [node("Pod", f"{base}-7f9c-{i:05d}", base + "-7f9c") for i in range(20)]
    P = f"{base}-7f9c-00000"
    try:
        with du_an.scope(du_an.code()):
            dem("bảng SIT (nạp, ánh xạ AC-511 ấm)", lambda: argo.table("SIT"))
            qua_20s()
            runner.delete_buffer("argo-logdich:" + A)
            dem("cách cũ: Why? đầy đủ + log", lambda: (argo.why(A), argo_log.view(A, P, "app", False, False))[1])
            qua_20s()
            runner.delete_buffer("argo-logdich:" + A)
            dem("mở log: /argo/log/c (đệm lạnh)", lambda: argo_log.containers(A, P))
            dem("mở log: /argo/log", lambda: argo_log.view(A, P, "app", False, False))
            dem("đổi container (đệm nóng)", lambda: argo_log.view(A, P, "istio-proxy", False, False))
            dem("Previous run (đệm nóng)", lambda: argo_log.view(A, P, "app", True, False))
            dem("pod khác: /argo/log/c", lambda: argo_log.containers(A, f"{base}-7f9c-00001"))
    finally:
        TREE[A] = old


def ac_708():
    """Why? một app, đệm nguội (đi qua cầu và tiến trình con argo_token why). Trễ 0,15 s mỗi request: tuần tự cũ ≈ app + metadata + tree + pod + events + can-i;
    song song (AC-708) ≈ app + tree + pod."""
    with du_an.scope(du_an.code()):
        dem("bảng SIT (nạp)", lambda: argo.table("SIT"))
        for n in range(3):
            qua_20s()
            dem(f"Why? (đệm nguội) lần {n + 1}", lambda: argo.why(APPS[0]))


def ac_710():
    """Compare (app-ds nhiều cụm: SIT, UAT ở NON-PROD, PROD ở cụm PROD), hai Argo giả cùng trễ. Tuần tự cũ ≈ hai tiến trình con nối nhau; song song (AC-710) ≈ một.
    Token PROD đi bằng biến ARGO_PROD_TOKEN của tiến trình này (read_token đọc biến trước Keychain), nên cột security không phản ánh đường thật."""
    import contextlib
    import io

    import argo_token
    global DELAY
    svp = ThreadingHTTPServer(("127.0.0.1", 0), H)
    svp.daemon_threads = True
    threading.Thread(target=svp.serve_forever, daemon=True).start()
    os.environ.update(ARGO_PROD_URL=f"http://127.0.0.1:{svp.server_port}",
                      ARGO_PROD_TOKEN="x." + base64.urlsafe_b64encode(json.dumps({"exp": time.time() + 7200, "sub": "pr"}).encode()).decode().rstrip("=") + ".y")

    def cmp():
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            argo_token.app_list("cfm", ["sit", "uat", "prod"], ["bff-portal", "conversation"])
        return json.loads(out.getvalue().strip().splitlines()[-1])
    goc = DELAY
    try:
        for n in range(2):
            dem(f"Compare hai cụm, trễ 0,15 s, lần {n + 1}", cmp)
        DELAY = 1.0
        dem("Compare hai cụm, trễ 1 s (PRD: > 1,5 s là sai)", cmp)
    finally:
        DELAY = goc
        os.environ.pop("ARGO_PROD_URL", None)
        os.environ.pop("ARGO_PROD_TOKEN", None)
        svp.shutdown()


def ac_707():
    """Mở rộng một dòng có ExternalSecret. Cách cũ: trang GET /argo/vi-sao (Why? đầy đủ: app, metadata, tree, pod, events, can-i, ES). Cách mới (AC-707):
    /argo/vi-sao?phan=aws: đệm bảng còn thì 1 GET ES (tọa độ từ bảng); đệm bảng nguội, argo-tv ấm thì tree + ES."""
    A = APPS[0]
    base = A.split("-", 2)[2]
    old = TREE[A]
    TREE[A] = old + [{"kind": "Secret", "version": "v1", "group": "", "name": base + "-env", "namespace": "sit", "uid": "es-s",
                      "parentRefs": [{"kind": "ExternalSecret", "name": base + "-es", "namespace": "sit", "group": "external-secrets.io"}]},
                     {"kind": "ExternalSecret", "version": "v1beta1", "group": "external-secrets.io", "name": base + "-es", "namespace": "sit", "uid": "es-e",
                      "health": {"status": "Healthy"}}]
    try:
        with du_an.scope(du_an.code()):
            dem("bảng SIT (nạp)", lambda: argo.table("SIT"))
            runner.delete_buffer("argo-why-ngoai:" + A)
            for k in [k for k in list(runner.memory) if "|argo-why:" in k]:
                runner.memory.pop(k, None)
            dem("cách cũ: mở rộng = Why? đầy đủ (doc)", lambda: argo.why(A, doc=True))
            runner.delete_buffer("argo-aws:" + A)
            dem("mở rộng: phan=aws, đệm bảng còn", lambda: argo.aws(A))
            dem("mở rộng lần hai trong 10 s (đệm argo-aws)", lambda: argo.aws(A))
            qua_20s()
            runner.delete_buffer("argo-aws:" + A)
            dem("mở rộng: phan=aws, đệm bảng nguội, argo-tv ấm", lambda: argo.aws(A))
    finally:
        TREE[A] = old


def ac_706():
    """Đọc lại sau khi ghi một app (AC-706) và lô Restart (AC-513). Cách cũ: trang đọc cả bảng (/argo/bang?moi=1: danh sách + tree mỗi app); giữa bước đọc
    dòng ?repo= (danh sách + tree). Cách mới: /argo/bang?repo&app&moi=1 (app + tree, không danh sách); giữa bước cây đi trong tiến độ (xoa-xem: tree, thêm app khi
    bước đổi); lô Restart đọc bảng một lần sau vòng thay vì sau mỗi app."""
    A = APPS[0]
    with du_an.scope(du_an.code()):
        dem("bảng SIT (nạp, argo-tv ấm)", lambda: argo.table("SIT"))
        repo = next(x["repo"] for x in argo.table("SIT")["apps"] if x["ten"] == A)
        dem("cách cũ: Hard refresh + đọc cả bảng", lambda: (argo.hard_refresh(A), argo.table("SIT", True))[1])
        dem("Hard refresh + đọc dòng theo tên (AC-706)", lambda: (argo.hard_refresh(A), argo.table("SIT", True, repo, A))[1])
        dem("cách cũ: sau Sync đọc cả bảng", lambda: argo.table("SIT", True))
        dem("sau Sync đọc dòng theo tên (AC-706)", lambda: argo.table("SIT", True, repo, A))
        dem("cách cũ: giữa bước đọc dòng ?repo=", lambda: argo.table("SIT", True, repo))
        dem("giữa bước: xoa-xem (cây trong tiến độ, AC-513)", lambda: argo.child("xoa-xem", "sit", A))
        dem("bước đổi: xoa-xem … app (AC-513)", lambda: argo.child("xoa-xem", "sit", A, "app"))
        dem("cách cũ: lô Restart 3 app, đọc bảng sau mỗi app", lambda: [argo.table("SIT", True) for _ in APPS][-1])
        dem("lô Restart 3 app, đọc bảng một lần (AC-513)", lambda: argo.table("SIT", True))


def ac_514():
    """Restart pods một app. Cách cũ: mở hộp chạy Why? ép mới (con why: app, metadata, tree, pod, events, can-i) + xoa-ke-hoach (can-i) + xoa-xem (tree); gửi:
    xoa-kiem (can-i), xoa (can-i) — 4 can-i. Cách mới (AC-514): mở hộp một con xoa-ke-hoach … cay (can-i một lần, đệm argo-cani ≤ 60 s), gửi mang --biet."""
    A = APPS[1]
    argo_xoa.POLL = 0.05
    with du_an.scope(du_an.code()):
        dem("bảng SIT (nạp)", lambda: argo.table("SIT"))
        qua_20s()
        argo.can_i_forget()
        k = dem("Restart pods: mở hộp (đệm nguội)", lambda: argo_xoa.open_plan(A, "rs"))

        def gui():
            r = argo_xoa.run(k.get("ma", ""), "SIT", "")
            end = time.time() + 30
            while r.get("id") and time.time() < end and not argo_xoa.progress(r["id"]).get("xong"):
                time.sleep(0.05)
            t = argo_xoa.progress(r.get("id", ""))
            return t if t.get("ket_qua") == "ok" else {"loi": t.get("cau") or r}
        dem("Restart pods: gửi tới khi xong (trong 60 s)", gui)
        dem("Restart pods: mở lại hộp (đệm can-i còn)", lambda: argo_xoa.open_plan(A, "rs"))


def ac_718():
    """AC-718 (phần Argo của AC-502): cầu hỏi cờ/exp token qua keychain.info (đệm 20 s). Bảng SIT đệm ấm (không tiến trình con), nên cột security chỉ là của cầu.
    Cách cũ: mỗi /argo/bang, /argo/trang-thai một security. Chạy trên bản chép có status cũ để lấy số cũ."""
    with du_an.scope(du_an.code()):
        dem("bảng SIT (nạp)", lambda: argo.table("SIT"))
        keychain.forget()
        dem("/argo/bang?env=SIT, đệm Keychain nguội", lambda: argo.table("SIT"))
        dem("/argo/bang?env=SIT lần hai trong 20 s", lambda: argo.table("SIT"))
        dem("/argo/trang-thai ngay sau", login.argo_view)


AC = {"AC-511": ac_511, "AC-512": ac_512, "AC-706": ac_706, "AC-707": ac_707, "AC-708": ac_708, "AC-710": ac_710, "AC-514": ac_514, "AC-718": ac_718}

try:
    chon = [a for a in sys.argv[1:] if a in AC] or list(AC)
    for ma in chon:
        DONG.append((f"== {ma}",))
        AC[ma]()
finally:
    sv.shutdown()
    shutil.rmtree(T, ignore_errors=True)

print("| thao tác | GET danh sách | request Argo | tiến trình con | app-ds | security | can-i | ms | ghi chú |")
print("|---|---|---|---|---|---|---|---|---|")
for d in DONG:
    print("| " + " | ".join(str(x) for x in d + ("",) * (9 - len(d))) + " |")
