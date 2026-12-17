#!/usr/bin/env python3
"""argo_why_song.py — AC-708 (FR-317, D-126, D-130): Why? đọc bốn phần song song sau GET app (metadata ∥ resource-tree ∥ events ∥ can-i).

    python3 man/argo/tests/argo_why_song.py            chạy test
    python3 man/argo/tests/argo_why_song.py --chup     in lại bảng golden (chỉ dùng trên mã cũ, trước khi sửa why_view)

argo_token.why_view chạy trong tiến trình này với skill argo thật của repo (bo-skill/argo) và một Argo giả trên 127.0.0.1 ghi mốc vào/ra từng request.
- (a) golden: các ca Why? (khoẻ, lệch, chart, nhiều nguồn, mỗi phần lỗi 401/403/404/500, doc, app lỗi) phải ra JSON đúng từng byte như bản tuần tự cũ
  (bảng chụp trên mã trước AC-708: argo_why_song.golden.json; giờ đóng băng để Warning 1 giờ không trôi);
- (b) t0: events bắt đầu trước khi resource-tree xong, can-i và metadata cũng vậy; manifest pod chỉ bắt đầu sau khi resource-tree xong (pool pod mở khi tree về);
- (c) stderr theo luồng: tree 404 ∥ events 403 và tree 500 ∥ events 404 (events hỏng trước), mỗi cặp 50 lần: không lần nào lẫn câu giữa hai phần;
- (d) can-i 500 và metadata 404: khung còn đủ phần khác, không phải {"loi"};
- (e) doc: không có GET can-i.
Không mạng ngoài 127.0.0.1, không Keychain thật: HOME, DEVOPS_TOOL_HOME, PATH trỏ vào thư mục tạm (xoá khi xong).
"""
import base64
import calendar
import contextlib
import io
import json
import os
import shutil
import sys
import tempfile
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

G = Path(__file__).resolve().parent.parent.parent.parent
sys.path.insert(0, str(G))
GOLDEN = Path(__file__).with_name("argo_why_song.golden.json")
T = Path(tempfile.mkdtemp(prefix="jig-argo-why-song-"))
LOCK = threading.Lock()
GOI = []  # (đuôi, mốc vào, mốc ra)
NOW = calendar.timegm((2026, 12, 17, 8, 30, 0, 0, 0, 0))  # giờ đóng băng của argo_token (Warning 1 giờ)
APP = "sit-cfm-bff-portal"


def at(s):
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(NOW - s))


def app_of(chart=False, many=False, rev="f" * 40, project="cfm"):
    src = {"repoURL": "https://git.example.test/cfm/k8s", "targetRevision": "main", **({"chart": "bff"} if chart else {"path": "k8s/bff"})}
    spec = {"project": project, "destination": {"namespace": "sit"}, **({"sources": [src, dict(src, path="k8s/x")]} if many else {"source": src}),
            "syncPolicy": {"automated": {"prune": True}}}
    return {"metadata": {"name": APP}, "spec": spec,
            "status": {"sync": {"status": "OutOfSync", "revision": rev}, "health": {"status": "Degraded", "message": "Back-off restarting failed container"},
                       "resources": [{"kind": "Deployment", "name": "bff-portal", "namespace": "sit", "status": "OutOfSync"},
                                     {"kind": "ConfigMap", "name": "bff-cm", "namespace": "sit", "status": "Synced"}],
                       "operationState": {"phase": "Failed", "message": "one or more objects failed", "startedAt": at(320), "finishedAt": at(300),
                                          "operation": {"initiatedBy": {"username": "lan"}},
                                          "syncResult": {"revision": "f" * 40, "resources": [{"kind": "Job", "name": "migrate", "status": "SyncFailed", "message": "hook failed"}]}}}}


def nodes():
    def pod(ten, health, created, reason=""):
        return {"kind": "Pod", "version": "v1", "group": "", "name": ten, "namespace": "sit", "uid": "u-" + ten, "createdAt": created,
                "health": {"status": health, **({"message": reason} if reason else {})}, "info": [{"name": "Restart Count", "value": "3"}],
                "parentRefs": [{"kind": "ReplicaSet", "name": "bff-portal-7f9c", "namespace": "sit", "group": "apps"}]}
    return [{"kind": "ReplicaSet", "version": "v1", "group": "apps", "name": "bff-portal-7f9c", "namespace": "sit", "uid": "u-rs", "health": {"status": "Healthy"}},
            {"kind": "Deployment", "version": "v1", "group": "apps", "name": "bff-portal", "namespace": "sit", "uid": "u-dep", "health": {"status": "Degraded", "message": "progress deadline"}},
            pod("bff-portal-7f9c-aaaaa", "Degraded", at(900), "CrashLoopBackOff"), pod("bff-portal-7f9c-bbbbb", "Healthy", at(600)), pod("bff-portal-7f9c-ccccc", "Progressing", at(60)),
            {"kind": "Secret", "version": "v1", "group": "", "name": "bff-portal-env", "namespace": "sit", "uid": "u-sec",
             "parentRefs": [{"kind": "ExternalSecret", "name": "bff-portal-es", "namespace": "sit"}]},
            {"kind": "Secret", "version": "v1", "group": "", "name": "bff-portal-tay", "namespace": "sit", "uid": "u-tay"},
            {"kind": "ExternalSecret", "version": "v1beta1", "group": "external-secrets.io", "name": "bff-portal-es", "namespace": "sit", "uid": "u-es"}]


def events():
    return [{"type": "Warning", "reason": "BackOff", "message": "Back-off restarting", "count": 14, "lastTimestamp": at(120), "involvedObject": {"kind": "Pod", "name": "bff-portal-7f9c-aaaaa"}},
            {"type": "Warning", "reason": "Unhealthy", "note": "Readiness probe failed", "eventTime": at(30).replace("Z", ".123456Z"), "series": {"count": 2},
             "regarding": {"kind": "Pod", "name": "bff-portal-7f9c-ccccc"}},
            {"type": "Warning", "reason": "Old", "message": "quá 1 giờ", "lastTimestamp": at(7200), "involvedObject": {"kind": "Pod", "name": "x"}},
            {"type": "Normal", "reason": "Pulled", "message": "ok", "lastTimestamp": at(10), "involvedObject": {"kind": "Pod", "name": "y"}}]


CFG = {}  # ca đang chạy: app, tree, events, meta, can, pod, es (giá trị hoặc mã HTTP) và tre {đuôi: giây}


def reset(**kw):
    CFG.clear()
    CFG.update(app=app_of(), tree=nodes(), events=events(), meta={"message": "fix: retry DB\n\nchi tiết", "author": "Lan <lan@example.test>", "date": at(4000)},
               can={"value": "yes"}, pod=None, es=None, tre={})
    CFG.update(kw)
    with LOCK:
        GOI.clear()


def tail_of(path, query):
    if path.startswith("/api/v1/account/can-i/"):
        return "can-i"
    n = path.removeprefix("/api/v1/applications/").split("/")
    if len(n) == 1:
        return "app"
    if n[1] == "resource":
        return "pod" if "kind=Pod" in query else "es"
    return {"revisions": "meta"}.get(n[1], n[1])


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
        tail = tail_of(u.path, u.query)
        rec = [tail, time.perf_counter(), None]  # ghi lúc vào: request của ca trước không lọt sang ca sau
        with LOCK:
            GOI.append(rec)
        time.sleep(CFG["tre"].get(tail, 0.01))
        code, body = 200, {}
        v = {"app": CFG["app"], "resource-tree": None, "events": CFG["events"], "meta": CFG["meta"], "can-i": CFG["can"], "pod": CFG["pod"], "es": CFG["es"]}.get(tail)
        if tail == "resource-tree":
            v = CFG["tree"] if isinstance(CFG["tree"], int) else {"nodes": CFG["tree"]}
        elif tail == "events" and not isinstance(v, int):
            v = {"items": v}
        elif tail == "pod" and v is None:
            q = {k: x[0] for k, x in urllib.parse.parse_qs(u.query).items()}
            v = {"manifest": json.dumps({"metadata": {"creationTimestamp": at(500)}, "spec": {"containers": [{"name": "app"}, {"name": "istio-proxy"}]},
                                         "status": {"containerStatuses": [{"restartCount": 2 if q["resourceName"].endswith("a") else 0}]}})}
        elif tail == "es" and v is None:
            v = {"manifest": json.dumps({"spec": {"dataFrom": [{"extract": {"key": "sit/bff-portal"}}], "data": [{"remoteRef": {"key": "sit/shared"}}]}})}
        if isinstance(v, int):
            code, body = v, {"message": f"loi {v} cua {tail}"}
        elif v is not None:
            body = v
        rec[2] = time.perf_counter()  # mốc ra trước khi trả: bên kia chỉ thấy kết quả sau mốc này
        return self.tra(code, body)


sv = ThreadingHTTPServer(("127.0.0.1", 0), H)
sv.daemon_threads = True
threading.Thread(target=sv.serve_forever, daemon=True).start()

shutil.copytree(G / "bo-skill/argo", T / "goc/.skills/argo")
(T / "goc/devops.env").write_text("")
(T / "bin").mkdir()
(T / "bin/security").write_text("#!/bin/sh\nexit 44\n")
(T / "bin/security").chmod(0o755)
(T / "argo.token").write_text("x." + base64.urlsafe_b64encode(json.dumps({"exp": 4102444800, "sub": "np"}).encode()).decode().rstrip("=") + ".y")
for k in ("ARGO_PROD_URL", "ARGO_URL", "ARGO_PROD_TOKEN", "ARGO_NONPROD_TOKEN", "HTTPS_PROXY", "HTTP_PROXY", "https_proxy", "http_proxy", "JIG_PREPROD_USES"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_ARGO_TOKEN=str(T / "argo.token"), ARGO_NONPROD_URL=f"http://127.0.0.1:{sv.server_port}",
                  JIG_SECURITY_BIN=str(T / "bin/security"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"), PATH=str(T / "bin") + ":" + os.environ["PATH"], NO_PROXY="127.0.0.1")

import argo_token  # noqa: E402


class Gio:
    """Đồng hồ đóng băng cho argo_token (Warning 1 giờ); mọi hàm khác của time giữ nguyên."""

    def __getattr__(self, k):
        return getattr(time, k)

    @staticmethod
    def time():
        return NOW


argo_token.time = Gio()


def why(doc=False) -> str:
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        argo_token.why_view("sit", APP, doc)
    return out.getvalue().strip()


CASES = {  # tên -> (cấu hình, doc)
    "khoe-du": ({}, False),
    "doc": ({}, True),
    "can-no": ({"can": {"value": "no"}}, False),
    "can-500": ({"can": 500}, False),
    "can-401": ({"can": 401}, False),
    "project-rong": ({"app": app_of(project="")}, False),
    "meta-404": ({"meta": 404}, False),
    "chart": ({"app": app_of(chart=True)}, False),
    "nhieu-nguon": ({"app": app_of(many=True)}, False),
    "khong-ban": ({"app": app_of(rev="")}, False),
    "tree-401": ({"tree": 401}, False),
    "tree-403": ({"tree": 403}, False),
    "tree-404": ({"tree": 404}, False),
    "tree-500": ({"tree": 500}, False),
    "events-403": ({"events": 403}, False),
    "events-404": ({"events": 404}, False),
    "tree-500-events-404": ({"tree": 500, "events": 404}, False),
    "pod-es-500": ({"pod": 500, "es": 500}, False),
    "app-404": ({"app": 404}, False),
    "app-403": ({"app": 403}, False),
}

sai = 0


def check(ma, ten, ok, them=""):
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + ("" if ok else " " + json.dumps(them, ensure_ascii=False, default=str)[:900]))
    sai += not ok


def run_case(name):
    cfg, doc = CASES[name]
    reset(**cfg)
    return why(doc)


try:
    if sys.argv[1:2] == ["--chup"]:
        GOLDEN.write_text(json.dumps({n: run_case(n) for n in CASES}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print("đã chụp", len(CASES), "ca vào", GOLDEN.name)
        sys.exit(0)

    # (a) golden
    gold = json.loads(GOLDEN.read_text(encoding="utf-8"))
    check("AC-708", "golden có đủ ca", set(gold) == set(CASES), sorted(set(gold) ^ set(CASES)))
    for n in CASES:
        got = run_case(n)
        check("AC-708", f"(a) golden {n}: JSON đúng từng byte bản tuần tự cũ", got == gold.get(n), {"cu": gold.get(n), "moi": got})

    # (b) t0: bốn phần chồng nhau; pod sau tree
    reset(tre={"app": 0.05, "resource-tree": 0.15, "events": 0.15, "meta": 0.15, "can-i": 0.15, "pod": 0.05, "es": 0.05})
    t_start = time.perf_counter()
    k = json.loads(why())
    ms = (time.perf_counter() - t_start) * 1000
    with LOCK:
        g = {}
        for tail, a, b in GOI:
            g.setdefault(tail, []).append((a, b))
    tree, ev, can, meta = (g.get(x, [(0, 0)])[0] for x in ("resource-tree", "events", "can-i", "meta"))
    check("AC-708", "(b) khung đủ phần", not k.get("loi") and k.get("pods") and k.get("canh") and k.get("tin") and k.get("quyen_xoa") is True, k)
    check("AC-708", "(b) events bắt đầu trước khi resource-tree xong", ev[0] < tree[1], g)
    check("AC-708", "(b) can-i bắt đầu trước khi events xong", can[0] < ev[1], g)
    check("AC-708", "(b) metadata bắt đầu trước khi resource-tree xong", meta[0] < tree[1], g)
    check("AC-708", "(b) manifest pod chỉ bắt đầu sau khi resource-tree xong (D-126)", g.get("pod") and min(a for a, _ in g["pod"]) >= tree[1], g)
    check("AC-708", f"(b) Why? trễ 0,15 s mỗi request: {int(ms)} ms < 650 ms (tuần tự cũ ≈ 750 ms)", ms < 650, ms)

    # (c) stderr theo luồng, 50 lần mỗi cặp
    T_KHONG = argo_token.WHY_TEXT["khong-app"]
    lech = []
    for _ in range(50):
        reset(tree=404, events=403, tre={"resource-tree": 0.01, "events": 0.005})
        k = json.loads(why())
        if k.get("loi_hong") != T_KHONG.format("resources") or k.get("loi_canh") != argo_token.WHY_TEXT["quyen"].format("events"):
            lech.append(("404|403", k.get("loi_hong"), k.get("loi_canh")))
        reset(tree=500, events=404, tre={"resource-tree": 0.03, "events": 0.005})
        k = json.loads(why())
        if k.get("loi_hong") != argo_token.WHY_TEXT["argo"].format("resources") or k.get("loi_canh") != T_KHONG.format("events"):
            lech.append(("500|404", k.get("loi_hong"), k.get("loi_canh")))
    check("AC-708", "(c) tree 404 ∥ events 403 và tree 500 ∥ events 404, 50 lần mỗi cặp: không lần nào lẫn câu lỗi giữa hai phần", not lech, lech[:5])

    # (d) can-i 500 + metadata 404: phần khác vẫn đủ
    reset(can=500, meta=404)
    k = json.loads(why())
    check("AC-708", "(d) can-i 500 và metadata 404: khung còn hong, pods, canh, secrets; quyen_xoa null, không tin",
          "loi" not in k and k.get("hong") and k.get("pods") and k.get("canh") and k.get("secrets") and k.get("quyen_xoa") is None and "tin" not in k, k)

    # (e) doc: không GET can-i
    reset()
    k = json.loads(why(True))
    with LOCK:
        tails = [x[0] for x in GOI]
    check("AC-708", "(e) doc: không GET can-i, quyen_xoa null", "can-i" not in tails and k.get("quyen_xoa") is None and "loi" not in k, tails)
finally:
    sv.shutdown()
    shutil.rmtree(T, ignore_errors=True)

print(f"\nAC-708 {'HONG ' + str(sai) if sai else 'xanh'}")
sys.exit(1 if sai else 0)
