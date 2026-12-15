#!/usr/bin/env python3
"""argo_why.py — FR-163, FR-165 (AC-251 ba phần đầu, AC-252 phần che, AC-253 phần events) phần cầu: `/argo/app` có câu health và revision trong cùng một lời gọi Argo,
`/argo/vi-sao` đọc lần sync cuối, resource không khoẻ, Warning 1 giờ; mọi câu đã che secret trước khi tới trang. man/argo/cau/argo.py và argo_token.py (tiến trình con)
chạy thật với Argo giả qua HTTP và skill giả cùng hành vi với skill argo thật (req thoát 3 khi 401, 4 khi 403, 1 khi HTTP khác; in lỗi ra stderr).

    python3 tests/argo_why.py

Không gọi mạng ngoài 127.0.0.1, không Keychain thật: PATH, HOME, biến trỏ vào thư mục tạm.
"""
import base64
import json
import os
import shutil
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-why-"))
APP: dict = {}
TREE: dict = {}
EVENTS: dict = {}
GOI: list = []
SUA: dict = {}  # ép câu trả của Argo giả theo đuôi đường: {"/events": 403}
R = "c" * 40


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def tra(self, code, body):
        b = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        GOI.append(self.path)
        p = self.path.split("?")[0]
        if p == "/api/v1/applications":
            return self.tra(200, {"items": list(APP.values())})
        n = p.removeprefix("/api/v1/applications/").split("/")
        if n[0] not in APP:
            return self.tra(404, {"message": "not found"})
        for duoi, ma in SUA.items():
            if p.endswith(duoi):
                return self.tra(ma, {"message": "permission denied"})
        if n[1:2] == ["revisions"]:
            return self.tra(200, {"author": "Lan <lan@example.test>", "message": "Bump manifest password=hunter2\n\nbody", "date": "2026-11-30T08:00:00Z"})
        if n[1:2] == ["resource-tree"]:
            return self.tra(200, TREE.get(n[0]) or {"nodes": []})
        if n[1:2] == ["events"]:
            return self.tra(200, EVENTS.get(n[0]) or {"items": []})
        return self.tra(200, APP[n[0]])


sv = HTTPServer(("127.0.0.1", 0), H)
threading.Thread(target=sv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{sv.server_port}"

sk = T / "goc/.skills/argo/scripts"
sk.mkdir(parents=True)
(sk / "argo.py").write_text('''
import json, os, re, sys, urllib.request, urllib.error
NONPROD_ENVS = ("dev", "sit", "uat", "pt", "preprod")
def die(msg, code=1):
    print("[LỖI] " + msg, file=sys.stderr); sys.exit(code)
def req(method, env, path, body=None):
    if env == "prod" or not os.environ.get("ARGO_NONPROD_TOKEN") or os.environ.get("ARGO_PROD_TOKEN"): die("sai cụm", 9)
    if method != "GET": die("test chỉ đọc", 9)
    url = os.environ["ARGO_NONPROD_URL"] + path
    r = urllib.request.Request(url, method=method, headers={"Authorization": "Bearer " + os.environ["ARGO_NONPROD_TOKEN"]})
    try:
        with urllib.request.urlopen(r, timeout=10) as resp:
            raw = resp.read(); return resp.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as e:
        if e.code == 401: print("STATUS=TOKEN_EXPIRED"); sys.exit(3)
        if e.code == 403: die("HTTP 403: thiếu quyền RBAC", 4)
        die(f"HTTP {e.code} {method} {url}: {e.read().decode('utf-8', 'replace')[:500]}")
    except urllib.error.URLError as e:
        die(f"Không kết nối được {url}: {e.reason}")
def match_apps(names, env, repo): return [n for n in names if re.match(rf"^{re.escape(env.lower())}-.*{re.escape(repo)}$", n)]
def extract_image_tag(image): return image.rsplit(":", 1)[-1] if ":" in image else None
''', encoding="utf-8")
(T / "bin").mkdir()
(T / "bin/security").write_text("#!/bin/sh\nexit 44\n")  # Keychain giả: không có mục nào
(T / "bin/security").chmod(0o755)
jwt = "x." + base64.urlsafe_b64encode(json.dumps({"exp": time.time() + 3600}).encode()).decode().rstrip("=") + ".y"
(T / "argo.token").write_text(jwt)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_AWS_PY=str(T / "khong-co.py"),
                  CAU_ARGO_TOKEN=str(T / "argo.token"), ARGO_NONPROD_URL=URL, JIG_SECURITY_BIN=str(T / "bin/security"), CAU_VAI_MAC_DINH="ops", PATH=str(T / "bin") + ":" + os.environ["PATH"])

import du_an  # noqa: E402
from cau import routes, runner  # noqa: E402
from man.argo.cau import argo

sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:700] if not ok else ""))
    sai += not ok


def iso(giay_truoc: float, le: bool = False) -> str:
    t = time.time() - giay_truoc
    return time.strftime("%Y-%m-%dT%H:%M:%S", time.gmtime(t)) + (".123456Z" if le else "Z")


def app(ten, health="Degraded", msg="", **st):
    APP[ten] = {"metadata": {"name": ten}, "spec": {"project": "p", "source": {"targetRevision": "main", "path": "k8s"}},
                "status": {"sync": {"status": "Synced", "revision": R}, "health": {"status": health, "message": msg}, "summary": {"images": ["r/order-svc:rc-1.2.0@sha256:f337d6ec271d56b8a30ea740f78adc44e5d875d3b34e6571ee94505d55147738"]},
                           "operationState": {"phase": "Failed", "message": "one or more objects failed to apply, token=abc123secret", "startedAt": iso(600), "finishedAt": iso(590),
                                              "operation": {"initiatedBy": {"username": "lan"}},
                                              "syncResult": {"revision": R, "resources": [{"kind": "Job", "name": "migrate", "status": "SyncFailed", "message": "DB_PASSWORD=s3cr3t-value failed"}]}}, **st}}
    return APP[ten]


BI_MAT = ("hunter2", "abc123secret", "s3cr3t-value", "glpat-", "AKIAABCDEFGHIJKLMNOP", "eyJhbGciOiJIUzI1NiJ9.payload.sig", "pw-in-health")
try:
    du_an.apply({**du_an.current(), "envs": ["SIT", "UAT", "PROD"], "repos": {"order-svc": {**next(iter(du_an.CFM["repos"].values())), "nhom": "boundaries"}}})
    du_an.pin()
    dai = "x" * 290 + " glpat-ABCDEFGHIJKLMNOPQRST"  # token vắt qua mốc 300 ký tự: che trước rồi mới cắt
    app("sit-cfm-order-svc", msg="Deployment exceeded its progress deadline; password=pw-in-health " + dai)
    app("uat-cfm-order-svc", health="Healthy")
    app("prod-cfm-order-svc")
    app("sit-cfm-khac-svc")
    TREE["sit-cfm-order-svc"] = {"nodes": [
        {"kind": "Service", "name": "order-svc", "namespace": "sit", "health": {"status": "Healthy"}},
        {"kind": "ConfigMap", "name": "cfg", "namespace": "sit"},
        {"kind": "Deployment", "name": "order-svc", "namespace": "sit", "health": {"status": "Progressing", "message": "exceeded its progress deadline"}},
        {"kind": "Ingress", "name": "order-svc", "namespace": "sit", "health": {"status": "Missing"}},
        {"kind": "Pod", "name": "order-svc-7f9c", "namespace": "sit", "health": {"status": "Degraded", "message": "CrashLoopBackOff Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig"}},
    ]}
    EVENTS["sit-cfm-order-svc"] = {"items": [
        {"type": "Warning", "reason": "BackOff", "message": "Back-off restarting failed container", "count": 7, "lastTimestamp": iso(120), "involvedObject": {"kind": "Pod", "name": "order-svc-7f9c"}},
        {"type": "Warning", "reason": "Failed", "message": "Failed to pull image, aws key AKIAABCDEFGHIJKLMNOP", "lastTimestamp": None, "eventTime": iso(30, le=True), "involvedObject": {"kind": "Pod", "name": "order-svc-7f9c"}},
        {"type": "Warning", "reason": "Unhealthy", "message": "cũ hơn 1 giờ", "count": 3, "lastTimestamp": iso(3700), "involvedObject": {"kind": "Pod", "name": "order-svc-old"}},
        {"type": "Normal", "reason": "Pulled", "message": "pulled", "count": 1, "lastTimestamp": iso(10), "involvedObject": {"kind": "Pod", "name": "order-svc-7f9c"}},
    ]}

    # /argo/app: chu và ban trong cùng một lời gọi
    GOI.clear()
    k = argo.argo_list(True)
    ds = [g for g in GOI if g.split("?")[0] == "/api/v1/applications"]
    check("FR-163", "/argo/app: đúng một lời gọi Argo cho mọi env, đọc đủ (không lọc fields: Argo CD 3.4 lọc sai, mất health, image, revision)",
          len(GOI) == 1 and ds == ["/api/v1/applications"], GOI)
    a = (k.get("bang") or {}).get("order-svc", {}).get("SIT", [{}])[0]
    check("FR-163", "/argo/app: hàng giữ khoá cũ và có thêm chu, ban; image có digest (repo:tag@sha256:…) ra tag, không ra digest",
          set(a) >= {"ten", "sync", "health", "luc", "tag", "chu", "ban"} and a["ban"] == R and a["tag"] == "rc-1.2.0", a)
    check("AC-252", "/argo/app: câu health đã che, tối đa 300 ký tự, không lọt mẩu token cắt dở", len(a.get("chu", "")) <= 300 and "pw-in-health" not in a["chu"] and "glpat" not in a["chu"]
          and a["chu"].startswith("Deployment exceeded its progress deadline; password=[hidden by Jig]"), a.get("chu"))
    u = k["bang"]["order-svc"]["UAT"][0]
    check("FR-163", "/argo/app: app khoẻ không có câu thì chu rỗng", u["chu"] == "" and u["ban"] == R, u)
    APP["uat-cfm-order-svc"]["status"]["sync"] = {"status": "Synced", "revisions": ["1.0.0", R]}
    k = argo.argo_list(True)
    check("FR-164", "/argo/app: app nhiều nguồn thì ban nối các revision bằng dấu phẩy", k["bang"]["order-svc"]["UAT"][0]["ban"] == "1.0.0," + R, k["bang"]["order-svc"]["UAT"])

    # /argo/vi-sao
    GOI.clear()
    w = argo.why("sit-cfm-order-svc")
    check("AC-251", "Why?: tên, env lấy từ bảng của cầu, health, sync, ban, url Argo", (w.get("ten"), w.get("env"), w.get("health"), w.get("sync"), w.get("ban"), w.get("url")) == ("sit-cfm-order-svc", "SIT", "Degraded", "Synced", R, URL), w)
    op = w.get("op") or {}
    check("AC-251", "Last sync: pha, câu, giờ bắt đầu và xong, ai sync, resource sync hỏng", op.get("pha") == "Failed" and op.get("ai") == "lan" and op.get("bat_dau") and op.get("xong")
          and [(x["kind"], x["ten"]) for x in op.get("hong") or []] == [("Job", "migrate")], op)
    check("AC-251", "Last sync: có tin commit của revision", (w.get("tin") or {}).get("ai") == "Lan" and (w.get("tin") or {}).get("chu", "").startswith("Bump manifest"), w.get("tin"))
    check("AC-251", "Unhealthy resources: node health khác Healthy, bỏ node không có health, Pod rồi Deployment trước",
          [(x["kind"], x["ten"], x["health"]) for x in w.get("hong") or []] == [("Pod", "order-svc-7f9c", "Degraded"), ("Deployment", "order-svc", "Progressing"), ("Ingress", "order-svc", "Missing")]
          and w["hong"][1]["chu"] == "exceeded its progress deadline" and w["hong"][0]["ns"] == "sit" and w.get("loi_hong") == "", w.get("hong"))
    c = w.get("canh") or []
    check("AC-251", "Warnings: chỉ Warning trong 1 giờ, mới nhất trước, eventTime khi không có lastTimestamp, so là count (không có count thì 1)",
          [(x["ly_do"], x["so"], x["kind"], x["ten"]) for x in c] == [("Failed", 1, "Pod", "order-svc-7f9c"), ("BackOff", 7, "Pod", "order-svc-7f9c")] and c[1]["luc"] and w.get("loi_canh") == "", c)
    check("AC-251", "Why? gọi app, resource-tree, events, metadata, không ghi gì", sorted({g.split("?")[0].rsplit("/", 1)[-1] for g in GOI}) == ["events", "metadata", "resource-tree", "sit-cfm-order-svc"], GOI)
    raw = json.dumps(w, ensure_ascii=False)
    check("AC-252", "che password=, token=, Bearer, glpat-, AKIA… ở câu health, op, resource, events, tin commit", not [s for s in BI_MAT if s in raw] and raw.count("[hidden by Jig]") >= 6,
          [s for s in BI_MAT if s in raw])
    check("AC-252", "câu dài: che trước rồi cắt 300", len(w["chu"]) <= 300 and "glpat" not in w["chu"], w["chu"][-60:])
    check("AC-252", "Why? không trả manifest hay value: không có khoá spec, manifest, liveState", not any(x in raw for x in ('"spec"', '"manifest"', '"liveState"', '"targetState"')), raw[:300])
    n = len(GOI)
    argo.why("sit-cfm-order-svc")
    check("FR-165", "đệm 10 giây theo app: mở lại ngay không gọi Argo", len(GOI) == n, GOI[n:])
    nk = (T / "tt.jsonl").read_text() if (T / "tt.jsonl").exists() else ""
    check("AC-252", "Why? không vào Activity", "argo-why" not in nk and "hunter2" not in nk + ((T / "nk.log").read_text() if (T / "nk.log").exists() else ""))

    SUA["/events"] = 403
    GOI.clear()
    w = argo.why("sit-cfm-order-svc", True)
    check("AC-253", "events 403: canh rỗng, loi_canh là câu cho người đọc; Last sync, Unhealthy resources vẫn trả", w.get("canh") == [] and "cannot read events" in w.get("loi_canh", "")
          and len(w.get("hong") or []) == 3 and (w.get("op") or {}).get("pha") == "Failed" and "loi" not in w, w)
    SUA.clear()
    SUA["/resource-tree"] = 500
    w = argo.why("sit-cfm-order-svc", True)
    check("FR-165", "resource-tree lỗi: chỉ phần Unhealthy resources ghi câu riêng, Warnings vẫn trả", w.get("hong") == [] and w.get("loi_hong") and len(w.get("canh") or []) == 2 and "127.0.0.1" not in w["loi_hong"], w)
    SUA.clear()

    GOI.clear()
    lo = [argo.why(x) for x in ("sit-cfm-khac-svc", "prod-cfm-order-svc", "../x", "")]
    check("FR-165", "app không thuộc bảng của Project (Project khác, PROD, tên lạ, rỗng): từ chối, không gọi Argo cho app đó",
          all(x.get("loi") == "khong-app" and x.get("cau") for x in lo) and not GOI, [lo, GOI])
    goc = argo.find_app
    argo.find_app = lambda a: ("order-svc", "PROD")
    GOI.clear()
    p = argo.why("prod-cfm-order-svc")
    pb = argo.revision("prod-cfm-order-svc", R)
    argo.find_app = goc
    # FR-199 (Q-G2): Jig đọc Argo PROD; chỉ khi Setup › General chưa có địa chỉ Argo PROD thì Not set, không gọi Argo nào (FR-172)
    check("FR-199", "env cụm PROD chưa có địa chỉ Argo PROD: Why? và /argo/ban trả Not set (chua-dat), không gọi Argo", p.get("loi") == "chua-dat" and pb.get("loi") == "chua-dat" and "Not set" in p.get("cau", "") and not GOI, [p, pb, GOI])
    APP.pop("sit-cfm-order-svc")
    runner.delete_buffer("argo-why:sit-cfm-order-svc")
    w = argo.why("sit-cfm-order-svc")
    check("FR-165", "app vừa biến khỏi Argo (bảng còn đệm): kiểu khong-app", w.get("loi") == "khong-app", w)
    app("sit-cfm-order-svc", msg="x")

    # /argo/ban qua tiến trình con thật
    GOI.clear()
    b1 = argo.revision("sit-cfm-order-svc", R)
    b2 = argo.revision("sit-cfm-order-svc", R)
    check("FR-164", "/argo/ban: dòng đầu tin commit đã che, tác giả bỏ email, ngày; đệm theo (app, rev)", b1 == b2 == {"chu": "Bump manifest password=[hidden by Jig]", "ai": "Lan", "luc": "2026-11-30T08:00:00Z"}
          and len([g for g in GOI if "/metadata" in g]) == 1, [b1, GOI])
    check("FR-164", "/argo/ban: revision lạ thì từ chối, không gọi Argo", argo.revision("sit-cfm-order-svc", "../../x").get("loi") == "sai-ban" and len([g for g in GOI if "/metadata" in g]) == 1)
    check("FR-165", "ba đường mới là đường đọc của một Project", {"/argo/commit", "/argo/ban", "/argo/vi-sao"} <= routes.PROJECT_GET)

    (T / "argo.token").write_text("x.e30.y")
    runner.delete_buffer("argo-why:sit-cfm-order-svc")
    w = argo.why("sit-cfm-order-svc")
    check("FR-165", "phiên Argo hết: kiểu dang-nhap kèm câu", w.get("loi") == "dang-nhap" and "Sign in" in w.get("cau", ""), w)

    # AC-454: manifest pod đọc song song (tối đa 8 luồng), kết quả và thứ tự như bản tuần tự, pod đọc hỏng vẫn có hàng không container
    import argo_token as AT
    dang, dinh, khoa = [0], [0], threading.Lock()

    class PA:
        resource_query = staticmethod(lambda app, n, kind, **k: "name=" + n["name"])

        @staticmethod
        def req(m, env, path, body=None):
            with khoa:
                dang[0] += 1
                dinh[0] = max(dinh[0], dang[0])
            try:
                time.sleep(0.1)
                i = int(path.rsplit("-p", 1)[-1])
                if i % 7 == 3:
                    raise SystemExit(4)
                return 200, {"manifest": json.dumps({"metadata": {"creationTimestamp": "2026-12-01T10:%02d:00Z" % (i * 37 % 60)}, "spec": {"containers": [{"name": "c%d" % i}]},
                                                     "status": {"containerStatuses": [{"restartCount": i % 4}]}})}
            finally:
                with khoa:
                    dang[0] -= 1
    nut = [{"kind": "Pod", "name": "a-p%d" % i, "namespace": "n", "health": {"status": "Degraded" if i % 5 == 0 else "Healthy"}, "createdAt": "2026-12-01T09:%02d:00Z" % i,
            "info": [{"name": "Restart Count", "value": "9"}]} for i in range(22)] + [{"kind": "ReplicaSet", "name": "rs"}]
    AT.POD_PAR, goc_par = 1, AT.POD_PAR
    tuan_tu = AT.pod_rows(PA, "sit", "a", nut)
    AT.POD_PAR = goc_par
    dinh[0] = 0
    t0 = time.time()
    song_song = AT.pod_rows(PA, "sit", "a", nut)
    ms = (time.time() - t0) * 1000
    check("AC-454", "pod_rows song song: kết quả và thứ tự y bản tuần tự, đủ 20 pod (POD_MAX), pod đọc hỏng còn hàng không container",
          song_song == tuan_tu and len(song_song) == 20 and any(r["containers"] == [] and r["khoi_dong"] == 9 for r in song_song), [song_song, tuan_tu])
    check("AC-454", "pod_rows song song: 20 pod × 100 ms xong dưới 600 ms, không quá 8 luồng cùng lúc", ms < 600 and dinh[0] <= 8 and AT.POD_PAR == 8, [ms, dinh[0]])
finally:
    sv.shutdown()
    shutil.rmtree(T, ignore_errors=True)
print("argo_why:", "hỏng %d" % sai if sai else "đúng")
sys.exit(1 if sai else 0)
