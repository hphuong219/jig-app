#!/usr/bin/env python3
"""argo_aws.py — AC-707 (PRD giảm gọi, FR-317): mở rộng một dòng ở màn Argo chỉ đọc khoá AWS của ExternalSecret (GET /argo/vi-sao?phan=aws), không chạy Why?.

    python3 man/argo/tests/argo_aws.py

Cầu Argo (man/argo/cau) và argo_token.py (tiến trình con es-aws, why, app-bang, app-ds) chạy thật với skill argo của repo (bo-skill/argo) và một Argo giả
trên 127.0.0.1 đếm request theo đường. Không mạng ngoài 127.0.0.1, không Keychain thật: HOME, DEVOPS_TOOL_HOME, PATH trỏ vào thư mục tạm (xoá khi xong).
- (a) bảng vừa đọc (đệm còn): > 1 request Argo là sai; đệm bảng hết hạn, argo-tv ấm: > 2 (tree + ES) hay có GET danh sách là sai;
- (b) khoá AWS khác bản cũ (Why? trên cùng dữ liệu) là sai: dataFrom + data, ES khác ns với Deployment (E-A8), Secret có ES mà tree không có node ES;
- (c) app chỉ có trong argo-ngoai (tim() trả) mà phan=aws có GET ExternalSecret là sai;
- (d) ES 403, 404: aws rỗng, không loi; câu lỗi là sai (E-A9); tree 403 của cả app thì loi quyen;
- (e) Sync xong, Hard refresh, argo_xoa cuối việc: trong 10 s đọc lại mà khoá AWS cũ là sai;
- (f) tree_summary: es_ns, es_nhom, es_ban đúng ns/group/version của node ES; không node ES thì rỗng.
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
T = Path(tempfile.mkdtemp(prefix="jig-argo-aws-"))
LOCK = threading.Lock()
GOI = []  # (phương thức, đường, query)
uid = [0]
ESG, ESV = "external-secrets.io", "v1beta1"


def iso(s):
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() - s))


def node(kind, ten, ns="sit", group="", version="v1", parents=None, **kw):
    uid[0] += 1
    return {"kind": kind, "version": version, "group": group, "name": ten, "namespace": ns, "uid": f"u{uid[0]}", "createdAt": iso(600), **({"parentRefs": parents} if parents else {}), **kw}


def app(ten):
    return {"metadata": {"name": ten}, "spec": {"project": "cfm", "destination": {"namespace": "sit"}, "source": {"targetRevision": "main", "path": "k8s"}},
            "status": {"sync": {"status": "Synced", "revision": "f" * 40}, "health": {"status": "Healthy"}, "summary": {"images": [f"reg/{ten.split('-', 2)[2]}:rc-1.0.0"]},
                       "resources": [{"kind": "Deployment", "name": ten, "namespace": "sit", "status": "Synced"}],
                       "operationState": {"phase": "Succeeded", "finishedAt": iso(300), "startedAt": iso(320), "operation": {"initiatedBy": {"username": "lan"}}}}}


A1, A2, A3, NGOAI = "sit-cfm-bff-portal", "sit-cfm-conversation", "sit-cfm-marketplace-web", "sit-cfm-khac-ngoai"
STORE = {a: app(a) for a in (A1, A2, A3, NGOAI)}


def cay(base, sec_ns="sit", es_node=True, es_ns=None):
    """Deployment ở ns sit; Secret <base>-env ở sec_ns do ExternalSecret <base>-es sinh; node ES có (group, version) hay không có trong tree."""
    es_ns = es_ns or sec_ns
    out = [node("Deployment", base, group="apps", health={"status": "Healthy"}), node("ReplicaSet", base + "-7f9c", group="apps", health={"status": "Healthy"}),
           node("Pod", base + "-7f9c-aaaaa", parents=[{"kind": "ReplicaSet", "name": base + "-7f9c", "namespace": "sit", "group": "apps"}], health={"status": "Healthy"},
                info=[{"name": "Restart Count", "value": "0"}]),
           node("Secret", base + "-tay", ns=sec_ns),  # Secret làm tay đứng trước: không phải Secret của ES
           node("Secret", base + "-env", ns=sec_ns, parents=[{"kind": "ExternalSecret", "name": base + "-es", "namespace": es_ns, "group": ESG}])]
    if es_node:
        out.append(node("ExternalSecret", base + "-es", ns=es_ns, group=ESG, version=ESV, health={"status": "Healthy"}))
    return out


TREE = {A1: cay("bff-portal"), A2: cay("conversation", sec_ns="sec"), A3: cay("marketplace-web", es_node=False), NGOAI: cay("khac-ngoai")}
ES = {  # (ns, tên) -> spec; node ES khớp group/version của tree, ES không có node: bất kỳ version (đích là parentRef, version mặc định v1)
    ("sit", "bff-portal-es"): {"dataFrom": [{"extract": {"key": "sit/cfm/bff-portal"}}], "data": [{"secretKey": "A", "remoteRef": {"key": "sit/cfm/shared"}},
                                                                                                 {"secretKey": "B", "remoteRef": {"key": "sit/cfm/bff-portal"}}]},
    ("sec", "conversation-es"): {"data": [{"secretKey": "X", "remoteRef": {"key": "sit/cfm/conversation"}}]},
    ("sit", "marketplace-web-es"): {"dataFrom": [{"extract": {"key": "sit/cfm/web"}}]},
    ("sit", "khac-ngoai-es"): {"dataFrom": [{"extract": {"key": "sit/khac/bi-mat"}}]},
}
MODE = {}  # tên ES -> 403/404/500; "tree:<app>" -> mã của resource-tree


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
        time.sleep(0.02)
        if u.path == "/api/v1/applications":
            return self.tra(200, {"items": list(STORE.values())})
        if u.path.startswith("/api/v1/account/can-i/"):
            return self.tra(200, {"value": "yes"})
        n = u.path.removeprefix("/api/v1/applications/").split("/")
        if n[0] not in STORE:
            return self.tra(404, {"message": "not found"})
        tail = n[1] if len(n) > 1 else ""
        if tail == "resource-tree":
            if MODE.get("tree:" + n[0]):
                return self.tra(MODE["tree:" + n[0]], {"message": "denied"})
            return self.tra(200, {"nodes": TREE[n[0]]})
        if tail in ("managed-resources", "events"):
            return self.tra(200, {"items": []})
        if tail == "resource":
            qs = dict(urllib.parse.parse_qsl(u.query, keep_blank_values=True))
            if qs.get("kind") == "ExternalSecret":
                name, ns = qs.get("resourceName", ""), qs.get("namespace", "")
                if MODE.get(name):
                    return self.tra(MODE[name], {"message": "denied"})
                has = next((x for x in TREE[n[0]] if x["kind"] == "ExternalSecret" and x["name"] == name and x["namespace"] == ns), None)
                if (ns, name) not in ES or has and (qs.get("group") != has["group"] or qs.get("version") != has["version"]):
                    return self.tra(404, {"message": "not found"})
                return self.tra(200, {"manifest": json.dumps({"kind": "ExternalSecret", "metadata": {"name": name, "namespace": ns}, "spec": ES[(ns, name)]})})
            return self.tra(200, {"manifest": json.dumps({"spec": {"containers": [{"name": "app"}]}, "status": {"containerStatuses": []}})})
        if tail == "revisions":
            return self.tra(200, {"author": "Lan <lan@example.test>", "message": "m"})
        return self.tra(200, STORE[n[0]])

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

import argo_token  # noqa: E402
import du_an  # noqa: E402
from cau import runner  # noqa: E402
from man.argo.cau import argo, argo_xoa  # noqa: E402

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


def es_get(g):
    return [x for x in g if x[1].endswith("/resource") and "kind=ExternalSecret" in x[2]]


def nguoi():
    """Như đã quá 20 giây: đệm bảng (argo-bang:SIT), bảng mọi env, Why? và khoá AWS nguội; argo-tv (10 phút) giữ."""
    for k in ("argo-app", "argo-bang:SIT"):
        runner.delete_buffer(k)
    for a in (A1, A2, A3, NGOAI):
        runner.delete_buffer("argo-why:" + a)
        runner.delete_buffer("argo-aws:" + a)


def aws_cu(a):
    """Bản cũ: trang đọc Why? (/argo/vi-sao) rồi lấy aws của Secret của dòng (secret của bảng, không thì Secret đầu có ES)."""
    row = next(x for x in argo.table("SIT")["apps"] if x["ten"] == a)
    ss = argo.why(a, True, doc=True).get("secrets") or []
    s = next((x for x in ss if x["ten"] == row["secret"]), None) or next((x for x in ss if x["es"]), None)
    return (s or {}).get("aws") or ""


try:
    with du_an.scope(du_an.code()):
        # (f) tree_summary
        t1, t3 = argo_token.tree_summary(TREE[A1]), argo_token.tree_summary(TREE[A3])
        check((t1["es"], t1["es_ns"], t1["es_nhom"], t1["es_ban"]) == ("bff-portal-es", "sit", ESG, ESV), f"(f) tree_summary có node ES: {t1['es_ns']}/{t1['es_nhom']}/{t1['es_ban']}")
        t2 = argo_token.tree_summary(TREE[A2])
        check((t2["ns"], t2["es_ns"]) == ("sit", "sec"), f"(f) ES khác ns với Deployment: ns {t2['ns']}, es_ns {t2['es_ns']}")
        check((t3["es"], t3["es_ns"], t3["es_nhom"], t3["es_ban"]) == ("marketplace-web-es", "", "", ""), "(f) không node ES: es_ns, es_nhom, es_ban rỗng")
        check(argo_token.tree_summary([])["es_ns"] == "" and argo_token.tree_summary(TREE[A1][:3])["es_nhom"] == "", "(f) không Secret / không ES: rỗng")

        # bảng mang tọa độ
        bang = argo.table("SIT", True)
        row1 = next(x for x in bang["apps"] if x["ten"] == A1)
        check((row1.get("es_ns"), row1.get("es_nhom"), row1.get("es_ban")) == ("sit", ESG, ESV), f"bảng (cầu) chép es_ns, es_nhom, es_ban: {row1.get('es_ns')!r} {row1.get('es_nhom')!r} {row1.get('es_ban')!r}")

        # (a) đệm bảng còn: đúng 1 request (GET ES), 1 tiến trình con es-aws
        for a in (A1, A2):
            k, g, c = dem(lambda a=a: argo.aws(a))
            check(not k.get("loi") and len(g) == 1 and len(es_get(g)) == 1, f"(a) {a} đệm bảng còn: {len(g)} request {[x[1].rsplit('/', 1)[-1] for x in g]} (≤ 1)")
            check(len(c) == 1 and "es-aws" in c[0], f"(a) {a}: một con es-aws ({len(c)} con)")
        k, g, _ = dem(lambda: argo.aws(A1))
        check(len(g) == 0 and k.get("aws"), "(a) lần hai trong 10 s trúng đệm argo-aws, 0 request")
        k, g, _ = dem(lambda: argo.aws(A3))  # không node ES: không đủ tọa độ, đường lùi tree + ES
        check(not k.get("loi") and len(g) == 2, f"(a) {A3} bảng còn nhưng thiếu tọa độ: {len(g)} request (tree + ES)")

        # (a) đệm bảng hết hạn, argo-tv ấm: ≤ 2 (tree + ES), không GET danh sách
        nguoi()
        for a in (A1, A2, A3):
            k, g, c = dem(lambda a=a: argo.aws(a))
            check(not k.get("loi") and len(g) <= 2 and not any(x[1] == "/api/v1/applications" for x in g), f"(a) {a} đệm bảng nguội, argo-tv ấm: {len(g)} request (≤ 2, không danh sách)")
            check(not any("app-ds" in x for x in c), f"(a) {a}: không con app-ds")
        # argo-tv nguội: đường lùi app-ds được phép (không assert số)
        nguoi()
        runner.delete_buffer("argo-tv")
        check(not argo.aws(A1).get("loi"), "(a) argo-tv nguội: vẫn đọc được (app-ds cho phép)")

        # (b) khoá AWS bằng bản cũ (Why?), cả khi bảng còn và khi đệm nguội
        for a in (A1, A2, A3):
            nguoi()
            argo.table("SIT", True)
            cu = aws_cu(a)
            nguoi()
            argo.table("SIT", True)
            moi_ = argo.aws(a, True).get("aws")
            nguoi()
            lui = argo.aws(a, True).get("aws")
            check(cu and moi_ == cu == lui, f"(b) {a}: Why? {cu!r}, aws (tọa độ bảng) {moi_!r}, aws (đường lùi) {lui!r}")
        check(argo.aws(A1, True)["aws"] == "sit/cfm/bff-portal, sit/cfm/shared", "(b) dataFrom rồi data, bỏ trùng giữ thứ tự")

        # (c) app chỉ có trong argo-ngoai: từ chối khong-app, không GET ES
        with du_an.guard:
            runner.memory[runner.counter_lock("argo-ngoai")] = (time.time() + 600, {NGOAI: ("SIT", time.time())})
        check(argo.read_target_doc(NGOAI)[1] is None, "(c) tiền đề: đường đọc Why? (read_target_doc) mở được app ngoài")
        k, g, c = dem(lambda: argo.aws(NGOAI, True))
        check(k.get("loi") == "khong-app" and not es_get(g) and not any("es-aws" in x for x in c), f"(c) app ngoài Project: {k.get('loi')!r}, {len(es_get(g))} GET ES, con {[x[2] for x in c if len(x) > 2]}")

        # (d) ES 403, 404, 500: aws rỗng, không loi; tree 403 của cả app: loi quyen
        argo.table("SIT", True)
        for code in (403, 404, 500):
            MODE["bff-portal-es"] = code
            k = argo.aws(A1, True)
            check(k.get("aws") == "" and "loi" not in k, f"(d) ES {code}: {json.dumps(k, ensure_ascii=False)}")
        MODE.pop("bff-portal-es")
        nguoi()
        MODE["tree:" + A1] = 403
        k = argo.aws(A1, True)
        check(k.get("loi") == "quyen", f"(d) tree 403 (đường lùi): loi {k.get('loi')!r}")
        MODE.pop("tree:" + A1)

        # (e) sau ghi: trong 10 s đọc lại không trả khoá cũ
        def doi(key):
            ES[("sit", "bff-portal-es")] = {"dataFrom": [{"extract": {"key": key}}]}

        def ghi_sync():
            p = argo.sync_plan(A1)
            return argo.sync_run(p.get("ma", ""), "SIT", "")

        def ghi_xoa():
            jid = "aws707"
            with argo_xoa.jobs_lock:
                argo_xoa.jobs[jid] = {"du_an": du_an.code(), "app": A1, "xong": False, "ket_qua": "", "cau": "", "buoc": [], "nguyen_nhan": None}
            argo_xoa.work(jid, {"env": "SIT", "app": A1, "repo": "bff-portal", "viec": "pod", "secret": "", "pods": [], "tat_ca": [], "rs": ""}, (du_an.code(), A1))
            return argo_xoa.jobs[jid]

        for i, (ten, ghi) in enumerate((("Sync", ghi_sync), ("Hard refresh", lambda: argo.hard_refresh(A1)), ("argo_xoa cuối việc", ghi_xoa))):
            doi(f"sit/cu/{i}")
            argo.table("SIT", True)
            check(argo.aws(A1, True)["aws"] == f"sit/cu/{i}", f"(e) {ten}: tiền đề khoá cũ trong đệm")
            doi(f"sit/moi/{i}")
            r = ghi()
            check(isinstance(r, dict) and (r.get("ok") or r.get("xong")), f"(e) {ten}: ghi xong {json.dumps(r, ensure_ascii=False)[:120]}")
            check(argo.aws(A1)["aws"] == f"sit/moi/{i}", f"(e) {ten}: đọc lại trong 10 s ra khoá mới")
finally:
    sv.shutdown()
    shutil.rmtree(T, ignore_errors=True)

print(f"\n{len(FAIL)} sai" if FAIL else "\nargo_aws.py: tất cả đúng")
sys.exit(1 if FAIL else 0)
