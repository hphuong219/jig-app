#!/usr/bin/env python3
"""confirm_muc.py — AC-366 (FR-233): mức "low+prod" của cau/confirm.py cho /api/gui, /api/luong.

    python3 man/setup/tests/confirm_muc.py

API ghi đòi mã ở env thấp và ở PROD; PREPROD chỉ gõ tên env. Mọi ô khác của bảng needs_code (đường CODE × env) giữ như luật cũ.
Qua server: PROD không mã, cầu chưa nhớ → can_ma; cầu đang nhớ mã (D-15, Touch ID cũng vào đây) → qua. Hàm của màn thay bằng hàm ghi lại;
không mạng, mã thử ở thư mục tạm.
"""
import io
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-confirm-muc-"))
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  PYTHONDONTWRITEBYTECODE="1")
(T / "goc").mkdir()
sai = 0
U = "AC-366"


def check(ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + U + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:400] if not ok else ""))
    sai += not ok


def luat_cu(path: str, d: dict, plan_env=None) -> bool:
    """needs_code trước AC-366: /api/* là "low" (không đòi mã ở PREPROD, PROD)."""
    rule = {"/api/gui": "low", "/api/luong": "low"}.get(path) or confirm.CODE.get(path)
    if rule == "always":
        return True
    if rule == "low":
        e = confirm.env_of(path, d, plan_env)
        return not (e and e in confirm.HIGH)
    return False


try:
    from cau import codes, confirm, routes, server  # noqa: E402

    # 1. Bảng needs_code: mọi đường CODE × 6 env (thân và plan_env); chỉ /api/*×PROD được đổi
    ENVS = ("SIT", "PT", "UAT", "PREPROD", "PROD", "")
    doi, lech = [], []
    for p in confirm.CODE:
        for e in ENVS:
            for kieu, d, pe in (("than", {"env": e, "dich": e}, None), ("plan_env", {}, e or None)):
                cu, moi = luat_cu(p, d, pe), confirm.needs_code(p, d, pe)
                if cu != moi:
                    (doi if p in ("/api/gui", "/api/luong") and e == "PROD" else lech).append((p, e, kieu, cu, moi))
    check("bảng needs_code CODE × 6 env (thân và plan_env): không ô nào ngoài /api/*×PROD đổi", not lech, lech)
    check("chỉ /api/gui×PROD và /api/luong×PROD đổi từ không mã sang cần mã",
          sorted({(p, e) for p, e, *_ in doi}) == [("/api/gui", "PROD"), ("/api/luong", "PROD")] and all(m and not c for *_, c, m in doi), doi)
    check("đường ngoài CODE không đòi mã ở PROD", not any(confirm.needs_code(p, {"env": "PROD"}) for p in ("/sm/luu", "/mr/gop", "/argo/sync", "/tag/chay")))

    # 2. PREPROD không mã, PROD có mã, prod viết thường cũng có
    for p in ("/api/gui", "/api/luong"):
        check(f"{p}: PREPROD không đòi mã", not confirm.needs_code(p, {"env": "PREPROD"}) and not confirm.needs_code(p, {"env": " preprod "}))
        check(f"{p}: PROD đòi mã, prod viết thường cũng đòi", confirm.needs_code(p, {"env": "PROD"}) and confirm.needs_code(p, {"env": "prod"}))
        check(f"{p}: env thấp và env trống vẫn đòi mã như cũ", all(confirm.needs_code(p, {"env": e}) for e in ("SIT", "pt", "UAT", "")))

    # 4. Câu Security
    check("CODE_PLACES không còn «and PROD», vẫn nêu Jenkins, Waiting, API",
          "and PROD" not in confirm.CODE_PLACES and all(w in confirm.CODE_PLACES for w in ("Jenkins", "Waiting", "API")), confirm.CODE_PLACES)

    # 3. Qua server (khuôn tests/xac_nhan.py)
    MA = "ma-thu-confirm-muc-366"
    codes.save_code(MA)
    codes.forget_code("test")
    goi: list = []

    def ghi(h, d):  # hàm giả của màn: như hàm thật, gọi codes.check_code với mã trong thân
        goi.append((h.path, codes.check_code(str(d.get("ma_xn") or ""))))
        return h._json({"ok": True})

    for p in ("/api/gui", "/api/luong", "/duyet"):
        routes.ROUTES[("POST", p)] = ghi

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

    k = post("/api/gui", {"env": "PROD", "req": {}, "xac_nhan": "PROD"})
    check("/api/gui PROD gõ env, không mã, cầu chưa nhớ: can_ma, hàm của màn không chạy", k.get("can_ma") is True and not goi, k)
    k = post("/api/luong", {"env": "prod", "ids": [], "xac_nhan": "PROD"})
    check("/api/luong prod viết thường, không mã: can_ma", k.get("can_ma") is True and not goi, k)
    k = post("/api/gui", {"env": "PROD", "req": {}, "ma_xn": MA})
    check("/api/gui PROD có mã mà không gõ env: vẫn can_go_env (gõ env giữ nguyên)", k.get("can_go_env") == "PROD" and not goi, k)
    k = post("/api/gui", {"env": "PROD", "req": {}, "xac_nhan": "PROD", "ma_xn": "sai-roi"})
    check("/api/gui PROD mã sai: can_ma, không chạy", k.get("can_ma") and not goi, k)
    k = post("/api/gui", {"env": "PROD", "req": {}, "xac_nhan": "PROD", "ma_xn": MA})
    check("/api/gui PROD gõ env và mã đúng: chạy", k.get("ok") and "can_ma" not in k and goi[-1:] == [("/api/gui", None)], [k, goi])
    goi.clear()
    k = post("/api/luong", {"env": "PROD", "ids": [], "xac_nhan": "PROD"})
    check("cầu đang nhớ mã (D-15, như Touch ID): /api/luong PROD không mã vẫn qua, không can_ma", "can_ma" not in k and goi[-1:] == [("/api/luong", None)], [k, goi])
    codes.forget_code("test")
    goi.clear()
    k = post("/api/gui", {"env": "PREPROD", "req": {}, "xac_nhan": "PREPROD"})
    check("/api/gui PREPROD gõ đúng env, không mã, cầu không nhớ: không can_ma, chạy", "can_ma" not in k and k.get("ok") and goi[-1:] == [("/api/gui", None)], [k, goi])
    k = post("/api/gui", {"env": "PREPROD", "req": {}})
    check("/api/gui PREPROD không gõ env: can_go_env, không can_ma", k.get("can_go_env") == "PREPROD" and "can_ma" not in k, k)
    goi.clear()
    k = post("/api/gui", {"env": "SIT", "req": {}})
    check("/api/gui SIT không mã: can_ma như cũ", k.get("can_ma") is True and not goi, k)
    # 5. AC-621 (FR-238): /sm/fetch đã gỡ khỏi TYPE_ALWAYS
    U = "AC-621"
    check("TYPE_ALWAYS đúng bằng {/chay, /argo/sync, /argo/xoa, /sm/fetch-mot, /sm/day}",
          set(confirm.TYPE_ALWAYS) == {"/chay", "/argo/sync", "/argo/xoa", "/sm/fetch-mot", "/sm/day"}, sorted(confirm.TYPE_ALWAYS))
    for e in ("SIT", "PT", "UAT"):
        k = confirm.refusal("/sm/fetch-mot", {"env": e})
        check(f"/sm/fetch-mot ở {e} không gõ env: đòi gõ env", bool(k) and k.get("can_go_env") == e, k)
        check(f"/sm/fetch-mot ở {e} gõ đúng env: qua", confirm.refusal("/sm/fetch-mot", {"env": e, "xac_nhan": e}) is None)
finally:
    shutil.rmtree(T, ignore_errors=True)

print(("HONG " if sai else "ok   ") + f"{U} confirm_muc: {sai} hỏng")
sys.exit(1 if sai else 0)
