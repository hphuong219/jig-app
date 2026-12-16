#!/usr/bin/env python3
"""xac_nhan.py — AC-264 (FR-171): luật xác nhận ở cầu, gửi thẳng tới cau.server.Handler (không qua trang).

    python3 tests/xac_nhan.py

Mã xác nhận chỉ ở Jenkins (Trigger, Replay, Retrigger Helm, Rebuild), Waiting (Approve, Reject), API ghi ở env thấp; cầu từ chối khi thiếu hay sai mã ở đường
cần mã dù trang gửi thẳng, đường không cần mã không đòi (codes.check_code của màn trả None). Gõ tên env ở PREPROD, PROD và ở đường prototype đòi ở mọi env (Trigger…).
Mã sai chỉ đếm một lần (server kiểm, hàm của màn không kiểm lại). Hàm của màn thay bằng hàm ghi lại; không mạng, mã thử ở thư mục tạm.
"""
import io
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-xac-nhan-"))
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  PYTHONDONTWRITEBYTECODE="1")
(T / "goc").mkdir()
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:400] if not ok else ""))
    sai += not ok


try:
    from cau import codes, confirm, routes, server  # noqa: E402

    MA = "ma-thu-xac-nhan-264"
    codes.save_code(MA)
    goi: list = []

    def ghi(h, d):  # hàm giả của màn: như hàm thật, gọi codes.check_code với mã trong thân
        goi.append((h.path, codes.check_code(str(d.get("ma_xn") or ""))))
        return h._json({"ok": True})

    for p in ("/duyet", "/duyet/nhieu", "/duyet/tu-choi", "/chay", "/api/gui", "/api/luong", "/git/mr/dong", "/mr/gop", "/tag/chay", "/argo/sync", "/argo/xoa", "/sm/fetch-mot",
              "/sm/day", "/sm/luu", "/sm/xoa", "/jenkins/replay"):
        routes.ROUTES[("POST", p)] = ghi

    class Plans:  # kế hoạch giả của Jenkins Trigger (/chay): env SIT
        def refusal(self, code):
            return None

        def get(self, code, default=None):
            return {"m1": {"env": "SIT"}, "m2": {"env": "PREPROD"}, "m3": {"env": "PROD"}}.get(code, default)

    routes.PLANS["/chay"] = routes.PLAN_ENV["/chay"] = lambda: Plans()

    class H(server.Handler):
        def __init__(self, path):
            self.path = self.route = path
            self.command = "POST"
            self.wfile, self.out, self.code = io.BytesIO(), None, 0

        def send_response(self, code, message=None):
            self.code = code

        def send_header(self, k, v):
            pass

        def end_headers(self):
            pass

    def post(path, d):
        h = H(path)
        h._post(json.dumps(d).encode())
        return json.loads(h.wfile.getvalue() or b"{}")

    # Waiting Approve, Reject: cần mã
    k = post("/duyet", {"url": "u", "id": "i", "hanh_dong": "duyet"})
    check("AC-264", "Waiting Approve thiếu mã: cầu từ chối dù trang gửi thẳng, hàm của màn không chạy", k.get("can_ma") is True and not goi, k)
    truoc = codes.wrong_streak
    k = post("/duyet/tu-choi", {"url": "u", "id": "i", "ly_do": "bad build", "ma_xn": "sai-roi"})
    check("AC-264", "mã sai: từ chối, đếm một lần, kế hoạch giữ (giu)", k.get("can_ma") and k.get("giu") and codes.wrong_streak == truoc + 1 and not goi, [k, codes.wrong_streak])
    k = post("/duyet/nhieu", {"muc": [], "ma_xn": MA})
    check("AC-264", "mã đúng: hàm của màn chạy và không kiểm lại (check_code của màn trả None, không đếm)", k.get("ok") and goi == [("/duyet/nhieu", None)] and codes.wrong_streak == 0, [k, goi])
    codes.forget_code("test")  # FR-88: gõ đúng một lần thì cầu nhớ 4 giờ; quên để thử lại «thiếu mã»
    goi.clear()
    # GitLab, Argo, Secrets: không hỏi mã (Q-M2)
    for p, d in (("/git/mr/dong", {"pid": 1, "iid": 2}), ("/mr/gop", {"pid": 1, "iid": 2, "sha": "x"}), ("/tag/chay", {"ma": "t"}), ("/argo/xoa", {"ma": "a"}), ("/sm/fetch-mot", {"env": "uat", "xac_nhan": "UAT"}),
                 ("/sm/luu", {"env": "uat", "thay": {}}), ("/sm/xoa", {"env": "sit", "ten": "x"})):
        k = post(p, d)
        check("AC-264", f"{p}: không đòi mã; codes.check_code của màn trả None", k.get("ok") and goi[-1] == (p, None), [k, goi[-1:]])
    goi.clear()
    k = post("/sm/fetch-mot", {"env": "uat"})
    check("AC-618", "Fetch của Secrets Midnight (/sm/fetch-mot, thay /sm/fetch) ở env thấp không gõ env: server từ chối can_go_env UAT, hàm của màn không chạy", k.get("can_go_env") == "UAT" and not goi, [k, goi])
    # Gõ tên env ở PREPROD, PROD (đường biết env ở thân)
    k = post("/sm/luu", {"env": "preprod", "thay": {}})
    check("AC-264", "ghi PREPROD không gõ env: từ chối can_go_env, không chạy", k.get("can_go_env") == "PREPROD" and not goi, k)
    k = post("/sm/luu", {"env": "preprod", "thay": {}, "xac_nhan": "PREPROD"})
    check("AC-264", "gõ đúng PREPROD (chữ hoa, M-SM7): chạy, không đòi mã", k.get("ok") and goi[-1] == ("/sm/luu", None), k)
    k = post("/sm/luu", {"env": "uat", "thay": {}})
    check("AC-264", "env thấp ở đường không có trong TYPE_ALWAYS: không đòi gõ env", k.get("ok"), k)
    # API: env thấp cần mã; PREPROD gõ env thay mã
    goi.clear()
    k = post("/api/gui", {"env": "sit", "req": {}})
    check("AC-264", "API gửi ghi ở SIT thiếu mã: từ chối can_ma", k.get("can_ma") and not goi, k)
    k = post("/api/gui", {"env": "sit", "req": {}, "ma_xn": MA})
    check("AC-264", "API ở SIT có mã: chạy", k.get("ok") and goi[-1] == ("/api/gui", None), k)
    codes.forget_code("test")
    k = post("/api/luong", {"env": "preprod", "ids": []})
    check("AC-264", "API ở PREPROD: không đòi mã, đòi gõ PREPROD", k.get("can_go_env") == "PREPROD", k)
    k = post("/api/luong", {"env": "preprod", "ids": [], "xac_nhan": "PREPROD"})
    check("AC-264", "API ở PREPROD gõ đúng: chạy không mã", k.get("ok") and goi[-1] == ("/api/luong", None), k)
    # Jenkins Trigger: env của kế hoạch, gõ env ở mọi env (prototype), cần mã
    goi.clear()
    k = post("/chay", {"ma": "m1", "ma_xn": MA})
    check("AC-264", "Trigger SIT không gõ env: từ chối (prototype đòi gõ ở mọi env)", k.get("can_go_env") == "SIT" and not goi, k)
    k = post("/chay", {"ma": "m1", "xac_nhan": "SIT"})
    check("AC-264", "Trigger gõ env mà thiếu mã: từ chối can_ma", k.get("can_ma") and not goi, k)
    k = post("/chay", {"ma": "m1", "xac_nhan": "SIT", "ma_xn": MA})
    check("AC-264", "Trigger đủ env và mã: chạy", k.get("ok") and goi == [("/chay", None)], k)
    k = post("/chay", {"ma": "m1", "xac_nhan": "SIT"})
    check("AC-264", "FR-88 còn nguyên: vừa gõ đúng thì lần sau không phải gõ lại (cầu nhớ, trang không quyết)", k.get("ok"), k)
    codes.forget_code("test")
    check("AC-264", "đường Jenkins mới của màn dựng lại (Replay, Helm, Rebuild) có trong bảng cần mã", all(confirm.CODE.get(p) == "always" for p in ("/jenkins/replay", "/jenkins/helm", "/jenkins/rebuild")))
    k = post("/jenkins/replay", {})
    check("AC-264", "Replay thiếu mã: từ chối", k.get("can_ma") is True, k)
    # AC-362, AC-390 (D-78): ghi PROD chỉ còn gõ env (và mã ở Trigger); cầu không còn chốt nào khác, kết quả chỉ là của hàm màn
    goi.clear()
    k = post("/sm/luu", {"env": "prod", "thay": {}, "xac_nhan": "PROD"})
    check("AC-362", "Secrets ghi PROD gõ đúng: chạy, cầu không thêm chốt nào", k == {"ok": True} and goi[-1:] == [("/sm/luu", None)], [k, goi])
    goi.clear()
    k = post("/sm/luu", {"env": "prod", "thay": {}, "xac_nhan": "PRD"})
    check("AC-362", "Secrets ghi PROD gõ sai env: can_go_env PROD, hàm của màn không chạy", k.get("can_go_env") == "PROD" and not goi, k)
    k = post("/chay", {"ma": "m3", "xac_nhan": "PRD", "ma_xn": MA})
    check("AC-362", "Trigger kế hoạch PROD gõ sai env: can_go_env PROD, không chạy", k.get("can_go_env") == "PROD" and not goi, k)
    codes.forget_code("test")
    k = post("/chay", {"ma": "m3", "xac_nhan": "PROD", "ma_xn": "sai-roi"})
    check("AC-362", "Trigger kế hoạch PROD mã sai: can_ma, giu, không chạy", k.get("can_ma") and k.get("giu") and not goi, k)
    k = post("/chay", {"ma": "m3", "xac_nhan": "PROD", "ma_xn": MA})
    check("AC-362", "Trigger kế hoạch PROD đủ env và mã: chạy, cầu không thêm chốt nào", k == {"ok": True} and goi == [("/chay", None)], [k, goi])
    codes.forget_code("test")
    import ast  # noqa: E402
    _cay = ast.parse((G / "cau/server.py").read_text(encoding="utf-8"))
    _cau = sorted({a.name for n in ast.walk(_cay) if isinstance(n, ast.ImportFrom) and n.module == "cau" for a in n.names}
                  | {n.module for n in ast.walk(_cay) if isinstance(n, ast.ImportFrom) and (n.module or "").startswith("cau.")})
    check("AC-390", "cau/server.py chỉ import các module cau đã biết (codes, config, confirm, pages, routes): không còn chốt của module khác", _cau == ["codes", "config", "confirm", "pages", "routes"], _cau)
    # ngoài yêu cầu (luồng nền, test cũ): check_code như cũ
    check("AC-264", "ngoài một yêu cầu ghi, codes.check_code vẫn đòi mã như 1.22", codes.check_code("") == "Type the confirmation code." and codes.check_code(MA) is None)
    check("FR-171", "câu chỗ còn hỏi mã cho Setup › Security (M-ST12)", "Jenkins" in confirm.CODE_PLACES and "Waiting" in confirm.CODE_PLACES and "API" in confirm.CODE_PLACES and "GitLab" not in confirm.CODE_PLACES)
finally:
    shutil.rmtree(T, ignore_errors=True)
print("xac_nhan:", "đỏ " + str(sai) if sai else "xanh")
sys.exit(1 if sai else 0)
