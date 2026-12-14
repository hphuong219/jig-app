#!/usr/bin/env python3
"""API (AC-101, AC-102) và bộ CFM có sẵn (AC-103): server giả ở 127.0.0.1, không chạm dịch vụ thật. python3 tests/cong_cu_moi.py [AC-101|AC-102|AC-103]"""
import json
import os
import re
import stat
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from nguon_cau import bridge_source, ssh_files  # mã cầu: vỏ devops_cau.py + gói cau/ + cau/trang/ (ADR-2)

T = Path(tempfile.mkdtemp(prefix="jig-ccm-"))
os.environ["CAU_API_TEP"] = str(T / "api.json")
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from man.api.cau import goi_api as A  # noqa: E402

only = [a for a in sys.argv[1:] if a.startswith("AC-")]
broken_set = []
RECEIVED: list[dict] = []
TOKEN_COUNT = [0]


def check(code: str, name: str, correct: bool) -> None:
    print(("ok   " if correct else "HONG ") + code + " " + name)
    if not correct:
        broken_set.append(code)


class Fake(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def reply(self, code, d, kind_of="application/json"):
        b = d if isinstance(d, bytes) else json.dumps(d).encode()
        self.send_response(code)
        self.send_header("Content-Type", kind_of)
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def write(self):
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0)).decode() if self.command != "GET" else ""
        RECEIVED.append({"pp": self.command, "duong": self.path, "dau": {k.lower(): v for k, v in self.headers.items()}, "than": body})
        return body

    def shop(self, body):
        p, auth = self.path, self.headers.get("Authorization") or ""
        if p == "/shop/auth/login":
            d = json.loads(body or "{}")
            if d.get("pass") != "dung" or d.get("user") != "an":
                return self.reply(401, {"error": "bad login"})
            return self.reply(200, {"data": {"token": "tk-1", "user": {"id": "u-7"}}})
        if p.startswith("/shop/search") or p.startswith("/shop/upload"):
            return self.reply(200, {"ok": True})
        if auth != "Bearer tk-1" and self.command != "DELETE":
            return self.reply(401, {"error": "no token"})
        if p == "/shop/items" and self.command == "POST":
            d = json.loads(body or "{}")
            b = json.dumps({"id": "it-9", "owner": d.get("owner"), "name": d.get("name")}).encode()
            self.send_response(201)
            self.send_header("Content-Type", "application/json")
            self.send_header("X-Request-Id", "rq-1")
            self.send_header("Content-Length", str(len(b)))
            self.end_headers()
            return self.wfile.write(b)
        if p == "/shop/items/it-9?full=1":
            return self.reply(200, {"data": {"name": "pencil-1"}})
        if p == "/shop/items/it-9" and self.command == "DELETE":
            return self.reply(204, b"")
        return self.reply(404, {"error": "no route"})

    def do_GET(self):
        body = self.write()
        p = self.path
        if p.startswith("/shop/"):
            return self.shop(body)
        if p == "/401":
            return self.reply(401, {"error": "unauthorized"})
        if p == "/nhi-phan":
            return self.reply(200, b"\xff\xfe\x00\x01", "application/octet-stream")
        return self.reply(200, {"duong": p, "ok": True})

    def cfm(self, body):
        """BFF giả của CFM: đăng nhập portal (REST, kiểm Origin), GraphQL portal và sàn trả đúng khuôn các query của luồng."""
        p, auth = self.path, self.headers.get("Authorization") or ""
        if p == "/cfm/bff-portal/auth/dang-nhap":
            d = json.loads(body or "{}")
            if self.headers.get("Origin") != "https://ops.test":
                return self.reply(403, {"ma": "NGUON_KHONG_HOP_LE"})
            if d.get("ten_dang_nhap") != "ops1" or d.get("mat_khau") != "dung":
                return self.reply(401, {"ma": "SAI_THONG_TIN"})
            return self.reply(200, {"access_token": "ops-tk", "expires_in": 300})
        d = json.loads(body or "{}")
        q, v = d.get("query") or "", d.get("variables") or {}
        if p == "/cfm/bff-marketplace/graphql":
            if "dangNhap(" in q:
                ok = v.get("email") == "mua@x.vn" and v.get("password") == "dung"
                return self.reply(200, {"data": {"dangNhap": {"accessToken": "mkt-tk", "expiresIn": 300}}} if ok else {"errors": [{"message": "Email hoặc mật khẩu không đúng"}], "data": None})
            if auth != "Bearer mkt-tk":
                return self.reply(200, {"errors": [{"message": "CHUA_DANG_NHAP"}], "data": None})
            if "donHangCuaToi" in q:
                return self.reply(200, {"data": {"donHangCuaToi": {"total": 1, "items": [{"code": "DH-77"}]}}})
            if "chiTietDonCuaToi" in q:
                return self.reply(200, {"data": {"chiTietDonCuaToi": {"code": v.get("maDon")}}} if v.get("maDon") == "DH-77" else {"errors": [{"message": "khong thay"}], "data": None})
        if p == "/cfm/bff-portal/graphql":
            if auth != "Bearer ops-tk":
                return self.reply(401, {"errors": [{"message": "UNAUTHENTICATED"}]})
            if "storeApprovalQueue" in q:
                return self.reply(200, {"data": {"storeApprovalQueue": {"total": 1, "items": [{"storePageId": "41"}]}}})
            if "storeDetail" in q:
                return self.reply(200, {"data": {"storeDetail": {"page": {"id": v.get("id")}}}} if v.get("id") == "41" else {"errors": [{"message": "bad id"}], "data": None})
        return self.reply(404, {"loi": "khong co"})

    def do_POST(self):
        body = self.write()
        if self.path.startswith("/shop/"):
            return self.shop(body)
        if self.path.startswith("/cfm/"):
            return self.cfm(body)
        if self.path.endswith("/protocol/openid-connect/token"):
            TOKEN_COUNT[0] += 1
            if "password=dung" not in body:
                return self.reply(401, {"error": "invalid_grant"})
            return self.reply(200, {"access_token": f"tok{TOKEN_COUNT[0]}", "expires_in": 300})
        return self.reply(201, {"tao": True})

    do_PUT = do_PATCH = do_DELETE = do_POST


srv = ThreadingHTTPServer(("127.0.0.1", 0), Fake)
srv.handle_error = lambda *a: None  # ca quá giờ đóng kết nối giữa chừng: không in traceback
G = f"http://127.0.0.1:{srv.server_address[1]}"
threading.Thread(target=srv.serve_forever, daemon=True).start()
ENV = ["SIT", "UAT"]

# FR-171 (AC-307): request ghi ở env thấp, kể cả SIT, cần mã; goi_api đóng khi thiếu chốt mã. Luồng ở SIT dưới đây giả mã đúng như cầu đã kiểm (server.py).
CODE_OK = lambda: None  # noqa: E731

if not only or "AC-101" in only:
    k = A.save_settings("p1", {"goc": {"SIT": G, "UAT": G + "/"}, "bien": {"SIT": {"MA": "42", "TEN": "an"}}, "kc": {"server": G, "client": "web", "user": "{{TEN}}", "pass": "{{identity.MAT_KHAU}}", "realm": {"SIT": "sit.cfm-admin"}}}, ENV)
    check("AC-101", "lưu địa chỉ gốc, biến và Keycloak; trang không nhận lại mật khẩu", k.get("ok") and k["goc"] == {"SIT": G, "UAT": G} and "pass" not in k["kc"] and k["kc"]["co_pass"] and stat.S_IMODE(A.FILE.stat().st_mode) == 0o600)
    k2 = A.save_settings("p1", {"goc": {"SIT": G, "UAT": G}, "bien": {"SIT": {"MA": "42", "TEN": "an"}}, "kc": {"server": G, "client": "web", "user": "{{TEN}}", "realm": {"SIT": "sit.cfm-admin"}}}, ENV)
    check("AC-101", "không gửi lại mật khẩu thì giữ mật khẩu cũ", k2["kc"]["co_pass"] and A.config("p1")["kc"]["pass"] == "{{identity.MAT_KHAU}}")
    wrong = [A.save_settings("p1", {"goc": {"SIT": G + "/?a=1"}}, ENV), A.save_settings("p1", {"goc": {"PROD": G}}, ENV), A.save_settings("p1", {"bien": {"SIT": {"a-b": "1"}}}, ENV), A.save_settings("p1", {"goc": {"SIT": "file:///etc"}}, ENV)]
    check("AC-101", "từ chối địa chỉ có query, env lạ, tên biến lạ, URL không phải http(s)", all("loi" in x for x in wrong))
    check("AC-101", "từ chối đường không bắt đầu bằng /, có dấu cách, header Host hay xuống dòng",
         all(A.clean_request(x)[1] for x in ({"ten": "a", "duong": "http://evil/x"}, {"ten": "a", "duong": "/a b"}, {"ten": "a", "duong": "/a", "dau": [["Host", "evil"]]}, {"ten": "a", "duong": "/a", "dau": [["X", "a\r\nY: b"]]}, {"ten": "", "duong": "/a"}, {"ten": "a", "duong": "/a", "pp": "TRACE"})))
    r = A.save_request("p1", {"ten": "Lấy user", "pp": "GET", "duong": "/users/{{MA}}", "dau": [["X-Ma", "{{identity.API_KEY}}"]]})
    r2 = A.save_request("p1", {"id": r["vua_luu"]["id"], "ten": "Lấy user 2", "pp": "GET", "duong": "/users/{{MA}}"})
    check("AC-101", "lưu và sửa request, giữ vị trí", r.get("ok") and r2.get("ok") and [q["ten"] for q in A.config("p1")["req"]] == ["Lấy user 2"])
    call_sec = []

    def sec(env):
        call_sec.append(env)
        return {"identity": {"API_KEY": "khoa-bi-mat-123", "MAT_KHAU": "dung"}}
    RECEIVED.clear()
    k = A.send("p1", "SIT", {"ten": "a", "pp": "GET", "duong": "/users/{{MA}}?q={{TEN}}"}, ENV, sec)
    check("AC-101", "GET thay biến của env, không đọc tệp secret khi không cần", k.get("ok") and k["ma_http"] == 200 and RECEIVED[-1]["duong"] == "/users/42?q=an" and call_sec == [] and k["mau"] == "GET /users/{{MA}}?q={{TEN}}")
    k = A.send("p1", "SIT", {"ten": "a", "pp": "GET", "duong": "/h", "dau": [["X-Ma", "{{identity.API_KEY}}"]]}, ENV, sec)
    check("AC-101", "biến {{dịch vụ.TRƯỜNG}} lấy từ tệp secret, giá trị không quay về trang", RECEIVED[-1]["dau"].get("x-ma") == "khoa-bi-mat-123" and "khoa-bi-mat-123" not in json.dumps(k) and call_sec == ["SIT"])
    n = len(RECEIVED)
    k = A.send("p1", "SIT", {"ten": "a", "pp": "GET", "duong": "/h/{{KHONG_CO}}/{{identity.THIEU}}"}, ENV, sec)
    check("AC-101", "thiếu biến thì báo đủ tên và không gửi", "{{KHONG_CO}}" in k.get("loi", "") and "{{identity.THIEU}}" in k["loi"] and len(RECEIVED) == n)
    # FR-171 (Q-M2, PRD Jig Midnight): env không phải PREPROD, PROD cần mã; PREPROD gõ tên env, không mã; PROD gõ tên env kèm mã (AC-388, FR-239).
    # correct_code() là chốt thứ hai (ở cầu: codes.check_code, server.py đã kiểm trước); None khi đúng.
    no_code = lambda: "Type the confirmation code."  # noqa: E731
    k = A.send("p1", "UAT", {"ten": "a", "pp": "POST", "duong": "/tao", "than": "{\"a\":1}"}, ENV, sec, correct_code=no_code)
    k2 = A.send("p1", "UAT", {"ten": "a", "pp": "POST", "duong": "/tao", "than": "{\"a\":1}"}, ENV, sec, confirm="UAT", correct_code=no_code)
    check("AC-101", "POST ở UAT thiếu mã thì không gửi, gõ tên env không thay được mã (FR-171)", k.get("can_ma") and k2.get("can_ma") and len(RECEIVED) == n)
    k = A.send("p1", "UAT", {"ten": "a", "pp": "POST", "duong": "/tao", "than": "{\"a\":1}"}, ENV, sec, correct_code=lambda: None)
    check("AC-101", "đúng mã thì gửi, thân JSON tự có Content-Type", k.get("ok") and k["ma_http"] == 201 and k["ghi"] and RECEIVED[-1]["dau"].get("content-type") == "application/json" and RECEIVED[-1]["than"] == '{"a":1}')
    n = len(RECEIVED)
    k = A.send("p1", "SIT", {"ten": "a", "pp": "DELETE", "duong": "/x"}, ENV, sec, correct_code=no_code)
    k2 = A.send("p1", "SIT", {"ten": "a", "pp": "DELETE", "duong": "/x"}, ENV, sec, correct_code=lambda: None)
    check("AC-101", "SIT cũng cần mã cho request ghi (AC-307), đúng mã thì gửi", k.get("can_ma") and k2.get("ok") and len(RECEIVED) == n + 1 and RECEIVED[-1]["pp"] == "DELETE")
    A.save_settings("p2", {"goc": {"SIT": G, "PROD": G}}, ["SIT", "PROD"])
    n = len(RECEIVED)
    # AC-388 (FR-239, AC-366 low+prod): PROD gõ tên env (so chữ hoa) KÈM mã; correct_code() None (mã đúng, cầu đang nhớ, Touch ID vừa qua) thay việc gõ mã
    k = A.send("p2", "PROD", {"ten": "a", "pp": "PUT", "duong": "/x"}, ["SIT", "PROD"], sec, correct_code=lambda: None)
    k2 = A.send("p2", "PROD", {"ten": "a", "pp": "PUT", "duong": "/x"}, ["SIT", "PROD"], sec, confirm="prod", correct_code=lambda: "Type the confirmation code.")
    k3 = A.send("p2", "PROD", {"ten": "a", "pp": "PUT", "duong": "/x"}, ["SIT", "PROD"], sec, confirm="prod")
    check("AC-388", "env PROD: thiếu tên env thì can_go_env; gõ đúng mà thiếu mã (hay nơi gọi không đưa chốt mã) thì can_ma; không gửi gì",
          k.get("can_go_env") == "PROD" and k2.get("can_ma") and k3.get("can_ma") and len(RECEIVED) == n)
    k = A.send("p2", "PROD", {"ten": "a", "pp": "PUT", "duong": "/x"}, ["SIT", "PROD"], sec, confirm="prod", correct_code=lambda: None)
    check("AC-388", "env PROD gõ đúng tên env và có mã: gửi", k.get("ok") and len(RECEIVED) == n + 1)
    k = A.send("p1", "SIT", {"ten": "a", "pp": "GET", "duong": "//evil.example/x"}, ENV, sec)
    check("AC-101", "đường // không đổi được host: request vẫn tới đúng server của env", k.get("ok") and RECEIVED[-1]["duong"].endswith("evil.example/x"))  # http.server gộp // đầu thành /
    TOKEN_COUNT[0] = 0
    k1 = A.send("p1", "SIT", {"ten": "a", "pp": "GET", "duong": "/me", "xac_thuc": "kc"}, ENV, sec)
    auth1 = RECEIVED[-1]["dau"].get("authorization")
    A.send("p1", "SIT", {"ten": "a", "pp": "GET", "duong": "/me", "xac_thuc": "kc"}, ENV, sec)
    check("AC-101", "Keycloak: lấy token bằng password grant đúng realm, giữ token cho lần sau", k1.get("ok") and auth1 == "Bearer tok1" and TOKEN_COUNT[0] == 1
         and any(d["duong"] == "/realms/sit.cfm-admin/protocol/openid-connect/token" and "username=an" in d["than"] for d in RECEIVED))
    A.send("p1", "SIT", {"ten": "a", "pp": "GET", "duong": "/401", "xac_thuc": "kc"}, ENV, sec)
    A.send("p1", "SIT", {"ten": "a", "pp": "GET", "duong": "/me", "xac_thuc": "kc"}, ENV, sec)
    check("AC-101", "401 thì bỏ token cũ, lần sau lấy token mới", TOKEN_COUNT[0] == 2 and RECEIVED[-1]["dau"].get("authorization") == "Bearer tok2")
    k = A.send("p1", "UAT", {"ten": "a", "pp": "GET", "duong": "/me", "xac_thuc": "kc"}, ENV, sec)
    check("AC-101", "env chưa khai realm thì nói rõ, không gửi", "realm for UAT" in k.get("loi", ""))
    k = A.send("p1", "SIT", {"ten": "a", "pp": "GET", "duong": "/nhi-phan"}, ENV, sec)
    check("AC-101", "phản hồi nhị phân không bị đọc thành chữ", k.get("nhi_phan") and k["than"] == "" and k["co"] == 4)
    k = A.send("p3", "SIT", {"ten": "a", "pp": "GET", "duong": "/a"}, ENV, sec)
    check("AC-101", "env chưa có địa chỉ gốc thì nói vào Settings", "base URL for SIT" in k.get("loi", ""))
    root = Path(__file__).resolve().parent.parent
    sys.path.insert(0, str(root))
    shell = (root / "shell.html").read_text(encoding="utf-8")
    bridge = bridge_source() + "".join((root / f).read_text(encoding="utf-8") for f in ssh_files(root))
    check("AC-101", "Khung có Công cụ API, ⌘5; cầu ghi request ghi vào Nhật ký thao tác, trang chỉ nhận tên biến",
         "['#ap-khung', '/api', 'API']" in shell and "['Go to API', 'cmd+5'" in shell and 'log_action("api-call"' in bridge and '"api-call")' in bridge and "def api_vars" in bridge)

if not only or "AC-102" in only:
    SAMPLES = Path(__file__).resolve().parent / "mau"
    k = A.import_postman("p5", (SAMPLES / "postman_luong.json").read_text(encoding="utf-8"), ENV)
    reqs = {q["ten"]: q for q in A.config("p5")["req"]}
    check("AC-102", "nhập collection: đủ request, giữ thư mục và thứ tự, đếm quy tắc chuyển từ script",
         k.get("ok") and k["ten_bo"] == "Shop flow" and k["so"] == 6 and k["thu_muc"] == 2 and k["lay"] == 3 and k["kiem"] == 6
         and [q["ten"] for q in A.config("p5")["req"]] == ["Login", "Create item", "Get item", "Search", "Upload", "Delete item"] and reqs["Login"]["thu_muc"] == "Auth" and reqs["Get item"]["thu_muc"] == "Items")
    check("AC-102", "{{baseUrl}} và địa chỉ đầy đủ thành đường dẫn, :id trỏ sang biến của nó",
         reqs["Login"]["duong"] == "/auth/login" and reqs["Get item"]["duong"] == "/items/{{itemId}}?full=1" and reqs["Search"]["duong"] == "/search"
         and A.config("p5")["bo"]["Shop flow"]["bien_goc"] == "baseUrl" and any("api.shop.example.com" in b for b in k["bao"]))
    check("AC-102", "script thành quy tắc: lưu token và id, kiểm status, field, header, chữ trong thân",
         reqs["Login"]["lay"] == [{"bien": "token", "tu": "json", "duong": "data.token"}, {"bien": "user_id", "tu": "json", "duong": "data.user.id"}]
         and reqs["Login"]["kiem"] == [{"loai": "status", "duong": "", "ss": "bang", "gt": "200"}]
         and reqs["Create item"]["lay"] == [{"bien": "itemId", "tu": "json", "duong": "id"}]
         and reqs["Create item"]["kiem"] == [{"loai": "status", "duong": "", "ss": "bang", "gt": "201"}, {"loai": "json", "duong": "owner", "ss": "bang", "gt": "u-7"}, {"loai": "header", "duong": "X-Request-Id", "ss": "co", "gt": ""}]
         and reqs["Get item"]["kiem"] == [{"loai": "json", "duong": "data", "ss": "co", "gt": ""}, {"loai": "than", "duong": "", "ss": "chua", "gt": "pencil"}])
    check("AC-102", "dòng script không chuyển được và pre-request được giữ làm ghi chú, có báo số dòng",
         "console.log" in reqs["Login"]["ghi_chu"] and "Pre-request script" in reqs["Create item"]["ghi_chu"] and any("not converted" in b for b in k["bao"]))
    check("AC-102", "xác thực bearer của collection kế thừa xuống request, noauth thì không có, basic thì ghi chú",
         ["Authorization", "Bearer {{token}}"] in reqs["Create item"]["dau"] and not any(h[0] == "Authorization" for h in reqs["Login"]["dau"])
         and "basic not imported" in reqs["Delete item"]["ghi_chu"] and not any(h[0] == "Authorization" for h in reqs["Delete item"]["dau"]))
    check("AC-102", "thân urlencoded và form data thành chuỗi form, trường tệp được ghi chú",
         reqs["Search"]["than"] == "q=pen" and ["Content-Type", "application/x-www-form-urlencoded"] in reqs["Search"]["dau"] and reqs["Upload"]["than"] == "note=hi" and "file field" in reqs["Upload"]["ghi_chu"])
    check("AC-102", "biến có dấu chấm hay gạch ngang được đổi tên (dấu chấm ở Jig là secret), biến collection giữ lại",
         "{{user_name}}" in reqs["Login"]["than"] and "{{user_id}}" in reqs["Create item"]["than"] and any("user.name → user_name" in b for b in k["bao"])
         and A.config("p5")["bo"]["Shop flow"]["bien"] == {"itemName": "pencil"})
    e = A.import_postman("p5", (SAMPLES / "postman_env.json").read_text(encoding="utf-8").replace("PORT", G.rsplit(":", 1)[1]), ENV)
    env_asked = A.import_postman("p5", (SAMPLES / "postman_env.json").read_text(encoding="utf-8"), ENV)
    e = A.import_postman("p5", (SAMPLES / "postman_env.json").read_text(encoding="utf-8").replace("PORT", G.rsplit(":", 1)[1]), ENV, "SIT")
    check("AC-102", "nhập environment: hỏi env đích, baseUrl thành địa chỉ gốc, biến tắt bị bỏ, tên lạ được đổi",
         env_asked.get("can_env") and e.get("ok") and A.config("p5")["goc"]["SIT"] == G + "/shop" and A.config("p5")["bien"]["SIT"] == {"user_name": "an", "bad_key_": "1"})
    check("AC-102", "tệp Insomnia hay JSON lạ thì nói rõ", "Insomnia" in A.import_postman("p5", {"_type": "export", "resources": []}, ENV)["loi"] and "loi" in A.import_postman("p5", "khong phai json", ENV))
    current = dict(reqs["Login"])
    current["than"] = current["than"].replace("{{shop_PASSWORD}}", "{{shop.PASSWORD}}")
    A.save_request("p5", current)
    sec5 = lambda env: {"shop": {"PASSWORD": "dung"}}
    ids = [q["id"] for q in A.config("p5")["req"]]
    RECEIVED.clear()
    written = []
    flow = A.run_flow("p5", "SIT", ids, ENV, sec5, after_each=lambda entry, env: written.append(entry.get("mau")) if entry.get("ghi") else None, correct_code=CODE_OK)
    bt = {b["ten"]: b for b in flow["buoc"]}
    check("AC-102", "chạy cả luồng: token và id của request trước được request sau dùng, mọi kiểm đạt",
         flow.get("dat") and len(flow["buoc"]) == 6 and bt["Create item"]["ma_http"] == 201 and bt["Get item"]["ma_http"] == 200
         and all(x["dat"] for x in bt["Create item"]["kiem_kq"]) and bt["Login"]["da_lay"] == [{"bien": "token", "co": True}, {"bien": "user_id", "co": True}])
    check("AC-102", "request gửi đúng giá trị đã lưu: Bearer token, owner, {{$timestamp}} sinh mới",
         any(d["duong"] == "/shop/items" and d["dau"].get("authorization") == "Bearer tk-1" and '"owner": "u-7"' in d["than"] and re.search(r'"pencil-\d{9,}"', d["than"]) for d in RECEIVED))
    check("AC-102", "giá trị đã lưu không quay về trong danh sách biến, chỉ tên và request đặt",
         {x["ten"] for x in flow["bien_chay"]} == {"token", "user_id", "itemId"} and "tk-1" not in json.dumps(flow["bien_chay"]) and {"ten": "token", "tu": "Login"} in flow["bien_chay"])
    check("AC-102", "mỗi request ghi của luồng báo cho cầu để ghi nhật ký", written == ["POST /auth/login", "POST /items", "POST /search", "POST /upload", "DELETE /items/{{itemId}}"])
    k1 = A.send("p5", "SIT", reqs["Get item"], ENV, sec5)
    A.delete_running("p5", "SIT")
    k2 = A.send("p5", "SIT", reqs["Get item"], ENV, sec5)
    check("AC-102", "request đơn dùng được giá trị luồng đã lưu; xoá giá trị thì báo thiếu", k1.get("ma_http") == 200 and "{{itemId}}" in k2.get("loi", ""))
    wrong = dict(current)
    wrong["than"] = wrong["than"].replace("{{shop.PASSWORD}}", "sai")
    A.save_request("p5", wrong)
    RECEIVED.clear()
    flow2 = A.run_flow("p5", "SIT", ids, ENV, sec5, correct_code=CODE_OK)
    check("AC-102", "kiểm không đạt thì dừng luồng, request sau không gửi", not flow2["dat"] and len(flow2["buoc"]) == 1 and not flow2["buoc"][0]["kiem_kq"][0]["dat"]
         and flow2["buoc"][0]["kiem_kq"][0]["thuc"] == "401" and len(RECEIVED) == 1)
    flow3 = A.run_flow("p5", "SIT", ids, ENV, sec5, stop_on_error=False, correct_code=CODE_OK)
    check("AC-102", "bỏ dừng khi sai thì chạy tiếp tới khi thiếu biến", len(flow3["buoc"]) == 2 and "{{token}}" in flow3["buoc"][1]["loi"] or "{{user_id}}" in flow3["buoc"][1]["loi"])
    A.save_settings("p5", {"goc": {"SIT": G + "/shop", "UAT": G + "/shop"}, "bien": {"SIT": {"user_name": "an"}}}, ENV)
    RECEIVED.clear()
    no_code = lambda: "Type the confirmation code."  # noqa: E731  FR-171: UAT là env thấp, luồng có ghi cần mã một lần
    flow4 = A.run_flow("p5", "UAT", ids, ENV, sec5, correct_code=no_code)
    flow5 = A.run_flow("p5", "UAT", [reqs["Get item"]["id"]], ENV, sec5, correct_code=no_code)
    sent_before = len(RECEIVED)
    A.save_request("p5", {"ten": "Ping", "duong": "/ping", "bo": "Shop flow", "thu_muc": "Items"})
    flow6 = A.run_flow("p5", "UAT", [next(q["id"] for q in A.config("p5")["req"] if q["ten"] == "Ping")], ENV, sec5, correct_code=no_code)
    check("AC-102", "luồng có request ghi trên UAT phải có mã một lần (FR-171), thiếu thì không gửi gì; luồng chỉ GET thì không hỏi",
         flow4.get("can_xn") and flow4.get("can_ma") and "write request" in flow4["loi"] and sent_before == 0 and not flow6.get("can_xn") and flow6.get("dat")
         and flow5.get("can_xn") and "2 write requests" in flow5["loi"])
    A.save_settings("p5", {"goc": {"SIT": G + "/shop"}, "bien": {"SIT": {"A": "{{B}}", "B": "{{C}}", "C": "ok"}}}, ENV)
    check("AC-102", "biến trỏ sang biến khác được thay tiếp", A.send("p5", "SIT", {"ten": "a", "duong": "/search/{{A}}"}, ENV, sec5).get("ok") and RECEIVED[-1]["duong"] == "/shop/search/ok")
    root = Path(__file__).resolve().parent.parent
    page = (root / "man/api/trang/api.js").read_text(encoding="utf-8")  # FR-214: trang Midnight là module api.js (api.html chỉ là khuôn)
    bridge = bridge_source() + "".join((root / f).read_text(encoding="utf-8") for f in ssh_files(root))
    check("AC-102", "trang có Import collection, nút Run folder cho từng thư mục, Run flow to here, quy tắc lưu và kiểm; cầu nhận tệp tới 8 MB",
         "Import collection" in page and 'data-tip="Run folder"' in page and "Run flow to here" in page and "Save from response" in page and "/api/luong" in page and '"/api/nhap": lambda: 8 * 1024 * 1024' in bridge)  # FR-215: giới hạn thân khai ở man/api/cau (BODY_MAX)

if not only or "AC-103" in only:
    root = Path(__file__).resolve().parent.parent
    gql = lambda q, method="POST": A.is_read({"pp": method, "than": json.dumps({"query": q, "variables": {"a": "mutation"}})})
    check("AC-103", "query GraphQL gửi bằng POST là đọc; mutation, subscription, tài liệu lẫn mutation, query có {{biến}}, POST không phải GraphQL là ghi",
         A.is_read({"pp": "GET", "than": ""}) and gql("query Me { me { id } }") and gql("{ me { id } }") and gql('query { a(s: "mutation x") { id } } # mutation')
         and gql("fragment F on Me { id } query { me { ...F } }") and not gql("mutation { x }") and not gql("subscription { x }")
         and not gql("query A { a } mutation B { b }") and not gql("query { a(id: \"{{x}}\") }") and not gql("query { a }", "PUT")
         and not A.is_read({"pp": "POST", "than": "q=1"}) and not A.is_read({"pp": "POST", "than": '{"x": 1}'}) and not gql("query { a { b }"))
    get_, check_, missed_ = A.convert_script(["var jsonData = pm.response.json();", "pm.expect(jsonData.errors).to.not.exist;", "pm.expect(jsonData.data.me).to.exist;"])
    res_ok, _ = A.judge({"kiem": check_, "lay": []}, 200, [], '{"data": {"me": {"id": 1}}}', "p6", "SIT")
    res_wrong, _ = A.judge({"kiem": check_, "lay": []}, 200, [], '{"errors": [{"message": "x"}], "data": {"me": null}}', "p6", "SIT")
    check("AC-103", "to.not.exist thành kiểm 'is missing': phản hồi GraphQL có errors thì kiểm không đạt",
         check_ == [{"loai": "json", "duong": "errors", "ss": "vang", "gt": ""}, {"loai": "json", "duong": "data.me", "ss": "co", "gt": ""}] and not missed_
         and [x["dat"] for x in res_ok] == [True, True] and [x["dat"] for x in res_wrong] == [False, True] and res_wrong[0]["mo_ta"] == "errors is missing")
    A.save_settings("p6", {"goc": {"SIT": G}, "bien": {"SIT": {"ops_user": "ops1", "ops_pass": "bi-mat-1", "api_token": "t-1"}}}, ENV)
    t1 = A.page("p6")
    A.save_settings("p6", {"goc": {"SIT": G}, "bien": {"SIT": {"ops_user": "ops1", "ops_pass": A.HIDDEN, "api_token": "t-2", "moi_secret": A.HIDDEN}}}, ENV)
    check("AC-103", "biến tên có pass, secret, token không quay về trang; lưu lại (hidden) giữ giá trị cũ, gõ mới thì thay, (hidden) chưa có giá trị thì bỏ",
         t1["bien"]["SIT"] == {"ops_user": "ops1", "ops_pass": A.HIDDEN, "api_token": A.HIDDEN} and "bi-mat-1" not in json.dumps(t1)
         and A.config("p6")["bien"]["SIT"] == {"ops_user": "ops1", "ops_pass": "bi-mat-1", "api_token": "t-2"})
    m_items = A.sample_list()
    A.save_settings("p7", {"goc": {"UAT": "https://api.uat.da-co.vn"}, "bien": {"SIT": {"ops_origin": "https://ops.test"}}}, ENV)
    k = A.import_sample("p7", "cfm", ENV)
    req_item = A.config("p7")["req"]
    by_key = {(q["thu_muc"], q["ten"]): q for q in req_item}
    check("AC-103", "bộ CFM có sẵn: 55 request trong các thư mục Portal và Marketplace, mọi query là đọc, chỉ hai lượt đăng nhập là ghi",
         any(m["ma"] == "cfm" and m["so"] == 55 for m in m_items) and k.get("ok") and k["ten_bo"] == "CFM" and k["so"] == 55
         and sorted((q["thu_muc"], q["ten"]) for q in req_item if not A.is_read(q)) == [("Marketplace/Session", "Sign in"), ("Portal/Session", "Sign in")]
         and all(any(x["ss"] == "vang" and x["duong"] == "errors" for x in q["kiem"]) for q in req_item if q["duong"].endswith("/graphql"))
         and by_key[("Portal/Stores", "Store detail")]["dau"] == [["Content-Type", "application/json"], ["Authorization", "Bearer {{ops_token}}"]]
         and not any(h[0] == "Authorization" for h in by_key[("Marketplace/Stores", "Published stores")]["dau"]))
    check("AC-103", "nhập bộ có sẵn chỉ điền env còn trống: địa chỉ SIT, không đè UAT và ops_origin đã có, nhắc điền tài khoản",
         A.config("p7")["goc"] == {"SIT": "https://api.sit.classforme.vn", "UAT": "https://api.uat.da-co.vn"} and A.config("p7")["bien"]["SIT"] == {"ops_origin": "https://ops.test"}
         and any("ops_user, ops_pass, mkt_email, mkt_pass" in b for b in k["bao"]) and not any("Requests used" in b for b in k["bao"]))
    A.save_settings("p7", {"goc": {"SIT": G + "/cfm", "UAT": G + "/cfm"}, "bien": {"SIT": {"ops_origin": "https://ops.test", "ops_user": "ops1", "ops_pass": "dung", "mkt_email": "mua@x.vn", "mkt_pass": "dung"},
                                                                         "UAT": {"ops_origin": "https://ops.test", "ops_user": "ops1", "ops_pass": "dung"}}}, ENV)
    RECEIVED.clear()
    detail = by_key[("Portal/Stores", "Store detail")]
    flow = A.run_flow("p7", "SIT", [detail["id"]], ENV, lambda e: {}, correct_code=CODE_OK)
    step_name = [b["ten"] for b in flow.get("buoc") or []]
    check("AC-103", "Run flow cho một request: Jig tự chạy Sign in (lấy token) và request liệt kê (lấy id) trước, theo đúng thứ tự, mọi kiểm đạt",
         flow.get("dat") and step_name == ["Sign in", "Store approval queue", "Store detail"] and flow["ids"][-1] == detail["id"]
         and flow["them"] == {by_key[("Portal/Session", "Sign in")]["id"]: ["ops_token"], by_key[("Portal/Stores", "Store approval queue")]["id"]: ["ops_store_page_id"]}
         and [d["duong"] for d in RECEIVED] == ["/cfm/bff-portal/auth/dang-nhap", "/cfm/bff-portal/graphql", "/cfm/bff-portal/graphql"]
         and RECEIVED[0]["dau"].get("origin") == "https://ops.test" and RECEIVED[2]["dau"].get("authorization") == "Bearer ops-tk" and '"41"' in RECEIVED[2]["than"])
    flow_b = A.run_flow("p7", "SIT", [by_key[("Portal/Session", "Sign in")]["id"], by_key[("Portal/Stores", "Store approval queue")]["id"], detail["id"]], ENV, lambda e: {}, correct_code=CODE_OK)
    check("AC-103", "luồng đã có sẵn bước lưu biến thì không thêm lần nữa", flow_b.get("dat") and len(flow_b["buoc"]) == 3 and flow_b["them"] == {})
    RECEIVED.clear()
    flow_m = A.run_flow("p7", "SIT", [by_key[("Marketplace/My account", "My order detail")]["id"]], ENV, lambda e: {}, correct_code=CODE_OK)
    check("AC-103", "luồng sàn: đăng nhập qua mutation dangNhap, token và mã đơn đi tiếp; request công khai không kéo đăng nhập theo",
         flow_m.get("dat") and [b["ten"] for b in flow_m["buoc"]] == ["Sign in", "My orders", "My order detail"] and '"DH-77"' in RECEIVED[-1]["than"]
         and A.extra(A.config("p7"), [by_key[("Marketplace/Stores", "Published stores")]], "SIT")[1] == {})
    A.save_settings("p7", {"goc": {"SIT": G + "/cfm"}, "bien": {"SIT": {"ops_origin": "https://ops.test", "ops_user": "ops1", "ops_pass": "sai"}}}, ENV)
    flow_s = A.run_flow("p7", "SIT", [detail["id"]], ENV, lambda e: {}, correct_code=CODE_OK)
    check("AC-103", "sai mật khẩu thì luồng dừng ở Sign in, không gửi query nào", not flow_s["dat"] and len(flow_s["buoc"]) == 1 and flow_s["buoc"][0]["ma_http"] == 401)
    RECEIVED.clear()
    flow_u = A.run_flow("p7", "UAT", [detail["id"]], ENV, lambda e: {}, correct_code=lambda: "Type the confirmation code.")
    check("AC-103", "trên UAT luồng đọc vẫn hỏi mã một lần vì Sign in là POST thường (FR-171); thiếu mã thì không gửi gì",
         flow_u.get("can_xn") and "1 write request" in flow_u["loi"] and not RECEIVED)
    import subprocess  # noqa: E402
    tmp = T / "tao"
    tmp.mkdir()
    (tmp / "tao_cfm.py").write_text((root / "bo-mau" / "tao_cfm.py").read_text(encoding="utf-8"), encoding="utf-8")
    subprocess.run([sys.executable, str(tmp / "tao_cfm.py")], check=True, capture_output=True)
    check("AC-103", "tệp collection trùng với bản sinh lại từ tao_cfm.py, không có tài khoản hay mật khẩu",
         (tmp / "cfm.postman_collection.json").read_text(encoding="utf-8") == (root / "bo-mau" / "cfm.postman_collection.json").read_text(encoding="utf-8")
         and not re.search(r"@classforme|mat_khau\":\s*\"[^{]", (root / "bo-mau" / "cfm.postman_collection.json").read_text(encoding="utf-8")))
    page = (root / "man/api/trang/api.js").read_text(encoding="utf-8")
    bridge = bridge_source() + "".join((root / f).read_text(encoding="utf-8") for f in ssh_files(root))
    check("AC-103", "trang có bộ có sẵn trong Import, kiểm 'is missing', bước Jig tự thêm; cầu có /api/mau và /api/nhap-mau; app đóng gói bo-mau",
         "/api/mau" in page and "/api/nhap-mau" in page and "'is missing'" in page and "added: sets" in page and "(hidden)" in page
         and '"/api/mau"' in bridge and '"/api/nhap-mau"' in bridge and "bo-mau/*.postman_collection.json" in (root / "build-app.sh").read_text(encoding="utf-8"))

srv.shutdown()
import shutil  # noqa: E402
shutil.rmtree(T, ignore_errors=True)
sys.exit(1 if broken_set else 0)
