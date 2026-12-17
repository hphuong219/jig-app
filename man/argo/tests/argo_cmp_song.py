#!/usr/bin/env python3
"""argo_cmp_song.py — AC-710 (FR-317, D-130, E-A15, E-A16): Compare (app-ds nhiều cụm) đọc hai cụm song song, mỗi cụm một tiến trình con.

    python3 man/argo/tests/argo_cmp_song.py

argo_token.app_list chạy trong tiến trình này (tiến trình con app-ds thật, skill argo của repo) với hai Argo giả trên 127.0.0.1 (NON-PROD, PROD),
ghi header Authorization và mốc vào/ra của GET /api/v1/applications.
- (a) golden: JSON khác từng byte bản tuần tự (hàm cũ chép nguyên văn trong tệp này, chạy cùng lúc trên cùng Argo giả) là sai; ca hai cụm khoẻ, NON-PROD 500,
  PROD 500, cả hai 500 (errs[0] của nhóm đầu, E-A15), PROD 401, PROD chưa đặt URL;
- (b) t0: GET của cụm sau bắt đầu trước khi GET của cụm đầu xong; không chồng là sai (cổng thứ tự, không ngưỡng giây; số giây ở do_tang_toc.py AC-710);
- (c) Argo NON-PROD nhận token PROD hay ngược lại, hoặc tiến trình con của cụm này mang biến token của cụm kia (E-A16), là sai;
- (d) một cụm 500 hay tiến trình con quá giờ (TimeoutExpired) mà mất `bang` của cụm kia là sai.
Không mạng ngoài 127.0.0.1, không Keychain thật: HOME, DEVOPS_TOOL_HOME, PATH trỏ vào thư mục tạm (xoá khi xong).
"""
import base64
import contextlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

G = Path(__file__).resolve().parent.parent.parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-argo-cmp-song-"))
LOCK = threading.Lock()
GOI = []  # [cụm, đường, Authorization, mốc vào, mốc ra]
CFG = {"np": {"ma": 200, "tre": 0.01}, "pr": {"ma": 200, "tre": 0.01}}


def app(ten, tag):
    return {"metadata": {"name": ten}, "spec": {"project": "cfm", "destination": {"namespace": ten.split("-", 1)[0]}, "source": {"targetRevision": "main", "path": "k8s"}},
            "status": {"sync": {"status": "Synced", "revision": "a" * 40}, "health": {"status": "Healthy", "message": ""}, "summary": {"images": [f"reg/bff-portal:{tag}"]},
                       "operationState": {"phase": "Succeeded", "finishedAt": "2026-12-17T08:00:00Z", "operation": {"initiatedBy": {"username": "lan"}}}}}


STORE = {"np": [app("sit-cfm-bff-portal", "rc-1.2.0"), app("uat-cfm-bff-portal", "rc-1.1.0"), app("sit-cfm-conversation", "rc-0.9.0")],
         "pr": [app("prod-cfm-bff-portal", "v1.0.0"), app("prod-cfm-conversation", "v0.8.0")]}


def make(cum):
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
            rec = [cum, self.path.split("?", 1)[0], self.headers.get("Authorization") or "", time.perf_counter(), None]  # ghi lúc vào
            with LOCK:
                GOI.append(rec)
            c = CFG[cum]
            time.sleep(c["tre"])
            rec[4] = time.perf_counter()  # mốc ra trước khi trả
            if c["ma"] != 200:
                return self.tra(c["ma"], {"message": f"loi {c['ma']}"})
            if rec[1] != "/api/v1/applications":
                return self.tra(404, {"message": "no"})
            return self.tra(200, {"items": STORE[cum]})
    return H


def serve(cum):
    sv = ThreadingHTTPServer(("127.0.0.1", 0), make(cum))
    sv.daemon_threads = True
    threading.Thread(target=sv.serve_forever, daemon=True).start()
    return sv, f"http://127.0.0.1:{sv.server_port}"


svN, URL_N = serve("np")
svP, URL_P = serve("pr")

shutil.copytree(G / "bo-skill/argo", T / "goc/.skills/argo")
(T / "goc/devops.env").write_text("")
(T / "bin").mkdir()
jwt = lambda who: "x." + base64.urlsafe_b64encode(json.dumps({"exp": 4102444800, "sub": who}).encode()).decode().rstrip("=") + ".y"  # noqa: E731
J_NP, J_PR = jwt("np"), jwt("pr")
(T / "argo.token").write_text(J_NP)
(T / "bin/security").write_text('#!/bin/sh\ncase "$*" in *ARGO_PROD_TOKEN*) printf "%s\\n" "' + J_PR + '"; exit 0;; esac\nexit 44\n')  # Keychain giả: chỉ có token PROD
(T / "bin/security").chmod(0o755)
for k in ("ARGO_PROD_URL", "ARGO_URL", "ARGO_PROD_TOKEN", "ARGO_NONPROD_TOKEN", "HTTPS_PROXY", "HTTP_PROXY", "https_proxy", "http_proxy", "JIG_PREPROD_USES"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_ARGO_TOKEN=str(T / "argo.token"), ARGO_NONPROD_URL=URL_N, ARGO_PROD_URL=URL_P,
                  JIG_SECURITY_BIN=str(T / "bin/security"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"), PATH=str(T / "bin") + ":" + os.environ["PATH"], NO_PROXY="127.0.0.1")

import argo_token  # noqa: E402

# Bản tuần tự trước AC-710 (argo_token.py app_list, nhánh len(groups) > 1), chép nguyên văn: golden chạy cùng lúc với hàm mới trên cùng Argo giả.
OLD = '''
def app_list_cu(tag, envs, repos):
    import subprocess
    groups = {}
    for e in envs:
        groups.setdefault(to_chuc.cluster(e), []).append(e)
    assert len(groups) > 1
    table, duplicate, unread, why, errs = {}, {}, [], {}, []
    for which, part in groups.items():
        try:
            own = {k: v for k, v in os.environ.items() if k not in [var for c, var in TOKEN_VAR.items() if c != which]}
            r = subprocess.run([sys.executable, str(Path(__file__).resolve()), "app-ds", tag, ",".join(part), *repos], capture_output=True, text=True, timeout=80, env=own)
            k = json.loads(r.stdout.strip().splitlines()[-1])
        except (OSError, subprocess.SubprocessError, IndexError, ValueError):
            k = {"loi": "argo"}
        if k.get("loi"):
            errs.append(k["loi"])
            unread += [e.upper() for e in part]
            why.update({e.upper(): k["loi"] for e in part})
            continue
        for r_, by_env in (k.get("bang") or {}).items():
            table.setdefault(r_, {}).update(by_env)
        for r_, by_env in (k.get("trung") or {}).items():
            duplicate.setdefault(r_, {}).update(by_env)
        unread += k.get("khong_doc") or []
        why.update(k.get("ly_do") or {})
    if len(errs) == len(groups):
        print(json.dumps({"loi": errs[0]}))
        return
    print(json.dumps({"bang": table, "trung": duplicate, "khong_doc": unread, "ly_do": why}))
'''
NS = dict(argo_token.__dict__)
exec(OLD, NS)  # noqa: S102

CON = []  # (argv, env) của mỗi tiến trình con app-ds
HONG = {"het_gio": ""}  # cụm (chuỗi env của argv) mà tiến trình con ném TimeoutExpired
_run = subprocess.run


def run_spy(a, *k, **kw):
    if isinstance(a, list) and "app-ds" in a:
        with LOCK:
            CON.append((list(a), dict(kw.get("env") or {})))
        if HONG["het_gio"] and a[a.index("app-ds") + 2] == HONG["het_gio"]:
            raise subprocess.TimeoutExpired(a, kw.get("timeout") or 80)
    return _run(a, *k, **kw)


subprocess.run = run_spy

ENVS, REPOS = ["sit", "uat", "prod"], ["bff-portal", "conversation"]


def goi(f) -> str:
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        f("cfm", ENVS, REPOS)
    return out.getvalue().strip()


def reset(np=200, pr=200, tre=0.01, het_gio=""):
    CFG["np"].update(ma=np, tre=tre)
    CFG["pr"].update(ma=pr, tre=tre)
    HONG["het_gio"] = het_gio
    with LOCK:
        GOI.clear()
        CON.clear()


sai = 0


def check(ma, ten, ok, them=""):
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + ("" if ok else " " + json.dumps(them, ensure_ascii=False, default=str)[:900]))
    sai += not ok


CASES = {  # tên -> cấu hình reset; "khong-url" tự bỏ ARGO_PROD_URL
    "hai-cum-khoe": {},
    "nonprod-500": {"np": 500},
    "prod-500": {"pr": 500},
    "ca-hai-500": {"np": 500, "pr": 500},
    "prod-401": {"pr": 401},
    "prod-het-gio": {"het_gio": "prod"},
    "khong-url": {},
}

try:
    # (a) golden: bản mới đúng từng byte bản tuần tự cũ
    for n, cfg in CASES.items():
        if n == "khong-url":
            os.environ.pop("ARGO_PROD_URL")
        try:
            reset(**cfg)
            cu = goi(NS["app_list_cu"])
            reset(**cfg)
            moi = goi(argo_token.app_list)
        finally:
            os.environ["ARGO_PROD_URL"] = URL_P
        check("AC-710", f"(a) golden {n}: JSON đúng từng byte bản tuần tự", moi == cu and moi.startswith("{"), {"cu": cu, "moi": moi})
        if n == "hai-cum-khoe":
            k = json.loads(moi)
            check("AC-710", "(a) hai cụm khoẻ: bảng có cả app NON-PROD (SIT, UAT) và PROD",
                  set(k.get("bang", {}).get("bff-portal", {})) == {"SIT", "UAT", "PROD"} and not k.get("khong_doc"), k)
        if n == "ca-hai-500":
            check("AC-710", "(a) cả hai cụm lỗi: {loi} của nhóm đầu (E-A15)", json.loads(moi) == {"loi": "argo"}, moi)

    # (b) t0: hai cụm chồng nhau (mỗi GET trễ 1 s)
    reset(tre=1.0)
    t0 = time.perf_counter()
    k = json.loads(goi(argo_token.app_list))
    s = time.perf_counter() - t0
    with LOCK:
        ds = {g[0]: g for g in GOI if g[1] == "/api/v1/applications"}
    check("AC-710", "(b) đủ hai GET danh sách và bảng đủ hai cụm", set(ds) == {"np", "pr"} and "PROD" in k.get("bang", {}).get("bff-portal", {}), [GOI, k])
    if set(ds) == {"np", "pr"}:
        dau, sau = sorted(ds.values(), key=lambda g: g[3])
        check("AC-710", f"(b) GET của cụm sau bắt đầu trước khi GET cụm đầu xong (hai cụm trễ 1 s: {s:.2f} s, chỉ ghi số)", sau[3] < dau[4],
              {"dau": dau[:1] + dau[3:], "sau": sau[:1] + sau[3:]})

    # (c) token không lẫn: tiến trình cha mang cả hai biến token
    reset()
    os.environ.update(ARGO_NONPROD_TOKEN=J_NP, ARGO_PROD_TOKEN=J_PR)
    try:
        k = json.loads(goi(argo_token.app_list))
    finally:
        os.environ.pop("ARGO_NONPROD_TOKEN")
        os.environ.pop("ARGO_PROD_TOKEN")
    with LOCK:
        tok = {c: {g[2] for g in GOI if g[0] == c} for c in ("np", "pr")}
        con = {a[a.index("app-ds") + 2]: e for a, e in CON}
    check("AC-710", "(c) Argo NON-PROD chỉ nhận token NON-PROD, Argo PROD chỉ nhận token PROD", tok == {"np": {"Bearer " + J_NP}, "pr": {"Bearer " + J_PR}} and not k.get("loi"),
          {c: [x[-10:] for x in v] for c, v in tok.items()})
    check("AC-710", "(c) tiến trình con của cụm này không mang biến token cụm kia (mỗi luồng tự dựng own)",
          set(con) == {"sit,uat", "prod"} and "ARGO_PROD_TOKEN" not in con["sit,uat"] and "ARGO_NONPROD_TOKEN" not in con["prod"]
          and con["sit,uat"].get("ARGO_NONPROD_TOKEN") == J_NP and con["prod"].get("ARGO_PROD_TOKEN") == J_PR, {e: sorted(x for x in v if "TOKEN" in x) for e, v in con.items()})

    # (d) một cụm lỗi không làm mất bảng cụm kia
    for ten, cfg, con_lai, mat in (("NON-PROD 500", {"np": 500}, {"PROD"}, ["SIT", "UAT"]), ("PROD 500", {"pr": 500}, {"SIT", "UAT"}, ["PROD"]),
                                   ("PROD quá giờ", {"het_gio": "prod"}, {"SIT", "UAT"}, ["PROD"]), ("NON-PROD quá giờ", {"het_gio": "sit,uat"}, {"PROD"}, ["SIT", "UAT"])):
        reset(**cfg)
        k = json.loads(goi(argo_token.app_list))
        check("AC-710", f"(d) {ten}: bảng cụm kia còn, env cụm lỗi vào khong_doc",
              "loi" not in k and set(k.get("bang", {}).get("bff-portal", {})) == con_lai and k.get("khong_doc") == mat and all(k["ly_do"].get(e) for e in mat), k)
finally:
    subprocess.run = _run
    svN.shutdown()
    svP.shutdown()
    shutil.rmtree(T, ignore_errors=True)

print(f"\nAC-710 {'HONG ' + str(sai) if sai else 'xanh'}")
sys.exit(1 if sai else 0)
