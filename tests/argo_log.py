#!/usr/bin/env python3
"""argo_log.py — FR-165 phần 4 (AC-251 Pod logs, AC-252 che trong log và tệp, AC-253 403 ở logs, AC-259 Show full, Download) phần cầu.
man/argo/cau/argo.py, man/argo/cau/argo_log.py và argo_token.py (tiến trình con) chạy thật với skill argo thật của repo (bo-skill/argo) và Argo giả qua HTTP trên 127.0.0.1.

    python3 tests/argo_log.py

Không gọi mạng ngoài 127.0.0.1, không Keychain thật: HOME (gồm ~/Downloads), DEVOPS_TOOL_HOME, PATH trỏ vào thư mục tạm.
"""
import base64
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

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-log-"))
APP: dict = {}
NODES: dict = {}
LOGS: dict = {}  # (pod, container, previous) -> list dòng
GOI: list = []
SUA: dict = {}  # "logs": mã HTTP; "dut": dừng luồng giữa chừng sau N dòng; "grpc": lỗi trong luồng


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
        GOI.append(self.path)
        u = urllib.parse.urlparse(self.path)
        q = {k: v[0] for k, v in urllib.parse.parse_qs(u.query).items()}
        if u.path == "/api/v1/applications":
            return self.tra(200, {"items": list(APP.values())})
        if u.path.startswith("/api/v1/account/can-i/"):
            return self.tra(200, {"value": "yes"})
        n = u.path.removeprefix("/api/v1/applications/").split("/")
        if n[0] not in APP:
            return self.tra(404, {"message": "not found"})
        tail = n[1] if len(n) > 1 else ""
        if tail == "resource-tree":
            return self.tra(200, {"nodes": NODES[n[0]]})
        if tail == "events":
            return self.tra(200, {"items": []})
        if tail == "resource":
            if q.get("kind") == "Pod":
                return self.tra(200, {"manifest": json.dumps({"metadata": {"name": q["resourceName"], "creationTimestamp": "2026-11-30T09:00:00Z"},
                                                                "spec": {"containers": [{"name": "app", "env": [{"name": "DB_PASSWORD", "value": "khong-duoc-lot"}]}, {"name": "istio-proxy"}]},
                                                                "status": {"containerStatuses": [{"name": "app", "restartCount": 4}, {"name": "istio-proxy", "restartCount": 0}]}})})
            return self.tra(404, {"message": "no"})
        if tail == "logs":
            if "logs" in SUA:
                return self.tra(SUA["logs"], {"message": "permission denied"})
            rows = LOGS.get((q.get("podName"), q.get("container"), q.get("previous") == "true"))
            if rows is None:
                return self.tra(404, {"message": "pod not found"})
            if q.get("tailLines"):
                rows = rows[-int(q["tailLines"]):]
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            if "dut" in SUA:
                self.send_header("Content-Length", str(10 ** 9))
                self.end_headers()
                for x in rows[:SUA["dut"]]:
                    self.wfile.write(json.dumps({"result": {"content": x, "podName": q.get("podName")}}).encode() + b"\n")
                self.wfile.flush()
                self.close_connection = True
                return
            self.send_header("Transfer-Encoding", "chunked")
            self.end_headers()

            def chunk(b):
                self.wfile.write(b"%x\r\n" % len(b) + b + b"\r\n")
            buf = []
            for x in rows:
                buf.append(json.dumps({"result": {"content": x, "timeStamp": "2026-11-30T09:00:00Z", "podName": q.get("podName")}}))
                if len(buf) >= 500:
                    chunk(("\n".join(buf) + "\n").encode())
                    buf = []
            if "grpc" in SUA:
                buf.append(json.dumps({"error": {"grpc_code": SUA["grpc"], "message": "denied"}}))
            buf.append(json.dumps({"result": {"content": "", "last": True}}))
            chunk(("\n".join(buf) + "\n").encode())
            self.wfile.write(b"0\r\n\r\n")
            return
        return self.tra(200, APP[n[0]])


sv = ThreadingHTTPServer(("127.0.0.1", 0), H)
threading.Thread(target=sv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{sv.server_port}"

shutil.copytree(G / "bo-skill/argo", T / "goc/.skills/argo")  # skill thật: đúng req, base_url, get_token như trên Mac
(T / "goc/devops.env").write_text(f"ARGO_NONPROD_URL={URL}\nARGO_PROD_URL={URL}/khong-duoc-goi\n")
(T / "bin").mkdir()
(T / "bin/security").write_text("#!/bin/sh\nexit 44\n")
(T / "bin/security").chmod(0o755)
jwt = "x." + base64.urlsafe_b64encode(json.dumps({"exp": time.time() + 3600}).encode()).decode().rstrip("=") + ".y"
(T / "argo.token").write_text(jwt)
for k in ("ARGO_PROD_URL", "ARGO_URL", "ARGO_PROD_TOKEN", "ARGO_NONPROD_TOKEN", "HTTPS_PROXY", "HTTP_PROXY", "https_proxy", "http_proxy"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_AWS_PY=str(T / "khong-co.py"),
                  CAU_ARGO_TOKEN=str(T / "argo.token"), ARGO_NONPROD_URL=URL, JIG_SECURITY_BIN=str(T / "bin/security"), CAU_VAI_MAC_DINH="ops", CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"),
                  PATH=str(T / "bin") + ":" + os.environ["PATH"], NO_PROXY="127.0.0.1")

import du_an  # noqa: E402
from cau import routes, runner  # noqa: E402
from man.argo.cau import argo, argo_log

sai = 0
DL = T / "Downloads"


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:600] if not ok else ""))
    sai += not ok


def pod(ten, health="Healthy", **k):
    return {"kind": "Pod", "version": "v1", "group": "", "name": ten, "namespace": "sit", "uid": "u-" + ten, "health": {"status": health, **k}, "createdAt": "2026-11-30T09:00:00Z"}


def doc(f: Path) -> str:
    return f.read_text(encoding="utf-8", errors="replace") if f.is_file() else ""


def downloads() -> list:
    return sorted(x.name for x in DL.iterdir()) if DL.is_dir() else []


BI_MAT = ("hunter2", "glpat-ABCDEFGHIJKLMNOPQRST", "AKIAABCDEFGHIJKLMNOP", "eyJhbGciOiJIUzI1NiJ9.payload.sig", "khong-duoc-lot")
try:
    du_an.apply({**du_an.current(), "envs": ["SIT", "UAT", "PROD"], "repos": {"order-svc": {**next(iter(du_an.CFM["repos"].values())), "nhom": "boundaries"}}})
    du_an.pin()
    for ten in ("sit-cfm-order-svc", "sit-cfm-khac-svc"):
        APP[ten] = {"metadata": {"name": ten}, "spec": {"project": "p", "source": {"path": "k8s"}}, "status": {"sync": {"status": "Synced", "revision": "a" * 40}, "health": {"status": "Degraded"},
                                                                                                          "summary": {"images": ["r/order-svc:abcdef01"]}}}
    NODES["sit-cfm-order-svc"] = [pod("order-svc-new", "Healthy"), pod("order-svc-7f9c", "Degraded", message="CrashLoopBackOff"), {"kind": "Deployment", "name": "order-svc", "namespace": "sit", "health": {"status": "Degraded"}}]
    NODES["sit-cfm-khac-svc"] = [pod("khac-1")]
    LOGS[("order-svc-7f9c", "app", False)] = [f"line {i} ok" for i in range(1, 300)] + ["DB password=hunter2 token glpat-ABCDEFGHIJKLMNOPQRST", "x" * 5000, "Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig"]
    LOGS[("order-svc-7f9c", "app", True)] = ["panic: missing DB_URL", "AWS key AKIAABCDEFGHIJKLMNOP"]
    LOGS[("order-svc-new", "app", False)] = ["started"]

    w = argo.why("sit-cfm-order-svc")
    p = {x["ten"]: x for x in w.get("pods") or []}
    check("AC-251", "Why?: pod không khoẻ trước, container của pod, số lần khởi động, không lộ value trong manifest pod",
          [x["ten"] for x in w.get("pods") or []] == ["order-svc-7f9c", "order-svc-new"] and p["order-svc-7f9c"]["containers"] == ["app", "istio-proxy"] and p["order-svc-7f9c"]["khoi_dong"] == 4
          and p["order-svc-7f9c"]["hong"] is True and p["order-svc-new"]["hong"] is False and "khong-duoc-lot" not in json.dumps(w) and w.get("loi_pods") == "", w.get("pods"))

    GOI.clear()
    k = argo_log.view("sit-cfm-order-svc", "order-svc-7f9c", "app", False, False)
    hoi = [g for g in GOI if "/logs?" in g]
    q = urllib.parse.parse_qs(urllib.parse.urlparse(hoi[0]).query) if hoi else {}
    check("AC-251", "mặc định 200 dòng cuối: tailLines=200, follow=false, đúng pod, container, namespace; tong rỗng khi chỉ đọc tail",
          len(k.get("dong") or []) == 200 and k["tong"] is None and k["cat"] is False and q.get("tailLines") == ["200"] and q.get("follow") == ["false"] and q.get("previous") == ["false"]
          and q.get("podName") == ["order-svc-7f9c"] and q.get("container") == ["app"] and q.get("namespace") == ["sit"] and len(hoi) == 1, [k.get("tong"), len(k.get("dong") or []), hoi])
    raw = json.dumps(k, ensure_ascii=False)
    check("AC-252", "log đã che (password=, glpat-, Bearer JWT) thành [hidden by Jig], đếm số giá trị đã che", not [s for s in BI_MAT if s in raw] and k["an"] == 3 and raw.count("[hidden by Jig]") == 3,
          [[s for s in BI_MAT if s in raw], k.get("an")])
    dai = next((x for x in k["dong"] if x.startswith("xxx")), "")
    check("AC-251", "dòng rất dài cắt 2 000 ký tự kèm …", len(dai) == 2001 and dai.endswith("…"), len(dai))
    check("AC-252", "không ghi log xuống đĩa khi xem", downloads() == [] and not [x for x in T.rglob("*") if x.is_file() and "hunter2" in x.read_text(errors="ignore")])

    k = argo_log.view("sit-cfm-order-svc", "order-svc-7f9c", "app", True, False)
    check("AC-251", "Previous run: previous=true, log của lần chạy vừa chết", k.get("prev") is True and k.get("dong", [""])[0] == "panic: missing DB_URL" and "AKIA" not in json.dumps(k), k)
    k = argo_log.view("sit-cfm-order-svc", "order-svc-7f9c", "app", False, True)
    check("AC-259", "Show full: không tailLines, tong là tổng số dòng, không cắt khi dưới trần", len(k.get("dong") or []) == 302 and k["tong"] == 302 and k["cat"] is False
          and "tailLines" not in [g for g in GOI if "/logs?" in g][-1], [k.get("tong"), len(k.get("dong") or [])])
    k = argo_log.view("sit-cfm-order-svc", "order-svc-new", "app", False, True)
    check("AC-259", "log ≤ 200 dòng: Show full có đủ, trang khoá nút theo số dòng", k.get("dong") == ["started"] and k["tong"] == 1, k)

    LOGS[("order-svc-7f9c", "app", False)] = [f"dòng {i}" for i in range(1, 60001)]
    k = argo_log.view("sit-cfm-order-svc", "order-svc-7f9c", "app", False, True)
    check("AC-259", "log 60 000 dòng: Show full giữ 50 000 dòng cuối, cat, tong 60 000", len(k.get("dong") or []) == 50000 and k["dong"][0] == "dòng 10001" and k["dong"][-1] == "dòng 60000"
          and k["cat"] is True and k["tong"] == 60000, [len(k.get("dong") or []), k.get("tong"), k.get("cat")])

    LOGS[("order-svc-7f9c", "app", False)] = ["a password=hunter2"] + [f"dòng {i}" for i in range(2, 60001)]
    k = argo_log.download("sit-cfm-order-svc", "order-svc-7f9c", "app", False)
    ten = time.strftime("%Y%m%d")
    tep = DL / k.get("ten", "khong-co")
    body = tep.read_text(encoding="utf-8") if tep.is_file() else ""
    dong = body.splitlines()
    check("AC-259", "Download: đủ 60 000 dòng, tên <pod>_<container>_<env>_<yyyymmdd-hhmm>.log, hai dòng đầu ghi env, app, pod, container, lần chạy và câu che",
          k.get("ok") and k["dong"] == 60000 and k["an"] == 1 and k["cat"] is False and k["ten"].startswith(f"order-svc-7f9c_app_sit_{ten}-") and k["ten"].endswith(".log")
          and len(dong) == 60002 and all(x in dong[0] for x in ("SIT", "sit-cfm-order-svc", "order-svc-7f9c", "app", "current run")) and dong[1] == "# " + argo_log.NOTE
          and dong[2] == "a password=[hidden by Jig]" and dong[-1] == "dòng 60000", [k, dong[:3]])
    check("AC-252", "tệp Download đã che, quyền 600, không có tệp tạm còn lại", "hunter2" not in body and oct(tep.stat().st_mode & 0o777) == "0o600" and downloads() == [k["ten"]], downloads())
    k2 = argo_log.download("sit-cfm-order-svc", "order-svc-7f9c", "app", False)
    k3 = argo_log.download("sit-cfm-order-svc", "order-svc-7f9c", "app", True)
    check("AC-259", "trùng tên thêm -2; Previous run thêm _previous", k2.get("ten") == k["ten"][:-4] + "-2.log" and "_app_previous_sit_" in k3.get("ten", "") and (DL / k["ten"]).read_text() == body,
          [k2.get("ten"), k3.get("ten")])
    nk = [json.loads(x) for x in (T / "tt.jsonl").read_text().splitlines()]
    tai = [x for x in nk if x["thao_tac"] == "argo-log-download"]
    check("AC-259", "Activity argo-log-download: env, app, pod, container, tên tệp, số dòng, số giá trị che; không nội dung log",
          len(tai) == 3 and tai[0]["env"] == "SIT" and tai[0]["repo"] == "order-svc" and tai[0]["doi_tuong"] == "sit-cfm-order-svc order-svc-7f9c/app" and tai[0]["ref"] == k["ten"]
          and tai[0]["ghi_chu"] == "60000 lines, 1 values hidden" and "dòng 5" not in (T / "tt.jsonl").read_text() and "hunter2" not in doc(T / "tt.jsonl") + doc(T / "nk.log"), tai)

    old_cap = argo_log.FILE_BYTES
    argo_log.FILE_BYTES = 100_000
    k = argo_log.download("sit-cfm-order-svc", "order-svc-7f9c", "app", False)
    argo_log.FILE_BYTES = old_cap
    dong = (DL / k.get("ten", "khong-co")).read_text(encoding="utf-8").splitlines() if k.get("ok") else []
    check("AC-259", "vượt trần tệp: giữ phần cuối, dòng đầu tệp ghi đã cắt, rồi hai dòng đầu như thường, cắt đúng đầu dòng", k.get("cat") is True and dong[0].startswith("# Cut:")
          and dong[2] == "# " + argo_log.NOTE and dong[3].startswith("dòng ") and dong[-1] == "dòng 60000" and k["dong"] == len(dong) - 3, [k, dong[:4]])

    truoc = downloads()
    SUA["dut"] = 1000
    k = argo_log.download("sit-cfm-order-svc", "order-svc-7f9c", "app", False)
    SUA.clear()
    check("AC-259", "luồng đứt giữa chừng: báo lỗi, không để tệp dở hay tệp tạm trong Downloads, Activity không ghi", k.get("loi") == "argo" and k.get("cau") and downloads() == truoc
          and len([x for x in (T / "tt.jsonl").read_text().splitlines() if "argo-log-download" in x]) == 4, [k, downloads()])
    SUA["grpc"] = 7
    k = argo_log.download("sit-cfm-order-svc", "order-svc-7f9c", "app", False)
    v = argo_log.view("sit-cfm-order-svc", "order-svc-7f9c", "app", False, False)
    SUA.clear()
    check("AC-253", "lỗi quyền trong luồng (grpc 7): câu quyền logs, không tệp dở", k.get("loi") == "quyen" and v.get("loi") == "quyen" and downloads() == truoc, [k, v])

    SUA["logs"] = 403
    k = argo_log.view("sit-cfm-order-svc", "order-svc-7f9c", "app", False, False)
    runner.delete_buffer("argo-why:sit-cfm-order-svc")
    w = argo.why("sit-cfm-order-svc")
    SUA.clear()
    check("AC-253", "Argo 403 ở logs: câu riêng về quyền logs, get; Why? (tree, pods) vẫn đọc được", k == {"loi": "quyen", "cau": "Your Argo account cannot read logs of this app (permission logs, get)."}
          and len(w.get("pods") or []) == 2 and not w.get("loi"), [k, w.get("loi")])

    GOI.clear()
    lo = [argo_log.view("sit-cfm-order-svc", "order-svc-khong-co", "app", False, False), argo_log.view("sit-cfm-order-svc", "order-svc-7f9c", "sidecar-la", False, False),
          argo_log.view("sit-cfm-order-svc", "../x", "app", False, False), argo_log.view("sit-cfm-khac-svc", "khac-1", "app", False, False),
          argo_log.download("sit-cfm-order-svc", "khac-1", "app", False)]
    check("FR-165", "pod không thuộc app, container lạ, tên lạ, app ngoài Project: từ chối, không đọc log", [x.get("loi") for x in lo] == ["khong-pod", "khong-pod", "khong-pod", "khong-app", "khong-pod"]
          and not [g for g in GOI if "/logs?" in g], [lo, GOI])
    NODES["sit-cfm-order-svc"] = [pod("order-svc-7f9c", "Degraded")]
    runner.delete_buffer("argo-why:sit-cfm-order-svc")
    LOGS.pop(("order-svc-7f9c", "app", False))
    k = argo_log.view("sit-cfm-order-svc", "order-svc-7f9c", "app", False, False)
    check("FR-165", "pod vừa biến mất (Argo 404): khong-pod", k.get("loi") == "khong-pod", k)

    # AC-512 (FR-275): mở log không chạy Why? đầy đủ. Đệm Why? lạnh: GET /argo/log/c rồi /argo/log = log-dich (resource-tree + manifest pod) và log, không hơn.
    import subprocess
    from man.argo.cau import argo_xoa
    A512 = "sit-cfm-order-svc"
    NODES[A512] = [pod("order-svc-new"), pod("order-svc-7f9c", "Degraded", message="CrashLoopBackOff")]
    LOGS[("order-svc-7f9c", "app", False)] = ["moi 1"]
    LOGS[("order-svc-7f9c", "istio-proxy", False)] = ["proxy 1"]
    argo.read_target(A512)  # ánh xạ app -> env (AC-511) ấm như khi trang vừa đọc bảng
    for b in ("argo-why:", "argo-logdich:"):
        runner.delete_buffer(b + A512)
    CON: list = []
    goc_popen = subprocess.Popen

    class Dem(goc_popen):
        def __init__(self, args, *a, **k):
            CON.append(list(args)[2:3])
            super().__init__(args, *a, **k)
    subprocess.Popen = Dem
    try:
        GOI.clear()
        c = argo_log.containers(A512, "order-svc-7f9c")
        k = argo_log.view(A512, "order-svc-7f9c", "app", False, False)
        dau = next((i for i, g in enumerate(GOI) if "/logs?" in g), len(GOI))
        check("AC-512", "đệm lạnh: /argo/log/c + /argo/log = 2 request Argo trước /logs? (resource-tree, manifest pod), 2 tiến trình con (log-dich, log); container đúng",
              c == {"ns": "sit", "containers": ["app", "istio-proxy"]} and k.get("dong") == ["moi 1"] and dau == 2 and "/resource-tree" in GOI[0] and "kind=Pod" in GOI[1]
              and "order-svc-7f9c" in GOI[1] and CON == [["log-dich"], ["log"]] and not [g for g in GOI if g.endswith("/events") or "can-i" in g], [c, GOI, CON])
        GOI.clear()
        CON.clear()
        k2 = argo_log.view(A512, "order-svc-7f9c", "istio-proxy", False, False)
        k3 = argo_log.view(A512, "order-svc-7f9c", "app", True, False)
        k4 = argo_log.containers(A512, "order-svc-7f9c")
        check("AC-512", "trong 60 giây: container khác, Previous run, /argo/log/c lại = 0 request ngoài /logs?, chỉ tiến trình con log",
              k2.get("dong") == ["proxy 1"] and k3.get("prev") is True and k4 == c and not [g for g in GOI if "/logs?" not in g] and CON == [["log"], ["log"]], [GOI, CON])
        GOI.clear()
        CON.clear()
        lo = [argo_log.view(A512, "order-svc-7f9c", "sidecar-la", False, False), argo_log.view(A512, "order-svc-khong-co", "app", False, False),
              argo_log.containers(A512, "order-svc-khong-co"), argo_log.containers(A512, "../x"), argo_log.containers("sit-cfm-khac-svc", "khac-1")]
        check("AC-512", "đệm nóng: container lạ, pod lạ (log-dich: khong-pod), tên lạ, app ngoài Project: từ chối, không /logs?",
              [x.get("loi") for x in lo] == ["khong-pod", "khong-pod", "khong-pod", "khong-pod", "khong-app"] and not [g for g in GOI if "/logs?" in g], [lo, GOI])
        runner.delete_buffer("argo-logdich:" + A512)
        argo.why(A512)
        GOI.clear()
        CON.clear()
        k5 = argo_log.view(A512, "order-svc-new", "app", False, False)
        check("AC-512", "Why? vừa đọc (đệm còn hạn): 0 request trước /logs?, không log-dich; chép sang argo-logdich",
              not [g for g in GOI if "/logs?" not in g] and CON == [["log"]] and "order-svc-new" in (runner.memory.get(runner.counter_lock("argo-logdich:" + A512)) or (0, {}))[1], [k5, GOI, CON])
    finally:
        subprocess.Popen = goc_popen
    argo_xoa.jobs["j512"] = {"buoc": [], "xong": False}
    argo_xoa.work("j512", {"env": "SIT", "app": A512, "viec": "pod", "secret": "", "pods": [], "rs": "", "repo": "order-svc"}, ("j512",))
    check("AC-512", "argo_xoa.work bỏ đệm argo-logdich của app (pod đã xoá không còn là đích)", runner.counter_lock("argo-logdich:" + A512) not in runner.memory
          and argo_xoa.jobs["j512"].get("xong") is True, argo_xoa.jobs["j512"])

    MO: list = []
    argo_log.reveal = lambda path: (MO.append(str(path)), True)[1]
    f1 = argo_log.show_in_finder(tai[0]["ref"])
    (DL / "la.log").write_text("x")
    lo = [argo_log.show_in_finder(x) for x in ("la.log", "../tt.jsonl", "", tai[0]["ref"] + "/x")]
    check("FR-165", "Show in Finder: chỉ tệp cầu vừa ghi trong phiên, tên không có /", f1 == {"ok": True} and MO == [str(DL / tai[0]["ref"])] and all(x.get("loi") for x in lo), [f1, MO, lo])
    check("FR-165", "đường mới: /argo/log là đường đọc của Project, /argo/log/tai và /argo/log/finder là đường ghi gắn Project",
          "/argo/log" in routes.PROJECT_GET and "/argo/log/c" in routes.PROJECT_GET and {"/argo/log/tai", "/argo/log/finder"} <= routes.PROJECT_POST)
finally:
    sv.shutdown()
    shutil.rmtree(T, ignore_errors=True)
print("argo_log:", "hỏng %d" % sai if sai else "đúng")
sys.exit(1 if sai else 0)
