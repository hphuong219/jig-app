"""Argo CD giả cho tests/e2e_argo_midnight_wk.sh (màn Argo Midnight, FR-192 đến FR-198, D-37). Chạy: python3 e2e_argo_midnight_gia.py <cổng> <thư mục W>.
Khác Argo giả của tests/e2e_jk_argo_cau.sh (đồ dùng chung, không sửa ở đây) ở chỗ màn Midnight cần:
  - ReplicaSet trong resource-tree, pod có parentRefs về RS (cột Pods, chi tiết dòng `Pods · ReplicaSet <rs>`, Restart pods = xoá RS, FR-195);
  - xoá ReplicaSet: Deployment dựng lại RS CÙNG TÊN (cùng pod-template-hash, M-A2) với pod mới Progressing rồi Healthy;
  - log `follow=true` giữ luồng mở và đẩy dòng mới mỗi 0,5 giây (Live tail, FR-198); ghi `$W/song.log` lúc luồng mở và lúc bị đóng phía khách
    (đóng drawer → cầu giết tiến trình con → kết nối tới đây đứt: AC-291 «dừng tiến trình con khi đóng»);
  - health của app suy từ pod (pod Degraded → app Degraded; Progressing → Progressing), như Argo thật;
  - managed-resources có Service và HTTPRoute cho Service links (FR-196).
Mọi yêu cầu ghi một dòng JSON vào $W/argo.jsonl ({m, p, ma, q}); $W/pods.log: «giây số_pod_Ready» của sit-pay-order-svc mỗi lần đổi (không lúc nào 0 khi
Reload secrets, Restart one by one, Delete pod ở app hai pod). Dữ liệu chỉ loopback, không token thật, không mạng.
Cờ $W/co/khong-ready-<app> (bộ lái đặt bằng «co», FR-217 AC-324): pod mới của RS dựng lại không bao giờ Ready (CrashLoopBackOff), cầu dừng việc ngay
(«A new pod crashed.») thay vì chờ POD_WAIT 180 giây."""
import json
import os
import sys
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT, W = int(sys.argv[1]), sys.argv[2]
LOCK, uid = threading.RLock(), [0]
iso = lambda giay: time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() - giay))
NS = "pay-sit"
# Giờ của dòng log tail: mốc cố định (UTC) để trang chứng minh giờ hiện theo giờ của Mac (M-A3): dòng seq=0001 lúc T0 + 1 giây
T0 = 1764471600  # 2025-11-30T03:00:00Z


def u():
    uid[0] += 1
    return "uid-%d" % uid[0]


def pod(ten, rs, health="Healthy", msg="", restart=0, tuoi=3000):
    return {"kind": "Pod", "version": "v1", "group": "", "name": ten, "namespace": NS, "uid": u(), "health": {"status": health, **({"message": msg} if msg else {})},
            "info": [{"name": "Restart Count", "value": str(restart)}] + ([{"name": "Status Reason", "value": msg}] if msg else []), "createdAt": iso(tuoi),
            "parentRefs": [{"kind": "ReplicaSet", "name": rs, "namespace": NS, "group": "apps"}]}


def rs_node(ten, dep):
    return {"kind": "ReplicaSet", "version": "v1", "group": "apps", "name": ten, "namespace": NS, "uid": u(), "health": {"status": "Healthy"}, "createdAt": iso(4000),
            "parentRefs": [{"kind": "Deployment", "name": dep, "namespace": NS, "group": "apps"}]}


def dep_node(ten):
    return {"kind": "Deployment", "version": "v1", "group": "apps", "name": ten, "namespace": NS, "uid": u(), "health": {"status": "Healthy"}}


def es_nodes(s):
    return [{"kind": "Secret", "version": "v1", "group": "", "name": s + "-env", "namespace": NS, "uid": u(), "parentRefs": [{"kind": "ExternalSecret", "name": s, "namespace": NS, "group": "external-secrets.io"}]},
            {"kind": "ExternalSecret", "version": "v1beta1", "group": "external-secrets.io", "name": s, "namespace": NS, "uid": u(), "health": {"status": "Healthy"}}]


def app(ten, sync, tag, giay=900):
    s = ten.split("-", 2)[2]
    return {"metadata": {"name": ten}, "spec": {"project": "pay", "destination": {"namespace": NS}, "source": {"targetRevision": "main", "path": "k8s/" + ten}},
            "status": {"sync": {"status": sync, "revision": ("%08x" % (sum(map(ord, ten)) * 7919 % 2 ** 32)) + "e" * 32}, "health": {"status": "Healthy"},
                       "summary": {"images": ["registry.gia/" + s + ":" + tag, "istio/proxyv2:1.20"]},
                       "operationState": {"phase": "Succeeded", "message": "successfully synced (all tasks run)", "startedAt": iso(giay + 20), "finishedAt": iso(giay),
                                          "operation": {"initiatedBy": {"username": "minh"}}}}}


APP = {"sit-pay-order-svc": app("sit-pay-order-svc", "OutOfSync", "rc-1.2.0", 300), "sit-pay-ledger": app("sit-pay-ledger", "Synced", "1234abcd", 7200),
       "sit-pay-web": app("sit-pay-web", "Synced", "feed0001", 3600), "pt-pay-order-svc": app("pt-pay-order-svc", "Synced", "rc-1.1.0", 86400),
       "preprod-pay-order-svc": app("preprod-pay-order-svc", "OutOfSync", "rc-1.0.0", 172800)}  # FR-237 (AC-381): PREPROD «uses PROD» (cùng cổng giả cho cả hai cụm)
# AC-550 (FR-290): app của repo ngoài Project pay (GET /argo/tim): ảnh có host registry, tag, digest và sidecar; bản uat- cùng tên không ra trên SIT
for _t, _anh in (("sit-kho-stock-svc", ["registry.example.io/cfm/kho/stock-svc:v2.1@sha256:" + "d" * 64, "docker.io/istio/proxyv2:1.20"]),
                 ("uat-kho-stock-svc", ["registry.example.io/cfm/kho/stock-svc:v2.0"])):
    APP[_t] = app(_t, "Synced", "v2.1")
    APP[_t]["spec"]["project"], APP[_t]["status"]["summary"]["images"] = "kho", _anh
RS = {"sit-pay-order-svc": ("order-svc-7f9c", "order-svc"), "sit-pay-ledger": ("ledger-5d8b", "ledger"), "sit-pay-web": ("web-3c1d", "web"), "pt-pay-order-svc": ("order-svc-pt", "order-svc"),
      "preprod-pay-order-svc": ("order-svc-pp", "order-svc")}
NODES = {
    "sit-pay-order-svc": [pod("order-svc-7f9c-xk2lp", "order-svc-7f9c", "Degraded", "CrashLoopBackOff", 14, 600), pod("order-svc-7f9c-q8r2m", "order-svc-7f9c"),
                          rs_node("order-svc-7f9c", "order-svc"), dep_node("order-svc")] + es_nodes("order-svc"),
    "sit-pay-ledger": [pod("ledger-5d8b-q9wzt", "ledger-5d8b"), rs_node("ledger-5d8b", "ledger"), dep_node("ledger")] + es_nodes("ledger"),
    "sit-pay-web": [pod("web-3c1d-aaaa1", "web-3c1d"), pod("web-3c1d-bbbb2", "web-3c1d"), rs_node("web-3c1d", "web"), dep_node("web")],
    "pt-pay-order-svc": [pod("order-svc-pt-1", "order-svc-pt"), rs_node("order-svc-pt", "order-svc"), dep_node("order-svc")] + es_nodes("order-svc"),
    "preprod-pay-order-svc": [pod("order-svc-pp-1", "order-svc-pp"), rs_node("order-svc-pp", "order-svc"), dep_node("order-svc")],
    "sit-kho-stock-svc": [pod("stock-svc-1a2b-aaaaa", "stock-svc-1a2b"), rs_node("stock-svc-1a2b", "stock-svc"), dep_node("stock-svc")],
    "uat-kho-stock-svc": [pod("stock-svc-uat-1", "stock-svc-uat"), rs_node("stock-svc-uat", "stock-svc"), dep_node("stock-svc")],
}
CHO = []  # (lúc, hàm): đổi trạng thái sau một quãng (pod mới Ready, Secret có lại, RS dựng lại)


def health_of(ten):
    hs = [(p.get("health") or {}).get("status") for p in NODES[ten] if p["kind"] == "Pod"]
    return "Degraded" if "Degraded" in hs else "Progressing" if "Progressing" in hs or not hs else "Healthy"


def sync_of(ten):
    """Cờ $W/co/lech-<app> (bộ lái «co»): app đang OutOfSync tới khi Argo giả nhận POST …/sync của nó (FR-217, AC-326)."""
    st = APP[ten]["status"]["sync"]
    return {**st, "status": "OutOfSync"} if os.path.exists(os.path.join(W, "co", "lech-" + ten)) else st


def ready(ten="sit-pay-order-svc"):
    with LOCK, open(os.path.join(W, "pods.log"), "a") as f:
        f.write("%.3f %d\n" % (time.time(), sum(1 for p in NODES[ten] if p["kind"] == "Pod" and (p.get("health") or {}).get("status") == "Healthy")))


ready()


def ghi(m, p, ma, q=None):
    with LOCK, open(os.path.join(W, "argo.jsonl"), "a") as f:
        f.write(json.dumps({"m": m, "p": p, "ma": ma, "q": q or {}}) + "\n")


def song(chu):
    with LOCK, open(os.path.join(W, "song.log"), "a") as f:
        f.write("%.3f %s\n" % (time.time(), chu))


def tick():
    now = time.time()
    with LOCK:
        due = [x for x in CHO if x[0] <= now]
        for x in due:
            CHO.remove(x)
    for _, f in due:
        f()


def lv(i):
    return "ERROR" if i % 41 == 7 else "WARN " if i % 13 == 5 else "INFO "


def tail_rows(pod_name, prev, app=""):
    """Log của lần chạy: 400 dòng có giờ cố định; dòng lỗi mang secret (cầu phải che). Lần chạy trước của pod crash: hai dòng lỗi.
    Cờ $W/co/log-dai-<app> (bộ lái «co», AC-515): lần chạy của app đó có 20 000 dòng (Show full đi đường cuộn ảo)."""
    if prev:
        return [(T0 - 2, "panic: missing DB_URL"), (T0 - 1, "AWS key AKIAABCDEFGHIJKLMNOP rejected")]
    out = []
    for i in range(1, 20001 if app and os.path.exists(os.path.join(W, "co", "log-dai-" + app)) else 401):
        msg = "cannot connect password=hunter2" if lv(i) == "ERROR" else "slow query took 900ms" if lv(i) == "WARN " else "GET /orders/%d 200 12ms" % i
        out.append((T0 + i, "%s c.p.Order seq=%04d - %s" % (lv(i), i, msg)))
    return out


def ts(t):
    return time.strftime("%Y-%m-%dT%H:%M:%S", time.gmtime(t)) + ".000Z"


class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def tra(self, code, body, q=None):
        b = (body if isinstance(body, str) else json.dumps(body)).encode()
        self.send_response(code)
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)
        ghi(self.command, self.path.split("?")[0], code, q)

    def parts(self):
        x = urllib.parse.urlparse(self.path)
        return x, {k: v[0] for k, v in urllib.parse.parse_qs(x.query).items()}, x.path.removeprefix("/api/v1/applications/").split("/")

    def logs(self, q, app=""):
        rows = tail_rows(q.get("podName"), q.get("previous") == "true", app)
        if q.get("tailLines"):
            rows = rows[-int(q["tailLines"]):]
        line = lambda t, c: (json.dumps({"result": {"content": c, "timeStampStr": ts(t), "podName": q.get("podName")}}) + "\n").encode()
        if q.get("follow") != "true":
            return self.tra(200, b"".join(line(t, c) for t, c in rows).decode() + json.dumps({"result": {"content": "", "last": True}}) + "\n", q)
        # Live: không Content-Length, đóng kết nối khi xong; giữ mở, mỗi 0,5 giây một dòng mới (mức xoay vòng) tới khi khách đóng
        ghi("GET", "logs-follow", 200, q)
        song("mo " + q.get("podName", ""))
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Connection", "close")
        self.end_headers()
        self.close_connection = True
        try:
            self.wfile.write(b"".join(line(t, c) for t, c in rows))
            self.wfile.flush()
            i = 1000
            while True:
                time.sleep(0.5)
                i += 1
                msg = "cannot connect password=hunter2" if lv(i) == "ERROR" else "GET /live/%d 200 3ms" % i
                self.wfile.write(line(time.time(), "%s c.p.Order seq=%04d - %s" % (lv(i), i, msg)))
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, OSError):
            song("dong " + q.get("podName", ""))

    def do_GET(self):
        tick()
        x, q, n = self.parts()
        if self.headers.get("Authorization", "")[:7] != "Bearer ":
            return self.tra(401, {"message": "no token"})
        if x.path == "/api/v1/applications":
            with LOCK:
                items = [{**a, "status": {**a["status"], "sync": sync_of(k), "health": {"status": health_of(k)}}} for k, a in APP.items()]
            return self.tra(200, {"items": items})
        if x.path.startswith("/api/v1/account/can-i/"):
            return self.tra(200, {"value": "yes"})
        if n[0] not in APP:
            return self.tra(404, {"message": "not found"})
        t = n[1] if len(n) > 1 else ""
        if t == "resource-tree":
            with LOCK:
                return self.tra(200, {"nodes": [dict(p) for p in NODES[n[0]]]})
        if t == "events":
            crash = next((p["name"] for p in NODES[n[0]] if p["kind"] == "Pod" and (p.get("health") or {}).get("status") == "Degraded"), "")
            return self.tra(200, {"items": [{"type": "Warning", "reason": "BackOff", "message": "Back-off restarting failed container app", "count": 14, "lastTimestamp": iso(60),
                                             "involvedObject": {"kind": "Pod", "name": crash}}] if crash else []})
        if t == "revisions":
            return self.tra(200, {"author": "Lan Nguyen <lan@gia.local>", "message": "Bump %s" % n[0], "date": iso(5400)})
        if t == "managed-resources":
            s = n[0].split("-", 2)[2]
            svc = {"kind": "Service", "namespace": NS, "name": s, "liveState": json.dumps({"metadata": {"name": s, "namespace": NS}, "spec": {"type": "ClusterIP", "ports": [{"port": 80}]}})}
            route = {"kind": "HTTPRoute", "namespace": NS, "name": s, "liveState": json.dumps({"metadata": {"name": s, "namespace": NS},
                     "spec": {"hostnames": ["pay-sit.gia.local"], "rules": [{"matches": [{"path": {"type": "PathPrefix", "value": "/" + s}}]}]}})}
            return self.tra(200, {"items": [svc] + ([route] if s == "web" else [])})
        if t == "resource":
            if q.get("kind") == "Pod":
                return self.tra(200, {"manifest": json.dumps({"metadata": {"name": q["resourceName"], "creationTimestamp": iso(600)},
                                                              "spec": {"containers": [{"name": "app", "env": [{"name": "DB_PASSWORD", "value": "khong-duoc-lot"}]}, {"name": "istio-proxy"}]},
                                                              "status": {"containerStatuses": [{"restartCount": 14 if q["resourceName"].endswith("xk2lp") else 0}]}})})
            if q.get("kind") == "ExternalSecret":
                return self.tra(200, {"manifest": json.dumps({"spec": {"dataFrom": [{"extract": {"key": "sit/pay/" + q["resourceName"]}}]}})})
            return self.tra(404, {"message": "no"})
        if t == "logs":
            return self.logs(q, n[0])
        with LOCK:
            return self.tra(200, {**APP[n[0]], "status": {**APP[n[0]]["status"], "sync": sync_of(n[0]), "health": {"status": health_of(n[0])}}}, q)  # q: refresh=hard của Hard refresh (FR-217)

    def do_POST(self):
        """POST …/applications/<app>/sync (FR-197, AC-326): ghi argo.jsonl, app thành Synced, operation mới (startedAt bây giờ) Succeeded."""
        tick()
        x, q, n = self.parts()
        self.rfile.read(int(self.headers.get("Content-Length") or 0))
        if self.headers.get("Authorization", "")[:7] != "Bearer ":
            return self.tra(401, {"message": "no token"})
        if n[0] not in APP or n[1:] != ["sync"]:
            return self.tra(404, {"message": "not found"})
        with LOCK:
            a = APP[n[0]]
            a["status"] = {**a["status"], "sync": {**a["status"]["sync"], "status": "Synced"},
                           "operationState": {**a["status"]["operationState"], "phase": "Succeeded", "startedAt": iso(0), "finishedAt": iso(0),
                                              "operation": {"initiatedBy": {"username": "jig"}}}}
            try:
                os.remove(os.path.join(W, "co", "lech-" + n[0]))
            except OSError:
                pass
        return self.tra(200, {"metadata": {"name": n[0]}})

    def do_DELETE(self):
        tick()
        x, q, n = self.parts()
        kind, name = q.get("kind"), q.get("resourceName")
        if n[0] not in APP or q.get("force") != "false" or q.get("orphan") != "false":
            return self.tra(400, {"message": "bad"}, q)
        a = n[0]
        with LOCK:
            old = next((p for p in NODES[a] if p["kind"] == kind and p["name"] == name), None)
            if old:
                NODES[a].remove(old)
        if not old:
            return self.tra(404, {"message": "not found"}, q)
        if kind == "Secret":
            CHO.append((time.time() + 0.6, lambda: NODES[a].append({**old, "uid": u()})))
        if kind == "Pod":
            rs = (old.get("parentRefs") or [{}])[0].get("name", "")
            moi = pod("%s-n%d" % (rs, uid[0] + 1), rs, "Progressing", "ContainerCreating", 0, 1)
            with LOCK:
                NODES[a].append(moi)
            ready(a) if a == "sit-pay-order-svc" else None

            def san():
                moi.update(health={"status": "Healthy"}, info=[{"name": "Restart Count", "value": "0"}])
                if a == "sit-pay-order-svc":
                    ready(a)
            CHO.append((time.time() + 1.5, san))
        if kind == "ReplicaSet":  # Deployment dựng lại RS cùng tên (cùng pod-template-hash): pod cũ dừng ngay, pod mới Progressing rồi Healthy
            with LOCK:
                cu = [p for p in NODES[a] if p["kind"] == "Pod" and (p.get("parentRefs") or [{}])[0].get("name") == name]
                for p in cu:
                    NODES[a].remove(p)
            moi = [pod("%s-r%d" % (name, uid[0] + k + 1), name, "Progressing", "ContainerCreating", 0, 1) for k in range(len(cu))]

            def lai():
                with LOCK:
                    NODES[a].append({**old, "uid": u(), "createdAt": iso(0)})
                    NODES[a].extend(moi)

            def san():
                hong = os.path.exists(os.path.join(W, "co", "khong-ready-" + a))
                for p in moi:
                    if hong:
                        p.update(health={"status": "Degraded", "message": "back-off restarting failed container"},
                                 info=[{"name": "Status Reason", "value": "CrashLoopBackOff"}, {"name": "Restart Count", "value": "2"}])
                    else:
                        p.update(health={"status": "Healthy"}, info=[{"name": "Restart Count", "value": "0"}])
            CHO.append((time.time() + 0.8, lai))
            CHO.append((time.time() + 2.5, san))
        return self.tra(200, {}, q)


ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
