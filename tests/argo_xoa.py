#!/usr/bin/env python3
"""argo_xoa.py — FR-166 (AC-256, AC-257, AC-258) phần cầu: Actions trong khung Why?. man/argo/cau/argo_xoa.py và argo_token.py (tiến trình con) chạy thật với skill argo thật
của repo (bo-skill/argo: _write_targets, cmd_delete) và Argo giả qua HTTP trên 127.0.0.1: Secret do ExternalSecret dựng lại, pod mới từ ReplicaSet, can-i, 403, mã 5, quá trần.

    python3 tests/argo_xoa.py

Không gọi mạng ngoài 127.0.0.1, không Keychain thật, không AWS: HOME, DEVOPS_TOOL_HOME, PATH trỏ vào thư mục tạm.
Chạy với vai Developer (không có tab Argo): Jig không chặn theo vai, quyền là token Argo (AC-258).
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
T = Path(tempfile.mkdtemp(prefix="jig-xoa-"))
MA = "Ma-Thu-166-khong-that"
APP: dict = {}
NODES: dict = {}
XOA: list = []  # (giờ, app, kind, tên, query) của mọi DELETE
SAN: list = []  # (giờ, tên pod) lúc pod mới Ready
CHO: list = []  # việc hẹn giờ của Argo giả: (lúc, hàm)
MODE: dict = {}
CAN = {"value": "yes"}
GOI: list = []
LOCK = threading.Lock()
DELAY = 0.15
uid = [0]


def new_uid():
    uid[0] += 1
    return f"uid-{uid[0]}"


def pod(ten, health="Healthy", **info):
    return {"kind": "Pod", "version": "v1", "group": "", "name": ten, "namespace": "sit", "uid": new_uid(), "health": {"status": health},
            "info": [{"name": k.replace("_", " "), "value": str(v)} for k, v in info.items()], "createdAt": "2026-11-30T09:00:00Z"}


def old_ref(rs):
    return [{"kind": "ReplicaSet", "name": rs, "namespace": "sit", "group": "apps"}]


def tick():
    now = time.time()
    with LOCK:
        due = [x for x in CHO if x[0] <= now]
        for x in due:
            CHO.remove(x)
    for _, f in due:
        f()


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

    def parts(self):
        u = urllib.parse.urlparse(self.path)
        return u, {k: v[0] for k, v in urllib.parse.parse_qs(u.query).items()}, u.path.removeprefix("/api/v1/applications/").split("/")

    def do_GET(self):
        tick()
        GOI.append(("GET", self.path))
        u, q, n = self.parts()
        if u.path == "/api/v1/applications":
            return self.tra(200, {"items": list(APP.values())})
        if u.path.startswith("/api/v1/account/can-i/"):
            return self.tra(200, dict(CAN))
        if n[0] not in APP:
            return self.tra(404, {"message": "not found"})
        tail = n[1] if len(n) > 1 else ""
        if tail == "resource-tree":
            if MODE.get("tree403"):
                return self.tra(403, {"message": "denied"})
            with LOCK:
                return self.tra(200, {"nodes": [dict(x) for x in NODES[n[0]]]})
        if tail == "events":
            return self.tra(200, {"items": []})
        if tail == "resource":
            if q.get("kind") == "Pod":
                return self.tra(200, {"manifest": json.dumps({"metadata": {"name": q["resourceName"]}, "spec": {"containers": [{"name": "app"}]}, "status": {"containerStatuses": [{"restartCount": 0}]}})})
            if q.get("kind") == "ExternalSecret":
                return self.tra(200, {"manifest": json.dumps({"spec": {"dataFrom": [{"extract": {"key": "sit/order-svc/env"}}]}})})
            return self.tra(404, {"message": "no"})
        if tail == "logs":
            body = "\n".join(json.dumps({"result": {"content": x}}) for x in ["starting", "panic: missing DB_URL password=hunter2", ""]) + "\n"
            return self._raw(body)
        return self.tra(200, APP[n[0]])

    def _raw(self, body):
        b = body.encode()
        self.send_response(200)
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_DELETE(self):
        tick()
        u, q, n = self.parts()
        GOI.append(("DELETE", self.path))
        kind, name = q.get("kind"), q.get("resourceName")
        if MODE.get("403" + str(kind)):
            return self.tra(403, {"message": "permission denied"})
        with LOCK:
            XOA.append((time.time(), n[0], kind, name, q))
            old = next((x for x in NODES[n[0]] if x["kind"] == kind and x["name"] == name), None)
            if not old:
                return self.tra(404, {"message": "not found"})
            NODES[n[0]].remove(old)
            if kind == "ReplicaSet":  # AC-323: xoá RS thì pod của nó dừng; Deployment dựng lại RS cùng tên kèm một pod mới Ready
                NODES[n[0]] = [x for x in NODES[n[0]] if not any(r.get("name") == name for r in x.get("parentRefs") or [])]
        if kind == "ReplicaSet":
            CHO.append((time.time() + DELAY, lambda: NODES[n[0]].extend([{**old, "uid": new_uid()}, {**pod(name + "-n" + str(uid[0] + 1)), "parentRefs": old_ref(name)}])))
        if kind == "Secret" and not MODE.get("secret_never"):
            CHO.append((time.time() + DELAY, lambda: NODES[n[0]].append({**old, "uid": new_uid()})))
        if kind == "Pod":
            moi = pod(name.rsplit("-", 1)[0] + "-n" + str(uid[0] + 1), "Progressing")
            with LOCK:
                NODES[n[0]].append(moi)

            def san():
                if MODE.get("pod_crash"):
                    moi.update(health={"status": "Degraded", "message": "back-off restarting failed container"}, info=[{"name": "Status Reason", "value": "CrashLoopBackOff"}, {"name": "Restart Count", "value": "2"}])
                elif not MODE.get("pod_never"):
                    moi["health"] = {"status": "Healthy"}
                    SAN.append((time.time(), moi["name"]))
            CHO.append((time.time() + DELAY, san))
        return self.tra(200, {})


sv = ThreadingHTTPServer(("127.0.0.1", 0), H)
threading.Thread(target=sv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{sv.server_port}"

shutil.copytree(G / "bo-skill/argo", T / "goc/.skills/argo")  # skill thật: _write_targets, cmd_delete, mã 5 như trên Mac
(T / "goc/devops.env").write_text(f"ARGO_NONPROD_URL={URL}\nARGO_PROD_URL={URL}/khong-duoc-goi\n")
(T / "bin").mkdir()
(T / "bin/security").write_text("#!/bin/sh\nexit 44\n")
(T / "bin/security").chmod(0o755)
jwt = "x." + base64.urlsafe_b64encode(json.dumps({"exp": time.time() + 3600}).encode()).decode().rstrip("=") + ".y"
(T / "argo.token").write_text(jwt)
for k in ("ARGO_PROD_URL", "ARGO_URL", "ARGO_PROD_TOKEN", "ARGO_NONPROD_TOKEN", "HTTPS_PROXY", "HTTP_PROXY", "https_proxy", "http_proxy"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_AWS_PY=str(T / "khong-co.py"),
                  CAU_ARGO_TOKEN=str(T / "argo.token"), ARGO_NONPROD_URL=URL, JIG_SECURITY_BIN=str(T / "bin/security"), CAU_VAI_MAC_DINH="dev", CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"),
                  PATH=str(T / "bin") + ":" + os.environ["PATH"], NO_PROXY="127.0.0.1")

import du_an  # noqa: E402
from cau import activity, codes, routes, runner  # noqa: E402
from man.argo.cau import argo, argo_xoa

argo_xoa.POLL, argo_xoa.SECRET_WAIT, argo_xoa.POD_WAIT = 0.05, 2, 2
sai = 0
A1, A2 = "sit-cfm-order-svc", "sit-tay-order-svc"


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:700] if not ok else ""))
    sai += not ok


def dung_lai():
    """Argo giả về trạng thái đầu: hai pod khoẻ, Secret do ExternalSecret, app thứ hai có Secret làm tay."""
    MODE.clear()
    CAN["value"] = "yes"
    with LOCK:
        CHO.clear()
        XOA.clear()
        SAN.clear()
        NODES[A1] = [pod("order-svc-a1"), pod("order-svc-b2"),
                     {"kind": "Secret", "version": "v1", "group": "", "name": "order-svc-env", "namespace": "sit", "uid": new_uid(),
                      "parentRefs": [{"kind": "ExternalSecret", "name": "order-svc-es", "namespace": "sit", "group": "external-secrets.io"}]},
                     {"kind": "ExternalSecret", "version": "v1beta1", "group": "external-secrets.io", "name": "order-svc-es", "namespace": "sit", "uid": new_uid(), "health": {"status": "Healthy"}},
                     {"kind": "Deployment", "version": "v1", "group": "apps", "name": "order-svc", "namespace": "sit", "uid": new_uid(), "health": {"status": "Healthy"}}]
        NODES[A2] = [pod("tay-p1"), {"kind": "Secret", "version": "v1", "group": "", "name": "tay-env", "namespace": "sit", "uid": new_uid()}]
    for a in (A1, A2):
        runner.delete_buffer("argo-why:" + a)
    argo.can_i_forget()  # AC-514: đường ghi đọc đệm can-i ≤ 60 s; mỗi ca bắt đầu chưa biết


def lui(giay):
    """AC-514: như giay giây đã trôi với mọi mục đệm can-i (argo-cani) của Project đang dùng."""
    with du_an.guard:
        d = argo._cani()
        for k, v in list(d.items()):
            d[k] = (v[0] - giay, v[1], v[2])


def can_i():
    return sum(1 for g in GOI if "/api/v1/account/can-i/" in g[1])


CON: list = []
_child = argo.child


def _dem_con(*a, **kw):
    CON.append(a)
    return _child(*a, **kw)


argo.child = _dem_con


def co_rs(n=1):
    """A1 có Deployment → ReplicaSet → n pod (Restart pods xoá RS; Argo giả dựng lại RS kèm một pod)."""
    with LOCK:
        NODES[A1] = [x for x in NODES[A1] if x["kind"] != "Pod"] + [
            {"kind": "ReplicaSet", "version": "v1", "group": "apps", "name": "order-svc-7f9c", "namespace": "sit", "uid": new_uid(), "health": {"status": "Healthy"}},
            *[{**pod("order-svc-7f9c-" + x), "parentRefs": old_ref("order-svc-7f9c")} for x in ("aaaaa", "bbbbb")[:n]]]


def cho_xong(r):
    t = {}
    end = time.time() + 30
    while r.get("id") and time.time() < end:
        t = argo_xoa.progress(r["id"])
        if t.get("xong"):
            break
        time.sleep(0.05)
    return t


def chay(app=A1, viec="nap", pod_="", go="SIT", ma=MA, chot=True):
    """Mở kế hoạch, gửi; chờ việc nền xong. Trả (kế hoạch, kết quả gửi, tiến độ cuối)."""
    k = argo_xoa.open_plan(app, viec, pod_)
    r = argo_xoa.run(k.get("ma", ""), go, ma) if chot else {}
    t = {}
    if r.get("id"):
        end = time.time() + 30
        while time.time() < end:
            t = argo_xoa.progress(r["id"])
            if t.get("xong"):
                break
            time.sleep(0.05)
    return k, r, t


try:
    codes.save_code(MA)
    # FR-173 (Midnight): không còn vai; FR-237: không còn phiên PROD, quyền ghi là token Argo (can-i, 403); cụm PROD gõ «PROD»
    du_an.apply({**du_an.current(), "envs": ["SIT", "UAT", "PROD"], "repos": {"order-svc": {**next(iter(du_an.CFM["repos"].values())), "nhom": "boundaries"}}})
    du_an.pin()
    for a in (A1, A2):
        APP[a] = {"metadata": {"name": a}, "spec": {"project": "p", "source": {"path": "k8s"}}, "status": {"sync": {"status": "Synced", "revision": "a" * 40}, "health": {"status": "Healthy"},
                                                                                                     "summary": {"images": ["r/order-svc:abcdef01"]}}}
    dung_lai()
    check("AC-258", "FR-173: không còn vai", not (G / "cau/role.py").exists())
    check("AC-381", "FR-237: env PROD gõ «PROD», env nonprod gõ tên nó (type_env, nguồn của trường go trong kế hoạch xoá)",
          argo.type_env("PROD") == "PROD" and argo.type_env("SIT") == "SIT")

    w = argo.why(A1)
    check("FR-166", "Why?: Secret kèm ExternalSecret và đường AWS, quyền xoá theo can-i của token, chưa có Push", w.get("secrets", [{}])[0] == {"ten": "order-svc-env", "ns": "sit", "es": "order-svc-es", "aws": "sit/order-svc/env"}
          and w.get("quyen_xoa") is True and w.get("quyen_xoa_cau") == "" and w.get("day_luc") is None and any("/account/can-i/applications/delete/p/" + A1 in g[1] for g in GOI), w)
    activity.log_action("push", "ok", env="SIT", doi_tuong="acc")
    runner.delete_buffer("argo-why:" + A1)
    w = argo.why(A1)
    check("FR-166", "Why?: day_luc là lần Push ok gần nhất của Project ở env này (giờ ISO, người làm)", (w.get("day_luc") or {}).get("luc", "").startswith(time.strftime("%Y-%m-%dT")) and (w.get("day_luc") or {}).get("ai") and w["day_luc"].get("pham_vi") == "env", w.get("day_luc"))

    GOI.clear()
    k = argo_xoa.open_plan(A1, "nap")
    check("AC-256", "kế hoạch Reload secrets: Secret, ExternalSecret, đường AWS, mọi pod theo thứ tự sẽ xoá, câu cảnh báo, không xoá gì",
          k.get("secret") == {"ten": "order-svc-env", "ns": "sit", "es": "order-svc-es", "aws": "sit/order-svc/env"} and k.get("pods") == ["order-svc-a1", "order-svc-b2"] and k["env"] == "SIT"
          and k["repo"] == "order-svc" and "Pods get the values that are on AWS now." in k["canh"] and k["canh"][-1] == "Jig cannot undo this." and k["co_ma"] is True and k["day_luc"]
          and not [g for g in GOI if g[0] == "DELETE"], k)
    one = argo_xoa.open_plan(A2, "pod", "tay-p1")
    check("AC-256", "app một pod: cảnh báo app sập tới khi pod mới Ready", "This app has one pod, so it is down until the new pod is Ready." in one.get("canh", []), one)
    r = argo_xoa.run(k["ma"], "sit", MA)
    check("AC-256", "gõ sai env: không xoá, giữ hộp", r == {"loi": "sai-env", "cau": "Type SIT to confirm.", "giu": True} and not XOA, r)
    # Q-M2, FR-171 (Jig Midnight): Argo không hỏi mã xác nhận; an toàn là hộp, gõ đúng tên env và phiên PROD. Lượt dưới gửi mã sai mà vẫn chạy.

    dung_lai()
    k, r, t = chay(ma="sai-khong-hoi")
    buoc = [(b["ten"], b["tt"]) for b in t.get("buoc") or []]
    check("AC-257", "Reload secrets: xoá Secret, chờ có lại, xoá từng pod, chờ pod mới Ready; mọi bước xong", t.get("ket_qua") == "ok" and t.get("xong") and [x[1] for x in buoc] == ["xong"] * 6
          and buoc[0][0] == "Delete Secret order-svc-env" and buoc[1][0] == "Secret order-svc-env is back" and buoc[2][0] == "Delete pod order-svc-a1" and buoc[3][0].startswith("New pod order-svc-n")
          and buoc[3][0].endswith(" is Ready") and buoc[4][0] == "Delete pod order-svc-b2" and all(isinstance(b["giay"], float) for b in t["buoc"]), [r, t])
    check("AC-256", "chạy đúng delete --yes --names của skill: từng tên của kế hoạch, force=false, orphan=false, không resource nào khác",
          [(x[2], x[3]) for x in XOA] == [("Secret", "order-svc-env"), ("Pod", "order-svc-a1"), ("Pod", "order-svc-b2")] and all(x[4].get("force") == "false" and x[4].get("orphan") == "false" for x in XOA), XOA)
    check("AC-257", "pod sau chỉ xoá khi pod mới của pod trước đã Ready", len(SAN) >= 1 and len(XOA) == 3 and XOA[2][0] > SAN[0][0], [SAN, [x[0] for x in XOA]])
    nk = [json.loads(x) for x in (T / "tt.jsonl").read_text().splitlines() if "argo-delete" in x]
    check("AC-258", "Activity argo-delete: env, repo, app, loại, tên resource, kết quả; không value", len(nk) == 1 and (nk[0]["env"], nk[0]["repo"], nk[0]["doi_tuong"], nk[0]["ket_qua"], nk[0]["ghi_chu"])
          == ("SIT", "order-svc", A1, "ok", "Reload secrets") and nk[0]["ref"] == "order-svc-env, order-svc-a1, order-svc-b2" and MA not in (T / "tt.jsonl").read_text() and jwt not in (T / "tt.jsonl").read_text(), nk)
    check("AC-256", "một kế hoạch một lần gửi", argo_xoa.run(k["ma"], "SIT", MA).get("loi") == "het-han" and len(XOA) == 3)
    check("FR-166", "xong thì bỏ đệm bảng Argo và Why? của app", not [x for x in runner.memory if x.endswith("|argo-app") or x.endswith("|argo-why:" + A1)], [x for x in runner.memory])

    dung_lai()
    lo = [argo_xoa.open_plan(A2, v) for v in ("nap", "secret")]
    check("AC-257", "Secret làm tay: Reload secrets và Delete Secret bị từ chối kèm câu, không gọi xoá", all(x.get("loi") == "tay" and x.get("cau") == "Secret tay-env was made by hand, not by ExternalSecret. Deleting it would lose it, so Jig does not." for x in lo)
          and not XOA, lo)

    dung_lai()
    with LOCK:
        NODES[A1].append({"kind": "Secret", "version": "v1", "group": "", "name": "order-svc-db", "namespace": "sit", "uid": new_uid(),
                          "parentRefs": [{"kind": "ExternalSecret", "name": "order-svc-es", "namespace": "sit"}]})
    k = argo_xoa.open_plan(A1, "nap")
    k2 = argo_xoa.open_plan(A1, "secret", secret="order-svc-db")
    check("FR-166", "nhiều Secret do ExternalSecret: chon-secret kèm danh sách để trang cho chọn; nêu secret thì lập đúng Secret đó", k.get("loi") == "chon-secret" and k.get("secrets") == ["order-svc-env", "order-svc-db"]
          and (k2.get("secret") or {}).get("ten") == "order-svc-db" and not XOA, [k, k2.get("secret")])

    dung_lai()
    CAN["value"] = "no"
    runner.delete_buffer("argo-why:" + A1)
    k = argo_xoa.open_plan(A1, "pod", "order-svc-a1")
    w = argo.why(A1)
    check("AC-258", "can-i trả no: Why? có quyen_xoa false kèm câu, mở kế hoạch bị từ chối", k == {"loi": "quyen", "cau": "Your Argo token cannot delete resources of this app."} and w.get("quyen_xoa") is False
          and w.get("quyen_xoa_cau") == argo.DELETE_NO, [k, w.get("quyen_xoa")])
    CAN["value"] = "yes"
    runner.delete_buffer("argo-why:" + A1)
    argo.can_i_forget()
    k = argo_xoa.open_plan(A1, "pod", "order-svc-a1")
    CAN["value"] = "no"
    lui(61)  # AC-514: trong 60 s đường ghi dùng câu can-i lúc mở (403 lúc xoá vẫn chặn, ca AC-514 (d)); quá 60 s thì hỏi lại
    r = argo_xoa.run(k["ma"], "SIT", MA)
    check("AC-258", "can-i đổi thành no sau khi mở (đệm can-i quá 60 s): cầu từ chối dù trang gửi thẳng, không xoá gì", r.get("loi") == "quyen" and not XOA, r)

    dung_lai()
    CAN["value"] = "maybe"
    runner.delete_buffer("argo-why:" + A1)
    w, k = argo.why(A1), argo_xoa.open_plan(A1, "pod", "order-svc-a1")
    check("AC-258", "can-i trả giá trị lạ (không hỏi được): không coi là được xoá, Why? nói rõ, mở kế hoạch bị từ chối", w.get("quyen_xoa") is None and w.get("quyen_xoa_cau") == argo.DELETE_UNKNOWN
          and k.get("loi") == "quyen" and argo.DELETE_UNKNOWN in k.get("cau", "") and not XOA, [w.get("quyen_xoa"), k])

    dung_lai()
    k = argo_xoa.open_plan(A1, "pod", "order-svc-a1")
    with LOCK:
        NODES[A1] = [x for x in NODES[A1] if x["name"] != "order-svc-a1"]
    r = argo_xoa.run(k["ma"], "SIT", MA)
    check("AC-256", "Delete a pod mà pod đó đã mất (skill thoát mã 5): không xoá gì, trả kế hoạch mới", r.get("loi") == "doi" and not XOA, [r, XOA])

    dung_lai()
    k = argo_xoa.open_plan(A1, "nap")
    with LOCK:
        NODES[A1] = [x for x in NODES[A1] if x["name"] != "order-svc-b2"]
    r = argo_xoa.run(k["ma"], "SIT", MA)
    check("AC-256", "pod của kế hoạch không còn (skill thoát mã 5): không xoá gì, trả kế hoạch mới", r.get("loi") == "doi" and r.get("cau", "").startswith("The pods or the Secret changed")
          and (r.get("ke_hoach") or {}).get("pods") == ["order-svc-a1"] and (r["ke_hoach"] or {}).get("ma") and not XOA, r)
    dung_lai()
    k = argo_xoa.open_plan(A1, "restart")
    with LOCK:
        NODES[A1].append(pod("order-svc-c3"))
    r = argo_xoa.run(k["ma"], "SIT", MA)
    check("AC-256", "có pod mới mà kế hoạch không có: cũng không xoá gì (Jig an toàn hơn skill)", r.get("loi") == "doi" and "order-svc-c3" in (r.get("ke_hoach") or {}).get("pods", []) and not XOA, r)

    dung_lai()
    MODE["secret_never"] = True
    k, r, t = chay()
    check("AC-257", "Secret không quay lại sau trần: dừng trước pod đầu, bước còn lại bỏ, nói đã làm tới đâu", t.get("ket_qua") == "dung" and [b["tt"] for b in t["buoc"]] == ["xong", "loi", "bo", "bo", "bo", "bo"]
          and [(x[2], x[3]) for x in XOA] == [("Secret", "order-svc-env")] and "did not come back within 2 s" in t["cau"] and "Done so far: Delete Secret order-svc-env." in t["cau"], t)

    dung_lai()
    MODE["pod_never"] = True
    k, r, t = chay(viec="restart")
    check("AC-257", "pod mới không Ready sau trần: dừng, không xoá pod sau", t.get("ket_qua") == "dung" and [b["tt"] for b in t["buoc"]] == ["xong", "loi", "bo", "bo"] and [x[3] for x in XOA] == ["order-svc-a1"]
          and "not Ready within 2 s" in t["cau"], t)

    dung_lai()
    MODE["403Pod"] = True
    k, r, t = chay()
    check("AC-258", "403 giữa Reload secrets: Secret đã xoá và có lại, xoá pod bị từ chối thì dừng trước bước kế", t.get("ket_qua") == "dung" and [b["tt"] for b in t["buoc"]] == ["xong", "xong", "loi", "bo", "bo", "bo"]
          and "403" in t["buoc"][2]["chu"] and [x[2] for x in XOA] == ["Secret"], t)
    nk = [json.loads(x) for x in (T / "tt.jsonl").read_text().splitlines() if "argo-delete" in x]
    check("AC-381", "Activity ghi việc dừng giữa chừng; dừng vì 403 thì ket_qua tu_choi (AC-389), khung tiến độ vẫn dung; cụm nonprod không mang nguon",
          nk[-1]["ket_qua"] == "tu_choi" and nk[-1]["ghi_chu"] == "Reload secrets" and "nguon" not in nk[-1], nk[-1])

    dung_lai()
    MODE["pod_crash"] = True
    k, r, t = chay(viec="pod", pod_="order-svc-a1")
    nn = t.get("nguyen_nhan") or {}
    check("FR-166", "pod mới cũng CrashLoopBackOff: dừng, The cause is not the pod, lý do từ log đã che, gợi ý sửa secret", t.get("ket_qua") == "dung" and nn.get("cau") == "The cause is not the pod"
          and "panic: missing DB_URL" in nn.get("ly_do", "") and "hunter2" not in json.dumps(t) and "Reload secrets" in nn.get("goi_y", ""), t)

    dung_lai()
    k, r, t = chay(viec="secret")
    check("FR-166", "Delete Secret only: xoá rồi chờ có lại, không đụng pod", t.get("ket_qua") == "ok" and [x[2] for x in XOA] == ["Secret"] and "Pods keep the old values" in t["cau"], t)

    dung_lai()
    goc = argo.find_app
    argo.find_app = lambda a: ("order-svc", "PROD")
    k = argo_xoa.open_plan("prod-cfm-order-svc", "nap")
    argo.find_app = goc
    check("FR-199", "env cụm PROD chưa có địa chỉ Argo PROD: Not set (chua-dat), không xoá gì", k.get("loi") == "chua-dat" and not XOA, k)
    lo = [argo_xoa.open_plan("sit-cfm-khac", "nap"), argo_xoa.open_plan(A1, "xoa-het"), argo_xoa.open_plan(A1, "pod", "order-svc-khong-co")]
    check("AC-256", "app ngoài Project, việc lạ, pod không thuộc app: từ chối", [x.get("loi") for x in lo] == ["khong-app", "viec", "khong-pod"] and not XOA, lo)
    k = argo_xoa.open_plan(A1, "pod", "order-svc-a1")
    argo_xoa.delete_plans[k["ma"]]["du_an"] = "du-an-khac"
    r = argo_xoa.run(k["ma"], "SIT", MA)
    check("AC-256", "kế hoạch của Project khác: từ chối, không xoá", "loi" in r and not XOA, r)
    k = argo_xoa.open_plan(A1, "pod", "order-svc-a1")
    argo_xoa.delete_plans[k["ma"]]["luc"] -= argo_xoa.PLAN_TTL + 1
    check("AC-256", "quá 10 phút: kế hoạch hết hạn", argo_xoa.run(k["ma"], "SIT", MA).get("loi") == "het-han" and not XOA)
    # AC-514 (FR-275): mở hộp Restart không đọc Why? (một con xoa-ke-hoach … cay, không GET manifest pod); một Restart hỏi can-i ≤ 1 lần trong 60 s
    dung_lai()
    co_rs()
    GOI.clear()
    CON.clear()
    k = argo_xoa.open_plan(A1, "rs")
    mo_con, mo_pod = list(CON), [g for g in GOI if g[0] == "GET" and "/resource?" in g[1] and "kind=Pod" in g[1]]
    check("AC-514", "(c) mở hộp Restart pods: đúng một tiến trình con (xoa-ke-hoach … cay), 0 GET manifest pod, rs từ cây",
          k.get("rs") == "order-svc-7f9c" and len(mo_con) == 1 and mo_con[0][0] == "xoa-ke-hoach" and "cay" in mo_con[0] and not mo_pod, [k, mo_con, mo_pod])
    check("AC-514", "(c) day_luc vẫn có khi không chạy Why? (lần Push của env)", (k.get("day_luc") or {}).get("pham_vi") == "env", k.get("day_luc"))
    r = argo_xoa.run(k.get("ma", ""), "SIT", "")
    t = cho_xong(r)
    check("AC-514", "(a) mở Restart rồi gửi trong 60 s tới khi việc xong: can-i đúng 1 lần (trước: 4), việc ok, một DELETE ReplicaSet",
          t.get("ket_qua") == "ok" and can_i() == 1 and [(x[2], x[3]) for x in XOA] == [("ReplicaSet", "order-svc-7f9c")], [can_i(), t.get("ket_qua"), t.get("cau"), [x[2:4] for x in XOA]])
    check("AC-514", "(a) xoa-kiem, xoa mang --biet (cầu đã biết can-i yes)", all("--biet" in c for c in CON if c[0] in ("xoa-kiem", "xoa")) and any(c[0] == "xoa" for c in CON), CON)

    dung_lai()
    co_rs()
    GOI.clear()
    k = argo_xoa.open_plan(A1, "rs")
    lui(61)
    t = cho_xong(argo_xoa.run(k.get("ma", ""), "SIT", ""))
    check("AC-514", "(b) gửi sau 61 s: hỏi lại đúng một lần (tổng 2), việc ok", t.get("ket_qua") == "ok" and can_i() == 2, [can_i(), t.get("ket_qua")])

    dung_lai()
    co_rs(2)
    k = argo_xoa.open_plan(A1, "restart")
    GOI.clear()
    t = cho_xong(argo_xoa.run(k.get("ma", ""), "SIT", ""))
    check("AC-514", "Restart pods one by one: gửi trong 60 s sau khi mở thì 0 can-i, hai pod xoá lần lượt", t.get("ket_qua") == "ok" and can_i() == 0 and [x[2] for x in XOA] == ["Pod", "Pod"],
          [can_i(), t.get("ket_qua"), t.get("cau"), [x[2:4] for x in XOA]])
    lui(61)
    k = argo_xoa.open_plan(A1, "pod", k["pods"][0] if k.get("pods") else "")
    check("AC-514", "đệm quá 60 s: mở hộp hỏi lại can-i", can_i() == 1, can_i())

    dung_lai()
    co_rs()
    MODE["403ReplicaSet"] = True
    k = argo_xoa.open_plan(A1, "rs")
    t = cho_xong(argo_xoa.run(k.get("ma", ""), "SIT", ""))
    GOI.clear()
    k2 = argo_xoa.open_plan(A1, "rs")
    check("AC-514", "(d) can-i yes mà DELETE ReplicaSet 403: dừng (dung), đệm học False; mở lại hộp từ chối ngay, 0 can-i",
          t.get("ket_qua") == "dung" and t.get("thieu_quyen") is True and k2.get("loi") == "quyen" and can_i() == 0 and argo.can_i_get("SIT", A1, "delete") is False and not XOA,
          [t.get("ket_qua"), t.get("cau"), k2, can_i()])

    dung_lai()
    co_rs()
    argo_xoa.open_plan(A1, "rs")
    __import__("nguon.argo.login", fromlist=["x"]).argo_app_report({"trang": "xong"})
    GOI.clear()
    argo_xoa.open_plan(A1, "rs")
    check("AC-514", "(f) đăng nhập Argo xong (người khác có thể vào): bỏ đệm can-i ở mọi Project, mở hộp hỏi lại", can_i() == 1 and argo.can_i_get("SIT", A1, "delete") is True, can_i())

    dung_lai()
    w = argo.why(A1)
    GOI.clear()
    k = argo_xoa.open_plan(A1, "nap")
    check("AC-514", "Reload secrets: Why? đệm 10 s và câu can-i của nó dùng lại; mở hộp 0 can-i, thứ tự pod theo Why?",
          k.get("ma") and can_i() == 0 and k.get("pods") == [p["ten"] for p in w.get("pods") or []], [k, can_i()])

    # AC-323 (FR-217): lô Restart pods 3 app vẫn chốt từng app ở cầu — mỗi app một kế hoạch (mã riêng), một DELETE ReplicaSet, một dòng Activity;
    # gửi lại một mã bị từ chối; gõ env khác env của kế hoạch thì không xoá gì. Project riêng «pa» (3 repo) trong du-an.json, chạy trong phạm vi của nó.
    dung_lai()
    LO = ["sit-pa-lo-a-svc", "sit-pa-lo-b-svc", "sit-pa-lo-c-svc"]
    du_an.write({"dang": du_an.CFM["ma"], "ds": [{"ma": "pa", "ten": "Pay Core", "sm_tag": "pa", "envs": ["SIT", "PT"],
                                                   "repos": {a.removeprefix("sit-pa-"): {"nhom": "boundaries", "jenkins": "X/{env}/" + a.removeprefix("sit-pa-")} for a in LO}}], "ghi_de": {}})
    for a in LO:
        APP[a] = {**APP[A1], "metadata": {"name": a}}
        with LOCK:
            NODES[a] = [{"kind": "ReplicaSet", "version": "v1", "group": "apps", "name": a + "-7f9c", "namespace": "sit", "uid": new_uid(), "health": {"status": "Healthy"}},
                        {**pod(a + "-7f9c-aaaaa"), "parentRefs": old_ref(a + "-7f9c")}]
    tt = lambda: [json.loads(x) for x in (T / "tt.jsonl").read_text().splitlines() if "argo-delete" in x]  # noqa: E731
    nk0 = len(tt())
    with du_an.scope("pa"):
        runner.delete_buffer("argo-app")
        ks = [argo_xoa.open_plan(a, "rs") for a in LO]
        kq = []
        for k in ks:  # Restart theo lô chạy tuần tự (AC-324): gửi, chờ xong, rồi mới gửi app kế
            r = argo_xoa.run(k.get("ma", ""), "SIT", "")
            end = time.time() + 30
            while r.get("id") and time.time() < end and not argo_xoa.progress(r["id"]).get("xong"):
                time.sleep(0.05)
            kq.append((r, argo_xoa.progress(r.get("id", "")).get("ket_qua")))
        check("AC-323", "lô Restart 3 app: 3 kế hoạch mã khác nhau → 3 DELETE ReplicaSet, mỗi app đúng một lần, mỗi việc xong ok",
              all(k.get("ma") and k.get("rs") == k.get("app") + "-7f9c" for k in ks) and len({k.get("ma") for k in ks}) == 3 and [x[1] for x in kq] == ["ok"] * 3
              and [(x[1], x[2], x[3]) for x in XOA] == [(a, "ReplicaSet", a + "-7f9c") for a in LO], [[k.get("ma"), k.get("loi"), k.get("rs")] for k in ks] + [kq, [x[1:4] for x in XOA]])
        check("AC-325", "phản hồi xoa/mo có han = PLAN_TTL = 600 giây (trang mở lại kế hoạch giữa lô trước khi hết hạn)",
              all(k.get("han") == argo_xoa.PLAN_TTL == 600 for k in ks), [k.get("han") for k in ks])
        nk = tt()[nk0:]
        check("AC-323", "lô Restart 3 app: 3 dòng argo-delete trong Activity, mỗi app một dòng, ghi Project pa, Restart pods",
              [(x["ket_qua"], x["du_an"], x["doi_tuong"], x["ghi_chu"]) for x in nk] == [("ok", "pa", a, "Restart pods") for a in LO], nk)
        r2 = argo_xoa.run(ks[1]["ma"], "SIT", "")
        check("AC-323", "gửi lại mã của app thứ 2: hết hạn, không có DELETE thứ tư, không thêm dòng Activity", r2.get("loi") == "het-han" and len(XOA) == 3 and len(tt()) == nk0 + 3, [r2, len(XOA)])
        runner.delete_buffer("argo-app")
        k = argo_xoa.open_plan(LO[0], "rs")
        lech = [argo_xoa.run(k["ma"], x, "") for x in ("PT", "UAT", "sit", "")]
        check("AC-323", "kế hoạch SIT mà chữ gõ là env khác (PT, UAT, sit, rỗng): cầu từ chối sai-env, 0 DELETE, 0 dòng Activity",
              all(x == {"loi": "sai-env", "cau": "Type SIT to confirm.", "giu": True} for x in lech) and len(XOA) == 3 and len(tt()) == nk0 + 3, lech)
        # AC-325: kế hoạch quá hạn giữa lô → mã cũ het-han, 0 DELETE; mở lại cho cùng app → mã mới, cùng ReplicaSet và số pod, có han
        runner.delete_buffer("argo-app")
        k = argo_xoa.open_plan(LO[2], "rs")
        argo_xoa.delete_plans[k["ma"]]["luc"] -= argo_xoa.PLAN_TTL + 1
        cu = argo_xoa.run(k["ma"], "SIT", "")
        k2 = argo_xoa.open_plan(LO[2], "rs")
        check("AC-325", "mã quá hạn: het-han, 0 DELETE; mở lại → mã mới, cùng rs và so_pod, han 600",
              cu.get("loi") == "het-han" and len(XOA) == 3 and k2.get("ma") and k2["ma"] != k["ma"] and (k2.get("rs"), k2.get("so_pod"), k2.get("han")) == (k.get("rs"), k.get("so_pod"), 600),
              [cu, len(XOA), k2])
    for a in LO:
        APP.pop(a, None)
    check("AC-256", "tiến độ của mã lạ: không có", argo_xoa.progress("khong-co").get("loi") == "khong-viec")
    src = (G / "man/argo/cau/__init__.py").read_text()  # FR-215: đường và kế hoạch của màn Argo
    check("AC-256", "đường mới gắn Project; /argo/xoa có trong chốt kế hoạch Project khác (409)", {"/argo/xoa/mo", "/argo/xoa"} <= routes.PROJECT_POST and "/argo/xoa/tien-do" in routes.PROJECT_GET
          and '"/argo/xoa": lambda: argo_xoa.delete_plans' in src)
finally:
    sv.shutdown()
    shutil.rmtree(T, ignore_errors=True)
print("argo_xoa:", "hỏng %d" % sai if sai else "đúng")
sys.exit(1 if sai else 0)
