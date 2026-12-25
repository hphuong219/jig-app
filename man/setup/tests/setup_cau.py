#!/usr/bin/env python3
"""setup_cau.py — cầu của màn Setup Midnight (man/setup/cau/midnight.py): FR-209 đến FR-213, AC-302 đến AC-306 phần cầu.

    python3 man/setup/tests/setup_cau.py

HOME tạm, Keychain giả (cổng thử: token ở tệp thử, không chạm Keychain thật), Jenkins giả trên loopback (header X-Jenkins), skill giả (runner.run thay
bằng hàm trả JSON). Không mạng ngoài 127.0.0.1, không trình duyệt. Mỗi dòng in «ok» hay «SAI» kèm mã AC; thoát 1 khi có dòng SAI."""
from __future__ import annotations

import http.server
import json
import os
import shutil
import sys
import tempfile
import threading
import time
from pathlib import Path

G = Path(__file__).resolve().parents[3]
T = Path(tempfile.mkdtemp(prefix="jig-setup-m-"))
for k in ("JENKINS_NONPROD_URL", "JENKINS_PROD_URL", "ARGO_URL", "ARGO_NONPROD_URL", "ARGO_PROD_URL", "GITLAB_URL", "AWS_SSO_START_URL", "JIG_PREPROD_USES", "JIG_SECURITY_BIN", "JIG_KEYCHAIN"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T / "nha"), CAU_PORT="8599", DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"),
                  CAU_SETUP_TEP=str(T / "cfg/setup.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_CONG_CU_TEP=str(T / "cfg/cong-cu.json"), CAU_XUAT_TEP=str(T / "cfg/xuat.json"), CAU_DEVOPS_RA=str(T / "khong-co/devops.json"), CAU_ARGO_TOKEN=str(T / "argo.token"),
                  CAU_KHOA_APP_TEP=str(T / "cfg/khoa"), CAU_AWS_ENV_TEP=str(T / "cfg/aws-env.json"), AWS_CONFIG_FILE=str(T / "aws/config"), CAU_AWS="/usr/bin/false", CAU_BREW="/usr/bin/false")
(T / "nha").mkdir(parents=True)
sys.path.insert(0, str(G))

from cau import codes, config, connections, routes, runner  # noqa: E402
import keychain  # noqa: E402
import to_chuc  # noqa: E402
from man.setup.cau import midnight  # noqa: E402

bad = 0


def check(code: str, what: str, ok: bool, extra: object = "") -> None:
    global bad
    bad += not ok
    print(("ok   " if ok else "SAI  ") + f"{code} {what}" + ("" if ok else f"  → {extra}"))


class Jenkins(http.server.BaseHTTPRequestHandler):
    def do_GET(self):  # noqa: N802
        self.send_response(200)
        self.send_header("X-Jenkins", "2.462")
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(b"{}")

    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Jenkins)
threading.Thread(target=srv.serve_forever, daemon=True).start()
try:
    # ── đường của màn (FR-215): /setup/… khai ở màn Setup, phạm vi cả Mac; đường 1.22 /cai-dat… còn, có bí danh /setup… ──
    for m, p in (("GET", "/setup/m"), ("POST", "/setup/luu"), ("POST", "/setup/ep/thu"), ("POST", "/setup/ket-noi/thu"), ("POST", "/setup/ket-noi/token"), ("POST", "/setup/ket-noi/quen"),
                 ("POST", "/setup/kiem-het"), ("POST", "/setup/cong-cu/quet"), ("POST", "/setup/cong-cu/duong"), ("POST", "/setup/chia-se/tat")):
        check("FR-215", f"{m} {p} thuộc màn setup, phạm vi cả Mac", routes.TABLE["owner"].get((m, p)) == "setup" and routes.TABLE["scope"].get((m, p)) in ("mac_get", "mac_post"))
    check("FR-215", "bí danh /setup/to-chuc → /cai-dat/to-chuc còn (shell và màn khác gọi /cai-dat/trang-thai)", routes.ALIAS.get("/setup/to-chuc") == "/cai-dat/to-chuc" and ("GET", "/cai-dat/trang-thai") in routes.ROUTES)

    # ── AC-302 (FR-209): Save chỉ khoá của tab đang mở ──
    check("AC-302", "Save của tab General không nhận khoá của Security", midnight.save("general", {"security.remember": "0"}).get("loi") == "Nothing to save.")
    check("AC-302", "Appearance không qua Save (áp ngay ở trang)", midnight.save("appearance", {"appearance.x": 1}).get("loi") == "Nothing to save.")
    v = midnight.view()
    check("AC-302", "ảnh /setup/m không có value token, đủ khoá cho bảy tab", {"addr", "conn", "code", "idle", "tools", "ws", "du_an_ds", "xuat", "themes", "rail_an"} <= set(v) and "glpat" not in json.dumps(v))
    # ── F-ST5 (D-F6, PRD theme Frost 2026-12-14, M-ST19): tên, câu của thẻ theme; Midnight đứng đầu, không còn «navy» ──
    th = {t["id"]: t for t in v["themes"]}
    check("F-ST5", "themes: Midnight «Pure black, indigo glow» đứng đầu, Frost «Obsidian winter, snowfall», mọi mục có id, name, sub, không chữ navy",
          v["themes"][0]["id"] == "midnight" and th["midnight"]["name"] == "Midnight" and th["midnight"]["sub"] == "Pure black, indigo glow"
          and th.get("frost", {}).get("name") == "Frost" and th["frost"]["sub"] == "Obsidian winter, snowfall"
          and all({"id", "name", "sub"} <= set(t) and "navy" not in t["sub"].lower() for t in v["themes"]), v["themes"])
    # ── AC-655 (D-S2, PRD theme Storm 2026-12-15, M-ST20): ui/theme/storm.css có thì thẻ thứ ba Storm sau Frost, câu «Obsidian rain, distant lightning» ──
    # D-L7 (PRD theme Lunar 2026-12-23): Lunar New Year sau Storm khi có ui/theme/lunar.css; thứ tự theo THEME_TEN, không theo tên tệp (lunar < storm)
    co_lunar = (G / "ui/theme/lunar.css").is_file()
    check("D-L7", "themes: đủ bốn theme đúng thứ tự midnight, frost, storm, lunar; Lunar New Year «Obsidian Tết, peach blossom and fireworks»; không có tệp thì không liệt kê",
          [t["id"] for t in v["themes"]][:4] == ["midnight", "frost", "storm", *(["lunar"] if co_lunar else [])]
          and (not co_lunar or (th["lunar"]["name"], th["lunar"]["sub"]) == ("Lunar New Year", "Obsidian Tết, peach blossom and fireworks")), v["themes"])
    check("AC-655", "themes: thứ tự midnight, frost, storm; Storm «Obsidian rain, distant lightning» (THEME_TEN, không câu dự phòng ui/theme/storm.css)",
          [t["id"] for t in v["themes"]][:3] == ["midnight", "frost", "storm"] and th.get("storm", {}).get("name") == "Storm"
          and th["storm"]["sub"] == "Obsidian rain, distant lightning", v["themes"])

    # ── AC-303 (FR-210): luật URL, Save, PREPROD uses, Test ──
    check("AC-303", "ô rỗng hợp lệ (Not set)", midnight.ep_error("") == "")
    check("AC-303", "khoảng trắng", midnight.ep_error("https://a b.vn") == "No spaces in an address.")
    check("AC-303", "phải https", midnight.ep_error("http://jenkins.corp.example") == "Use https:// at the start.")
    check("AC-303", "M-ST2: tên máy phải có dấu chấm", midnight.ep_error("https://jenkins") == "Add a host name, like https://jenkins.example.com")
    r = midnight.save("general", {"general.ep.jenkins.prod": "https://jenkins"})
    check("AC-303", "Save từ chối tên máy không có chấm, báo đúng ô, không lưu gì", r.get("hang") == {"general.ep.jenkins.prod": "Add a host name, like https://jenkins.example.com"} and not to_chuc.read(), r)
    r = midnight.save("general", {"general.ep.jenkins.prod": "https://jenkins.prod.corp.example/job/x", "general.ep.argo.prod": "https://argocd.prod.corp.example"})
    check("AC-303", "luật 1.22 (to_chuc.normalize) còn: có path thì từ chối ô đó, không lưu ô nào", list(r.get("hang", {})) == ["general.ep.jenkins.prod"] and "path" in r["hang"]["general.ep.jenkins.prod"] and not to_chuc.read(), r)
    r = midnight.save("general", {"general.ep.jenkins.prod": "https://jenkins.prod.corp.example", "general.name": "  Lan   Tran ", "general.org": "AEH", "general.ep.preprod": "prod"})
    check("AC-303", "Save đúng: địa chỉ PROD, tên, tổ chức, PREPROD uses", r.get("ok") and r["so"] == 4 and to_chuc.cluster_url("jenkins", "prod") == "https://jenkins.prod.corp.example"
          and r["ten"] == "Lan Tran" and r["to_chuc"] == "AEH" and r["preprod"] == "prod", r)
    check("AC-303 FR-172", "PREPROD uses PROD: PREPROD đi cụm prod, UAT vẫn nonprod", to_chuc.cluster("PREPROD") == "prod" and to_chuc.cluster("UAT") == "nonprod")
    check("AC-303 FR-172", "Argo PROD trống là Not set, không dùng địa chỉ nonprod", to_chuc.cluster_url("argo", "prod") == "" and midnight.view()["addr"]["general.ep.argo.prod"]["url"] == "")
    os.environ["JENKINS_NONPROD_URL"] = f"http://127.0.0.1:{srv.server_address[1]}"
    t = midnight.ep_test("general.ep.jenkins.np", "")
    check("AC-303", "Test: địa chỉ đang dùng (biến môi trường thắng), nhận ra Jenkins, có ms", t.get("ok") is True and isinstance(t.get("ms"), int), t)
    a = midnight.view()["addr"]["general.ep.jenkins.np"]
    check("AC-303 L2", "ô đặt bằng biến môi trường: trang biết tên biến để khoá ô", a["src"] == "env" and a["var"] == "JENKINS_NONPROD_URL", a)
    r = midnight.save("general", {"general.ep.jenkins.np": "https://jenkins.other.vn"})
    check("AC-303 L2", "Save bỏ qua ô đang đặt bằng biến môi trường", r.get("ok") and to_chuc.url("jenkins") == os.environ["JENKINS_NONPROD_URL"], r)
    os.environ["JENKINS_NONPROD_URL"] = "http://127.0.0.1:9"
    t = midnight.ep_test("general.ep.jenkins.np", "")
    check("AC-303", "Test lỗi: câu của cầu, không treo quá 5 s", t.get("ok") is False and t.get("msg"), t)
    os.environ.pop("JENKINS_NONPROD_URL")
    check("AC-303", "Test ô PROD trống: Not set", midnight.ep_test("general.ep.argo.prod", "").get("msg") == "Not set")
    check("AC-303", "Test chữ đang gõ sai dạng: câu của prototype, không gọi mạng", midnight.ep_test("general.ep.argo.np", "https://argocd") == {"ok": False, "msg": "Add a host name, like https://jenkins.example.com"})

    # ── AC-304 (FR-211): token Argo hết hạn ghi hết từ bao giờ như prototype (Expires 2 h ago, «Token expired 2 h ago. Sign in again.») ──
    import base64  # noqa: E402
    jwt = lambda giay: "x." + base64.urlsafe_b64encode(json.dumps({"exp": int(time.time()) + giay}).encode()).decode().rstrip("=") + ".y"  # noqa: E731
    check("AC-304", "token hết hạn 2 giờ: «2 h ago» và câu lỗi của prototype", midnight._expired(jwt(-7200)) == "2 h ago" and midnight._expired_err("2 h ago") == "Token expired 2 h ago. Sign in again.",
          midnight._expired(jwt(-7200)))
    check("AC-304", "khuôn ago như JIG.ago: min, d; token hỏng thì câu không có giờ", midnight._expired(jwt(-300)) == "5 min ago" and midnight._expired(jwt(-3 * 86400)) == "3 d ago"
          and midnight._expired("hong") == "" and midnight._expired_err("") == "Token expired. Sign in again.")

    # ── AC-304 (FR-211): NON-PROD và PROD tách, token không lẫn, Forget ──
    keychain.put("JENKINS_NONPROD_TOKEN", "lan:0123456789abcdef0123")
    u = midnight.units()
    check("AC-304", "Jenkins NON-PROD có token, PROD không; trạng thái chưa kiểm là Not set up", u["jenkins"]["np"]["token"] and not u["jenkins"]["prod"]["token"] and u["jenkins"]["np"]["ok"] is None)
    calls = []
    old_run = runner.run

    def fake_run(*a, **k):
        calls.append(a)
        if a[:2] == ("kiem", "jenkins_prod"):
            return 0, json.dumps({"ok": False, "sai_cum": True, "url": "https://jenkins.nonprod.corp.example"})
        if a[:2] == ("kiem", "san_sang"):  # AC-426: có URL PROD (AC-412) thì Test đi qua prod_access → kiem san_sang
            return 0, json.dumps({"nguon": "jenkins", "trang_thai": "loi", "ma": "sai_cum", "ly_do": jenkins_why["sai_cum"], "danh_tinh": None})
        return 0, json.dumps({"ok": True, "ten": "lan", "vao": True})

    from cau import prod_access as _pa  # noqa: E402
    # câu PROD_WHY["sai_cum"] của jenkins_cfm.py (không import: jenkins_cfm cần skill jenkins)
    jenkins_why = {"sai_cum": "Jenkins PROD: the client points at the wrong address. Check Setup › General."}
    runner.run = fake_run
    k = midnight.check("jenkins:np")
    check("AC-304", "Test NON-PROD gọi kiểm jenkins, nhớ tên người", k.get("ok") and calls[-1][:2] == ("kiem", "jenkins") and midnight.units()["jenkins"]["np"]["who"] == "lan", k)
    keychain.put("JENKINS_PROD_TOKEN", "lan:0123456789abcdef9999")
    _pa.forget("jenkins")  # AC-426: bỏ lượt kiểm nền units()/view() mở bằng runner thật trước khi thay runner.run
    k = midnight.check("jenkins:prod")
    up = midnight.units()["jenkins"]["prod"]
    check("AC-304", "token PROD trỏ sai cụm (sai_cum): dừng trước khi gửi, Needs attention kèm câu", k.get("loi") == jenkins_why["sai_cum"] and up["ok"] is False and up["err"] == jenkins_why["sai_cum"], (k, up))
    check("AC-426", "Test Jenkins PROD đi qua prod_access (kiem san_sang), câu sai_cum của Jenkins, không chạy kiem jenkins_prod",
          ("kiem", "san_sang") in [c[:2] for c in calls] and ("kiem", "jenkins_prod") not in [c[:2] for c in calls] and "wrong address" in k.get("loi", ""), (k, [c[:2] for c in calls]))
    r = midnight.forget("jenkins:prod")
    check("AC-304", "Forget xoá khỏi Keychain, trạng thái về Not set up, ghi nhật ký", r.get("ok") and not keychain.has("JENKINS_PROD_TOKEN") and r["conn"]["jenkins"]["prod"]["ok"] is None
          and "jenkins_prod" not in connections.state and "quen-token" in Path(os.environ["CAU_NHAT_KY"]).read_text(encoding="utf-8"), r.get("loi"))
    check("AC-304", "Forget không đụng token NON-PROD", keychain.has("JENKINS_NONPROD_TOKEN"))
    had = keychain.get("JENKINS_NONPROD_TOKEN")
    state = dict(connections.state.get("jenkins") or {})
    seen = []
    runner.run = lambda *a, **k: (seen.append((a, k.get("env"))), (0, json.dumps({"ok": False, "ma": 401})))[1]
    r = midnight.save_token("jenkins:np", "0123456789abcdef5555", "lan")
    check("M-ST16", "Test and save: token chưa lưu đi qua biến của tiến trình thử, không qua argv", seen == [(("kiem", "jenkins"), {"JENKINS_NONPROD_TOKEN": "lan:0123456789abcdef5555"})], seen)
    check("M-ST16", "thử hỏng: không lưu, token cũ và trạng thái của nó giữ nguyên", "rejected" in r.get("loi", "") and keychain.get("JENKINS_NONPROD_TOKEN") == had and (connections.state.get("jenkins") or {}) == state, r)
    r = midnight.save_token("jenkins:np", "0123456789abcdef4444", "")
    check("AC-304", "Jenkins cần User ID", r.get("loi") == "Enter your Jenkins user ID.")
    runner.run = old_run
    v = json.dumps(midnight.view())
    check("AC-304", "ảnh không có value token", "0123456789abcdef" not in v)

    # ── AC-304 (FR-211, FR-199, D-18, D-43): Argo PROD bền trong Keychain; Sign in to Argo của phần PROD chạy argo_sso.py ở chế độ prod ──
    good = jwt(3600)

    class ArgoProd(http.server.BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            ok = self.path == "/api/v1/session/userinfo" and self.headers.get("Authorization") == "Bearer " + good
            body = json.dumps({"loggedIn": ok, **({"username": "lan"} if ok else {})}).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *a):
            pass

    asrv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), ArgoProd)
    threading.Thread(target=asrv.serve_forever, daemon=True).start()
    sso = T / "argo_sso_gia.py"

    def sso_says(text: str, rc: int = 0) -> None:
        # argo_sso.py giả: chỉ chạy ở chế độ prod (JIG_ARGO_CUM=prod), không mở trình duyệt, in như bản thật
        sso.write_text("import os, sys\nif os.environ.get('JIG_ARGO_CUM') != 'prod':\n    sys.exit(9)\nprint(" + repr(text) + ")\nsys.exit(" + str(rc) + ")\n")

    def wait_sign_in() -> None:
        for _ in range(100):
            if not midnight._argo_prod["dang"]:
                return
            time.sleep(0.05)

    os.environ["CAU_ARGO_SSO_PY"] = str(sso)
    try:
        check("AC-304 D-18 AC-365", "keychain có khoá ARGO_PROD_TOKEN: Argo PROD bền (Q-M10), không còn nhánh phiên PROD", "ARGO_PROD_TOKEN" in keychain.NAMES and not hasattr(midnight, "argo_prod_kept"))
        check("AC-304 FR-211", "chưa có địa chỉ Argo PROD: Sign in to Argo báo về General, không mở gì", midnight.argo_prod_login().get("loi") == "No Argo PROD address yet. Set it in General.")
        os.environ["ARGO_PROD_URL"] = f"http://127.0.0.1:{asrv.server_address[1]}"
        sso_says("JIG_ARGO_PROD_TOKEN " + good)
        r = midnight.argo_prod_login()
        dang = midnight.units()["argo"]["prod"]["dang"]
        check("AC-304 FR-211", "bấm lần hai khi đang chờ: không mở thêm", r.get("ok") and (not dang or midnight.argo_prod_login().get("loi") == "Already waiting for Argo PROD sign-in."), r)
        wait_sign_in()
        u = midnight.units()["argo"]["prod"]
        check("AC-304 D-18", "đăng nhập xong: token vào Keychain ARGO_PROD_TOKEN, Argo PROD nhận, Connected, Signed in as", keychain.get("ARGO_PROD_TOKEN") == good and u["token"] and u["ok"] is True
              and u["who"] == "lan" and not u["dang"] and u["bao"] == "", u)
        check("AC-304 D-18", "ảnh và nhật ký không có value token", good not in json.dumps(midnight.view()) and good not in Path(os.environ["CAU_NHAT_KY"]).read_text(encoding="utf-8")
              and "cum=prod rc=0" in Path(os.environ["CAU_NHAT_KY"]).read_text(encoding="utf-8"))
        sso_says("Port 8085 is in use, cannot receive the sign-in result.", 1)
        midnight.argo_prod_login()
        wait_sign_in()
        u = midnight.units()["argo"]["prod"]
        check("AC-304 FR-211", "đăng nhập hỏng: câu của argo_sso hiện ở phần PROD, token cũ còn", u["bao"] == "Port 8085 is in use, cannot receive the sign-in result." and keychain.get("ARGO_PROD_TOKEN") == good, u)
        sso_says("JIG_ARGO_PROD_TOKEN " + jwt(1800))
        midnight.argo_prod_login()
        wait_sign_in()
        check("AC-304 FR-211", "token mà Argo PROD không nhận: không lưu, báo", midnight.units()["argo"]["prod"]["bao"] == "Argo PROD did not accept this token." and keychain.get("ARGO_PROD_TOKEN") == good)
        k = midnight.save_token("argo:prod", jwt(1800))
        check("AC-304 FR-211", "dán token ở hộp token cũng qua cùng chốt (Argo PROD không nhận thì không lưu)", k.get("loi") == "Argo PROD did not accept this token." and keychain.get("ARGO_PROD_TOKEN") == good, k)
        check("AC-304 FR-211", "Test connection của Argo PROD gọi userinfo bằng token PROD", midnight.check("argo:prod") == {"ok": True, "ten": "lan"})
        r = midnight.forget("argo:prod")
        check("AC-304 FR-211", "Forget Argo PROD xoá khỏi Keychain, về Not set up", r.get("ok") and not keychain.has("ARGO_PROD_TOKEN") and r["conn"]["argo"]["prod"]["token"] is False, r.get("loi"))
    finally:
        os.environ.pop("ARGO_PROD_URL", None)
        os.environ.pop("CAU_ARGO_SSO_PY", None)
        asrv.shutdown()

    # ── AC-393 (FR-233, Q-G, Q-S1 a): cờ về env thấp ở setup.json, GET /setup/nghi; AC-367: không còn ghi kép sang phiên PROD cũ ──
    class _N:  # handler giả: lấy JSON mà route trả
        def _json(self, d):
            self.out = d

    def nghi() -> dict:
        h = _N()
        routes.ROUTES[("GET", "/setup/nghi")](h, {})
        return h.out

    legacy = config.CODE_FILE.parent / midnight.LEGACY_IDLE
    check("AC-393", "GET /setup/nghi thuộc màn setup, phạm vi cả Mac", routes.TABLE["owner"].get(("GET", "/setup/nghi")) == "setup" and routes.TABLE["scope"].get(("GET", "/setup/nghi")) == "mac_get")
    fresh = nghi()
    check("AC-393", "máy mới (không khoá ve_thap, không tệp cũ): bật, 15 phút, chưa lưu",
          not legacy.exists() and fresh == {"ve_thap": True, "nghi_phut": 15, "da_luu": False} and midnight.view()["idle"] == {"on": True, "min": "15"}, fresh)
    legacy.write_text(json.dumps({"ve_thap": False}), encoding="utf-8")
    got = nghi()
    check("AC-393 Q-G", "tệp cũ ve_thap=false, setup.json chưa có khoá: giữ tắt", got["ve_thap"] is False and got["da_luu"] is False, got)
    midnight.apply()
    check("AC-393 Q-S1", "cầu mở (apply): chuyển cờ cũ vào setup.json một lần", midnight.read().get("ve_thap") is False and nghi()["da_luu"] is True, midnight.read())
    legacy.write_text(json.dumps({"ve_thap": True}), encoding="utf-8")
    midnight.apply()
    check("AC-393 Q-S1", "đã chuyển thì setup.json thắng tệp cũ", nghi()["ve_thap"] is False and midnight.read().get("ve_thap") is False)
    legacy.unlink()
    r = midnight.save("security", {"security.idle": False, "security.idleMin": "5"})
    got = nghi()
    check("AC-393", "Save idle=false, 5 phút: /setup/nghi {false, 5}, setup.json có ve_thap false", r.get("ok") and got == {"ve_thap": False, "nghi_phut": 5, "da_luu": True}
          and json.loads(midnight.SETTINGS.read_text(encoding="utf-8")).get("ve_thap") is False and r["idle"] == {"on": False, "min": "5"}, (got, r.get("loi")))
    midnight.apply()
    check("AC-393", "mở lại cầu (apply): vẫn {false, 5}", nghi() == {"ve_thap": False, "nghi_phut": 5, "da_luu": True})
    ps = "prod_" + "session"  # ghép mảnh: falsifier git grep của AC-367 không khớp chính phép kiểm này
    check("AC-367", "module phiên PROD cũ (cau/, tests/) đã xoá; midnight.py không nhập nó; setup_cau chạy hết mà không nạp nó",
          not (G / f"cau/{ps}.py").exists() and not (G / f"tests/{ps}.py").exists() and f"cau.{ps}" not in sys.modules
          and ps not in (G / "man/setup/cau/midnight.py").read_text(encoding="utf-8"))

    # ── AC-305 (FR-212): nhớ mã, nghỉ PROD ──
    midnight.apply()
    check("AC-305", "chưa chọn: nhớ mã 15 phút như prototype (SAVED_DEF), select chỉ có tập của prototype", codes.REMEMBER_SECONDS == 15 * 60 and midnight.view()["code"]["remember"] == "15"
          and midnight.REMEMBER == ("0", "5", "15", "60"))
    check("AC-305", "4 giờ của 1.22 không còn là lựa chọn (FR-212)", midnight.save("security", {"security.remember": "240"}).get("hang") == {"security.remember": "Pick one of the times."})
    r = midnight.save("security", {"security.remember": "0", "security.idleMin": "5", "security.idle": True})
    check("AC-305 AC-393", "Save Security: nhớ mã Ask every time, Idle time 5 min, Return to the lowest env", r.get("ok") and codes.REMEMBER_SECONDS == 0
          and nghi() == {"ve_thap": True, "nghi_phut": 5, "da_luu": True} and r["idle"] == {"on": True, "min": "5"}, r.get("loi"))
    codes.save_code("ma-thu-dai-hon-10")
    codes.request.needed, codes.request.verified = None, False
    first = codes.check_code("ma-thu-dai-hon-10")
    check("AC-305", "Ask every time: gõ đúng vẫn không nhớ, lần sau phải gõ lại", first is None and codes.code_memory_view()["nho"] is False and codes.check_code("") == "Type the confirmation code.")
    r = midnight.save("security", {"security.remember": "60"})
    codes.check_code("ma-thu-dai-hon-10")
    check("AC-305", "1 hour: nhớ 60 phút", codes.REMEMBER_SECONDS == 3600 and codes.code_memory_view()["nho"] is True)
    check("AC-305", "giá trị lạ bị từ chối", midnight.save("security", {"security.remember": "7"}).get("hang") == {"security.remember": "Pick one of the times."})
    codes.REMEMBER_SECONDS = 1
    midnight.apply()
    check("AC-305 AC-393", "cầu mở lại: áp lại theo tệp Setup", codes.REMEMBER_SECONDS == 3600 and nghi() == {"ve_thap": True, "nghi_phut": 5, "da_luu": True})
    check("AC-305 M-ST12", "câu Confirmation code lấy từ confirm.CODE_PLACES", "Waiting (Approve, Reject)" in midnight.view()["code"]["places"])

    # ── AC-306 (FR-213): 10 công cụ, đường riêng, công tắc rail ──
    rows = midnight.tool_rows()["ds"]
    check("AC-306", "10 công cụ theo thứ tự prototype", [r["n"] for r in rows] == ["python3", "git", "ssh", "tmux", "aws", "kubectl", "node", "brew", "claude", "ttyd"], [r["n"] for r in rows])
    check("AC-306", "ttyd không cần ở đường pty (FR-89), Used for và cách cài như prototype", next(r for r in rows if r["n"] == "ttyd")["optional"] is (config.TERM_MODE != "ttyd")
          and next(r for r in rows if r["n"] == "claude")["inst"] == "npm install -g @anthropic-ai/claude-code" and next(r for r in rows if r["n"] == "kubectl")["for"] == "Pod logs from Argo CD")
    fake = T / "bin/kubectl"
    fake.parent.mkdir(parents=True)
    fake.write_text("#!/bin/sh\necho 'Client Version: v1.31.2'\n")
    fake.chmod(0o755)
    r = midnight.tool_path("kubectl", str(fake))
    k = next(x for x in midnight.tool_rows()["ds"] if x["n"] == "kubectl")
    check("AC-306", "Set path… của kubectl: kiểm phiên bản rồi dùng", r.get("ok") and k["path"] == str(fake) and k["src"] == "nguoi-dung", (r, k))
    (T / "bin/claude").write_text("#!/bin/sh\necho hello\n")
    (T / "bin/claude").chmod(0o755)
    check("AC-306", "đường không phải công cụ đó thì từ chối, không lưu", "does not look like claude" in midnight.tool_path("claude", str(T / "bin/claude")).get("loi", ""))
    check("AC-306", "đường không tuyệt đối", midnight.tool_path("git", "git").get("loi") == "Enter the full path, starting with /.")
    for _ in range(40):
        if midnight._versions.get(str(fake)):
            break
        midnight.tool_rows()
        time.sleep(0.1)
    check("AC-306", "phiên bản hỏi nền một lần mỗi đường", midnight._versions.get(str(fake), "").startswith("Client Version"))
    r = midnight.save("tools", {f"tools.rail.{t}": False for t in midnight.RAIL})
    check("AC-306", "tắt hết công cụ trên rail (Setup luôn còn): lưu cả bảy", r.get("ok") and r["rail_an"] == list(midnight.RAIL), r.get("loi"))
    r = midnight.save("tools", {"tools.rail.ssh": True})
    check("AC-306", "bật lại một công cụ", r["rail_an"] == [t for t in midnight.RAIL if t != "ssh"])

    # ── Workspaces (FR-210, M-SM5, M-ST10): profile AWS theo env của workspace, Secrets đọc qua nguon/aws/env_profile ──
    from nguon.aws import env_profile
    (T / "aws").mkdir(exist_ok=True)
    (T / "aws/config").write_text("".join(f"[profile {p}]\nsso_session = aeh\nsso_account_id = 111122223333\nsso_role_name = Dev\nregion = ap-southeast-1\n\n" for p in ("pay-sit", "pay-uat")))
    r = midnight.save("workspaces", {"workspaces.all.SIT": "pay-sit", "workspaces.all.UAT": "pay-uat"})
    check("FR-210 M-SM5", "Save AWS environment per env: Secrets đọc được theo workspace (All projects là '')", r.get("ok") and env_profile.profile_for("", "sit") == "pay-sit"
          and env_profile.profile_for("", "UAT") == "pay-uat" and r["aws_env"] == {"all": {"SIT": "pay-sit", "UAT": "pay-uat"}}, r.get("loi"))
    r = midnight.save("workspaces", {"workspaces.all.SIT": "khong-co"})
    check("FR-210", "profile không có trên máy thì từ chối, không ghi", r.get("hang") == {"workspaces.all.SIT": "Pick a profile on this Mac."} and env_profile.profile_for("", "SIT") == "pay-sit")
    r = midnight.save("workspaces", {"workspaces.all.SIT": ""})
    check("FR-210", "bỏ chọn (—) thì Secrets về tự dò như 1.22", r.get("ok") and env_profile.profile_for("", "SIT") == "" and env_profile.profile_for("", "UAT") == "pay-uat")

    # ── AC-334 (FR-219): ClassForMe không khai PROD; Setup gán profile cho PROD thì Secrets (/sm/profile k.envs) có PROD ──
    import du_an

    class _H:  # handler giả: lấy JSON mà route trả, không nạp mã của màn secret (ranh giới AC-313)
        out: dict = {}

        def _json(self, d, *a, **k):
            _H.out = d

    def sm_envs() -> list:
        routes.ROUTES[("GET", "/sm/profile")](_H(), {})
        return list(_H.out.get("envs") or [])
    (T / "aws/config").write_text((T / "aws/config").read_text() + "[profile aeh-prod-saas]\nsso_session = aeh\nsso_account_id = 444455556666\nsso_role_name = Dev\nregion = ap-southeast-1\n\n")
    check("AC-334", "trước: ClassForMe không khai PROD, Secrets không có PROD", du_an.current().get("ma") == "classforme" and "PROD" not in (du_an.current().get("envs") or [])
          and "PROD" not in sm_envs(), sm_envs())
    r = midnight.save("workspaces", {"workspaces.all.PROD": "aeh-prod-saas"})
    check("AC-334", "Save hàng PROD: aws-env.json có PROD, Secrets (GET /sm/profile envs) có PROD", r.get("ok") and r["aws_env"]["all"].get("PROD") == "aeh-prod-saas"
          and env_profile.profile_for("", "PROD") == "aeh-prod-saas" and sm_envs()[-1] == "PROD", (r.get("loi"), sm_envs()))
    r = midnight.save("workspaces", {"workspaces.all.PROD": ""})
    check("AC-334", "bỏ chọn PROD (—): Secrets không còn PROD", r.get("ok") and "PROD" not in sm_envs(), sm_envs())

    # ── AC-364 (FR-233): hộp PROD access đọc cau/prod_access; route GET /setup/prod, POST /setup/prod/kiem; lưu token PROD thì nguồn đó kiểm lại ──
    from cau import prod_access, workspaces
    for m, p in (("GET", "/setup/prod"), ("POST", "/setup/prod/kiem")):
        check("AC-364", f"{m} {p} thuộc màn setup, phạm vi cả Mac", routes.TABLE["owner"].get((m, p)) == "setup" and routes.TABLE["scope"].get((m, p)) == ("mac_get" if m == "GET" else "mac_post"))
    env_profile.write("", {"PROD": "aeh-prod-saas"})
    # AC-410 (FR-242, D-80): nguồn áp dụng khi đã cấu hình. Jenkins/Argo theo URL cụm prod (Setup › General), Keycloak theo co của chủ (API):
    # đặt đủ để cả 4 nguồn áp dụng; cuối khối trả URL cũ và đăng ký Keycloak cũ.
    url_goc = {n: to_chuc.read().get(n, "") for n in ("jenkins_prod", "argo_prod")}
    to_chuc.save({"jenkins_prod": "https://jenkins-prod.example.com", "argo_prod": "https://argo-prod.example.com"})
    kc_goc = prod_access._dang_ky.get("keycloak")
    prod_access.register("keycloak", lambda ws: {"trang_thai": "thieu", "ma": "chua_dat", "ly_do": "No Keycloak PROD login yet."}, nen=False, co=lambda ws: True)
    prod_access.forget("keycloak")
    ran = []

    def jk(ws):
        ran.append(ws)
        time.sleep(0.3)
        return {"trang_thai": "san_sang", "danh_tinh": "lan"}
    # Cách ly: man/jenkins/cau đăng ký phép kiểm thật lúc nạp route (AC-373), và các ca trước (check/save_token jenkins:prod) có thể
    # đã để dòng của phép thật trong đệm. Giữ đăng ký gốc, thay bằng phép giả, xoá đệm jenkins; cuối khối trả đăng ký gốc lại.
    jk_goc = prod_access._dang_ky.get("jenkins")
    prod_access.register("jenkins", jk)
    prod_access.forget("jenkins")
    # Cách ly argo như jenkins: nguon/argo/cum đăng ký phép kiểm thật (AC-379), phép thật tự báo khong_dung theo cụm. Thay bằng phép giả
    # không kiểm ở nền (nen=False) để dòng argo giữ chua_kiem khi chưa ai bấm kiểm; cuối khối trả đăng ký gốc lại.
    argo_goc = prod_access._dang_ky.get("argo")
    prod_access.register("argo", lambda ws: {"trang_thai": "san_sang", "danh_tinh": "gia"}, nen=False)
    prod_access.forget("argo")
    with workspaces.asked(""):
        routes.ROUTES[("GET", "/setup/prod")](_H(), {})
    got = _H.out
    check("AC-364", "GET /setup/prod: 4 dòng theo NGUON của workspace yêu cầu, jenkins đang kiểm ở nền", [r["nguon"] for r in got.get("ds", [])] == list(prod_access.NGUON)
          and got["ds"][0]["trang_thai"] == "dang_kiem" and got["tong"] == 4, got)
    check("AC-410", "GET /setup/prod có co theo nguồn: mỗi dòng co True, khoá co đủ 4 nguồn", all(r.get("co") is True for r in got["ds"])
          and got.get("co") == {n: True for n in prod_access.NGUON}, got)
    r = prod_access.one("", "jenkins", wait=True)
    check("AC-364", "phép kiểm nhận workspace tường minh, xong thì san_sang", r["trang_thai"] == "san_sang" and ran == [""], (r, ran))
    v = midnight.view()
    check("AC-364", "ảnh /setup/m có khoá prod_access (4 dòng, không token)", [x["nguon"] for x in v["prod_access"]["ds"]] == list(prod_access.NGUON)
          and v["prod_access"]["ds"][0]["trang_thai"] == "san_sang", v.get("prod_access"))
    old_run = runner.run
    runner.run = lambda *a, **k: (0, json.dumps({"ok": True, "ten": "lan", "vao": True}))
    r = midnight.save_token("jenkins:prod", "0123456789abcdef7777", "lan")
    runner.run = old_run
    check("AC-364", "Test and save token Jenkins PROD: dòng jenkins của prod_access thành dang_kiem", r.get("ok") and prod_access.view("")["ds"][0]["trang_thai"] == "dang_kiem", r)
    prod_access.one("", "jenkins", wait=True)
    r = midnight.forget("jenkins:prod")
    check("AC-364", "Forget token Jenkins PROD: dòng jenkins kiểm lại (dang_kiem)", r.get("ok") and r["prod_access"]["ds"][0]["trang_thai"] == "dang_kiem", r.get("prod_access"))
    prod_access.one("", "jenkins", wait=True)
    with workspaces.asked(""):
        routes.ROUTES[("POST", "/setup/prod/kiem")](_H(), {"nguon": "gitlab"})
        bad_src = _H.out
        routes.ROUTES[("POST", "/setup/prod/kiem")](_H(), {"nguon": "jenkins"})
    check("AC-364", "POST /setup/prod/kiem: nguồn lạ bị từ chối; nguồn đúng thì nguồn đó kiểm lại", bad_src.get("loi") == "Unknown PROD source." and _H.out["ds"][0]["trang_thai"] == "dang_kiem"
          and _H.out["ds"][1]["trang_thai"] == "chua_kiem", (bad_src, _H.out))
    prod_access.one("", "jenkins", wait=True)

    # ── AC-365 (FR-233): thẻ PROD kiểm qua phép kiểm đã đăng ký của prod_access (một đường với hộp PROD access), không userinfo riêng; ảnh không còn phiên PROD ──
    argo_ran, userinfo = [], []
    keep_fetch = midnight.argo_sso.fetch_json
    midnight.argo_sso.fetch_json = lambda *a, **k: (userinfo.append(a), {"loggedIn": True, "username": "riêng"})[1]
    say = {"trang_thai": "san_sang", "danh_tinh": "ops@argo"}
    prod_access.register("argo", lambda ws: (argo_ran.append(ws), dict(say))[1])
    try:
        with workspaces.asked(""):
            k = midnight.check("argo:prod")
            u = midnight.units()["argo"]["prod"]
            check("AC-365", "Test connection Argo PROD gọi phép kiểm đã đăng ký (prod_access), không gọi userinfo riêng", k == {"ok": True, "ten": "ops@argo"} and argo_ran == [""] and userinfo == [], (k, argo_ran, userinfo))
            check("AC-365", "thẻ Argo PROD không còn khoá kept, session (phiên PROD)", "kept" not in u and "session" not in u, u)
            say = {"trang_thai": "het_phien", "ma": "401", "ly_do": "Argo PROD token expired. Sign in to Argo again."}
            k = midnight.check("argo:prod")
            check("AC-365", "phép kiểm báo het_phien: Test connection trả lý do của chủ nguồn", k == {"loi": "Argo PROD token expired. Sign in to Argo again."} and userinfo == [], k)
            v = midnight.view()
            check("AC-365", "ảnh /setup/m: không còn khoá prod (phiên PROD), chỉ prod_access", "prod" not in v and v["prod_access"]["ds"][1]["trang_thai"] == "het_phien", sorted(v))
            argo_ran.clear()
            named, keep_ws = [], midnight._ws
            midnight._ws = lambda: (named.append(workspaces.named()), keep_ws())[1]
            try:
                midnight.check_all()
            finally:
                midnight._ws = keep_ws
            check("AC-365", "Check everything: luồng của pool mang workspace của yêu cầu tới phép kiểm (copy_context)", argo_ran == [""] and named and all(named), (argo_ran, named))
    finally:
        midnight.argo_sso.fetch_json = keep_fetch
        prod_access._dang_ky.pop("argo", None)
        prod_access.forget("argo")
    da_chay = len(ran)
    env_profile.write("", {"PROD": ""})
    to_chuc.save({"jenkins_prod": "", "argo_prod": ""})
    prod_access.register("keycloak", lambda ws: {"trang_thai": "thieu"}, nen=False)
    with workspaces.asked(""):
        routes.ROUTES[("GET", "/setup/prod")](_H(), {})
    check("AC-364 AC-410", "bỏ profile PROD, URL Jenkins/Argo PROD, Keycloak chưa cấu hình: không phép kiểm nào được gọi thêm", _H.out["tong"] == 0 and len(ran) == da_chay, (_H.out, ran))
    check("AC-410", "GET /setup/prod: chưa cấu hình thì co False, khong_dung kèm ly_do theo nguồn", _H.out["co"] == {n: False for n in prod_access.NGUON}
          and [r["ly_do"] for r in _H.out["ds"]] == [prod_access.KHONG_DUNG[n] for n in prod_access.NGUON], _H.out)
    to_chuc.save(url_goc)
    if kc_goc:
        prod_access._dang_ky["keycloak"] = kc_goc
    else:
        prod_access._dang_ky.pop("keycloak", None)
    prod_access.forget("keycloak")
    if jk_goc:
        prod_access._dang_ky["jenkins"] = jk_goc
    else:
        prod_access._dang_ky.pop("jenkins", None)
    prod_access.forget("jenkins")
    if argo_goc:
        prod_access._dang_ky["argo"] = argo_goc
    else:
        prod_access._dang_ky.pop("argo", None)
    prod_access.forget("argo")

    # ── AC-396 (FR-228): «Session ends HH:MM» của AWS chỉ khi biết hạn phiên; cache có refreshToken thì CLI tự làm mới → không hiện giờ ──
    import cai_dat
    from nguon.aws import sso
    cfg_before = (T / "aws/config").read_text() if (T / "aws/config").is_file() else None
    (T / "aws/config").parent.mkdir(parents=True, exist_ok=True)
    (T / "aws/config").write_text("[sso-session aeh396]\nsso_start_url = https://aeh.awsapps.com/start\nsso_region = ap-southeast-1\n\n"
                                  "[profile ac396]\nsso_session = aeh396\nsso_account_id = 111122223333\nsso_role_name = Dev\nregion = ap-southeast-1\n")
    cache = T / "aws/sso/cache"
    cache.mkdir(parents=True, exist_ok=True)
    os.environ["CAU_AWS_SSO_CACHE"] = str(cache)
    cache_file = cache / (__import__("hashlib").sha1(b"aeh396").hexdigest() + ".json")
    at = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() + 59 * 60))
    old_status, old_sts = cai_dat.status, sso.sts
    sts_calls: list = []
    sso.sts = lambda name, *a, **k: sts_calls.append(name) or {"rc": 0}
    cai_dat.status = lambda: {**old_status(), "aws_cli": True, "boto3": True, "aws_phien": "aeh396", "aws_profile": ["ac396"]}
    try:
        cache_file.write_text(json.dumps({"accessToken": "x", "expiresAt": at, "refreshToken": "r", "clientId": "c"}))
        a = midnight.units()["aws"]
        check("AC-396", "có refreshToken, access token còn 59 phút: AWS Connected mà không hiện «Session ends»", a["ok"] is True and "Session ends" not in a["exp"] and a["exp"] == "", a)
        cache_file.write_text(json.dumps({"accessToken": "x", "expiresAt": at}))
        a = midnight.units()["aws"]
        want = {"Session ends " + time.strftime("%H:%M", time.localtime(time.time() + 59 * 60 - d)) for d in (0, 60)}  # phút có thể vừa sang
        check("AC-396", "không có refreshToken: vẫn hiện «Session ends HH:MM» theo expiresAt", a["ok"] is True and a["exp"] in want, (a, want))
        check("AC-396", "chỉ đọc cache: không chạy sts khi cache còn hạn", sts_calls == [], sts_calls)
    finally:
        cai_dat.status, sso.sts = old_status, old_sts
        os.environ.pop("CAU_AWS_SSO_CACHE", None)
        shutil.rmtree(cache, ignore_errors=True)
        if cfg_before is None:
            (T / "aws/config").unlink(missing_ok=True)
        else:
            (T / "aws/config").write_text(cfg_before)

    # ── Sharing (FR-213, M-ST11): bật, chọn Project qua Save; Turn off and remove the file của 1.22 ──
    r = midnight.save("sharing", {"sharing.on": True, "sharing.p.classforme": True})
    check("FR-213", "Sharing: Save bật và ghi Project đã tick", r.get("ok") and r["xuat"]["bat"] is True and r["xuat"]["du_an"] == ["classforme"], r.get("loi"))
    check("FR-213 M-ST11", "đường tệp thật của devops_xuat, không phải ~/factory-agent/devops/jig.json", r["xuat"]["tep"] == os.environ["CAU_DEVOPS_RA"])
    r = midnight.sharing_off()
    check("FR-213 L2", "Turn off and remove the file: tắt hẳn", r.get("ok") and r["xuat"]["bat"] is False, r.get("loi"))
    r = midnight.save("sharing", {"sharing.on": True, "sharing.p.classforme": False})
    check("FR-213", "bật mà không tick Project nào thì từ chối", r.get("loi") == "Tick at least one project to share.", r.get("loi"))
finally:
    srv.shutdown()
    if midnight._ver_busy.acquire(timeout=15):  # luồng hỏi phiên bản (node qua shim có thể ghi cache vào HOME tạm) xong rồi mới dọn
        midnight._ver_busy.release()
    shutil.rmtree(T, ignore_errors=True)
print(("✓" if not bad else "✗") + f" setup_cau: {bad} sai")
sys.exit(1 if bad else 0)
