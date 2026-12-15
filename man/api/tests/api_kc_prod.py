#!/usr/bin/env python3
"""api_kc_prod.py — AC-387 (FR-239, PRD bỏ phiên PROD): phép kiểm C-PROD-1 Keycloak PROD của màn API với Keycloak giả ở 127.0.0.1.

    python3 man/api/tests/api_kc_prod.py

- password grant: 200 (JWT preferred_username) → san_sang + danh_tinh; 401 invalid_grant / invalid_client → tu_choi (câu về user/mật khẩu, về client);
  404 → thieu; 500 → loi (giữ 60 s); treo → loi trong KC_TIMEOUT.
- Chốt chống khoá tài khoản: tu_choi không gọi lại Keycloak (mở PROD nhiều lần, gửi request dùng Keycloak) tới khi lưu Settings, Check again,
  hay thông tin đăng nhập đổi (Fetch lại tệp secret PROD, Q-API-P1).
- Thiếu cấu hình, thiếu giá trị {{…}}, Project không có PROD hay không dùng Keycloak: không gọi mạng. status(ws, fresh=False) chưa kiểm: chua_kiem.
- Workspace hai Project: gộp ca xấu nhất, ly_do nêu Project. Đọc ở PROD đi qua (không phiên PROD); request không đăng nhập vẫn gửi.
- Không lọt mật khẩu, client secret, token ra phản hồi hay Nhật ký thao tác.
HOME, gốc Jig, tệp API ở thư mục tạm; không mạng ngoài loopback.
"""
import base64
import io
import json
import os
import shutil
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs

G = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-api-kc-"))
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_API_TEP=str(T / "api.json"), PYTHONDONTWRITEBYTECODE="1")
os.environ.pop("JIG_DU_AN", None)
(T / "goc").mkdir()
sai = 0
GRANT: list = []  # (realm, username) mỗi lần Keycloak giả nhận password grant
NHAN: list = []  # (phương thức, đường) endpoint của Project nhận được
MODE = {"alice": "ok"}  # username → ok | invalid_grant | invalid_client | 404 | 500 | treo
MK, CS = "mk-bi-mat-1", "cs-bi-mat-123"
SIG = "chu-ky-bi-mat"


def check(ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + "AC-387 " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:500] if not ok else ""))
    sai += not ok


def jwt(who: str) -> str:
    b = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")  # noqa: E731
    return b({"alg": "RS256"}) + "." + b({"preferred_username": who, "sub": "u-1"}) + "." + SIG


class Gia(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _tra(self, code, d):
        b = json.dumps(d).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(n).decode() if n else ""
        if "/protocol/openid-connect/token" in self.path:
            f = {k: v[0] for k, v in parse_qs(body).items()}
            who = f.get("username", "")
            GRANT.append((self.path.split("/realms/")[1].split("/")[0], who))
            m = MODE.get(who, "invalid_grant")
            if m == "treo":
                time.sleep(2)
                return self._tra(200, {"access_token": jwt(who), "expires_in": 300})
            if m == "ok":
                return self._tra(200, {"access_token": jwt(who), "expires_in": 300})
            if m in ("invalid_grant", "invalid_client"):
                return self._tra(401, {"error": m, "error_description": "Invalid user credentials " + MK})
            return self._tra(int(m), {"error": "x"})
        NHAN.append(("POST", self.path))
        return self._tra(201, {"ok": True})

    def do_GET(self):
        NHAN.append(("GET", self.path))
        self._tra(200, {"ok": True, "auth": bool(self.headers.get("Authorization"))})


srv = ThreadingHTTPServer(("127.0.0.1", 0), Gia)
threading.Thread(target=srv.serve_forever, daemon=True).start()
GOC = f"http://127.0.0.1:{srv.server_address[1]}"
OUT: list = []  # mọi phản hồi, để kiểm không lọt bí mật

try:
    import du_an  # noqa: E402
    from cau import prod_access, routes, server  # noqa: E402
    from man.api.cau import api, goi_api, kc_prod  # noqa: E402

    KC_TIMEOUT_GOC = goi_api.KC_TIMEOUT
    goi_api.KC_TIMEOUT = 0.5
    SECRETS = {"PROD": {"svc": {"USER": "alice", "PASS": MK}}}
    api.env_secrets = lambda env: SECRETS.get(str(env).upper(), {})  # tệp secret đã Fetch giả (kc_prod, api_send đọc qua api.env_secrets)

    class H(server.Handler):
        def __init__(self, path, method="POST"):
            self.path = self.route = path
            self.command = method
            self.wfile = io.BytesIO()

        def send_response(self, code, message=None):
            self.code = code

        def send_header(self, k, v):
            pass

        def end_headers(self):
            pass

    def post(path, d):
        h = H(routes.canonical(path))
        h._post(json.dumps(d).encode())
        k = json.loads(h.wfile.getvalue() or b"{}")
        OUT.append(k)
        return k

    def get(path):
        h = H(path, "GET")
        routes.find("GET", path)(h, {})
        k = json.loads(h.wfile.getvalue() or b"{}")
        OUT.append(k)
        return k

    CODE = du_an.code()
    # AC-429: không bật cờ PROD (set_prod gỡ ở AC-418); màn API luôn có PROD (AC-415), mọi phép dưới chạy trên Project không cờ PROD
    check("AC-429 du_an.set_prod đã gỡ; Project thử không cờ PROD mà api.envs() vẫn có PROD",
          not hasattr(du_an, "set_prod") and "PROD" not in [str(e) for e in du_an.ENV_ORDER] and "PROD" in api.envs(), (list(du_an.ENV_ORDER), api.envs()))
    KC = {"server": GOC, "client": "jig", "user": "{{svc.USER}}", "pass": "{{svc.PASS}}", "client_secret": CS, "realm": {"PROD": "prod-realm", "SIT": "sit-realm"}}
    k = post("/api/cai", {"goc": {"SIT": GOC, "PROD": GOC}, "kc": KC})
    check("lưu Settings có PROD và Keycloak; trang không nhận lại mật khẩu, client secret", k.get("ok") and "PROD" in k["envs"] and "pass" not in k["kc"] and "client_secret" not in k["kc"], k)
    for r in ({"ten": "Me", "pp": "GET", "duong": "/me", "xac_thuc": "kc", "bo": "B", "thu_muc": "F"},
              {"ten": "Health", "pp": "GET", "duong": "/health", "bo": "B", "thu_muc": "F"},
              {"ten": "Create", "pp": "POST", "duong": "/items", "than": "{\"a\":1}", "xac_thuc": "kc", "bo": "B", "thu_muc": "F"}):
        k = post("/api/req/luu", {"req": r})
    BY = {r["ten"]: r for r in k["req"]}

    # sổ đăng ký: Keycloak có hàm kiểm, nen=False (mở app không gọi Keycloak)
    reg = prod_access._dang_ky.get("keycloak")
    check("man.api.cau đăng ký «keycloak» với prod_access, nen=False", bool(reg) and reg[1] is False, reg)

    # chưa kiểm lần nào: status(ws, fresh=False), GET /api/prod không gọi mạng
    GRANT.clear()
    r = kc_prod.status("", fresh=False)
    r2 = get("/api/prod")
    check("status(ws, fresh=False) và GET /api/prod khi chưa kiểm: chua_kiem, không grant", r["trang_thai"] == "chua_kiem" and r2["trang_thai"] == "chua_kiem" and not GRANT, (r, r2, GRANT))

    # 200: san_sang, danh tính từ JWT; mở PROD lại không grant nữa (memo 10 phút)
    r = post("/api/prod/kiem", {"lai": False})
    check("200 với JWT preferred_username=alice: san_sang, danh_tinh alice, nguon keycloak, sua setup:prod:keycloak",
          r["trang_thai"] == "san_sang" and r["danh_tinh"] == "alice" and r["nguon"] == "keycloak" and r["sua"] == "setup:prod:keycloak" and len(GRANT) == 1
          and GRANT[0] == ("prod-realm", "alice"), (r, GRANT))
    for _ in range(3):
        post("/api/prod/kiem", {"lai": False})
    check("mở PROD ở API 3 lần nữa khi đã san_sang: không grant thêm", len(GRANT) == 1, GRANT)
    pa = prod_access.peek("keycloak", "")
    check("/api/prod/kiem đưa bản gộp của workspace vào prod_access (put): san_sang alice", pa and pa["trang_thai"] == "san_sang" and pa["danh_tinh"] == "alice", pa)
    NHAN.clear()
    k = post("/api/doc", {"env": "PROD", "req": BY["Me"]})
    check("request Keycloak ở PROD khi san_sang: gửi kèm token, không grant thêm", k.get("ok") and NHAN == [("GET", "/me")] and json.loads(k["than"])["auth"] and len(GRANT) == 1, (k, NHAN))

    # 401 invalid_grant: tu_choi; chốt chống khoá tài khoản
    MODE["alice"] = "invalid_grant"
    GRANT.clear()
    r = post("/api/prod/kiem", {"lai": True})
    check("401 invalid_grant: tu_choi, câu về user và mật khẩu, không có error_description", r["trang_thai"] == "tu_choi" and "user or password" in r["ly_do"] and MK not in json.dumps(r)
          and len(GRANT) == 1, r)
    for _ in range(5):
        kc_prod.project_status(CODE, check=True)
        post("/api/prod/kiem", {"lai": False})
    NHAN.clear()
    ks = [post("/api/doc", {"env": "PROD", "req": BY["Me"]}) for _ in range(3)]
    ks.append(api.api_send("PROD", BY["Create"], "PROD", ""))
    ks.append(post("/api/luong/doc", {"env": "PROD", "ids": [BY["Health"]["id"], BY["Me"]["id"]]}))
    check("tu_choi: mở PROD 10 lần, gửi request Keycloak 3 lần, ghi 1 lần, luồng 1 lần: đếm grant vẫn 1", len(GRANT) == 1, GRANT)
    check("tu_choi: /api/doc, /api/gui (api_send), /api/luong/doc của request Keycloak trả {loi, kc: tu_choi}, không gửi gì tới endpoint",
          all(x.get("kc", {}).get("trang_thai") == "tu_choi" and x.get("loi") and not x.get("ok") for x in ks) and NHAN == [], (ks, NHAN))
    k = post("/api/doc", {"env": "PROD", "req": BY["Health"]})
    check("tu_choi: request không đăng nhập ở PROD vẫn gửi (đọc PROD đi qua, không phiên PROD)", k.get("ok") and NHAN == [("GET", "/health")], k)
    k = post("/api/doc", {"env": "SIT", "req": BY["Health"]})
    check("env SIT không bị chốt Keycloak PROD", k.get("ok"), k)
    r = get("/api/prod")
    check("GET /api/prod: tu_choi đã memo, không grant", r["trang_thai"] == "tu_choi" and len(GRANT) == 1, r)
    # lưu Settings là «lưu lại»
    post("/api/cai", {"goc": {"SIT": GOC, "PROD": GOC}, "kc": {k2: v for k2, v in KC.items() if k2 not in ("pass", "client_secret")}})
    r = kc_prod.project_status(CODE, check=True)
    check("lưu Settings (mật khẩu giữ nguyên) xoá memo: lần kiểm sau grant đúng một lần nữa (2)", r["trang_thai"] == "tu_choi" and len(GRANT) == 2, GRANT)
    kc_prod.project_status(CODE, check=True)
    check("sau đó lại memo: vẫn 2", len(GRANT) == 2, GRANT)
    post("/api/prod/kiem", {"lai": True})
    check("Check again (lai:true): grant 3", len(GRANT) == 3, GRANT)
    # Q-API-P1: Fetch lại tệp secret PROD đổi mật khẩu = lưu lại
    SECRETS["PROD"]["svc"]["PASS"] = MK + "-moi"
    kc_prod.project_status(CODE, check=True)
    kc_prod.project_status(CODE, check=True)
    check("đổi giá trị {{svc.PASS}} trong tệp secret (Fetch lại) mà không lưu Settings: grant đúng một lần nữa (4)", len(GRANT) == 4, GRANT)
    SECRETS["PROD"]["svc"]["PASS"] = MK

    # Setup Check (prod_access fresh) = Check again
    n = len(GRANT)
    r = reg[0]("")
    check("hàm đăng ký (Setup Check, fresh): bỏ kết quả cũ rồi grant một lần", r["trang_thai"] == "tu_choi" and len(GRANT) == n + 1, (r, GRANT))

    # invalid_client, 404, 500, treo
    MODE["alice"] = "invalid_client"
    r = post("/api/prod/kiem", {"lai": True})
    check("401 invalid_client: tu_choi, câu về client và client secret, không nói mật khẩu", r["trang_thai"] == "tu_choi" and "client" in r["ly_do"] and "password" not in r["ly_do"], r)
    MODE["alice"] = "404"
    r = post("/api/prod/kiem", {"lai": True})
    check("404 (realm không có): thieu, ma 404", r["trang_thai"] == "thieu" and r["ma"] == "404", r)
    MODE["alice"] = "500"
    GRANT.clear()
    r = post("/api/prod/kiem", {"lai": True})
    kc_prod.project_status(CODE, check=True)
    post("/api/doc", {"env": "PROD", "req": BY["Me"]})
    check("500: loi; trong 60 s mở PROD, gửi request Keycloak không grant thêm", r["trang_thai"] == "loi" and len(GRANT) == 1, (r, GRANT))
    real_time = goi_api.time

    class Dong:
        def __getattr__(self, n):
            return getattr(real_time, n)

        def time(self):
            return real_time.time() + 61
    goi_api.time = Dong()
    try:
        kc_prod.project_status(CODE, check=True)
    finally:
        goi_api.time = real_time
    check("500: quá 60 s thì mở PROD kiểm lại (grant 2)", len(GRANT) == 2, GRANT)
    MODE["alice"] = "treo"
    t0 = time.monotonic()
    r = post("/api/prod/kiem", {"lai": True})
    check("Keycloak treo: loi qua_gio trong ≤ 1 s khi KC_TIMEOUT vá 0,5 s; hằng KC_TIMEOUT ≤ 8",
          r["trang_thai"] == "loi" and r["ma"] == "qua_gio" and time.monotonic() - t0 <= 1.5 and KC_TIMEOUT_GOC <= 8, (r, time.monotonic() - t0, KC_TIMEOUT_GOC))
    MODE["alice"] = "invalid_grant"

    # thiếu cấu hình, thiếu giá trị: không gọi mạng
    GRANT.clear()
    goi_api.save_settings(CODE, {"goc": {"SIT": GOC, "PROD": GOC}, "kc": {**KC, "realm": {"SIT": "sit-realm"}}}, api.envs())
    r = post("/api/prod/kiem", {"lai": True})
    check("thiếu realm PROD: thieu, ma chua_dat, không grant", r["trang_thai"] == "thieu" and r["ma"] == "chua_dat" and not GRANT, (r, GRANT))
    goi_api.save_settings(CODE, {"goc": {"SIT": GOC, "PROD": GOC}, "kc": {**KC, "server": ""}}, api.envs())
    r = post("/api/prod/kiem", {"lai": True})
    check("thiếu server (còn request Keycloak): thieu, chua_dat, không grant", r["trang_thai"] == "thieu" and r["ma"] == "chua_dat" and not GRANT, (r, GRANT))
    goi_api.save_settings(CODE, {"goc": {"SIT": GOC, "PROD": GOC}, "kc": KC}, api.envs())
    SECRETS["PROD"] = {}
    r = post("/api/prod/kiem", {"lai": True})
    check("{{svc.PASS}} chưa Fetch: thieu_token, ly_do nêu tên biến và Fetch the PROD secret file, không có giá trị, không grant",
          r["trang_thai"] == "thieu" and r["ma"] == "thieu_token" and "{{svc.PASS}}" in r["ly_do"] and "Fetch the PROD secret file in Secrets." in r["ly_do"]
          and MK not in json.dumps(r) and not GRANT, (r, GRANT))
    SECRETS["PROD"] = {"svc": {"USER": "alice", "PASS": MK}}

    # hai Project trong workspace: gộp ca xấu nhất, ly_do nêu Project
    d = du_an.read()
    d["ds"] = [{"ma": "pay", "ten": "Pay", "sm_tag": "pay", "envs": ["SIT", "PROD"], "repos": {"svc": {"nhom": "g", "jenkins": "x/{env}/svc"}}}]
    du_an.write(d)
    goi_api.save_settings("pay", {"goc": {"PROD": GOC}, "kc": {"server": GOC, "client": "jig", "user": "bob", "pass": "ok-pass", "realm": {"PROD": "pay-prod"}}}, ["SIT", "PROD"])
    MODE["bob"] = "ok"
    kc_prod.project_status("pay", fresh=True)
    kc_prod.project_status(CODE, fresh=True)
    r = kc_prod.status("", fresh=False)
    check("workspace hai Project, một san_sang một tu_choi: gộp tu_choi, ly_do có «Project ClassForMe:», danh tính bob",
          r["trang_thai"] == "tu_choi" and r["ly_do"].startswith("Project ClassForMe:") and r["danh_tinh"] == "bob", r)

    # AC-415 (D-80): Project không khai PROD vẫn được kiểm (màn API luôn có PROD). Project không dùng Keycloak: khong_dung, không grant
    GRANT.clear()
    r = kc_prod.project_status(CODE, fresh=True)
    check("AC-415 Project không cờ PROD, có request Keycloak: được kiểm (không khong_dung), có grant", r["trang_thai"] != "khong_dung" and bool(GRANT), (r, GRANT))
    GRANT.clear()
    for x in ("Me", "Create"):
        post("/api/req/xoa", {"id": BY[x]["id"]})
    goi_api.save_settings(CODE, {"goc": {"SIT": GOC, "PROD": GOC}, "kc": {}}, api.envs())
    r = kc_prod.project_status(CODE, fresh=True)
    check("Project không dùng Keycloak (không request kc, không server, không realm PROD): khong_dung, không grant", r["trang_thai"] == "khong_dung" and not GRANT, (r, GRANT))

    # không lọt bí mật
    goc_tok = jwt("alice")
    log = "".join((T / f).read_text(encoding="utf-8") for f in ("tt.jsonl", "nk.log") if (T / f).is_file())
    blob = json.dumps(OUT, ensure_ascii=False) + log + json.dumps(prod_access.peek(), ensure_ascii=False, default=str)
    check("phản hồi /api/prod, /api/prod/kiem, /api/doc, /api/gui, Nhật ký thao tác, bộ đệm prod_access: không có mật khẩu, client secret, token",
          MK not in blob and CS not in blob and SIG not in blob and goc_tok not in blob and "ok-pass" not in blob, [x for x in (MK, CS, SIG, "ok-pass") if x in blob])
finally:
    srv.shutdown()
    shutil.rmtree(T, ignore_errors=True)
print("api_kc_prod: " + ("XANH" if not sai else f"{sai} HỎNG"))
sys.exit(1 if sai else 0)
