#!/usr/bin/env python3
"""argo_sync.py — FR-127: Sync một app Argo. man/argo/cau/argo.py (kế hoạch, chốt, nhật ký) và argo_token.py (tiến trình con) chạy thật với Argo giả qua HTTP
và skill giả cùng hành vi với skill argo thật (req thoát 3 khi 401, 4 khi 403, 1 khi HTTP khác; in lỗi ra stderr).

    python3 tests/argo_sync.py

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
T = Path(tempfile.mkdtemp(prefix="jig-sync-"))
MA = "Ma-Thu-127-khong-that"
APP = {}
GOI: list = []
SUA = {}  # ép câu trả của Argo giả: {"POST": (mã, thân)} hay {"treo": True}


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
        GOI.append(("GET", self.path, None))
        p = self.path.split("?")[0]
        if p == "/api/v1/applications":
            time.sleep(SUA.get("cham", 0))  # AC-322: Argo chậm để các lời gọi đồng thời chồng lên nhau thật
            return self.tra(200, {"items": list(APP.values())})
        n = p.removeprefix("/api/v1/applications/").split("/")
        if n[0] not in APP:
            return self.tra(404, {"message": "not found"})
        if n[1:2] == ["revisions"]:
            return self.tra(200, {"author": "Lan <lan@example.test>", "message": "Bump order-svc\n\nbody"})
        if SUA.get("doi_ban") and "refresh" in self.path:
            APP[n[0]]["status"]["sync"]["revision"] = SUA.pop("doi_ban")
        return self.tra(200, APP[n[0]])

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
        GOI.append(("POST", self.path, body))
        if SUA.get("dut"):
            return self.connection.close()
        if "POST" in SUA:
            return self.tra(*SUA["POST"])
        return self.tra(200, {})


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
    url = os.environ["ARGO_NONPROD_URL"] + path
    r = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None, method=method, headers={"Authorization": "Bearer " + os.environ["ARGO_NONPROD_TOKEN"], "Content-Type": "application/json"})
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
from cau import codes, config, runner  # noqa: E402
from man.argo.cau import argo

sai = 0
R = "a" * 40


def check(ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + "FR-127 " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:400] if not ok else ""))
    sai += not ok


def app(ten, **st):
    APP[ten] = {"metadata": {"name": ten}, "spec": {"project": "p", "source": {"targetRevision": "main", "path": "k8s"}},
                "status": {"sync": {"status": "OutOfSync", "revision": R}, "health": {"status": "Healthy"}, "summary": {"images": ["r/order-svc:v1.2.0"]},
                           "resources": [{"kind": "Deployment", "name": "order-svc", "namespace": "sit", "status": "OutOfSync"}, {"kind": "ConfigMap", "name": "cu", "namespace": "sit", "status": "OutOfSync", "requiresPruning": True},
                                         {"kind": "Service", "name": "order-svc", "namespace": "sit", "status": "Synced"}], **st}}
    return APP[ten]


def lam(ten="sit-cfm-order-svc", go="SIT", ma=MA):
    """Mở hộp rồi gửi. Trả (kế hoạch, kết quả gửi, các POST tới Argo)."""
    runner.delete_buffer("argo-app")
    k = argo.sync_plan(ten)
    GOI.clear()
    r = argo.sync_run(k.get("ma", ""), go, ma)
    return k, r, [g for g in GOI if g[0] == "POST"]


try:
    codes.save_code(MA)
    du_an.apply({**du_an.current(), "envs": ["SIT", "UAT", "PROD"], "repos": {"order-svc": {**next(iter(du_an.CFM["repos"].values())), "nhom": "boundaries"}}})  # ENV_ORDER, SERVICES chỉ đọc (AC-201)
    du_an.pin()  # Đường ghi chạy trong phạm vi Project như yêu cầu thật (FR-133)
    app("sit-cfm-order-svc")
    app("uat-cfm-order-svc")
    app("prod-cfm-order-svc")
    app("sit-cfm-khac-svc")
    k = argo.sync_plan("sit-cfm-order-svc")
    check("mở hộp: bản Git, tên commit, resource lệch, resource đã bỏ khỏi Git, env lấy từ bảng của cầu; không ghi gì", k.get("ban") == R and k["tin"] == {"chu": "Bump order-svc", "ai": "Lan"} and k["env"] == "SIT"
          and [(x["kind"], x["bo"]) for x in k["lech"]] == [("Deployment", False), ("ConfigMap", True)] and k["co_ma"] is True and not [g for g in GOI if g[0] == "POST"], k)
    check("mở hộp bắt Argo so lại với Git", any("refresh=normal" in g[1] for g in GOI))
    check("app không có trong bảng của Project (app Project khác, app PROD, tên lạ) thì từ chối, không gọi Argo cho app đó", all("not in the Argo list" in argo.sync_plan(x).get("loi", "") for x in ("sit-cfm-khac-svc", "prod-cfm-order-svc", "../x", "")))
    GOI.clear()
    check("gõ sai tên env thì không gửi, giữ hộp", argo.sync_run(k["ma"], "sit", MA) == {"loi": "Type SIT to confirm.", "giu": True} and not GOI)
    # Q-M2, FR-171 (Jig Midnight): Argo không hỏi mã xác nhận; lượt gửi dưới dùng mã sai mà vẫn sync
    r = argo.sync_run(k["ma"], "SIT", "sai-khong-hoi")
    post = [g for g in GOI if g[0] == "POST"]
    check("đúng env, đúng mã: gửi đúng một sync cho đúng app, không prune, không force, ghim đúng bản đã xem", r == {"ok": True, "app": "sit-cfm-order-svc", "env": "SIT"}
          and post == [("POST", "/api/v1/applications/sit-cfm-order-svc/sync", {"prune": False, "dryRun": False, "strategy": {"hook": {"force": False}}, "revision": R})], [r, post])
    check("một kế hoạch một lần gửi: gửi lại thì hết hạn, không có sync thứ hai", "expired" in argo.sync_run(k["ma"], "SIT", MA).get("loi", "") and len([g for g in GOI if g[0] == "POST"]) == 1)
    nk = [json.loads(x) for x in (T / "tt.jsonl").read_text().splitlines()]
    check("Activity có một dòng argo-sync: env, repo, app, bản; không token, không mã", len(nk) == 1 and (nk[0]["thao_tac"], nk[0]["ket_qua"], nk[0]["env"], nk[0]["repo"], nk[0]["doi_tuong"], nk[0]["ref"]) == ("argo-sync", "ok", "SIT", "order-svc", "sit-cfm-order-svc", R)
          and jwt not in (T / "tt.jsonl").read_text() + (T / "nk.log").read_text() and MA not in (T / "tt.jsonl").read_text() + (T / "nk.log").read_text(), nk)
    APP["sit-cfm-order-svc"]["operation"] = {"sync": {}}
    s = argo.sync_state("sit-cfm-order-svc")
    check("tiến độ: operation vừa nhận là đang chạy", s.get("dang") is True, s)
    del APP["sit-cfm-order-svc"]["operation"]
    APP["sit-cfm-order-svc"]["status"]["operationState"] = {"phase": "Failed", "message": "one or more objects failed", "startedAt": "t2", "syncResult": {"revision": R, "resources": [{"kind": "Job", "name": "migrate", "status": "SyncFailed", "message": "boom"}]}}
    s = argo.sync_state("sit-cfm-order-svc")
    check("tiến độ: hỏng thì có pha, câu của Argo và resource hỏng", s["op"]["pha"] == "Failed" and s["op"]["hong"] == [{"kind": "Job", "ten": "migrate", "chu": "boom"}] and s["dang"] is False, s)
    app("sit-cfm-order-svc")
    SUA["doi_ban"] = None
    runner.delete_buffer("argo-app")
    k = argo.sync_plan("sit-cfm-order-svc")
    SUA["doi_ban"] = "b" * 40
    GOI.clear()
    r = argo.sync_run(k["ma"], "SIT", MA)
    check("bản Git đổi giữa lúc xem và lúc gửi thì không gửi, nói rõ", "Git revision changed" in r.get("loi", "") and not [g for g in GOI if g[0] == "POST"], [r, GOI])
    app("sit-cfm-order-svc", operationState={"phase": "Running", "startedAt": "t1"})
    k, r, post = lam()
    check("đang có sync chạy: hộp báo, gửi cũng bị từ chối", k["dang"] is True and "already running" in r.get("loi", "") and not post, [k.get("dang"), r])
    app("sit-cfm-order-svc")["spec"]["syncPolicy"] = {"automated": {"prune": True, "selfHeal": True}}
    k, r, post = lam()
    check("app tự sync: nói rõ, gửi không ghim bản (Argo không nhận ghim), vẫn không prune", k["tu_dong"] is True and r.get("ok") and "revision" not in post[0][2] and post[0][2]["prune"] is False, [r, post])
    a = app("sit-cfm-order-svc")
    a["spec"] = {"project": "p", "sources": [{"targetRevision": "1.0.0", "chart": "c"}, {"targetRevision": "main"}]}
    a["status"]["sync"] = {"status": "OutOfSync", "revisions": ["1.0.0", R]}
    k, r, post = lam()
    check("app nhiều nguồn: chốt bằng cả các bản, không ghim", k["ban"] == "1.0.0," + R and r.get("ok") and "revision" not in post[0][2], [k.get("ban"), r, post])
    app("sit-cfm-order-svc")
    for ten, ma_http, than, can in (("Argo từ chối (400): nói câu của Argo, không lộ URL", 400, {"message": 'blocked by "sync window"'}, 'Argo refused the sync: blocked by "sync window". Nothing was synced.'),
                                    ("không có quyền (403): nói cần xin quyền gì", 403, {"message": "permission denied"}, argo.SYNC_TEXT["quyen"]), ("phiên Argo hết (401)", 401, {}, argo.SYNC_TEXT["dang-nhap"])):
        SUA["POST"] = (ma_http, than)
        k, r, post = lam()
        check(ten, r.get("loi") == can and "127.0.0.1" not in r["loi"], r)
        if ma_http == 403:  # AC-380: 403 lúc sync được học 5 phút: mở hộp Sync lại bị cầu từ chối; bỏ điều đã học cho các ca sau
            k2 = argo.sync_plan("sit-cfm-order-svc")
            check("AC-380 sau 403: mở hộp Sync lại bị từ chối (kieu quyen), không cần đọc lại", k2.get("kieu") == "quyen" and "ma" not in k2, k2)
            argo.can_i_forget()
    SUA["POST"] = (503, {"message": "upstream"})
    k, r, post = lam()
    check("Argo lỗi 5xx sau khi đã gửi: không rõ kết quả, kèm đường mở app", r.get("kieu") == "khong_ro" and "does not know if the sync started" in r["loi"] and r["url"].endswith("/applications/sit-cfm-order-svc"), r)
    del SUA["POST"]
    SUA["dut"] = True
    k, r, post = lam()
    check("đứt giữa chừng sau khi gửi: không rõ kết quả, Activity ghi khong_ro", r.get("kieu") == "khong_ro" and json.loads((T / "tt.jsonl").read_text().splitlines()[-1])["ket_qua"] == "khong_ro", r)
    SUA.clear()
    runner.delete_buffer("argo-app")
    k = argo.sync_plan("sit-cfm-order-svc")
    argo.sync_plans[k["ma"]]["luc"] -= argo.SYNC_TTL + 1
    GOI.clear()
    check("quá 10 phút thì kế hoạch hết hạn, không gửi", "expired" in argo.sync_run(k["ma"], "SIT", MA)["loi"] and not GOI)
    import subprocess
    ENVX = {**os.environ, "PATH": config.PATH_ENV}
    out = subprocess.run([sys.executable, str(G / "argo_token.py"), "sync", "prod", "prod-cfm-order-svc", R], capture_output=True, text=True, env=ENVX).stdout
    check("FR-199: tiến trình con tới PROD chỉ qua cụm PROD; Setup chưa có địa chỉ Argo PROD thì Not set (chua-dat), không gọi Argo nào", json.loads(out.strip().splitlines()[-1]).get("loi") == "chua-dat" and not GOI, [out, GOI])
    goc_find = argo.find_app
    argo.find_app = lambda a: ("order-svc", "PROD")
    try:
        kp = argo.sync_plan("prod-cfm-order-svc")
    finally:
        argo.find_app = goc_find
    check("AC-381 cầu: env PROD không còn chốt phiên PROD: sync_plan đi thẳng tới bước đọc Argo PROD (Not set ở đây)", kp.get("kieu") == "chua-dat", kp)
    # AC-322 (FR-217): lô mở 4 kế hoạch cùng lúc lúc đệm argo-app lạnh → một tiến trình app-ds đọc Argo, ba lời gọi kia chờ rồi trúng đệm
    import contextvars
    runner.delete_buffer("argo-app")
    GOI.clear()
    argo.argo_list()
    mot = len([g for g in GOI if g[1].split("?")[0] == "/api/v1/applications"])
    runner.delete_buffer("argo-app")
    GOI.clear()
    SUA["cham"] = 0.4
    kq: list = []
    ts = [threading.Thread(target=contextvars.copy_context().run, args=(lambda: kq.append(argo.argo_list()),)) for _ in range(4)]
    [t.start() for t in ts]
    [t.join(30) for t in ts]
    SUA.clear()
    bon = len([g for g in GOI if g[1].split("?")[0] == "/api/v1/applications"])
    check("AC-322 khoá đệm lạnh: 4 lời gọi argo_list đồng thời chỉ đọc Argo như một lời gọi (một app-ds), cả 4 có bảng", mot >= 1 and bon == mot and len(kq) == 4
          and all(x.get("bang") for x in kq), [mot, bon, len(kq)])
    # AC-323 (FR-217): lô Sync 3 app vẫn chốt từng app ở cầu — mỗi app một kế hoạch (mã riêng), một POST /sync, một dòng Activity;
    # gửi lại một mã bị từ chối; gõ env khác env của kế hoạch thì không gửi gì. Project riêng «pa» (3 repo) trong du-an.json, chạy trong phạm vi của nó.
    LO = ["sit-pa-lo-a-svc", "sit-pa-lo-b-svc", "sit-pa-lo-c-svc"]
    du_an.write({"dang": du_an.CFM["ma"], "ds": [{"ma": "pa", "ten": "Pay Core", "sm_tag": "pa", "envs": ["SIT", "PT"],
                                                   "repos": {a.removeprefix("sit-pa-"): {"nhom": "boundaries", "jenkins": "X/{env}/" + a.removeprefix("sit-pa-")} for a in LO}}], "ghi_de": {}})
    for a in LO:
        app(a)
    tt = lambda: (T / "tt.jsonl").read_text().splitlines()  # noqa: E731
    nk0 = len(tt())
    with du_an.scope("pa"):
        runner.delete_buffer("argo-app")
        ks = [argo.sync_plan(a) for a in LO]
        GOI.clear()
        rs_ = [argo.sync_run(k.get("ma", ""), "SIT", "") for k in ks]
        post = [g for g in GOI if g[0] == "POST"]
        check("AC-323 lô 3 app: 3 kế hoạch mã khác nhau → 3 POST /sync, mỗi app đúng một lần, đúng thứ tự gửi", all(k.get("ma") for k in ks) and len({k.get("ma") for k in ks}) == 3
              and all(r.get("ok") for r in rs_) and [g[1] for g in post] == [f"/api/v1/applications/{a}/sync" for a in LO], [[k.get("ma"), k.get("loi")] for k in ks] + [rs_, post])
        check("AC-325 phản hồi sync/mo có han = SYNC_TTL = 600 giây (trang mở lại kế hoạch giữa lô trước khi hết hạn)",
              all(k.get("han") == argo.SYNC_TTL == 600 for k in ks), [k.get("han") for k in ks])
        nk = [json.loads(x) for x in tt()[nk0:]]
        check("AC-323 lô 3 app: 3 dòng argo-sync trong Activity, mỗi app một dòng, ghi Project pa", [(x["thao_tac"], x["ket_qua"], x["du_an"], x["doi_tuong"]) for x in nk]
              == [("argo-sync", "ok", "pa", a) for a in LO], nk)
        GOI.clear()
        r2 = argo.sync_run(ks[1]["ma"], "SIT", "")
        check("AC-323 gửi lại mã của app thứ 2: hết hạn, không có POST thứ tư, không thêm dòng Activity", "expired" in r2.get("loi", "") and not [g for g in GOI if g[0] == "POST"]
              and len(tt()) == nk0 + 3, [r2, GOI])
        runner.delete_buffer("argo-app")
        k = argo.sync_plan(LO[0])
        GOI.clear()
        lech = [argo.sync_run(k["ma"], x, "") for x in ("PT", "UAT", "sit", "")]
        check("AC-323 kế hoạch SIT mà chữ gõ là env khác (PT, UAT, sit, rỗng): cầu từ chối «Type SIT», 0 POST, 0 dòng Activity", all(x == {"loi": "Type SIT to confirm.", "giu": True} for x in lech)
              and not [g for g in GOI if g[0] == "POST"] and len(tt()) == nk0 + 3, [lech, GOI])
        r3 = argo.sync_run(k["ma"], "SIT", "")
        check("AC-323 lệch env không làm mất kế hoạch: gõ đúng SIT sau đó thì đúng một POST", r3.get("ok") and len([g for g in GOI if g[0] == "POST"]) == 1, [r3, GOI])
        # AC-325: kế hoạch quá hạn giữa lô → mã cũ bị từ chối (0 POST); mở lại cho cùng app thì mã mới, cùng revision, có han, gửi được đúng một POST
        runner.delete_buffer("argo-app")
        k = argo.sync_plan(LO[1])
        argo.sync_plans[k["ma"]]["luc"] -= argo.SYNC_TTL + 1
        GOI.clear()
        cu = argo.sync_run(k["ma"], "SIT", "")
        runner.delete_buffer("argo-app")
        k2 = argo.sync_plan(LO[1])
        r4 = argo.sync_run(k2.get("ma", ""), "SIT", "")
        check("AC-325 mã quá hạn: «expired», 0 POST; mở lại → mã mới, cùng ban, han 600, gửi mã mới đúng một POST",
              "expired" in cu.get("loi", "") and k2.get("ma") and k2["ma"] != k["ma"] and k2.get("ban") == k.get("ban") and k2.get("han") == 600 and r4.get("ok")
              and [g[1] for g in GOI if g[0] == "POST"] == [f"/api/v1/applications/{LO[1]}/sync"], [cu, k2.get("ma"), r4, GOI])
        # AC-511 (FR-275): lô Sync 3 app sau khi bảng đã đọc: ánh xạ app -> (repo, env) «argo-tv» thay app-ds. Đệm bảng qua 20 s, Sync app 1 xoá đệm argo-app,
        # vậy mà mở kế hoạch app 1, 2, 3 không GET danh sách app nào (app 2 gọi app-ds là sai). Mỗi kế hoạch vẫn đọc lại app (refresh=normal) ngay khi mở.
        argo.argo_list(True)
        got = runner.memory.get(runner.counter_lock("argo-app"))
        runner.memory[runner.counter_lock("argo-app")] = (time.time() - 1, got[1])  # đồng hồ giả: đệm 20 s đã hết
        GOI.clear()
        k1 = argo.sync_plan(LO[0])
        r1 = argo.sync_run(k1.get("ma", ""), "SIT", "")
        k23 = [argo.sync_plan(a) for a in LO[1:]]
        ds = [g for g in GOI if g[0] == "GET" and g[1].split("?")[0] == "/api/v1/applications"]
        check("AC-511 lô 3 app sau khi có bảng: mở app 1, gửi app 1 (xoá đệm argo-app), mở app 2, app 3 — 0 GET danh sách app; mỗi kế hoạch (và lần gửi app 1) vẫn đọc lại app của nó",
              not ds and k1.get("ma") and r1.get("ok") and all(k.get("ma") and k.get("env") == "SIT" for k in k23)
              and [g[1].split("?")[0] for g in GOI if g[0] == "GET" and "refresh=normal" in g[1]] == [f"/api/v1/applications/{a}" for a in (LO[0], *LO)], [ds, r1, [k.get("loi") for k in [k1, *k23]], GOI])
    # AC-413 (D-80, FR-246): Project pa không khai PROD (SIT, PT). Có URL Argo PROD thì Sync PROD tìm được app PROD (đệm argo-bang:PROD mà trang
    # vừa đọc), không «not in the Argo list»; không URL thì từ chối như cũ. Không gửi gì tới Argo nonprod.
    with du_an.scope("pa"):
        dem = (time.time() + 20, {"apps": [{"ten": "prod-pa-lo-a-svc", "repo": "lo-a-svc"}]})
        os.environ["ARGO_PROD_URL"] = "http://127.0.0.1:9"  # cổng đóng: Argo PROD giả không có, chỉ cần cầu nhận PROD là env của màn
        try:
            runner.delete_buffer("argo-app")
            runner.memory[runner.counter_lock("argo-bang:PROD")] = dem
            GOI.clear()
            co = argo.sync_plan("prod-pa-lo-a-svc")
            post_co = [g for g in GOI if g[0] == "POST"]
        finally:
            os.environ.pop("ARGO_PROD_URL", None)
        runner.delete_buffer("argo-app")
        runner.memory[runner.counter_lock("argo-bang:PROD")] = dem
        khong = argo.sync_plan("prod-pa-lo-a-svc")
        runner.delete_buffer("argo-bang:PROD")
    check("AC-413 F2: Project không khai PROD, có URL Argo PROD: Sync PROD không «not in the Argo list» (tới bước đọc Argo PROD), 0 POST; không URL: «not in the Argo list»",
          "not in the Argo list" not in str(co.get("loi") or co.get("cau") or "") and co.get("loi") and not post_co and "not in the Argo list" in str(khong.get("loi") or ""), [co, khong])
    (T / "argo.token").write_text("x.e30.y")
    runner.delete_buffer("argo-app")
    k = argo.sync_plan("sit-cfm-order-svc")
    check("chưa đăng nhập Argo thì không mở được hộp", "loi" in k, k)
finally:
    sv.shutdown()
    shutil.rmtree(T, ignore_errors=True)
print("argo_sync:", "hỏng %d" % sai if sai else "đúng")
sys.exit(1 if sai else 0)
