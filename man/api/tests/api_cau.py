#!/usr/bin/env python3
"""api_cau.py — FR-214, AC-307 phần cầu của màn API Midnight, gửi thẳng tới cau.server.Handler với đường thật của man/api/cau (không qua trang).

    python3 man/api/tests/api_cau.py

- /api/trang và mọi câu trả lời có danh sách request mang cờ ghi, gql, env của Project (cây vẽ `W`, `GQL` như prototype).
- Request ĐỌC gửi qua /api/doc không cần mã ở env thấp, không cần gõ env ở PREPROD (prototype: request đọc không có hộp); request GHI ở /api/doc bị từ chối
  với can_xn, không gửi gì. /api/gui (ghi): env thấp cần mã (AC-307: SIT có hộp), PREPROD gõ tên env không cần mã (FR-171, Q-M2).
- AC-388 (FR-239): ghi ở PROD gõ PROD kèm mã (mã cầu đang nhớ thay việc gõ mã); luồng ở PROD (kể cả toàn GET) hỏi một lần với buoc_ke đủ bước, ke_ma phải
  khớp lúc chạy; Activity của request Keycloak ghi ở PROD kèm danh tính Keycloak, 401/403 và Keycloak từ chối là tu_choi.
- Luồng: /api/luong/doc chạy luồng chỉ đọc; luồng có request ghi (kể cả bước Jig tự thêm) thì can_xn, ghi = số, không gửi gì; /api/luong hỏi một lần (M-P4).
- Env của trang khớp env của Project (ClassForMe có sẵn: SIT, PT, UAT, PREPROD) không phân biệt hoa thường.
- AC-387 (PRD bỏ phiên PROD): đọc ở PROD đi qua, không phiên PROD; Keycloak PROD trả 401 invalid_grant thì request dùng Keycloak ở PROD trả {loi, kc: tu_choi},
  không gửi gì; request không đăng nhập vẫn tới (ca đầy đủ ở api_kc_prod.py).
- AC-415 (D-80, FR-243): ClassForMe không cờ PROD mà màn API vẫn có PROD (envs, Settings giữ PROD khi Save, biến, /api/doc); Project cũ còn PROD không
  hiện PROD hai lần; kc_prod.co (nguồn keycloak «đã cấu hình») = kc.server + realm.PROD, chỉ đọc tệp.
Server giả ở 127.0.0.1, HOME và mã ở thư mục tạm; không mạng ngoài loopback.
"""
import io
import json
import os
import shutil
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

G = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-api-cau-"))
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_API_TEP=str(T / "api.json"), PYTHONDONTWRITEBYTECODE="1")
os.environ.pop("JIG_DU_AN", None)
(T / "goc").mkdir()
sai = 0
NHAN: list = []
GRANT: list = []  # AC-387: password grant Keycloak giả nhận được
KC_OK = [False]  # AC-388: True thì Keycloak giả cấp token có preferred_username alice


def jwt(claims: dict) -> str:
    import base64
    part = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).rstrip(b"=").decode()  # noqa: E731
    return part({"alg": "none"}) + "." + part(claims) + ".x"


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:500] if not ok else ""))
    sai += not ok


class Gia(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _tra(self):
        n = int(self.headers.get("Content-Length") or 0)
        if "/protocol/openid-connect/token" in self.path:  # AC-387: Keycloak giả từ chối user, mật khẩu (AC-388: KC_OK thì cấp token)
            GRANT.append(self.path)
            self.rfile.read(n)
            ok = KC_OK[0]
            b = json.dumps({"access_token": jwt({"preferred_username": "alice"}), "expires_in": 300} if ok
                           else {"error": "invalid_grant", "error_description": "Invalid user credentials"}).encode()
            self.send_response(200 if ok else 401)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(b)))
            self.end_headers()
            self.wfile.write(b)
            return
        NHAN.append((self.command, self.path, self.rfile.read(n).decode() if n else ""))
        b = json.dumps({"ok": True, "path": self.path}).encode()
        self.send_response(403 if self.path.startswith("/cam") else 201 if self.command == "POST" and "graphql" not in self.path else 200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    do_GET = do_POST = do_PUT = do_DELETE = do_PATCH = _tra


srv = ThreadingHTTPServer(("127.0.0.1", 0), Gia)
threading.Thread(target=srv.serve_forever, daemon=True).start()
GOC = f"http://127.0.0.1:{srv.server_address[1]}"

try:
    from cau import codes, routes, server  # noqa: E402
    from man.api.cau import api, goi_api  # noqa: E402

    MA = "ma-thu-api-307"
    codes.save_code(MA)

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
        return json.loads(h.wfile.getvalue() or b"{}")

    def get(path):
        h = H(path, "GET")
        p, _, q = path.partition("?")
        routes.find("GET", p)(h, {k: [v] for k, v in (x.split("=", 1) for x in q.split("&") if "=" in x)})
        return json.loads(h.wfile.getvalue() or b"{}")

    k = post("/api/cai", {"goc": {"SIT": GOC, "UAT": GOC, "PREPROD": GOC}, "bien": {"SIT": {"user": "an"}}})
    check("AC-307", "lưu Settings: địa chỉ gốc theo env của Project", k.get("ok") and k["goc"].get("SIT") == GOC, k)
    reqs = [{"ten": "Health", "pp": "GET", "duong": "/health", "bo": "Shop", "thu_muc": "Svc"},
            {"ten": "Who am I", "pp": "POST", "duong": "/graphql", "than": json.dumps({"query": "query Me { me { id } }"}), "bo": "Shop", "thu_muc": "Svc"},
            {"ten": "Approve", "pp": "POST", "duong": "/graphql", "than": json.dumps({"query": "mutation A { approve(id: 1) { id } }"}), "bo": "Shop", "thu_muc": "Svc"},
            {"ten": "Create", "pp": "POST", "duong": "/items", "than": "{\"a\": 1}", "bo": "Shop", "thu_muc": "Svc"}]
    for r in reqs:
        k = post("/api/req/luu", {"req": r})
    by = {r["ten"]: r for r in k["req"]}
    check("FR-214", "lưu request: câu trả lời mang cờ ghi, gql từng request và env của Project",
          [(r["ten"], r["ghi"], r["gql"]) for r in k["req"]] == [("Health", False, False), ("Who am I", False, True), ("Approve", True, True), ("Create", True, False)]
          and k["envs"] == ["SIT", "PT", "UAT", "PREPROD", "PROD"], k.get("req"))
    t = get("/api/trang")
    check("FR-214", "/api/trang cũng mang cờ ghi, gql, envs", [r["ghi"] for r in t["req"]] == [False, False, True, True] and t["envs"][0] == "SIT", t)

    # Đọc: /api/doc không cần mã, không gõ env; env chữ hoa của trang khớp env 'sit' của Project
    NHAN.clear()
    k = post("/api/doc", {"env": "sit", "req": by["Health"]})
    check("AC-307", "GET ở SIT (trang gửi 'sit', khớp không phân biệt hoa thường) qua /api/doc: gửi ngay, không mã (prototype: request đọc không có hộp)", k.get("ok") and k["ma_http"] == 200 and NHAN[-1][:2] == ("GET", "/health"), k)
    k = post("/api/doc", {"env": "PREPROD", "req": by["Who am I"]})
    check("AC-307", "query GraphQL ở PREPROD qua /api/doc: là đọc, không gõ env", k.get("ok") and NHAN[-1][:2] == ("POST", "/graphql"), k)
    n = len(NHAN)
    k = post("/api/doc", {"env": "SIT", "req": by["Approve"]})
    check("AC-307", "mutation qua /api/doc: từ chối can_xn, ghi; không gửi gì", k.get("can_xn") and k.get("ghi") and len(NHAN) == n, k)
    k = post("/api/doc", {"env": "SIT", "req": {**by["Health"], "pp": "DELETE"}})
    check("AC-307", "request sửa thành DELETE (chưa lưu) qua /api/doc: cầu quyết là ghi, không gửi", k.get("can_xn") and len(NHAN) == n, k)
    # AC-415 (D-80, FR-243): ClassForMe không cờ PROD (envs SIT, PT, UAT, PREPROD) mà màn API vẫn có PROD: trang, Settings, biến, gửi
    import socket  # noqa: E402
    import subprocess  # noqa: E402
    import du_an  # noqa: E402
    from man.api.cau import kc_prod  # noqa: E402
    check("AC-415", "Project thử không cờ PROD (điều kiện của các phép dưới)", "PROD" not in [str(e) for e in du_an.ENV_ORDER], list(du_an.ENV_ORDER))
    t = get("/api/trang")
    check("AC-415", "/api/trang envs có PROD ở cuối, đúng một lần, dù Project không cờ PROD", t["envs"] == ["SIT", "PT", "UAT", "PREPROD", "PROD"], t.get("envs"))
    s415 = {"goc": {"SIT": GOC, "UAT": GOC, "PREPROD": GOC, "PROD": GOC}, "bien": {"SIT": {"user": "an"}, "PROD": {"tok415": "v"}},
            "kc": {"server": GOC, "client": "jig", "user": "an", "pass": "p415", "realm": {"PROD": "r415"}}}
    k = post("/api/cai", s415)
    check("AC-415", "/api/cai có goc.PROD, bien.PROD, kc.realm.PROD: ok, lưu cả PROD",
          k.get("ok") and k["goc"].get("PROD") == GOC and goi_api.config(du_an.code())["kc"]["realm"].get("PROD") == "r415", k)
    k = post("/api/cai", {**s415, "goc": {**s415["goc"], "SIT": GOC + "/v2"}})
    c = goi_api.config(du_an.code())
    check("AC-415", "Save Settings lần hai như trang gửi (chỉ đổi goc.SIT): bien.PROD, realm.PROD, goc.PROD còn nguyên",
          k.get("ok") and c["goc"].get("SIT") == GOC + "/v2" and c["bien"].get("PROD") == {"tok415": "v"} and c["kc"]["realm"].get("PROD") == "r415" and c["goc"].get("PROD") == GOC, c)
    post("/api/cai", s415)
    v = get("/api/bien?env=PROD")
    check("AC-415", "/api/bien?env=PROD trả tên biến của PROD", v.get("ten") == ["tok415"], v)
    n = len(NHAN)
    k = post("/api/doc", {"env": "PROD", "req": by["Health"]})
    check("AC-415", "/api/doc env PROD (Project không cờ PROD): tới server giả, không «Choose an environment of this project.»",
          k.get("ok") and len(NHAN) == n + 1 and NHAN[-1][:2] == ("GET", "/health") and "Choose an environment" not in json.dumps(k), k)
    k = post("/api/doc", {"env": "prod", "req": by["Health"]})
    check("AC-415", "env 'prod' của trang khớp PROD của màn (không phân biệt hoa thường)", k.get("ok") and len(NHAN) == n + 2, k)

    def kc_co_cam() -> tuple:
        """kc_prod.co("") với mạng, thread, tiến trình con bị cấm: (kết quả, lỗi nếu nó đụng tới chúng)."""
        def cam(*a, **kw):
            raise AssertionError("kc_prod.co không được gọi mạng, thread hay tiến trình con")
        goc = (socket.socket, socket.create_connection, threading.Thread.start, subprocess.Popen)
        socket.socket, socket.create_connection, threading.Thread.start, subprocess.Popen = cam, cam, cam, cam
        try:
            return kc_prod.co(""), None
        except AssertionError as e:
            return None, str(e)
        finally:
            socket.socket, socket.create_connection, threading.Thread.start, subprocess.Popen = goc
    g = len(GRANT)
    r1 = kc_co_cam()
    goi_api.save_settings(du_an.code(), {**s415, "kc": {**s415["kc"], "realm": {}}}, api.envs())
    r2 = kc_co_cam()
    goi_api.save_settings(du_an.code(), {**s415, "kc": {**s415["kc"], "server": ""}}, api.envs())
    r3 = kc_co_cam()
    check("AC-415", "kc_prod.co: server + realm.PROD → True; xoá realm.PROD → False; chỉ realm (không server) → False; không mạng, thread, tiến trình con, không grant",
          r1 == (True, None) and r2 == (False, None) and r3 == (False, None) and len(GRANT) == g, (r1, r2, r3))
    from cau import prod_access  # noqa: E402
    check("AC-415", "prod_access: nguồn keycloak đã cấu hình theo kc_prod.co (không theo cờ PROD của Project)",
          prod_access.cau_hinh("", "keycloak") is False, prod_access.cau_hinh("", "keycloak"))
    post("/api/cai", s415)
    check("AC-415", "prod_access.cau_hinh keycloak True khi có server + realm.PROD", prod_access.cau_hinh("", "keycloak") is True, prod_access.cau_hinh("", "keycloak"))
    KC_OK[0] = True
    r = kc_prod.project_status(du_an.code(), fresh=True)
    KC_OK[0] = False
    check("AC-415", "kc_prod.project_status Project không cờ PROD, Keycloak giả cấp token: san_sang (không khong_dung)", r["trang_thai"] == "san_sang", r)
    GRANT.clear()  # các phép AC-387 dưới đếm grant từ 0

    import du_an  # noqa: E402
    check("AC-429", "du_an.set_prod đã gỡ (AC-418); màn API có PROD không cần bật cờ Project (AC-415)",
          not hasattr(du_an, "set_prod") and "PROD" not in [str(e) for e in du_an.ENV_ORDER] and "PROD" in api.envs(), (list(du_an.ENV_ORDER), api.envs()))
    post("/api/cai", {"goc": {"SIT": GOC, "UAT": GOC, "PREPROD": GOC, "PROD": GOC}, "bien": {"SIT": {"user": "an"}, "PROD": {"kc_pass": "mk-cau-387"}},
                      "kc": {"server": GOC, "client": "jig", "user": "an", "pass": "{{kc_pass}}", "realm": {"PROD": "prod-realm"}}})
    me = post("/api/req/luu", {"req": {"ten": "Me", "pp": "GET", "duong": "/me", "xac_thuc": "kc", "bo": "Shop", "thu_muc": "Svc"}})["vua_luu"]
    k = post("/api/doc", {"env": "PROD", "req": by["Health"]})
    check("AC-387", "đọc PROD đi qua: GET không đăng nhập ở PROD qua /api/doc gửi ngay, không phiên PROD", k.get("ok") and NHAN[-1][:2] == ("GET", "/health") and not k.get("can_xn"), k)
    n = len(NHAN)
    k1 = post("/api/doc", {"env": "PROD", "req": me})
    k2 = post("/api/doc", {"env": "PROD", "req": me})
    k3 = api.api_send("PROD", {**me, "pp": "DELETE"}, "PROD", "")
    check("AC-387", "Keycloak PROD 401 invalid_grant: request dùng Keycloak ở PROD (đọc, ghi) trả kc.trang_thai tu_choi, không gì tới endpoint, chỉ một lần grant",
          all((x.get("kc") or {}).get("trang_thai") == "tu_choi" and not x.get("ok") for x in (k1, k2, k3)) and len(NHAN) == n and len(GRANT) == 1, (k1, k2, k3, GRANT))
    k = post("/api/doc", {"env": "PROD", "req": by["Health"]})
    check("AC-387", "cùng lúc đó request không đăng nhập ở PROD vẫn tới", k.get("ok") and len(NHAN) == n + 1, k)
    check("AC-387", "phản hồi không có mật khẩu Keycloak", "mk-cau-387" not in json.dumps([k1, k2, k3, k]), k1)
    n = len(NHAN)

    # Ghi: /api/gui — SIT cần mã (AC-307 ca biên), PREPROD gõ env không mã
    k = post("/api/gui", {"env": "SIT", "req": by["Create"]})
    check("AC-307", "ghi ở SIT không mã: cầu từ chối can_ma, không gửi", k.get("can_ma") and len(NHAN) == n, k)
    k = post("/api/gui", {"env": "SIT", "req": by["Create"], "ma_xn": "sai-roi"})
    check("AC-307", "ghi ở SIT sai mã: từ chối, không gửi", k.get("can_ma") and len(NHAN) == n, k)
    k = post("/api/gui", {"env": "SIT", "req": by["Create"], "ma_xn": MA, "xac_nhan": "SIT"})
    check("AC-307", "ghi ở SIT đúng mã: gửi, vào Nhật ký thao tác", k.get("ok") and k["ma_http"] == 201 and NHAN[-1][:2] == ("POST", "/items")
          and "api-call" in (T / "tt.jsonl").read_text(encoding="utf-8"), k)
    codes.forget_code("test")
    n = len(NHAN)
    k = post("/api/gui", {"env": "UAT", "req": by["Approve"], "xac_nhan": "UAT"})
    check("FR-171", "ghi ở UAT: gõ env không thay được mã (Q-M2: env thấp nhập mã)", k.get("can_ma") and len(NHAN) == n, k)
    k = post("/api/gui", {"env": "PREPROD", "req": by["Create"]})
    check("FR-171", "ghi ở PREPROD không gõ env: can_go_env, không gửi", k.get("can_go_env") == "PREPROD" and len(NHAN) == n, k)
    k = post("/api/gui", {"env": "PREPROD", "req": by["Create"], "xac_nhan": "PREPROD"})
    check("FR-171", "ghi ở PREPROD gõ đúng tên env: gửi, không đòi mã", k.get("ok") and len(NHAN) == n + 1, k)

    # AC-388 (FR-239, AC-366 low+prod): ghi ở PROD gõ «PROD» kèm mã; mã cầu đang nhớ (hay Touch ID vừa qua) thay việc gõ mã; PREPROD vẫn không đòi mã
    codes.forget_code("test")
    n = len(NHAN)
    k = post("/api/gui", {"env": "PROD", "req": by["Create"], "xac_nhan": "PROD"})
    check("AC-388", "ghi ở PROD gõ PROD mà không mã, cầu không nhớ mã: can_ma, không gửi", k.get("can_ma") and len(NHAN) == n, k)
    k = post("/api/gui", {"env": "PROD", "req": by["Create"], "ma_xn": MA})
    check("AC-388", "ghi ở PROD có mã mà không gõ PROD: can_go_env, không gửi", k.get("can_go_env") == "PROD" and len(NHAN) == n, k)
    k = post("/api/gui", {"env": "PROD", "req": by["Create"], "xac_nhan": "PROD", "ma_xn": MA})
    check("AC-388", "ghi ở PROD gõ PROD kèm mã đúng: gửi", k.get("ok") and len(NHAN) == n + 1 and NHAN[-1][:2] == ("POST", "/items"), k)
    k = post("/api/gui", {"env": "PROD", "req": by["Create"], "xac_nhan": "PROD"})
    check("AC-388", "cầu đang nhớ mã (vừa gõ đúng, hay Touch ID): ghi ở PROD chỉ gõ PROD, mã rỗng vẫn gửi", k.get("ok") and len(NHAN) == n + 2, k)
    codes.forget_code("test")
    k = post("/api/gui", {"env": "PREPROD", "req": by["Create"], "xac_nhan": "PREPROD"})
    check("AC-388", "PREPROD gõ tên env, không mã, cầu không nhớ mã: vẫn gửi (không bị đòi mã)", k.get("ok") and len(NHAN) == n + 3, k)

    # AC-388: luồng 5 bước ở PROD (4 bước + 1 bước Jig tự thêm), hộp liệt kê đủ, xác nhận một lần, danh sách đổi thì không chạy
    flow_reqs = [{"ten": "Sign in", "pp": "POST", "duong": "/login", "than": "{}", "bo": "Flow", "lay": [{"bien": "tok", "tu": "json", "duong": "path"}]},
                 {"ten": "List", "pp": "GET", "duong": "/list?t={{tok}}", "bo": "Flow"},
                 {"ten": "Add", "pp": "POST", "duong": "/add?t={{tok}}", "than": "{}", "bo": "Flow"},
                 {"ten": "Edit", "pp": "PUT", "duong": "/edit?t={{tok}}", "than": "{}", "bo": "Flow"},
                 {"ten": "Drop", "pp": "DELETE", "duong": "/drop?t={{tok}}", "bo": "Flow"},
                 {"ten": "Ping", "pp": "GET", "duong": "/ping", "bo": "Flow"}]
    for r in flow_reqs:
        k = post("/api/req/luu", {"req": r})
    fb = {r["ten"]: r for r in k["req"]}
    fids = [fb[t]["id"] for t in ("List", "Add", "Edit", "Drop")]
    n = len(NHAN)
    look = post("/api/luong/doc", {"env": "PROD", "ids": fids})
    check("AC-388", "luồng 5 bước ở PROD qua /api/luong/doc: can_xn, buoc_ke đủ 5 (có bước Jig thêm), ke_ma; không gửi gì",
          look.get("can_xn") and len(look.get("buoc_ke") or []) == 5 and look["buoc_ke"][0]["ten"] == "Sign in" and look["buoc_ke"][0]["them"]
          and look.get("ke_ma") and len(NHAN) == n, look)
    check("AC-388", "buoc_ke chỉ có mẫu, không có giá trị đã thay", all("{{tok}}" in b["mau"] for b in look["buoc_ke"][1:]), look.get("buoc_ke"))
    post("/api/req/luu", {"req": {**fb["Edit"], "duong": "/edit2?t={{tok}}"}})
    k = post("/api/luong", {"env": "PROD", "ids": fids, "xac_nhan": "PROD", "ma_xn": MA, "ke_ma": look["ke_ma"]})
    check("AC-388", "danh sách bước đổi sau lúc xem: /api/luong với ke_ma cũ từ chối, trả buoc_ke mới, không gửi gì",
          not k.get("ok") and "changed" in k.get("loi", "") and k.get("ke_ma") and k["ke_ma"] != look["ke_ma"] and len(NHAN) == n, k)
    k = post("/api/luong", {"env": "PROD", "ids": fids, "xac_nhan": "PROD", "ma_xn": MA})
    check("AC-388", "/api/luong ở PROD không gửi ke_ma: từ chối, không gửi gì", not k.get("ok") and len(NHAN) == n, k)
    asked, real_nc = [], goi_api.need_confirm
    goi_api.need_confirm = lambda *a, **kw: asked.append(a) or real_nc(*a, **kw)
    try:
        k = post("/api/luong", {"env": "PROD", "ids": fids, "xac_nhan": "PROD", "ma_xn": MA, "ke_ma": k.get("ke_ma") or look["ke_ma"]})
    finally:
        goi_api.need_confirm = real_nc
    check("AC-388", "đúng ke_ma, gõ PROD kèm mã: chạy đủ 5 bước, chỉ hỏi xác nhận một lần cho cả luồng",
          k.get("ok") and [b["ten"] for b in k["buoc"]] == ["Sign in", "List", "Add", "Edit", "Drop"] and len(NHAN) == n + 5 and len(asked) == 1, (k, asked))
    codes.forget_code("test")
    n = len(NHAN)
    k = post("/api/luong/doc", {"env": "PROD", "ids": [fb["Ping"]["id"]]})
    check("AC-388", "luồng toàn GET ở PROD qua /api/luong/doc: vẫn can_xn (ghi 0), có buoc_ke, không gửi gì",
          k.get("can_xn") and k.get("ghi") == 0 and len(k.get("buoc_ke") or []) == 1 and len(NHAN) == n, k)
    k = post("/api/luong/doc", {"env": "UAT", "ids": [fb["Ping"]["id"]]})
    check("AC-388", "luồng toàn GET ở UAT vẫn chạy không hỏi (env khác giữ như cũ)", k.get("ok") and len(NHAN) == n + 1, k)

    # AC-388 (phần API của AC-389): Activity của request ghi ở PROD kèm danh tính Keycloak của chính lần gửi
    def acts():
        return [json.loads(x) for x in (T / "tt.jsonl").read_text(encoding="utf-8").splitlines() if x.strip()]
    plain = [x for x in acts() if x.get("env") == "PROD" and x.get("doi_tuong") == "POST /items"]
    check("AC-388", "request ghi không đăng nhập ở PROD: dòng Activity không có nguon, danh tính", plain and all("nguon" not in x and "danh_tinh" not in x for x in plain), plain)
    kc_set = {"goc": {"SIT": GOC, "UAT": GOC, "PREPROD": GOC, "PROD": GOC}, "bien": {"SIT": {"user": "an"}, "PROD": {"kc_pass": "mk-cau-387"}},
              "kc": {"server": GOC, "client": "jig", "user": "an", "pass": "{{kc_pass}}", "realm": {"PROD": "prod-realm"}}}
    KC_OK[0] = True
    post("/api/cai", kc_set)  # lưu Settings bỏ kết quả kiểm tu_choi của AC-387
    cam = post("/api/req/luu", {"req": {"ten": "Ban", "pp": "POST", "duong": "/cam", "than": "{}", "xac_thuc": "kc", "bo": "Shop"}})["vua_luu"]
    n = len(NHAN)
    k = post("/api/gui", {"env": "PROD", "req": cam, "xac_nhan": "PROD", "ma_xn": MA})
    last = acts()[-1]
    check("AC-388", "request Keycloak ghi ở PROD, endpoint trả 403: Activity tu_choi, nguon keycloak, danh tính alice; trang không nhận danh tính",
          k.get("ok") and k["ma_http"] == 403 and len(NHAN) == n + 1 and last["ket_qua"] == "tu_choi" and last.get("nguon") == "keycloak" and last.get("danh_tinh") == "alice"
          and "danh_tinh" not in k and "kc_dung" not in k, (k, last))
    KC_OK[0] = False
    post("/api/cai", kc_set)
    g = len(GRANT)
    k = post("/api/gui", {"env": "PROD", "req": cam, "xac_nhan": "PROD", "ma_xn": MA})
    last = acts()[-1]
    check("AC-388", "Keycloak từ chối đăng nhập cho request ghi ở PROD: một dòng Activity tu_choi, nguon keycloak; không gì tới endpoint",
          not k.get("ok") and len(GRANT) == g + 1 and len(NHAN) == n + 1 and last["ket_qua"] == "tu_choi" and last.get("nguon") == "keycloak"
          and last.get("doi_tuong") == "POST /cam" and "Keycloak refused" in json.dumps(last), (k, last))
    check("AC-388", "Activity không có mật khẩu Keycloak, token", "mk-cau-387" not in (T / "tt.jsonl").read_text(encoding="utf-8") and "eyJ" not in (T / "tt.jsonl").read_text(encoding="utf-8"))
    codes.forget_code("test")

    # Luồng
    ids = [by["Health"]["id"], by["Who am I"]["id"]]
    k = post("/api/luong/doc", {"env": "UAT", "ids": ids})
    check("M-P4", "luồng chỉ đọc ở UAT qua /api/luong/doc: chạy, không mã", k.get("ok") and k["dat"] and len(k["buoc"]) == 2, k)
    n = len(NHAN)
    k = post("/api/luong/doc", {"env": "UAT", "ids": [by["Health"]["id"], by["Create"]["id"], by["Approve"]["id"]]})
    check("M-P4", "luồng có request ghi qua /api/luong/doc: can_xn, ghi = 2, không gửi gì", k.get("can_xn") and k.get("ghi") == 2 and "2 write requests" in k["loi"] and len(NHAN) == n, k)
    k = post("/api/luong", {"env": "UAT", "ids": [by["Health"]["id"], by["Create"]["id"]], "ma_xn": MA})
    check("M-P4", "luồng có ghi qua /api/luong với mã: chạy cả request ghi (1.22, M-P4), một lần xác nhận", k.get("ok") and [b["ten"] for b in k["buoc"]] == ["Health", "Create"], k)
    k = post("/api/luong", {"env": "PREPROD", "ids": [by["Create"]["id"]]})
    check("M-P4", "luồng ghi ở PREPROD không gõ env: từ chối", k.get("can_go_env") == "PREPROD" or "Type PREPROD" in k.get("loi", ""), k)

    # Biến: env chữ hoa của trang; không giá trị bí mật
    v = get("/api/bien?env=sit")
    check("M-P3", "/api/bien?env=sit khớp env SIT: chỉ tên biến", v.get("ten") == ["user"], v)
    k = goi_api.need_confirm("PROD", "prod", lambda: "Wrong code.")
    check("AC-388", "need_confirm: PROD gõ đúng (so chữ hoa) mà sai mã thì can_ma", k and k.get("can_ma") and not k.get("can_go_env"), k)
    k = goi_api.need_confirm("PROD", "prod", lambda: None)
    k2 = goi_api.need_confirm("PROD", "", lambda: None)
    k3 = goi_api.need_confirm("PREPROD", "preprod", lambda: "Wrong code.")
    check("AC-388", "need_confirm: PROD gõ đúng kèm mã đúng (hay mã nhớ) thì qua; thiếu tên env thì can_go_env; PREPROD không đòi mã",
          k is None and k2 and k2.get("can_go_env") == "PROD" and k3 is None, (k, k2, k3))
    k = goi_api.need_confirm("UAT", "UAT", lambda: "Type the confirmation code.")
    check("FR-171", "need_confirm: UAT cần mã dù đã gõ env", k and k.get("can_ma"), k)
    k = goi_api.need_confirm("SIT", "SIT", None)
    check("FR-171", "need_confirm: env thấp mà nơi gọi không đưa chốt mã thì từ chối (đóng khi thiếu chốt)", k and k.get("can_ma"), k)
    import du_an  # noqa: E402
    from cau import config  # noqa: E402
    n = len(NHAN)
    k = goi_api.send(du_an.code(), "SIT", by["Create"], list(config.ENV_ORDER), lambda e: {})
    check("FR-171", "goi_api.send ghi ở SIT không có chốt mã: không gửi gì", k.get("can_ma") and len(NHAN) == n, k)
    check("FR-214", "api.view thêm cờ cả khi nhập, xoá (mọi câu trả lời có req)", api.view({"req": [{"pp": "GET", "than": ""}]})["req"][0]["ghi"] is False)
    # AC-415/AC-600: Project cũ còn du-an.json "prod": true (viết trước AC-418): sau AC-422 ENV_ORDER KHÔNG có PROD, còn /api/trang vẫn có PROD đúng một lần, ở cuối (api.envs() = envs_man(True)).
    # AC-429: dựng bằng cách ghi thẳng du-an.json của thư mục thử (set_prod đã gỡ), rồi nạp lại Project đang dùng.
    d = du_an.read()
    du_an.write({**d, "prod": True})
    du_an.touch(du_an.code())
    du_an.apply(du_an.find(du_an.code()))
    t = get("/api/trang")
    check("AC-600", "Project cũ có prod:true: ENV_ORDER không có PROD, /api/trang có PROD đúng một lần, ở cuối", "PROD" not in list(du_an.ENV_ORDER) and t["envs"].count("PROD") == 1 and t["envs"][-1] == "PROD", t.get("envs"))
finally:
    srv.shutdown()
    shutil.rmtree(T, ignore_errors=True)
print("api_cau: " + ("XANH" if not sai else f"{sai} HỎNG"))
sys.exit(1 if sai else 0)
