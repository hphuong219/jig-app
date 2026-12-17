#!/usr/bin/env python3
"""argo_cau_midnight.py — Jig Midnight FR-192 đến FR-199 phần cầu (AC-285, AC-288, AC-289, AC-291, AC-292): man/argo/cau và argo_token.py (tiến trình con)
chạy thật với skill argo thật của repo (bo-skill/argo) và HAI Argo giả trên 127.0.0.1 (cụm NON-PROD và cụm PROD, đếm token theo cổng).

    python3 man/argo/tests/argo_cau_midnight.py

- AC-285: GET /argo/bang: app của một env kèm pod (ready/replicas, status), ReplicaSet đang chạy, Secret, ExternalSecret; resource-tree song song tối đa 6; app Missing 0 pod;
  một app đọc cây hỏng (403) thì chỉ app đó mang cay_loi; câu health che secret.
- AC-288: Restart pods = xoá đúng ReplicaSet đang chạy (RS cũ replicas 0 không bị đụng), chờ RS dựng lại và pod mới Ready; can-i no thì từ chối; RS biến mất thì không xoá.
- AC-289: GET /argo/links: Service http://<svc>.<ns>.svc.cluster.local:<port><context path>, HTTPRoute theo listener (https chỉ khi route gắn listener https); không có route.
- AC-291: Live tail: mỗi dòng che rồi mới đẩy, dòng 2 000 ký tự cắt, giờ của Argo đi kèm; trang huỷ thì tiến trình con chết (đếm); luồng đứt giữa chừng báo lỗi.
- AC-292: PREPROD theo PREPROD uses = PROD đi cụm PROD bằng token PROD; cổng NON-PROD không bao giờ thấy token PROD và ngược lại; PROD không có địa chỉ: Not set, không gọi.
- FR-171: Sync, Reload, Restart, Delete pod gõ đúng tên env ở mọi env, không hỏi mã; server chốt theo env của kế hoạch (PLAN_ENV).
- AC-511 (FR-275): ánh xạ app -> (repo, env) «argo-tv» sống 10 phút; bảng đã đọc thì Why?, Links, Sync mở, Hard refresh, Restart mở không GET danh sách app;
  mục quá 10 phút, Project khác, repo bỏ khỏi Project, after_project_switch thì không dùng mục.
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
T = Path(tempfile.mkdtemp(prefix="jig-argo-mn-"))
LOCK = threading.Lock()
TOK = {}  # cổng -> {token thấy}
GOI = []  # (cổng, phương thức, đường, query thô)
SONG = {"mo": 0, "dong": 0}  # luồng follow đang mở / đã đóng ở Argo giả
uid = [0]
DELAY = 0.15


def new_uid():
    uid[0] += 1
    return f"u{uid[0]}"


def iso(s):
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() - s))


def pod(ten, rs, health="Healthy", reason="", restart=0, ns="sit"):
    info = [{"name": "Restart Count", "value": str(restart)}] + ([{"name": "Status Reason", "value": reason}] if reason else [])
    return {"kind": "Pod", "version": "v1", "group": "", "name": ten, "namespace": ns, "uid": new_uid(), "health": {"status": health}, "info": info, "createdAt": iso(600),
            "parentRefs": [{"kind": "ReplicaSet", "name": rs, "namespace": ns, "group": "apps"}]}


def rs(ten, ns="sit", s=3600):
    return {"kind": "ReplicaSet", "version": "v1", "group": "apps", "name": ten, "namespace": ns, "uid": new_uid(), "createdAt": iso(s), "health": {"status": "Healthy"}}


def app(ten, health, sync, tag, msg="", ns="sit"):
    return {"metadata": {"name": ten}, "spec": {"project": "cfm", "destination": {"namespace": ns}, "source": {"targetRevision": "main", "path": "k8s"}},
            "status": {"sync": {"status": sync, "revision": "f" * 40}, "health": {"status": health, **({"message": msg} if msg else {})},
                       "summary": {"images": [f"reg/{ten.split('-', 2)[2]}:{tag}"]},
                       "operationState": {"phase": "Succeeded", "finishedAt": iso(300), "startedAt": iso(320), "operation": {"initiatedBy": {"username": "lan"}}}}}


def live(obj):
    return json.dumps(obj)


NP = {  # cụm NON-PROD
    "sit-cfm-bff-portal": app("sit-cfm-bff-portal", "Degraded", "OutOfSync", "rc-1.2.0", "Back-off; DB_PASSWORD=khong-duoc-lot"),
    "sit-cfm-marketplace-web": app("sit-cfm-marketplace-web", "Missing", "OutOfSync", "rc-2.0.0"),
    "sit-cfm-conversation": app("sit-cfm-conversation", "Healthy", "Synced", "rc-3.0.0"),
}
PR = {"preprod-cfm-bff-portal": app("preprod-cfm-bff-portal", "Healthy", "Synced", "rc-1.1.0", ns="pp")}  # cụm PROD (PREPROD uses PROD)
NODES = {
    "sit-cfm-bff-portal": [rs("bff-portal-old", s=90000), rs("bff-portal-7f9c"), pod("bff-portal-7f9c-aaaaa", "bff-portal-7f9c", "Degraded", "CrashLoopBackOff", 14),
                           pod("bff-portal-7f9c-bbbbb", "bff-portal-7f9c"),
                           {"kind": "Secret", "version": "v1", "group": "", "name": "bff-portal-env", "namespace": "sit", "uid": new_uid(), "parentRefs": [{"kind": "ExternalSecret", "name": "bff-portal-es", "namespace": "sit"}]},
                           {"kind": "Deployment", "version": "v1", "group": "apps", "name": "bff-portal", "namespace": "sit", "uid": new_uid(), "health": {"status": "Degraded"}}],
    "sit-cfm-marketplace-web": [],
    "sit-cfm-conversation": "403",
    "preprod-cfm-bff-portal": [rs("bff-portal-pp", "pp"), pod("bff-portal-pp-ccccc", "bff-portal-pp", ns="pp")],
}
MANAGED = {
    "sit-cfm-bff-portal": [{"kind": "Service", "name": "bff-portal", "namespace": "sit", "liveState": live({"spec": {"type": "ClusterIP", "ports": [{"port": 3000}]}})},
                           {"kind": "HTTPRoute", "name": "bff-portal", "namespace": "sit", "liveState": live({"spec": {"hostnames": ["api.sit.example.io"], "parentRefs": [{"name": "gw", "sectionName": "https"}],
                                                                                                                "rules": [{"matches": [{"path": {"value": "/bff-portal/"}}], "backendRefs": [{"name": "bff-portal", "port": 3000}]}]}})}],
    "sit-cfm-marketplace-web": [{"kind": "Service", "name": "marketplace-web", "namespace": "sit", "liveState": live({"spec": {"ports": [{"port": 80}]}})},
                                {"kind": "HTTPRoute", "name": "web", "namespace": "sit", "liveState": live({"spec": {"hostnames": ["sit.example.io"], "parentRefs": [{"name": "gw", "port": 80}],
                                                                                                                    "rules": [{"backendRefs": [{"name": "marketplace-web", "port": 80}]}]}})}],
    "sit-cfm-conversation": [{"kind": "Service", "name": "conversation", "namespace": "sit", "liveState": live({"spec": {"ports": [{"port": 3000}]}})}],
}
CAN = {"value": "yes"}
MODE = {}


def tick_rs(app_, name):
    """Deployment dựng lại ReplicaSet cùng tên (cùng pod-template-hash, M-A2), pod mới Progressing rồi Healthy."""
    def dung():
        with LOCK:
            NODES[app_].append(rs(name, s=1))
            for k in ("x1", "x2"):
                NODES[app_].append(pod(f"{name}-{k}{uid[0]}", name, "Progressing", "ContainerCreating"))

        def san():
            with LOCK:
                for n in NODES[app_]:
                    if n["kind"] == "Pod" and n["name"].startswith(name + "-x"):
                        n["health"] = {"status": "Healthy"}
                        n["info"] = [{"name": "Restart Count", "value": "0"}]
        threading.Timer(DELAY, san).start()
    threading.Timer(DELAY, dung).start()


def make(store, port_name):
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

        def seen(self):
            a = self.headers.get("Authorization", "")
            with LOCK:
                TOK.setdefault(port_name, set()).add(a[7:])
                GOI.append((port_name, self.command, self.path.split("?")[0], urllib.parse.urlparse(self.path).query))

        def do_GET(self):
            self.seen()
            u = urllib.parse.urlparse(self.path)
            q = {k: v[0] for k, v in urllib.parse.parse_qs(u.query).items()}
            n = u.path.removeprefix("/api/v1/applications/").split("/")
            if u.path == "/api/v1/applications":
                return self.tra(200, {"items": list(store.values())})
            if u.path.startswith("/api/v1/account/can-i/"):
                return self.tra(200, dict(CAN))
            if n[0] not in store:
                return self.tra(404, {"message": "not found"})
            if MODE.get("app403") == n[0] and len(n) == 1:  # FR-217: token thiếu quyền đọc app
                return self.tra(403, {"message": "permission denied"})
            tail = n[1] if len(n) > 1 else ""
            if tail == "resource-tree":
                with LOCK:
                    v = NODES.get(n[0])
                    if v == "403":
                        return self.tra(403, {"message": "permission denied"})
                    return self.tra(200, {"nodes": [dict(x) for x in v]})
            if tail == "managed-resources":
                return self.tra(200, {"items": MANAGED.get(n[0], [])})
            if tail == "logs":
                return self.logs(q)
            if tail == "events":
                return self.tra(200, {"items": []})
            if tail == "resource":
                if q.get("kind") == "Pod":
                    return self.tra(200, {"manifest": json.dumps({"metadata": {"name": q["resourceName"]}, "spec": {"containers": [{"name": "app"}]}, "status": {"containerStatuses": [{"restartCount": 0}]}})})
                if q.get("kind") == "ExternalSecret":
                    return self.tra(200, {"manifest": json.dumps({"spec": {"dataFrom": [{"extract": {"key": "sit/bff-portal"}}]}})})
                return self.tra(404, {"message": "no"})
            return self.tra(200, store[n[0]])

        def logs(self, q):
            rows = ["boot ok", "login password=hunter2 ok", "x" * 3000]
            if q.get("follow") != "true":
                body = "".join(json.dumps({"result": {"content": r, "timeStampStr": "2026-11-30T09:00:0%d.5Z" % i}}) + "\n" for i, r in enumerate(rows)) + json.dumps({"result": {"content": "", "last": True}}) + "\n"
                b = body.encode()
                self.send_response(200)
                self.send_header("Content-Length", str(len(b)))
                self.end_headers()
                self.wfile.write(b)
                return None
            with LOCK:
                SONG["mo"] += 1
            self.send_response(200)
            self.send_header("Connection", "close")
            self.end_headers()
            self.close_connection = True
            try:
                for i, r in enumerate(rows):
                    self.wfile.write((json.dumps({"result": {"content": r, "timeStampStr": "2026-11-30T09:00:0%d.5Z" % i}}) + "\n").encode())
                    self.wfile.flush()
                if MODE.get("dut"):  # luồng đứt giữa chừng: đóng mà không có dòng cuối
                    return None
                for i in range(600):  # follow: mỗi 50 ms một dòng mới, tới khi bên kia thôi đọc
                    time.sleep(0.05)
                    self.wfile.write((json.dumps({"result": {"content": f"tick {i} token=bi-mat-{i}", "timeStampStr": iso(0)}}) + "\n").encode())
                    self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError, OSError):
                pass
            finally:
                with LOCK:
                    SONG["dong"] += 1
            return None

        def do_POST(self):  # AC-323: POST /applications/<app>/sync nhận ngay, không đổi gì; AC-389: MODE sync403 thì 403
            self.seen()
            self.rfile.read(int(self.headers.get("Content-Length") or 0))
            if MODE.get("sync403"):
                return self.tra(403, {"message": "permission denied"})
            return self.tra(200, {})

        def do_DELETE(self):
            self.seen()
            u = urllib.parse.urlparse(self.path)
            q = {k: v[0] for k, v in urllib.parse.parse_qs(u.query).items()}
            n = u.path.removeprefix("/api/v1/applications/").split("/")
            kind, name = q.get("kind"), q.get("resourceName")
            if q.get("force") != "false" or q.get("orphan") != "false":
                return self.tra(400, {"message": "bad"})
            if MODE.get("del403"):  # AC-389: RBAC chi tiết của Argo 3.x từ chối xoá resource con dù can-i yes
                return self.tra(403, {"message": "permission denied"})
            with LOCK:
                old = next((x for x in NODES[n[0]] if isinstance(x, dict) and x["kind"] == kind and x["name"] == name), None)
                if not old:
                    return self.tra(404, {"message": "not found"})
                NODES[n[0]].remove(old)
                if kind == "ReplicaSet":  # xoá RS: pod của nó dừng cùng lúc
                    NODES[n[0]] = [x for x in NODES[n[0]] if not (x["kind"] == "Pod" and any(r.get("name") == name for r in x.get("parentRefs") or []))]
            if kind == "ReplicaSet":
                tick_rs(n[0], name)
            return self.tra(200, {})
    return H


def serve(store, name):
    sv = ThreadingHTTPServer(("127.0.0.1", 0), make(store, name))
    sv.daemon_threads = True
    threading.Thread(target=sv.serve_forever, daemon=True).start()
    return sv, f"http://127.0.0.1:{sv.server_port}"


svN, URL_N = serve(NP, "np")
svP, URL_P = serve(PR, "pr")

shutil.copytree(G / "bo-skill/argo", T / "goc/.skills/argo")
(T / "goc/devops.env").write_text("")
(T / "bin").mkdir()
(T / "bin/security").write_text("#!/bin/sh\nexit 44\n")
(T / "bin/security").chmod(0o755)
jwt = lambda who: "x." + base64.urlsafe_b64encode(json.dumps({"exp": time.time() + 7200, "sub": who}).encode()).decode().rstrip("=") + ".y"  # noqa: E731
J_NP, J_PR = jwt("np"), jwt("pr")
(T / "argo.token").write_text(J_NP)
for k in ("ARGO_PROD_URL", "ARGO_URL", "ARGO_PROD_TOKEN", "ARGO_NONPROD_TOKEN", "HTTPS_PROXY", "HTTP_PROXY", "https_proxy", "http_proxy", "JIG_PREPROD_USES"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_AWS_PY=str(T / "khong-co.py"),
                  CAU_ARGO_TOKEN=str(T / "argo.token"), ARGO_NONPROD_URL=URL_N, JIG_SECURITY_BIN=str(T / "bin/security"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"),
                  PATH=str(T / "bin") + ":" + os.environ["PATH"], NO_PROXY="127.0.0.1")

import du_an  # noqa: E402
import keychain  # noqa: E402
import to_chuc  # noqa: E402
from cau import activity, confirm, routes, runner  # noqa: E402
from man.argo.cau import argo, argo_log, argo_xoa  # noqa: E402
from nguon.argo import cum  # noqa: E402

argo_xoa.POLL, argo_xoa.POD_WAIT = 0.05, 4
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:900] if not ok else ""))
    sai += not ok


def wait_job(i, s=20):
    end, t = time.time() + s, {}
    while time.time() < end:
        t = argo_xoa.progress(i)
        if t.get("xong"):
            break
        time.sleep(0.05)
    return t


try:
    # ── AC-285: bảng một env ──
    t = argo.table("SIT")
    apps = {a["ten"]: a for a in t.get("apps") or []}
    b = apps.get("sit-cfm-bff-portal") or {}
    check("AC-285", "GET /argo/bang?env=SIT: app của env kèm nhóm (Backend, Web), namespace, tag, health, sync, Last sync, ai sync",
          not t.get("loi") and b.get("nhom") == "boundaries" and (apps.get("sit-cfm-marketplace-web") or {}).get("nhom") == "experiences" and b.get("ns") == "sit"
          and b.get("tag") == "rc-1.2.0" and b.get("health") == "Degraded" and b.get("sync") == "OutOfSync" and b.get("ai") == "lan" and b.get("luc"), t)
    check("AC-285", "pod mỗi app từ resource-tree: tên, status (Status Reason), ready, số restart; ReplicaSet đang chạy là RS có pod, không phải RS cũ",
          [(p["ten"], p["tt"], p["ready"], p["khoi_dong"]) for p in b.get("pods", [])] == [("bff-portal-7f9c-aaaaa", "CrashLoopBackOff", False, 14), ("bff-portal-7f9c-bbbbb", "Running", True, 0)]
          and b.get("rs") == "bff-portal-7f9c" and b.get("secret") == "bff-portal-env" and b.get("es") == "bff-portal-es" and b.get("deploy") == "bff-portal", b)
    w = apps.get("sit-cfm-marketplace-web") or {}
    check("AC-285", "app Missing: 0 pod, không lỗi", w.get("health") == "Missing" and w.get("pods") == [] and not w.get("cay_loi"), w)
    c = apps.get("sit-cfm-conversation") or {}
    check("AC-285", "một app đọc cây hỏng (403): chỉ app đó mang cay_loi, các app khác vẫn có pod", c.get("cay_loi") == "quyen" and c.get("pods") == [] and b.get("pods"), c)
    check("AC-252", "câu health che secret trước khi tới trang", "khong-duoc-lot" not in json.dumps(t) and "[hidden by Jig]" in b.get("chu", ""), b.get("chu"))
    check("M-A7", "chip token theo cụm của env, không token", t.get("token") == {"cum": "nonprod", "co": True, "con_phut": t["token"]["con_phut"], "not_set": False} and J_NP not in json.dumps(t), t.get("token"))
    n0 = len([g for g in GOI if g[2].endswith("/resource-tree")])
    t2 = argo.table("SIT")
    check("AC-285", "đệm 20 giây: đọc lại ngay không gọi Argo", t2 == t and len([g for g in GOI if g[2].endswith("/resource-tree")]) == n0)
    check("AC-285", "đọc song song có trần: TREE_PAR = 6 lời gọi resource-tree cùng lúc", (G / "argo_token.py").read_text().count("TREE_PAR = 6") == 1)
    check("FR-192", "env lạ của Project: từ chối, không gọi Argo", argo.table("QA").get("loi") == "env")
    n1 = len([g for g in GOI if g[2].endswith("/resource-tree")])
    r1 = argo.table("SIT", True, b.get("repo") or "")
    check("FR-193", "GET /argo/bang?repo=…&moi=1 (trang đọc lại dòng đang chạy việc ghi): chỉ app của repo đó, một resource-tree, bỏ đệm; đệm cả bảng giữ nguyên",
          [a["ten"] for a in r1.get("apps") or []] == ["sit-cfm-bff-portal"] and [(p["ten"], p["tt"]) for p in r1["apps"][0]["pods"]] == [(p["ten"], p["tt"]) for p in b["pods"]]
          and len([g for g in GOI if g[2].endswith("/resource-tree")]) == n1 + 1 and argo.table("SIT") == t, r1)
    check("FR-193", "repo ngoài Project: từ chối, không gọi Argo", argo.table("SIT", True, "khong-co-repo").get("loi") == "repo" and len([g for g in GOI if g[2].endswith("/resource-tree")]) == n1 + 1)

    # ── Cột Argo của màn Jenkins (nguon/argo/anh): image từng pod, chỉ ảnh khớp repo (không lấy sidecar), bỏ digest; không token ──
    from nguon.argo import anh  # noqa: E402
    with LOCK:
        for n in NODES["sit-cfm-bff-portal"]:
            if n["kind"] == "Pod":
                n["images"] = ["reg/istio-proxy:1.20", "reg/bff-portal:rc-1.2.0@sha256:" + "a" * 64]
    k = anh.rollout("SIT", ["bff-portal", "khong-co-repo"], True)
    a = (k.get("app") or {}).get("bff-portal") or {}
    check("JK-ARGO", "GET /jenkins/argo: sync, health, tag của app và tag từng pod (ảnh khớp repo, bỏ digest); repo ngoài Project bị bỏ; không token",
          a.get("tag") == "rc-1.2.0" and a.get("sync") == "OutOfSync" and a.get("health") == "Degraded"
          and [(p["ten"], p["tt"], p["ready"], p["tag"]) for p in a.get("pods") or []] == [("bff-portal-7f9c-aaaaa", "CrashLoopBackOff", False, "rc-1.2.0"), ("bff-portal-7f9c-bbbbb", "Running", True, "rc-1.2.0")]
          and J_NP not in json.dumps(k), k)
    check("JK-ARGO", "env lạ, không repo nào của Project: từ chối, không gọi Argo", anh.rollout("QA", ["bff-portal"]).get("loi") == "env" and anh.rollout("SIT", ["x"]).get("loi") == "repo")
    check("JK-ARGO", "bảng của màn Argo không mang tag từng pod (chỉ trường đã khai)", all("tag" not in p for p in (argo.table("SIT", True).get("apps") or [{}])[0].get("pods") or []))

    # ── Setup › Workspaces bỏ tick «Used»: màn Argo không đọc repo đó (bảng một env và bảng mọi env) ──
    from cau import project  # noqa: E402
    ED = {"ma": "eduai", "ten": "EduAI", "sm_tag": "eduai", "doi_chieu": False, "envs": ["SIT", "UAT"],
          "repos": {r: {"nhom": "svc", "jenkins": "AEH/eduai/{env}/" + r, "gitlab": "aeh/eduai/" + r} for r in ("ai-store", "eaw-payment", "workshop-web")}}
    keep = du_an.code()
    ok_add = du_an.add(ED, select=False)
    seen, real_child, real_run = [], argo.child, argo.subprocess.run
    argo.child = lambda *params, **kw: (seen.append(params), {"apps": [], "trung": {}, "khong": []})[1]
    argo.subprocess.run = lambda args, **kw: ((seen.append(tuple(args)), type("R", (), {"stdout": json.dumps({"bang": {}}), "returncode": 0})())[1]
                                              if len(args) > 1 and str(args[1]).endswith("argo_token.py") else real_run(args, **kw))
    try:
        off = project.repos_used("eduai", ["ai-store"])
        with du_an.scope("eduai"):
            argo.table("SIT", True)
            argo.argo_list(True)
            only_off = argo.table("SIT", True, "ai-store")
    finally:
        argo.child, argo.subprocess.run = real_child, real_run
        project.repos_used("eduai", [])
        du_an.delete("eduai")
    check("WS-USED", "bỏ tick ai-store: bảng Argo một env và bảng mọi env chỉ gửi repo đang dùng",
          ok_add and du_an.code() == keep and off == {"ok": True} and len(seen) == 2 and all("ai-store" not in x and "eaw-payment" in x and "workshop-web" in x for x in seen), seen)
    check("WS-USED", "đọc lại riêng dòng của repo đã tắt: từ chối như repo ngoài Project", only_off.get("loi") == "repo", only_off)

    # ── AC-289: Service links ──
    k = argo.links("sit-cfm-bff-portal")
    check("AC-289", "Service: http://<svc>.<ns>.svc.cluster.local:<port><context path của HTTPRoute>", k.get("svc") == [{"ten": "bff-portal", "ns": "sit", "kieu": "ClusterIP", "url": "http://bff-portal.sit.svc.cluster.local:3000/bff-portal", "port": 3000}], k)
    check("AC-289", "HTTPRoute gắn listener https: https://<host><prefix>", [r["url"] for r in k.get("route") or []] == ["https://api.sit.example.io/bff-portal/"], k)
    k = argo.links("sit-cfm-marketplace-web")
    check("AC-289", "route không khai TLS: http, không bịa https; path mặc định /", [r["url"] for r in k.get("route") or []] == ["http://sit.example.io/"] and k["svc"][0]["url"] == "http://marketplace-web.sit.svc.cluster.local:80", k)
    k = argo.links("sit-cfm-conversation")
    check("AC-289", "không có HTTPRoute: route rỗng (trang ghi No HTTPRoute…)", k.get("route") == [] and len(k.get("svc") or []) == 1, k)
    check("AC-289", "app ngoài bảng của Project: từ chối", argo.links("sit-khac-x").get("loi") == "khong-app")

    # ── AC-291: Live tail ──
    class FakeH:
        def __init__(self, stop_after=None):
            self.out, self.n, self.stop, self.code, self.close_connection = b"", 0, stop_after, None, False
            self.wfile = self
            self.headers_sent = []

        def send_response(self, c):
            self.code = c

        def send_header(self, k, v):
            self.headers_sent.append((k, v))

        def end_headers(self):
            pass

        def write(self, b):
            if self.stop is not None and self.n >= self.stop:
                raise BrokenPipeError
            self.out += b
            self.n += b.count(b"\n")

        def flush(self):
            pass

        def _json(self, d, code=200):
            self.out = json.dumps(d).encode()
            self.code = code

    argo.why("sit-cfm-bff-portal", True)
    h = FakeH(stop_after=6)
    th = threading.Thread(target=argo_log.follow, args=(h, "sit-cfm-bff-portal", "bff-portal-7f9c-bbbbb", "app", False, "w1"))
    th.start()
    th.join(20)
    ls = [json.loads(x) for x in h.out.decode().splitlines() if x.strip()]
    check("AC-291", "luồng NDJSON: 200 dòng cuối rồi dòng mới; mỗi dòng che trước khi đẩy (password=, token=), giờ của Argo kèm theo",
          h.code == 200 and ("Content-Type", "application/x-ndjson; charset=utf-8") in h.headers_sent and ls[0] == {"l": "boot ok", "t": "2026-11-30T09:00:00.5Z"}
          and ls[1]["l"] == "login password=[hidden by Jig] ok" and any(x["l"].startswith("tick ") and "[hidden by Jig]" in x["l"] and "bi-mat" not in x["l"] for x in ls), ls[:6])
    check("AC-291", "dòng 3 000 ký tự: che rồi cắt 2 000 ký tự", len(ls[2]["l"]) == 2001 and ls[2]["l"].endswith("…"), len(ls[2]["l"]))
    time.sleep(0.4)
    check("AC-291", "trang huỷ (ghi hỏng): cầu giết tiến trình con, không còn luồng nào sống; Argo giả thấy luồng đóng",
          not th.is_alive() and argo_log.alive() == 0 and not argo_log.streams and SONG["dong"] >= 1, [argo_log.alive(), SONG])
    # một cửa sổ một luồng: luồng mới cùng w giết luồng cũ
    h1, h2 = FakeH(stop_after=400), FakeH(stop_after=3)
    t1 = threading.Thread(target=argo_log.follow, args=(h1, "sit-cfm-bff-portal", "bff-portal-7f9c-bbbbb", "app", False, "w2"))
    t1.start()
    time.sleep(1.5)
    t2_ = threading.Thread(target=argo_log.follow, args=(h2, "sit-cfm-bff-portal", "bff-portal-7f9c-bbbbb", "app", False, "w2"))
    t2_.start()
    t1.join(15)
    t2_.join(15)
    time.sleep(0.3)
    check("AC-291", "một cửa sổ một luồng: luồng mới của cùng cửa sổ giết luồng cũ; xong thì không còn tiến trình con", not t1.is_alive() and not t2_.is_alive() and argo_log.alive() == 0, [argo_log.alive()])
    MODE["dut"] = 1
    h3 = FakeH()
    argo_log.follow(h3, "sit-cfm-bff-portal", "bff-portal-7f9c-bbbbb", "app", False, "w3")
    MODE.pop("dut")
    l3 = [json.loads(x) for x in h3.out.decode().splitlines() if x.strip()]
    check("AC-291", "luồng đứt giữa chừng: dòng cuối là het dut kèm câu, không im lặng", l3[-1].get("het") == "dut" and "stopped" in l3[-1].get("cau", "") and l3[-1].get("cau") and argo_log.alive() == 0, l3[-2:])
    h4 = FakeH()
    argo_log.follow(h4, "sit-cfm-bff-portal", "pod-khong-co", "app", False, "w4")
    check("AC-291", "pod không thuộc app: từ chối JSON, không mở tiến trình con", json.loads(h4.out).get("loi") == "khong-pod" and argo_log.alive() == 0, h4.out[:200])
    v = argo_log.view("sit-cfm-bff-portal", "bff-portal-7f9c-bbbbb", "app", False, False)
    check("FR-198", "GET /argo/log trả giờ của từng dòng (gio) cho cột giờ (M-A3: trang đổi sang giờ của máy)", v.get("gio") == ["2026-11-30T09:00:00.5Z", "2026-11-30T09:00:01.5Z", "2026-11-30T09:00:02.5Z"], v.get("gio"))
    check("FR-198", "/argo/log/song là đường đọc của Project", "/argo/log/song" in routes.PROJECT_GET and "/argo/bang" in routes.PROJECT_GET and "/argo/links" in routes.PROJECT_GET)

    # ── AC-288: Restart pods = xoá ReplicaSet đang chạy ──
    k = argo_xoa.open_plan("sit-cfm-bff-portal", "rs")
    check("AC-288", "kế hoạch Restart pods: RS đang chạy (có pod), không RS cũ replicas 0; số pod; câu gián đoạn; không xoá gì", k.get("rs") == "bff-portal-7f9c" and k.get("so_pod") == 2
          and "The service is unavailable until the new pods are Ready (usually 20–60 s)." in k.get("canh", []) and not [g for g in GOI if g[1] == "DELETE"], k)
    r = argo_xoa.run(k["ma"], "sit", "")
    check("FR-171", "gõ sai tên env (chữ thường): không xoá, giữ hộp", r.get("loi") == "sai-env" and r.get("giu") and not [g for g in GOI if g[1] == "DELETE"], r)
    # Activity và bỏ đệm phải xong TRƯỚC khi tiến độ báo xong (trang thấy xong là đọc lại bảng, Why?; test đọc Activity ngay): ghi lại xong lúc gọi log_action
    luc_ghi, goc_log = [], argo_xoa.activity.log_action
    argo_xoa.activity.log_action = lambda *a, **kw: (luc_ghi.append([x["xong"] for x in argo_xoa.jobs.values()][-1]), goc_log(*a, **kw))[1]
    try:
        with du_an.scope(du_an.code()):
            r = argo_xoa.run(k["ma"], "SIT", "")
        j = wait_job(r.get("id", ""))
    finally:
        argo_xoa.activity.log_action = goc_log
    check("FR-193", "việc ghi xong: Activity đã ghi và đệm bảng, Why? đã bỏ trước khi tiến độ báo xong (không đọc phải dữ liệu cũ)", luc_ghi == [False], luc_ghi)
    dels = [g for g in GOI if g[1] == "DELETE"]
    check("AC-288", "xoá đúng RS đang chạy (một DELETE kind ReplicaSet), không hỏi mã (Q-M2)", r.get("ok") and len(dels) == 1, [r, dels])
    buoc = [(x["ten"], x["tt"]) for x in j.get("buoc") or []]
    check("AC-288", "các bước: Delete ReplicaSet → ReplicaSet <rs> made again (cùng tên, M-A2) → Pod 1/2 Ready → Pod 2/2 Ready, xong ok",
          j.get("ket_qua") == "ok" and buoc == [("Delete ReplicaSet", "xong"), ("ReplicaSet bff-portal-7f9c made again", "xong"), ("Pod 1/2 Ready", "xong"), ("Pod 2/2 Ready", "xong")], j)
    with LOCK:
        names = [x["name"] for x in NODES["sit-cfm-bff-portal"] if x["kind"] == "ReplicaSet"]
    check("AC-288", "RS cũ replicas 0 không bị đụng", "bff-portal-old" in names, names)
    CAN["value"] = "no"
    argo.can_i_forget()  # AC-514: đường ghi dùng câu can-i đệm ≤ 60 s (của lần Restart vừa rồi); ca này hỏi lại
    k = argo_xoa.open_plan("sit-cfm-bff-portal", "rs")
    check("AC-288", "can-i trả no: từ chối kèm câu, không xoá", k.get("loi") == "quyen" and "cannot delete" in k.get("cau", ""), k)
    CAN["value"] = "yes"
    argo.can_i_forget()
    k = argo_xoa.open_plan("sit-cfm-bff-portal", "rs")
    with LOCK:
        NODES["sit-cfm-bff-portal"] = [x for x in NODES["sit-cfm-bff-portal"] if not (x["kind"] == "ReplicaSet" and x["name"] == k.get("rs"))]
    n_del = len([g for g in GOI if g[1] == "DELETE"])
    with du_an.scope(du_an.code()):
        r = argo_xoa.run(k["ma"], "SIT", "")
    check("AC-288", "RS của kế hoạch không còn: không xoá gì, có kế hoạch mới", r.get("loi") == "doi" and len([g for g in GOI if g[1] == "DELETE"]) == n_del, r)

    # ── FR-171: luật xác nhận của các đường ghi Argo ──
    check("FR-171", "server chốt gõ env theo kế hoạch của /argo/sync, /argo/xoa (PLAN_ENV); Sync gõ ở mọi env (TYPE_ALWAYS); không đường Argo nào cần mã",
          "/argo/sync" in routes.PLAN_ENV and "/argo/xoa" in routes.PLAN_ENV and "/argo/sync" in confirm.TYPE_ALWAYS
          and not any(p.startswith("/argo") for p in confirm.CODE))
    k = argo.sync_plan("sit-cfm-bff-portal")
    check("FR-171", "Sync gõ sai hoa thường: không gửi, giữ hộp", argo.sync_run(k["ma"], "sit", "").get("giu") and not [g for g in GOI if g[2].endswith("/sync")], k)

    # ── FR-217 (AC-328): Hard refresh = đúng một GET ?refresh=hard, không ghi, không Activity (Q-5), chỉ log cầu ──
    tt = T / "tt.jsonl"
    tt_truoc = tt.read_text() if tt.is_file() else ""
    n0 = len(GOI)
    k = argo.hard_refresh("sit-cfm-conversation")
    moi = [g for g in GOI[n0:] if g[0] == "np"]
    check("AC-328", "Hard refresh: đúng 1 GET /api/v1/applications/<app>?refresh=hard, 0 POST/PUT/PATCH/DELETE; trả ok kèm health, sync",
          k.get("ok") is True and k.get("env") == "SIT" and k.get("health") == "Healthy" and k.get("sync") == "Synced"
          and [(g[1], g[2], g[3]) for g in moi] == [("GET", "/api/v1/applications/sit-cfm-conversation", "refresh=hard")], [k, moi])
    check("AC-328", "Q-5: không có dòng Activity mới; log cầu có ARGO-REFRESH SIT <app> ok",
          (tt.read_text() if tt.is_file() else "") == tt_truoc and "ARGO-REFRESH SIT sit-cfm-conversation ok" in (T / "nk.log").read_text())
    check("AC-328", "đường mới không kế hoạch, không gõ env: /argo/lam-moi ngoài PLANS, PLAN_ENV, TYPE_ALWAYS; có trong ROUTES, SCOPE project_post",
          "/argo/lam-moi" not in routes.PLAN_ENV and "/argo/lam-moi" not in confirm.TYPE_ALWAYS and ("POST", "/argo/lam-moi") in routes.ROUTES
          and "/argo/lam-moi" in routes.PROJECT_POST and "/argo/lam-moi" not in routes.PLANS)
    MODE["app403"] = "sit-cfm-conversation"
    try:
        k = argo.hard_refresh("sit-cfm-conversation")
    finally:
        MODE.pop("app403", None)
    check("AC-328", "403: loi quyen kèm câu READ_TEXT, log cầu ghi quyen", k.get("loi") == "quyen" and "cannot read this app" in k.get("cau", "")
          and "ARGO-REFRESH SIT sit-cfm-conversation quyen" in (T / "nk.log").read_text(), k)
    n0 = len(GOI)
    kx = argo.hard_refresh("sit-khac-x")
    check("AC-328", "app ngoài bảng của Project: khong-app, không gọi Argo cho app đó (AC-511: tên lạ không có trong ánh xạ thì chỉ đọc lại danh sách, đường cũ)",
          kx.get("loi") == "khong-app" and all(g[2] == "/api/v1/applications" for g in GOI[n0:]), [kx, GOI[n0:]])

    # ── AC-292, AC-381 (FR-237): PREPROD uses PROD → cụm PROD, token Argo PROD của Keychain (không còn phiên PROD) ──
    os.environ["JIG_PREPROD_USES"] = "prod"
    t = argo.table("PREPROD")
    check("FR-172", "PROD chưa có địa chỉ: env của cụm PROD báo Not set, không gọi Argo nào, không đệm", t.get("loi") == "chua-dat" and t.get("not_set") and "Not set" in t.get("cau", "")
          and not [g for g in GOI if g[0] == "pr"], t)
    os.environ["ARGO_PROD_URL"] = URL_P
    t = argo.table("PREPROD")
    check("AC-292", "chưa có token Argo PROD trong Keychain: dang-nhap, chip Not signed in, không gửi token nào tới cụm PROD", t.get("loi") == "dang-nhap" and t["token"]["co"] is False and t["token"]["cum"] == "prod"
          and not TOK.get("pr"), t)

    def kc(tok):
        """security giả: Keychain có ARGO_PROD_TOKEN = tok (cầu và tiến trình con đều đọc qua JIG_SECURITY_BIN)."""
        (T / "bin/security").write_text('#!/bin/sh\ncase "$*" in *ARGO_PROD_TOKEN*) printf "%s\\n" "' + tok + '"; exit 0;; esac\nexit 44\n')
        keychain.forget("ARGO_PROD_TOKEN")  # AC-718 (AC-502): cầu đệm cờ/exp 20 s; Setup ghi qua keychain.put (tự forget), ở đây thay security sau lưng cầu
    kc(J_PR)
    t = argo.table("PREPROD", True)
    a = (t.get("apps") or [{}])[0]
    check("AC-292", "Keychain có token Argo PROD: đọc cụm PROD bằng token đó; pod của app", not t.get("loi") and a.get("ten") == "preprod-cfm-bff-portal" and a.get("rs") == "bff-portal-pp" and len(a.get("pods") or []) == 1
          and t["token"] == {"cum": "prod", "co": True, "con_phut": t["token"]["con_phut"], "not_set": False} and J_PR not in json.dumps(t), t)
    k = argo.links("preprod-cfm-bff-portal")
    check("AC-292", "đường đọc khác (links) của env cụm PROD cũng đi cụm PROD", "svc" in k and not k.get("loi"), k)
    check("AC-292", "token không lẫn: cổng NON-PROD chỉ thấy token NON-PROD, cổng PROD chỉ thấy token PROD", TOK.get("np") == {J_NP} and TOK.get("pr") == {J_PR}, {x: [y[-8:] for y in v] for x, v in TOK.items()})
    het = "x." + base64.urlsafe_b64encode(json.dumps({"exp": time.time() - 60}).encode()).decode().rstrip("=") + ".y"
    kc(het)
    n_pr = len([g for g in GOI if g[0] == "pr"])
    t = argo.table("PREPROD", True)
    check("AC-292", "token Argo PROD hết hạn: dang-nhap, chip Not signed in, không gọi cụm PROD", t.get("loi") == "dang-nhap" and t["token"]["co"] is False and len([g for g in GOI if g[0] == "pr"]) == n_pr, t)
    goc = argo.find_app
    argo.find_app = lambda a: ("bff-portal", "PREPROD")
    try:
        k_het = argo.sync_plan("preprod-cfm-bff-portal")
    finally:
        argo.find_app = goc
    check("AC-381", "token Argo PROD hết hạn lúc mở Sync: kieu dang-nhap (trang bật toast hết phiên), không gọi cụm PROD",
          k_het.get("kieu") == "dang-nhap" and len([g for g in GOI if g[0] == "pr"]) == n_pr, k_het)
    J_KC = jwt("kc")
    kc(J_KC)
    n_pr = len([g for g in GOI if g[0] == "pr"])
    t = argo.table("PREPROD", True)
    check("D-18", "Keychain có ARGO_PROD_TOKEN: đọc cụm PROD bằng token của Keychain, chip Signed in theo hạn token",
          not t.get("loi") and t["token"]["co"] is True and t["token"]["cum"] == "prod" and t["token"]["con_phut"] > 60 and J_KC in TOK.get("pr", set())
          and len([g for g in GOI if g[0] == "pr"]) > n_pr and J_KC not in json.dumps(t), t)

    # ── AC-381 (FR-237): không còn chốt phiên PROD; PREPROD trên cụm PROD gõ «PROD» ──
    with LOCK:
        PR["prod-cfm-bff-portal"] = app("prod-cfm-bff-portal", "Healthy", "OutOfSync", "rc-1.0.0", ns="pr")
        NODES["prod-cfm-bff-portal"] = [rs("bff-portal-pr", "pr"), pod("bff-portal-pr-ddddd", "bff-portal-pr", ns="pr")]
    goc, n_pr = argo.find_app, len([g for g in GOI if g[0] == "pr"])
    argo.find_app = lambda a: ("bff-portal", "PROD")
    try:
        kp = argo_xoa.open_plan("prod-cfm-bff-portal", "rs")
        kps = argo.sync_plan("prod-cfm-bff-portal")
        kph = argo.hard_refresh("prod-cfm-bff-portal")
    finally:
        argo.find_app = goc
    check("AC-381", "PROD, token Keychain: mở được kế hoạch Restart và Sync (go PROD, cum prod), Hard refresh chạy; có lời gọi tới cụm PROD",
          kp.get("ma") and kp.get("go") == "PROD" and kp.get("cum") == "prod" and kps.get("ma") and kps.get("go") == "PROD" and kph.get("ok") is True
          and len([g for g in GOI if g[0] == "pr"]) > n_pr, [kp, kps, kph])
    n_pr = len([g for g in GOI if g[0] == "pr"])
    argo.find_app = lambda a: ("bff-portal", "PREPROD")
    try:
        k = argo_xoa.open_plan("preprod-cfm-bff-portal", "rs")
        ks = argo.sync_plan("preprod-cfm-bff-portal")
        kh = argo.hard_refresh("preprod-cfm-bff-portal")
    finally:
        argo.find_app = goc
    check("AC-381", "PREPROD đi cụm PROD: mở được kế hoạch Restart, Sync và Hard refresh chạy (không còn chốt phiên), có lời gọi tới cụm PROD",
          k.get("ma") and ks.get("ma") and kh.get("ok") is True and len([g for g in GOI if g[0] == "pr"]) > n_pr, [k, ks, kh])
    check("AC-381", "kế hoạch PREPROD đi cụm PROD: env PREPROD, go PROD, cum prod (cả Sync và xoá)",
          ks.get("env") == "PREPROD" and ks.get("go") == "PROD" and ks.get("cum") == "prod" and k.get("env") == "PREPROD" and k.get("go") == "PROD", [ks, k])
    pe_s, pe_x = routes.PLAN_ENV["/argo/sync"](), routes.PLAN_ENV["/argo/xoa"]()
    check("AC-381", "confirm.refusal của lõi với PLAN_ENV: gõ «PREPROD» bị từ chối (can_go_env PROD), gõ «PROD» thì qua — cả /argo/sync và /argo/xoa",
          (confirm.refusal("/argo/sync", {"ma": ks["ma"], "xac_nhan": "PREPROD"}, (pe_s.get(ks["ma"]) or {}).get("env")) or {}).get("can_go_env") == "PROD"
          and confirm.refusal("/argo/sync", {"ma": ks["ma"], "xac_nhan": "PROD"}, (pe_s.get(ks["ma"]) or {}).get("env")) is None
          and (confirm.refusal("/argo/xoa", {"ma": k["ma"], "xac_nhan": "PREPROD"}, (pe_x.get(k["ma"]) or {}).get("env")) or {}).get("can_go_env") == "PROD"
          and confirm.refusal("/argo/xoa", {"ma": k["ma"], "xac_nhan": "PROD"}, (pe_x.get(k["ma"]) or {}).get("env")) is None, [pe_s.get(ks["ma"]), pe_x.get(k["ma"])])
    check("AC-381", "routes.PLANS vẫn trả kế hoạch gốc (env PREPROD) cho chốt 409; PLAN_ENV mã lạ thì None",
          routes.PLANS["/argo/sync"]().get(ks["ma"], {}).get("env") == "PREPROD" and routes.PLANS["/argo/sync"]().refusal(ks["ma"]) is None and pe_s.get("khong-co") is None)
    n_post = len([g for g in GOI if g[1] == "POST"])
    r_pp = argo.sync_run(ks["ma"], "PREPROD", "")
    rx_pp = argo_xoa.run(k["ma"], "PREPROD", "")
    check("AC-381", "sync_run và xoá với «PREPROD» ở PREPROD đi cụm PROD: từ chối, giu (sửa ngay trong hộp), câu Type PROD; không POST, không DELETE",
          r_pp.get("giu") and "Type PROD" in r_pp.get("loi", "") and rx_pp.get("giu") and "Type PROD" in rx_pp.get("cau", "")
          and len([g for g in GOI if g[1] == "POST"]) == n_post and not [g for g in GOI if g[1] == "DELETE" and g[0] == "pr"], [r_pp, rx_pp])
    from cau import prod_access  # noqa: E402 — AC-389: danh tính lấy từ đệm C-PROD-1 (AC-371 tự điền)
    with prod_access._lock:
        prod_access._cache[("argo", activity.workspaces_code())] = prod_access._row("argo", "san_sang", danh_tinh="lan@cfm.example", luc=time.time())
    tt = T / "tt.jsonl"
    nk0 = len(tt.read_text().splitlines()) if tt.is_file() else 0
    argo.find_app = lambda a: ("bff-portal", "PREPROD")
    try:
        with du_an.scope(du_an.code()):
            r_ok = argo.sync_run(ks["ma"], "PROD", "")
        MODE["sync403"] = 1
        ks2 = argo.sync_plan("preprod-cfm-bff-portal")
        with du_an.scope(du_an.code()):
            r_403 = argo.sync_run(ks2.get("ma", ""), "PROD", "")
    finally:
        MODE.pop("sync403", None)
        argo.find_app = goc
    nk = [json.loads(x) for x in tt.read_text().splitlines()[nk0:]] if tt.is_file() else []
    check("AC-381", "gõ «PROD»: Sync PREPROD đi cụm PROD gửi POST sync tới cụm PROD", r_ok.get("ok") is True
          and ("pr", "POST", "/api/v1/applications/preprod-cfm-bff-portal/sync") in [g[:3] for g in GOI], r_ok)
    check("AC-389", "Activity: Sync cụm PROD ghi nguon argo kèm danh tính; Argo trả 403 lúc ghi thì vẫn một dòng argo-sync ket_qua tu_choi kèm danh tính",
          [(x["thao_tac"], x["ket_qua"], x.get("nguon"), x.get("danh_tinh")) for x in nk] == [("argo-sync", "ok", "argo", "lan@cfm.example"), ("argo-sync", "tu_choi", "argo", "lan@cfm.example")]
          and r_403.get("kieu") == "quyen", [nk, r_403])
    nk0 = len(tt.read_text().splitlines())
    argo.find_app = lambda a: ("bff-portal", "PREPROD")
    try:
        MODE["del403"] = 1
        kx = argo_xoa.open_plan("preprod-cfm-bff-portal", "rs")
        with du_an.scope(du_an.code()):
            rx = argo_xoa.run(kx.get("ma", ""), "PROD", "")
        jx = wait_job(rx.get("id", ""))
    finally:
        MODE.pop("del403", None)
        argo.find_app = goc
    nk = [json.loads(x) for x in tt.read_text().splitlines()[nk0:]]
    check("AC-389", "xoá ReplicaSet ở cụm PROD bị 403: việc dừng (dung) và Activity một dòng argo-delete ket_qua tu_choi, nguon argo, kèm danh tính",
          rx.get("ok") and jx.get("ket_qua") == "dung" and "403" in jx.get("cau", "")
          and [(x["thao_tac"], x["ket_qua"], x.get("nguon"), x.get("danh_tinh")) for x in nk] == [("argo-delete", "tu_choi", "argo", "lan@cfm.example")], [rx, jx, nk])
    with prod_access._lock:
        prod_access._cache.pop(("argo", activity.workspaces_code()), None)
    nk0 = len(tt.read_text().splitlines())
    k = argo.sync_plan("sit-cfm-conversation")
    with du_an.scope(du_an.code()):
        r = argo.sync_run(k.get("ma", ""), "SIT", "")
    nk = [json.loads(x) for x in tt.read_text().splitlines()[nk0:]]
    check("AC-389", "cụm nonprod: kế hoạch go là env của nó, dòng Activity không mang nguon", k.get("go") == "SIT" and k.get("cum") == "nonprod" and r.get("ok")
          and len(nk) == 1 and "nguon" not in nk[0], [k.get("go"), r, nk])
    check("FR-199", "cầu không còn chặn đọc Argo PROD theo cụm (read_target không có nhánh nonprod only)", 'refusal("prod")' not in (G / "man/argo/cau/argo.py").read_text()
          and 'scope("nonprod")  # tab Argo' not in (G / "argo_token.py").read_text())
    os.environ.pop("JIG_PREPROD_USES", None)
    os.environ.pop("ARGO_PROD_URL", None)
    st = cum.token_state("PROD")
    check("FR-172", "PROD không địa chỉ: chip Not set", st.get("not_set") is True, st)

    # ── FR-217 (AC-323): lô xuyên 2 Project — mỗi kế hoạch gửi trong phạm vi Project của nó (header X-Jig-Project của app) thì nhận, không 409;
    # gửi trong phạm vi Project kia thì server từ chối trước mọi chốt (_foreign_plan = routes.PLANS[đường]().refusal), không ghi gì ──
    PB, CF = "sit-pb-lo-pb", du_an.CFM["ma"]
    du_an.write({"dang": CF, "ds": [{"ma": "pb", "ten": "Pay Core", "sm_tag": "pb", "envs": ["SIT"], "repos": {"lo-pb": {"nhom": "boundaries", "jenkins": "X/{env}/lo-pb"}}}], "ghi_de": {}})
    with LOCK:
        NP[PB] = app(PB, "Healthy", "OutOfSync", "rc-9.0.0")
        NODES[PB] = [rs("lo-pb-1a2b"), pod("lo-pb-1a2b-zzzzz", "lo-pb-1a2b")]
    with du_an.scope(CF):
        runner.delete_buffer("argo-app")
        ka = argo.sync_plan("sit-cfm-conversation")
    with du_an.scope("pb"):
        runner.delete_buffer("argo-app")
        kb = argo.sync_plan(PB)
        kx = argo_xoa.open_plan(PB, "rs")
    n0 = len(GOI)
    tt = T / "tt.jsonl"
    nk0 = len(tt.read_text().splitlines()) if tt.is_file() else 0
    with du_an.scope("pb"):
        cheo = [routes.PLANS["/argo/sync"]().refusal(ka.get("ma", "")), argo.sync_run(ka.get("ma", ""), "SIT", "")]
    with du_an.scope(CF):
        cheo += [routes.PLANS["/argo/sync"]().refusal(kb.get("ma", "")), routes.PLANS["/argo/xoa"]().refusal(kx.get("ma", "")), argo_xoa.run(kx.get("ma", ""), "SIT", "")]
    check("AC-323", "kế hoạch của Project này gửi trong phạm vi Project kia: 409 sai_du_an (cả /argo/sync và /argo/xoa), không POST, không DELETE, không Activity",
          ka.get("ma") and kb.get("ma") and kx.get("ma") and all(x and x.get("sai_du_an") for x in cheo) and len(GOI) == n0
          and (len(tt.read_text().splitlines()) if tt.is_file() else 0) == nk0, [ka.get("loi"), kb.get("loi"), kx.get("loi"), cheo])
    with du_an.scope(CF):
        ra = [routes.PLANS["/argo/sync"]().refusal(ka["ma"]), argo.sync_run(ka["ma"], "SIT", "")]
    with du_an.scope("pb"):
        rb = [routes.PLANS["/argo/sync"]().refusal(kb["ma"]), argo.sync_run(kb["ma"], "SIT", ""), routes.PLANS["/argo/xoa"]().refusal(kx["ma"]), argo_xoa.run(kx["ma"], "SIT", "")]
        j = wait_job(rb[3].get("id", ""))
    ghi = [(g[1], g[2]) for g in GOI[n0:] if g[1] in ("POST", "DELETE")]
    check("AC-323", "lô 2 Project, mỗi kế hoạch gửi trong Project của nó: không 409, Sync hai app mỗi app một POST, Restart một DELETE RS, việc xong ok",
          ra[0] is None and ra[1].get("ok") and rb[0] is None and rb[1].get("ok") and rb[2] is None and rb[3].get("ok") and j.get("ket_qua") == "ok"
          and sorted(ghi) == sorted([("POST", "/api/v1/applications/sit-cfm-conversation/sync"), ("POST", f"/api/v1/applications/{PB}/sync"), ("DELETE", f"/api/v1/applications/{PB}/resource")]), [ra, rb, j, ghi])
    nk = [json.loads(x) for x in tt.read_text().splitlines()[nk0:]]
    check("AC-323", "Activity: mỗi app một dòng, ghi đúng Project của kế hoạch", sorted((x["du_an"], x["thao_tac"], x["doi_tuong"]) for x in nk)
          == sorted([(CF, "argo-sync", "sit-cfm-conversation"), ("pb", "argo-sync", PB), ("pb", "argo-delete", PB)]), nk)

    # ── AC-511 (FR-275, Q1-3): ánh xạ app -> (repo, env) «argo-tv» sống 10 phút; thao tác một app không gọi app-ds (không GET danh sách app) ──
    def ds(n):  # GET danh sách app (app-ds, app-bang đều mở bằng nó) từ chỉ số n của GOI
        return [g for g in GOI[n:] if g[1] == "GET" and g[2] == "/api/v1/applications"]

    def qua_20s():  # đồng hồ giả: đệm bảng mọi env và bảng SIT đã hết hạn 20 giây (đặt lại hạn trong runner.memory), đệm theo app (Why?, links) nguội
        for x in ("argo-app", "argo-bang:SIT"):
            got = runner.memory.get(runner.counter_lock(x))
            if got:
                runner.memory[runner.counter_lock(x)] = (time.time() - 1, got[1])
        for x in [x for x in list(runner.memory) if "|argo-why:" in x or "|argo-links:" in x]:
            runner.memory.pop(x, None)

    A5 = "sit-cfm-marketplace-web"
    with du_an.scope(CF):
        argo.table("SIT", True)
        runner.delete_buffer("argo-app")
        runner.delete_buffer("argo-bang:SIT")
        kq = {}
        n0 = len(GOI)
        for ten, f in (("why", lambda: argo.why(A5)), ("links", lambda: argo.links(A5)), ("sync", lambda: argo.sync_plan(A5)), ("hard", lambda: argo.hard_refresh(A5)),
                       ("rs", lambda: argo_xoa.open_plan(A5, "rs"))):
            qua_20s()
            kq[ten] = f()
        check("AC-511", "bảng đã đọc, đệm bảng đã xoá và qua 20 s: Why?, Links, Sync mở, Hard refresh, Restart mở tìm thấy app (không khong-app) mà 0 GET danh sách app",
              not ds(n0) and all(x.get("loi") not in ("khong-app",) and "not in the Argo list" not in str(x.get("loi")) for x in kq.values()) and kq["sync"].get("ma"),
              [ds(n0), {x: y.get("loi") for x, y in kq.items()}])
        check("AC-511", "ánh xạ nằm trong runner.memory khoá <Project>|argo-tv, mục (repo, env, lúc)", (runner.memory.get(CF + "|argo-tv") or (0, {}))[1].get(A5, ("",))[:2] == ("marketplace-web", "SIT"),
              (runner.memory.get(CF + "|argo-tv") or (0, {}))[1])
        tv = runner.memory[CF + "|argo-tv"]
        runner.memory[CF + "|argo-tv"] = (tv[0], {**tv[1], A5: (*tv[1][A5][:2], time.time() - argo.MEMBER_TTL - 1)})  # mục quá 10 phút
        qua_20s()
        n0 = len(GOI)
        w = argo.why(A5)
        check("AC-511", "mục quá 10 phút không dùng: đọc lại danh sách đúng 1 lần (đường cũ), rồi mục mới", len(ds(n0)) == 1 and not w.get("loi")
              and time.time() - runner.memory[CF + "|argo-tv"][1][A5][2] < 60, [ds(n0), w.get("loi")])
    with du_an.scope("pb"):
        runner.delete_buffer("argo-app")
        wb = argo.why(A5)  # app của Project CFM, hỏi trong Project pb
        check("AC-511", "đổi sang Project khác: ánh xạ của Project cũ không dùng (app của CFM trong pb là khong-app)", wb.get("loi") == "khong-app", wb)
        check("AC-511", "app của pb vào ánh xạ của pb, không vào của CFM", argo._member(PB) == ("lo-pb", "SIT") and PB not in runner.memory[CF + "|argo-tv"][1], argo._member(PB))
        du_an.write({"dang": CF, "ds": [{"ma": "pb", "ten": "Pay Core", "sm_tag": "pb", "envs": ["SIT"], "repos": {"lo-pc": {"nhom": "boundaries", "jenkins": "X/{env}/lo-pc"}}}], "ghi_de": {}})
    with du_an.scope("pb"):
        runner.delete_buffer("argo-app")
        n0 = len(GOI)
        wb = argo.why(PB)
        check("AC-511", "repo của app không còn trong Project (SERVICES): không dùng mục đó, khong-app", argo._member(PB) is None and wb.get("loi") == "khong-app"
              and not [g for g in GOI[n0:] if g[2].startswith("/api/v1/applications/")], wb)
    with du_an.scope(CF):
        runner.after_project_switch()
        check("AC-511", "Project đổi repo (after_project_switch): drop_memory bỏ ánh xạ argo-tv", CF + "|argo-tv" not in runner.memory, [x for x in runner.memory if "argo-tv" in x])
        runner.delete_buffer("argo-app")
        runner.delete_buffer("argo-bang:SIT")
        n0 = len(GOI)
        argo.why(A5, True)
        check("AC-511", "sau khi bỏ ánh xạ: thao tác một app đọc lại danh sách (1 app-ds), không dùng ánh xạ cũ", len(ds(n0)) == 1, ds(n0))
finally:
    svN.shutdown()
    svP.shutdown()
    for p in list(argo_log.streams.values()):
        p.kill()
    shutil.rmtree(T, ignore_errors=True)

print("argo_cau_midnight: " + ("đúng" if not sai else f"hỏng {sai}"))
sys.exit(1 if sai else 0)
