#!/usr/bin/env python3
"""api_cau.py — FR-214, AC-307 phần cầu của màn API Midnight, gửi thẳng tới cau.server.Handler với đường thật của man/api/cau (không qua trang).

    python3 man/api/tests/api_cau.py

- /api/trang và mọi câu trả lời có danh sách request mang cờ ghi, gql, env của Project (cây vẽ `W`, `GQL` như prototype).
- Request ĐỌC gửi qua /api/doc không cần mã ở env thấp, không cần gõ env ở PREPROD (prototype: request đọc không có hộp); request GHI ở /api/doc bị từ chối
  với can_xn, không gửi gì. /api/gui (ghi): env thấp cần mã (AC-307: SIT có hộp), PREPROD, PROD gõ tên env không cần mã (FR-171, Q-M2).
- Luồng: /api/luong/doc chạy luồng chỉ đọc; luồng có request ghi (kể cả bước Jig tự thêm) thì can_xn, ghi = số, không gửi gì; /api/luong hỏi một lần (M-P4).
- Env của trang khớp env của Project (ClassForMe có sẵn: SIT, PT, UAT, PREPROD) không phân biệt hoa thường.
- AC-387 (PRD bỏ phiên PROD): đọc ở PROD đi qua, không phiên PROD; Keycloak PROD trả 401 invalid_grant thì request dùng Keycloak ở PROD trả {loi, kc: tu_choi},
  không gửi gì; request không đăng nhập vẫn tới (ca đầy đủ ở api_kc_prod.py).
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


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:500] if not ok else ""))
    sai += not ok


class Gia(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _tra(self):
        n = int(self.headers.get("Content-Length") or 0)
        if "/protocol/openid-connect/token" in self.path:  # AC-387: Keycloak giả luôn từ chối user, mật khẩu
            GRANT.append(self.path)
            self.rfile.read(n)
            b = json.dumps({"error": "invalid_grant", "error_description": "Invalid user credentials"}).encode()
            self.send_response(401)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(b)))
            self.end_headers()
            self.wfile.write(b)
            return
        NHAN.append((self.command, self.path, self.rfile.read(n).decode() if n else ""))
        b = json.dumps({"ok": True, "path": self.path}).encode()
        self.send_response(201 if self.command == "POST" and "graphql" not in self.path else 200)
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
          and k["envs"] == ["SIT", "PT", "UAT", "PREPROD"], k.get("req"))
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
    import du_an  # noqa: E402
    du_an.set_prod("classforme", True)
    post("/api/cai", {"goc": {"SIT": GOC, "UAT": GOC, "PREPROD": GOC, "PROD": GOC}, "bien": {"SIT": {"user": "an"}, "PROD": {"kc_pass": "mk-cau-387"}},
                      "kc": {"server": GOC, "client": "jig", "user": "an", "pass": "{{kc_pass}}", "realm": {"PROD": "prod-realm"}}})
    me = post("/api/req/luu", {"req": {"ten": "Me", "pp": "GET", "duong": "/me", "xac_thuc": "kc", "bo": "Shop", "thu_muc": "Svc"}})["vua_luu"]
    k = post("/api/doc", {"env": "PROD", "req": by["Health"]})
    check("AC-387", "đọc PROD đi qua: GET không đăng nhập ở PROD qua /api/doc gửi ngay, không phiên PROD", k.get("ok") and NHAN[-1][:2] == ("GET", "/health") and not k.get("can_phien_prod"), k)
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
    check("FR-171", "need_confirm: PROD gõ đúng (so chữ hoa) thì qua, không hỏi mã", k is None, k)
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
finally:
    srv.shutdown()
    shutil.rmtree(T, ignore_errors=True)
print("api_cau: " + ("XANH" if not sai else f"{sai} HỎNG"))
sys.exit(1 if sai else 0)
