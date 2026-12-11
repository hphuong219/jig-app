#!/usr/bin/env python3
"""argo_tim.py — PRD argo-tim-app (2026-12-11), phần cầu: GET /argo/tim (AC-550, FR-290).
man/argo/cau/argo.py và argo_token.py (tiến trình con app-tim) chạy thật với skill argo thật của repo (bo-skill/argo) và HAI Argo giả trên 127.0.0.1
(cụm NON-PROD và cụm PROD, đếm request và token theo cổng).

    python3 man/argo/tests/argo_tim.py

- AC-552: cổng đọc argo-ngoai: chỉ dòng vừa trả, 10 phút, trần 200, theo Project; vi-sao, log, log/c, log/song, log/tai, hoi đọc được; Why? không can-i;
  sync/mo, sync, lam-moi, xoa/mo, xoa, ban, links từ chối, 0 ghi tới Argo.
- AC-556: mỗi app tìm thấy mang goi_y (đoạn cuối ảnh ĐẦU TIÊN mà tên app bỏ «<env>-» kết thúc bằng nó; không sidecar, không đoán) và vao_bang
  (luật bảng FR-35 với repo = goi_y: app khác cùng đuôi mang tag Project thì false); cầu chỉ cho goi_y khớp du_an.REPO_NAME.
- AC-550: tìm app của cụm theo tên (bỏ tiền tố env) và đoạn cuối ảnh; q là tag, host registry, nhóm ảnh, tên env thì không ra; app env khác không ra;
  q sai khuôn không gọi Argo; trần 50 + con; đệm 20 s theo Project và cụm (nhiều chữ một GET); app đã trong bảng Project không ra; ≤ 5 ảnh rút gọn;
  PROD Not set không gọi; token PROD chỉ tới cụm PROD; 401 không đệm; không Activity; route trong SCOPE project_get, ngoài kế hoạch và gõ env.
Không mạng ngoài 127.0.0.1, không Keychain thật: HOME, DEVOPS_TOOL_HOME, PATH trỏ vào thư mục tạm (xoá khi xong).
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

G = Path(__file__).resolve().parent.parent.parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-argo-tim-"))
LOCK = threading.Lock()
TOK = {}  # cổng -> {token thấy}
GOI = []  # (cổng, phương thức, đường)
MODE = {}


def app(ten, images, ns="sit", health="Healthy", sync="Synced", msg=""):
    return {"metadata": {"name": ten}, "spec": {"project": "kho", "destination": {"namespace": ns}},
            "status": {"sync": {"status": sync, "revision": "a" * 40}, "health": {"status": health, **({"message": msg} if msg else {})}, "summary": {"images": images}}}


NP = {a["metadata"]["name"]: a for a in [
    app("sit-cfm-bff-portal", ["reg/bff-portal:rc-1"]),  # trong bảng của Project (repo bff-portal)
    app("sit-classforme-conversation", ["reg/conversation:rc-3"]),  # trong bảng: mang tag của Project
    app("sit-other-conversation", ["reg/conversation:rc-0"]),  # cùng đuôi repo, không tag: bảng loại, tìm phải ra
    app("sit-kho-stock-svc", ["registry.example.io/cfm/kho/stock-svc:v1.2@sha256:" + "b" * 64, "docker.io/istio/proxyv2:1.20"], health="Degraded", sync="OutOfSync",
        msg="Back-off; DB_PASSWORD=khong-duoc-lot"),
    app("sit-kho-ledger-x", ["registry.example.io/cfm/kho/stockcore:v1"]),
    app("uat-kho-stock-svc", ["registry.example.io/cfm/kho/stock-svc:v1.2"], ns="uat"),
    app("sit-kho-multi", [f"localhost:5000/cfm/kho/multi-{i}:v{i}@sha256:{'c' * 64}" for i in range(7)]),
    app("sit-pay-order-svc", ["docker.io/istio/proxyv2:1.20", "reg.x/cfm/order-svc:v1"]),  # AC-556: sidecar đứng TRƯỚC ảnh của app
    app("sit-pay-mystery", ["reg.x/cfm/other-thing:v1", "docker.io/istio/proxyv2:1.20"]),  # AC-556: không ảnh nào khớp đuôi tên
    *[app(f"sit-zz-many-{i:02d}", [f"reg/many-{i:02d}:v1"]) for i in range(60)],
]}
PR = {"prod-kho-stock-svc": app("prod-kho-stock-svc", ["registry.example.io/cfm/kho/stock-svc:v1.1"], ns="prod")}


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
            with LOCK:
                TOK.setdefault(port_name, set()).add(self.headers.get("Authorization", "")[7:])
                GOI.append((port_name, self.command, self.path.split("?")[0]))

        def do_GET(self):
            self.seen()
            if MODE.get("401") == port_name:
                return self.tra(401, {"message": "token expired"})
            u = urllib.parse.urlparse(self.path)
            q = {k: v[0] for k, v in urllib.parse.parse_qs(u.query).items()}
            if u.path == "/api/v1/applications":
                return self.tra(200, {"items": list(store.values())})
            if u.path.startswith("/api/v1/account/can-i/"):  # AC-552: why … doc không được hỏi
                return self.tra(200, {"value": "yes"})
            n = u.path.removeprefix("/api/v1/applications/").split("/")
            if not u.path.startswith("/api/v1/applications/") or n[0] not in store:
                return self.tra(404, {"message": "not found"})
            tail = n[1] if len(n) > 1 else ""
            pod_ = {"kind": "Pod", "version": "v1", "group": "", "name": n[0] + "-7d9f-abcde", "namespace": "sit", "uid": "u-" + n[0], "health": {"status": "Healthy"},
                    "createdAt": "2026-12-11T09:00:00Z"}
            if tail == "resource-tree":
                return self.tra(200, {"nodes": [pod_]})
            if tail == "events":
                return self.tra(200, {"items": []})
            if tail == "resource" and q.get("kind") == "Pod" and q.get("resourceName") == pod_["name"]:
                return self.tra(200, {"manifest": json.dumps({"metadata": {"name": pod_["name"], "creationTimestamp": "2026-12-11T09:00:00Z"},
                                                                "spec": {"containers": [{"name": "app"}]}, "status": {"containerStatuses": [{"name": "app", "restartCount": 1}]}})})
            if tail == "logs" and q.get("podName") == pod_["name"] and q.get("container") == "app":
                rows = [json.dumps({"result": {"content": x, "timeStamp": "2026-12-11T09:00:00Z", "podName": pod_["name"]}})
                        for x in ("started stock-svc", "DB_PASSWORD=khong-duoc-lot", "ready")] + [json.dumps({"result": {"content": "", "last": True}})]
                return self.tra_ndjson(rows)
            if tail:
                return self.tra(404, {"message": "not found"})
            return self.tra(200, store[n[0]])

        def tra_ndjson(self, rows):
            b = ("\n".join(rows) + "\n").encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(b)))
            self.end_headers()
            self.wfile.write(b)

        def do_POST(self):
            self.seen()
            return self.tra(200, {})

        do_PUT = do_PATCH = do_DELETE = do_POST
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
from cau import confirm, routes, runner  # noqa: E402
from man.argo.cau import argo  # noqa: E402
from man.argo import cau as argo_man  # noqa: E402

sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:900] if not ok else ""))
    sai += not ok


def lists(port="np"):
    return len([g for g in GOI if g[0] == port and g[1] == "GET" and g[2] == "/api/v1/applications"])


def names(k):
    return [a["ten"] for a in k.get("apps") or []]


def fresh():
    runner.delete_buffer("argo-tim:nonprod")
    runner.delete_buffer("argo-tim:prod")


tt = T / "tt.jsonl"
nk0 = len(tt.read_text().splitlines()) if tt.is_file() else 0
try:
    # ── 1, 2: tên app ngoài Project, đoạn cuối ảnh ──
    k = argo.tim("SIT", "stock")
    s = next((a for a in k.get("apps") or [] if a["ten"] == "sit-kho-stock-svc"), {})
    check("AC-550", "q «stock»: ra app ngoài Project sit-kho-stock-svc, có sync, health, revision, ns, project Argo, ảnh rút gọn; khớp theo tên",
          not k.get("loi") and s.get("sync") == "OutOfSync" and s.get("health") == "Degraded" and s.get("ban") == "a" * 40 and s.get("ns") == "sit" and s.get("du_an_argo") == "kho"
          and s.get("anh") == ["cfm/kho/stock-svc", "istio/proxyv2"] and s.get("khop") == "ten", k)
    check("AC-550", "câu health che secret trước khi tới trang; không trả cờ nội bộ cua_du_an; không token",
          "khong-duoc-lot" not in json.dumps(k) and "[hidden by Jig]" in s.get("chu", "") and "cua_du_an" not in s and J_NP not in json.dumps(k), s)
    check("AC-550", "xếp: khớp tên trước khớp ảnh (sit-kho-ledger-x khớp «stock» qua ảnh stockcore đứng sau)", names(k) == ["sit-kho-stock-svc", "sit-kho-ledger-x"], names(k))
    k = argo.tim("SIT", "stockcore")
    x = (k.get("apps") or [{}])[0]
    check("AC-550", "q là đoạn cuối ảnh mà tên không chứa: ra, khop anh, anh_khop là đường ảnh", names(k) == ["sit-kho-ledger-x"] and x.get("khop") == "anh" and x.get("anh_khop") == "cfm/kho/stockcore", k)
    k = argo.tim("SIT", "  StoCK-SVC ")
    check("AC-550", "q không phân biệt hoa thường, bỏ khoảng trắng hai đầu", names(k) == ["sit-kho-stock-svc"] and k.get("q") == "stock-svc", k)
    k = argo.tim("SIT", "kho")
    check("AC-550", "xếp: khớp đầu tên (bỏ tiền tố env) trước, rồi theo tên", names(k) == ["sit-kho-ledger-x", "sit-kho-multi", "sit-kho-stock-svc"], names(k))

    # ── 3, 4: những q không được ra dòng; env khác ──
    bad = {q: names(argo.tim("SIT", q)) for q in ("v1.2", "registry.example", "cfm", "sit", "sha256", "istio", "localhost")}
    check("AC-550", "q là tag ảnh, host registry, nhóm đường ảnh, digest hay tên env: không ra dòng nào", all(v == [] for v in bad.values()), bad)
    k = argo.tim("SIT", "stock-svc")
    check("AC-550", "app tiền tố env khác (uat-kho-stock-svc) không ra trên SIT", "uat-kho-stock-svc" not in names(k) and names(k) == ["sit-kho-stock-svc"], names(k))
    n0 = lists()
    k = argo.tim("UAT", "stock")
    check("AC-550", "UAT cùng cụm NON-PROD: dùng chung đệm của cụm (không GET mới), chỉ app uat-", names(k) == ["uat-kho-stock-svc"] and lists() == n0, [names(k), lists() - n0])

    # ── 5: q sai khuôn: không gọi Argo, không tiến trình con ──
    fresh()
    n0 = lists()
    goc, ra = argo.child, []
    argo.child = lambda *a, **kw: ra.append(a) or goc(*a, **kw)
    try:
        ngan = {q: argo.tim("SIT", q) for q in ("ab", "a%b", "x;y", "a b", "s" * 65, "", "sto/ck", "ĐƠN")}
    finally:
        argo.child = goc
    check("AC-550", "q dưới 3 ký tự, có % ; / khoảng trắng, chữ ngoài [a-z0-9._-], hay hơn 64 ký tự: apps rỗng (ngan), không tiến trình con, không GET applications",
          all(v.get("apps") == [] and v.get("ngan") for v in ngan.values()) and not ra and lists() == n0, [ngan, ra, lists() - n0])
    check("AC-550", "env ngoài Project: từ chối env, không gọi Argo", argo.tim("QA", "stock").get("loi") == "env" and lists() == n0)

    # ── 6: trần 50 ──
    k = argo.tim("SIT", "many")
    check("AC-550", "60 app khớp: trả đúng 50 dòng, con true; ít hơn 50 thì con false",
          len(k.get("apps") or []) == 50 and k.get("con") is True and names(k)[0] == "sit-zz-many-00" and argo.tim("SIT", "stock").get("con") is False, [len(k.get("apps") or []), k.get("con")])

    # ── 7: đệm 20 giây theo Project và cụm ──
    fresh()
    n0 = lists()
    for q in ("sto", "stoc", "stock", "kho", "ledger"):
        argo.tim("SIT", q)
    check("AC-550", "q khác nhau (sto, stoc, stock, kho, ledger) trong 20 s, cùng cụm và Project: đúng 1 GET /api/v1/applications", lists() == n0 + 1, lists() - n0)
    goc_t = time.time
    time.time = lambda: goc_t() + 21
    try:
        argo.tim("SIT", "stock")
    finally:
        time.time = goc_t
    check("AC-550", "qua 21 s: GET thứ hai", lists() == n0 + 2, lists() - n0)
    argo.tim("SIT", "stock", True)
    check("AC-550", "moi (Refresh): bỏ đệm, GET thêm", lists() == n0 + 3, lists() - n0)

    # ── 8: app đã có trong bảng của Project không ra ──
    k = argo.tim("SIT", "bff-portal")
    check("AC-550", "app đã có trong bảng Project (sit-cfm-bff-portal) không ra", names(k) == [], k)
    k = argo.tim("SIT", "conversation")
    t = argo.table("SIT")
    check("AC-550", "hai app cùng đuôi repo, một mang tag Project: app mang tag (trong bảng) không ra, app không tag (bảng loại) ra ở tìm",
          names(k) == ["sit-other-conversation"] and "sit-classforme-conversation" in [a["ten"] for a in t.get("apps") or []]
          and "sit-other-conversation" not in [a["ten"] for a in t.get("apps") or []], [names(k), [a["ten"] for a in t.get("apps") or []]])

    # ── 9: ≤ 5 ảnh, không host, tag, digest ──
    k = argo.tim("SIT", "multi")
    m = (k.get("apps") or [{}])[0]
    check("AC-550", "app 7 ảnh: trả 5; ảnh không host registry (localhost:5000), không tag, không digest",
          m.get("anh") == [f"cfm/kho/multi-{i}" for i in range(5)] and not any(c in "".join(m["anh"]) for c in (":", "@", "localhost")), m)
    raw = argo.child("app-tim", du_an.tag(), "sit", "bff-portal", env="SIT")
    check("AC-550", "lệnh con app-tim (env sit): chỉ app sit-, mỗi app ≤ 5 ảnh, cua_du_an theo bảng; một dòng JSON không token",
          raw.get("apps") and all(a["ten"].startswith("sit-") for a in raw["apps"]) and max(len(a["anh"]) for a in raw["apps"]) == 5
          and [a["ten"] for a in raw["apps"] if a["cua_du_an"]] == ["sit-cfm-bff-portal"] and raw.get("con_cum") is False and J_NP not in json.dumps(raw),
          {k_: v for k_, v in raw.items() if k_ != "apps"} | {"n": len(raw.get("apps") or [])})

    # ── AC-556: goi_y, vao_bang (nút «Add this repo to Project…») ──
    fresh()
    by = lambda q, ten: next((a for a in argo.tim("SIT", q).get("apps") or [] if a["ten"] == ten), {})  # noqa: E731
    o = by("order", "sit-pay-order-svc")
    check("AC-556", "sit-pay-order-svc ảnh reg.x/cfm/order-svc:v1 (sidecar istio/proxyv2 đứng trước): goi_y order-svc, vao_bang true",
          o.get("goi_y") == "order-svc" and o.get("vao_bang") is True, o)
    hint = {a["ten"]: a.get("goi_y") for a in raw0["apps"]} if (raw0 := argo.child("app-tim", du_an.tag(), "sit", *argo.config.SERVICES, env="SIT")).get("apps") else {}
    check("AC-556", "sidecar istio/proxyv2 không bao giờ là goi_y (lệnh con, mọi app)", hint and "proxyv2" not in hint.values() and hint.get("sit-kho-stock-svc") == "stock-svc", hint)
    m = by("mystery", "sit-pay-mystery")
    check("AC-556", "app không ảnh nào khớp đuôi tên (sit-pay-mystery, ảnh other-thing + proxyv2): goi_y rỗng, vao_bang false (không lấy ảnh đầu, không đoán từ tên)",
          m and m.get("goi_y") == "" and m.get("vao_bang") is False, m)
    c = by("conversation", "sit-other-conversation")
    check("AC-556", "hai app cùng đuôi conversation, app khác (sit-classforme-conversation) mang tag Project: goi_y conversation, vao_bang false",
          c.get("goi_y") == "conversation" and c.get("vao_bang") is False, c)
    s_ = by("stock", "sit-kho-stock-svc")
    check("AC-556", "app ngoài bảng thường (sit-kho-stock-svc): goi_y stock-svc, vao_bang true", s_.get("goi_y") == "stock-svc" and s_.get("vao_bang") is True, s_)
    check("AC-556", "cầu: goi_y không khớp du_an.REPO_NAME (có «..», khoảng trắng, «/», quá 100 ký tự, rỗng) thành rỗng; tên hợp lệ giữ",
          [argo._hint(v) for v in ("a..b", "a b", "x/y", "-x", "a" * 101, "", None)] == [""] * 7 and argo._hint("order-svc") == "order-svc",
          [argo._hint(v) for v in ("a..b", "a b", "x/y", "-x", "a" * 101, "", None)])

    # ── 12: 401 không đệm ──
    fresh()
    MODE["401"] = "np"
    n0 = lists()
    k1 = argo.tim("SIT", "stock")
    k2 = argo.tim("SIT", "stoc")
    MODE.pop("401")
    check("AC-550", "401: loi dang-nhap, apps rỗng, không đệm (gọi lại thì GET thứ hai)", k1.get("loi") == "dang-nhap" and k1.get("apps") == [] and k2.get("loi") == "dang-nhap" and lists() == n0 + 2, [k1, k2, lists() - n0])
    k = argo.tim("SIT", "stock")
    check("AC-550", "Argo trả lại bình thường: đọc lại ngay, ra dòng", names(k) == ["sit-kho-stock-svc", "sit-kho-ledger-x"] and lists() == n0 + 3, [k, lists() - n0])

    # ── 10, 11: cụm PROD ──
    os.environ.pop("ARGO_PROD_URL", None)
    k = argo.tim("PROD", "stock")
    check("AC-550", "PROD không địa chỉ: env PROD không thuộc màn, từ chối, 0 request tới cụm nào", k.get("loi") == "env" and not [g for g in GOI if g[0] == "pr"], k)
    os.environ["JIG_PREPROD_USES"] = "prod"
    n_all = len(GOI)
    k = argo.tim("PREPROD", "stock")
    check("AC-550", "PREPROD uses PROD, ARGO_PROD_URL rỗng: chua-dat, not_set, 0 request tới cụm nào", k.get("loi") == "chua-dat" and k.get("not_set") is True and len(GOI) == n_all, k)
    os.environ.pop("JIG_PREPROD_USES", None)
    os.environ["ARGO_PROD_URL"] = URL_P
    (T / "bin/security").write_text('#!/bin/sh\ncase "$*" in *ARGO_PROD_TOKEN*) printf "%s\\n" "' + J_PR + '"; exit 0;; esac\nexit 44\n')
    fresh()
    k = argo.tim("PROD", "stock")
    check("AC-550", "Keychain có token Argo PROD: tìm ở cụm PROD bằng token đó, chỉ app prod-", not k.get("loi") and names(k) == ["prod-kho-stock-svc"] and k.get("cum") == "prod" and lists("pr") == 1, k)
    check("AC-550", "token không lẫn: cổng NON-PROD chỉ thấy token NON-PROD, cổng PROD chỉ thấy token PROD", TOK.get("np") == {J_NP} and TOK.get("pr") == {J_PR},
          {x: [y[-8:] for y in v] for x, v in TOK.items()})
    os.environ.pop("ARGO_PROD_URL", None)

    # ── 13, 14: không Activity; route chỉ đọc ──
    check("AC-550", "không ghi gì vào Argo (0 POST/PUT/PATCH/DELETE) và không có dòng Activity mới (Q1-5)",
          not [g for g in GOI if g[1] != "GET"] and (len(tt.read_text().splitlines()) if tt.is_file() else 0) == nk0, [g for g in GOI if g[1] != "GET"])
    check("AC-550", "/argo/tim: route GET trong SCOPE project_get; không có ở PLANS, PLAN_ENV, confirm.TYPE_ALWAYS",
          ("GET", "/argo/tim") in argo_man.ROUTES and argo_man.SCOPE.get(("GET", "/argo/tim")) == "project_get" and "/argo/tim" not in argo_man.PLANS
          and "/argo/tim" not in argo_man.PLAN_ENV and "/argo/tim" not in confirm.TYPE_ALWAYS and routes.ROUTES.get(("GET", "/argo/tim")) is not None)
    check("AC-550", "q không đi vào argv của tiến trình con: lệnh app-tim chỉ nhận tag, env, repo", "q" not in __import__("inspect").signature(__import__("argo_token").app_find).parameters)
    # ══ AC-552 (FR-292, Q1-8): cổng đọc riêng argo-ngoai — Why?, Pod logs, Live, Download, Ask Claude đọc được app vừa tìm thấy; mọi đường ghi giữ chặn (FR-165) ══
    from man.argo.cau import argo_hoi, argo_log, argo_xoa  # noqa: E402

    class FakeH:
        def __init__(self):
            self.out, self.code, self.close_connection, self.headers_sent = b"", None, False, []
            self.wfile = self

        def send_response(self, c):
            self.code = c

        def send_header(self, k, v):
            self.headers_sent.append((k, v))

        def end_headers(self):
            pass

        def write(self, b):
            self.out += b

        def flush(self):
            pass

        def _json(self, d, code=200):
            self.code, self.out = code, json.dumps(d).encode()

    def route(method, path, arg):
        h = FakeH()
        argo_man.ROUTES[(method, path)](h, arg)
        return h

    def body(h):
        try:
            return json.loads(h.out)
        except ValueError:
            return {}

    def cani():
        return len([g for g in GOI if "/can-i/" in g[2]])

    def writes():
        return [g for g in GOI if g[1] != "GET"]

    X, POD = "sit-kho-stock-svc", "sit-kho-stock-svc-7d9f-abcde"
    NGOAI = lambda: (runner.memory.get(runner.counter_lock("argo-ngoai")) or (0, {}))[1]  # noqa: E731

    fresh()
    runner.delete_buffer("argo-ngoai")
    check("AC-552", "chưa tìm: why(X, doc) như app lạ (khong-app), argo-ngoai rỗng", argo.why(X, doc=True).get("loi") == "khong-app" and not NGOAI(), NGOAI())
    k = argo.tim("SIT", "stock")
    ng = NGOAI()
    check("AC-552", "tim() nạp argo-ngoai đúng các dòng vừa trả (app -> (SIT, lúc)), không app khác của cụm",
          sorted(ng) == sorted(names(k)) == ["sit-kho-ledger-x", X] and ng[X][0] == "SIT" and time.time() - ng[X][1] < 30, ng)
    check("AC-552", "app Argo có mà chưa trả cho trang (sit-other-conversation, uat-kho-stock-svc): Why? chỉ đọc vẫn khong-app",
          argo.why("sit-other-conversation", doc=True).get("loi") == "khong-app" and argo.why("uat-kho-stock-svc", doc=True).get("loi") == "khong-app")
    check("AC-552", "argo-tv (AC-511) không có app tìm thấy", X not in ((runner.memory.get(runner.counter_lock("argo-tv")) or (0, {}))[1]),
          list((runner.memory.get(runner.counter_lock("argo-tv")) or (0, {}))[1]))

    # ── 1, 2: đọc được: Why? (không can-i), log, log/c, Live, Download, Ask Claude ──
    c0 = cani()
    w = argo.why(X, doc=True)
    check("AC-552", "why(X, doc): đọc được, ngoai true, quyen_xoa null, quyen_xoa_cau rỗng, không day_luc, có pod và container",
          not w.get("loi") and w.get("ngoai") is True and w.get("quyen_xoa") is None and w.get("quyen_xoa_cau") == "" and w.get("day_luc") is None
          and [(p_["ten"], p_["containers"]) for p_ in w.get("pods") or []] == [(POD, ["app"])] and w.get("env") == "SIT", w)
    check("AC-552", "why(X, doc): 0 GET can-i; đệm riêng argo-why-ngoai:<app>, không đụng argo-why:<app>",
          cani() == c0 and runner.counter_lock("argo-why-ngoai:" + X) in runner.memory and runner.counter_lock("argo-why:" + X) not in runner.memory, cani() - c0)
    raw = argo.child("why", "sit", X, "doc")
    check("AC-552", "lệnh con «why sit <app> doc»: quyen_xoa null, 0 can-i; không doc thì có hỏi can-i (đếm được)",
          not raw.get("loi") and raw.get("quyen_xoa") is None and cani() == c0 and argo.child("why", "sit", X).get("quyen_xoa") is True and cani() > c0, [raw.get("quyen_xoa"), cani() - c0])
    v = argo_log.view(X, POD, "app", False, False, doc=True)
    check("AC-552", "argo_log.view(X, doc): ra dòng log, secret đã che", v.get("dong") and "started stock-svc" in v["dong"][0]
          and "khong-duoc-lot" not in json.dumps(v) and v.get("an") == 1, v)
    h = route("GET", "/argo/log", {"app": [X], "pod": [POD], "c": ["app"]})
    hc = route("GET", "/argo/log/c", {"app": [X], "pod": [POD]})
    hs = route("GET", "/argo/log/song", {"app": [X], "pod": [POD], "c": ["app"], "w": ["w552"]})
    song = [json.loads(x) for x in hs.out.decode().splitlines() if x.strip()]
    check("AC-552", "route /argo/log, /argo/log/c, /argo/log/song (NDJSON) đọc được X",
          body(h).get("dong") and body(hc).get("containers") == ["app"] and hs.code == 200 and [x.get("l") for x in song[:1]] == ["started stock-svc"]
          and song[-1] == {"het": ""} and "khong-duoc-lot" not in hs.out.decode(), [body(h), body(hc), song])
    hv = route("GET", "/argo/vi-sao", {"app": [X]})
    check("AC-552", "route /argo/vi-sao đọc được X trong 10 phút (ngoai, quyen_xoa null)", body(hv).get("ngoai") is True and body(hv).get("quyen_xoa") is None, body(hv))
    ht = route("POST", "/argo/log/tai", {"app": X, "pod": POD, "c": "app"})
    f = T / "Downloads" / (body(ht).get("ten") or "-")
    check("AC-552", "route /argo/log/tai: tệp trong ~/Downloads (HOME tạm), đã che (Q1-8)", body(ht).get("ok") and f.is_file() and "khong-duoc-lot" not in f.read_text()
          and "started stock-svc" in f.read_text(), body(ht))
    CLIP = []
    goc_cp, goc_tc = argo_hoi.claude_path, argo_hoi.to_clipboard
    argo_hoi.claude_path, argo_hoi.to_clipboard = (lambda: ""), (lambda text: CLIP.append(text) or True)
    try:
        hh = route("POST", "/argo/hoi", {"app": X, "pod": POD, "c": "app"})
    finally:
        argo_hoi.claude_path, argo_hoi.to_clipboard = goc_cp, goc_tc
    check("AC-552", "route /argo/hoi (Ask Claude) được với X: câu hỏi có app và log đã che", body(hh).get("ok") and CLIP and X in CLIP[0] and "started stock-svc" in CLIP[0]
          and "khong-duoc-lot" not in CLIP[0], [body(hh), CLIP[:1]])

    # ── 3, 4: từ chối mọi đường ghi và đường đọc ngoài danh sách (ban, links); 0 POST/PUT/PATCH/DELETE ──
    w0, n_plan = len(writes()), (len(argo.sync_plans), len(argo_xoa.delete_plans))
    tu = {"sync_plan": argo.sync_plan(X), "sync_state": argo.sync_state(X), "hard_refresh": argo.hard_refresh(X), "revision": argo.revision(X, "a" * 40), "links": argo.links(X),
          "why": argo.why(X), "xoa secret": argo_xoa.open_plan(X, "secret", secret="kho-secret"), "xoa pod": argo_xoa.open_plan(X, "pod", pod=POD),
          "xoa rs": argo_xoa.open_plan(X, "rs")}
    check("AC-552", "sync_plan, sync_state, hard_refresh, revision, links, why (không doc), argo_xoa.open_plan secret/pod/rs với X: đều từ chối, không mã kế hoạch",
          all(x.get("loi") and not x.get("ok") and not x.get("ma") for x in tu.values()) and tu["why"].get("loi") == "khong-app" and tu["links"].get("loi") == "khong-app"
          and tu["revision"].get("loi") == "khong-app", tu)
    hr = {"POST /argo/sync/mo": route("POST", "/argo/sync/mo", {"app": X}), "POST /argo/lam-moi": route("POST", "/argo/lam-moi", {"app": X}),
          **{f"POST /argo/xoa/mo {v_}": route("POST", "/argo/xoa/mo", {"app": X, "viec": v_, "pod": POD, "secret": "kho-secret"}) for v_ in ("secret", "pod", "rs")},
          "POST /argo/sync": route("POST", "/argo/sync", {"ma": "khong-co", "xac_nhan": "SIT"}), "POST /argo/xoa": route("POST", "/argo/xoa", {"ma": "khong-co", "xac_nhan": "SIT"}),
          "GET /argo/sync": route("GET", "/argo/sync", {"app": [X]}), "GET /argo/ban": route("GET", "/argo/ban", {"app": [X], "rev": ["a" * 40]}),
          "GET /argo/links": route("GET", "/argo/links", {"app": [X]})}
    check("AC-552", "qua route: sync/mo, lam-moi, xoa/mo (secret, pod, rs), sync, xoa, GET sync, ban, links với X: không ok, không kế hoạch",
          all(body(x).get("loi") and not body(x).get("ok") and not body(x).get("ma") for x in hr.values())
          and (len(argo.sync_plans), len(argo_xoa.delete_plans)) == n_plan, {k_: body(x) for k_, x in hr.items()})
    check("AC-552", "không POST/PUT/PATCH/DELETE nào tới Argo (cả hai cụm) trong suốt AC-552", len(writes()) == w0 == 0, writes())

    # ── 8: quét mã: đường ghi và find_app/read_target không biết cổng đọc ──
    import inspect  # noqa: E402
    ghi = {"argo_xoa.py": (G / "man/argo/cau/argo_xoa.py").read_text(), **{f: inspect.getsource(getattr(argo, f)) for f in
           ("sync_plan", "sync_state", "hard_refresh", "sync_run", "revision", "links", "find_app", "read_target", "_member", "quyen")}}
    check("AC-552", "argo_xoa.py, sync_plan, sync_state, hard_refresh, sync_run, revision, links, find_app, read_target không chứa read_target_doc, doc=True hay argo-ngoai",
          not [f for f, src in ghi.items() if "read_target_doc" in src or "doc=True" in src or "argo-ngoai" in src],
          [f for f, src in ghi.items() if "read_target_doc" in src or "doc=True" in src or "argo-ngoai" in src])
    sc = {r_[1] for r_ in argo_man.ROUTES if r_[0] == "POST" and r_[1] not in ("/argo/log/tai", "/argo/log/finder", "/argo/hoi", "/argo/dang-nhap", "/argo/huy", "/argo/app")}
    check("AC-552", "dòng route ghi (sync/mo, sync, lam-moi, xoa/mo, xoa) không truyền doc", sc == {"/argo/sync/mo", "/argo/sync", "/argo/lam-moi", "/argo/xoa/mo", "/argo/xoa"}
          and not [r_ for r_ in sc if "doc=True" in inspect.getsource(argo_man.ROUTES[("POST", r_)])], sc)

    # ── 5: quá 10 phút: khong-app kèm câu tìm lại, không request nào ──
    runner.delete_buffer("argo-why-ngoai:" + X)
    g0 = len(GOI)
    goc_t = time.time
    time.time = lambda: goc_t() + argo.OUT_TTL + 1
    try:
        het = [argo.why(X, doc=True), argo_log.view(X, POD, "app", False, False, doc=True), argo_log.containers(X, POD, doc=True)]
    finally:
        time.time = goc_t
    check("AC-552", "quá 10 phút: why, log, log/c (doc) trả khong-app «Search again to read this app.», 0 request tới Argo",
          all(x.get("loi") == "khong-app" and x.get("cau") == "Search again to read this app." for x in het) and len(GOI) == g0, [het, GOI[g0:]])
    k = argo.tim("SIT", "stock")
    check("AC-552", "tìm lại: đọc được lại", not argo.why(X, doc=True).get("loi"))

    # ── 9: trần 200, bỏ mục cũ nhất ──
    for i in range(5):
        argo._seen([{"ten": f"sit-cap-{i}-{j:02d}"} for j in range(50)], "SIT")
    ng = NGOAI()
    check("AC-552", "5 lượt 50 dòng: argo-ngoai giữ 200 mục mới nhất, mục cũ nhất (X, lượt đầu) bị bỏ",
          len(ng) == 200 and X not in ng and "sit-cap-0-00" not in ng and "sit-cap-4-49" in ng and "sit-cap-1-00" in ng, [len(ng), list(ng)[:3]])
    check("AC-552", "mục bị bỏ vì trần: why(X, doc) khong-app", argo.why(X, doc=True, new=True).get("loi") == "khong-app")
    argo.tim("SIT", "stock")

    # ── 6: Project khác không đọc được; Project đổi repo thì bỏ argo-ngoai ──
    CF = du_an.CFM["ma"]
    du_an.write({"dang": CF, "ds": [{"ma": "pb", "ten": "Pay Core", "sm_tag": "pb", "envs": ["SIT"], "repos": {"lo-pb": {"nhom": "boundaries", "jenkins": "X/{env}/lo-pb"}}}], "ghi_de": {}})
    with du_an.scope(CF):
        cf_ok = argo.why(X, doc=True)
    with du_an.scope("pb"):
        pb = [argo.why(X, doc=True), argo_log.view(X, POD, "app", False, False, doc=True)]
    check("AC-552", "Project khác (pb): why, log (doc) của app CFM vừa tìm thấy trả khong-app; Project CFM vẫn đọc được",
          not cf_ok.get("loi") and all(x.get("loi") == "khong-app" for x in pb), [cf_ok.get("loi"), pb])
    with du_an.scope(CF):
        runner.after_project_switch(CF)
        gone = runner.counter_lock("argo-ngoai") not in runner.memory
    check("AC-552", "Project đổi repo (after_project_switch → drop_memory): argo-ngoai bị bỏ", gone)
finally:
    svN.shutdown()
    svP.shutdown()
    shutil.rmtree(T, ignore_errors=True)

print("argo_tim: " + ("đúng" if not sai else f"hỏng {sai}"))
sys.exit(1 if sai else 0)
