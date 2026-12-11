#!/usr/bin/env python3
"""argo_tim.py — PRD argo-tim-app (2026-12-11), phần cầu: GET /argo/tim (AC-550, FR-290).
man/argo/cau/argo.py và argo_token.py (tiến trình con app-tim) chạy thật với skill argo thật của repo (bo-skill/argo) và HAI Argo giả trên 127.0.0.1
(cụm NON-PROD và cụm PROD, đếm request và token theo cổng).

    python3 man/argo/tests/argo_tim.py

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
            if urllib.parse.urlparse(self.path).path == "/api/v1/applications":
                return self.tra(200, {"items": list(store.values())})
            return self.tra(404, {"message": "not found"})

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
finally:
    svN.shutdown()
    svP.shutdown()
    shutil.rmtree(T, ignore_errors=True)

print("argo_tim: " + ("đúng" if not sai else f"hỏng {sai}"))
sys.exit(1 if sai else 0)
