"""AC-387 (FR-239, PRD bỏ phiên PROD): phép kiểm C-PROD-1 của Keycloak PROD cho màn API và sổ đăng ký cau/prod_access.

Cấu hình Keycloak là MỘT bộ cho mỗi Project (server, client, user, pass, client_secret), realm theo env (goi_api.config). Ở đây chỉ đọc nó và gọi
goi_api.kc_login: password grant (KC_TIMEOUT), chốt chống khoá tài khoản (kết quả tu_choi giữ tới khi lưu Settings hay Check again, không tự
gọi lại Keycloak), memo 10 phút khi sẵn sàng. Không có token, mật khẩu hay client secret trong kết quả.
- project_status(code, fresh, check): C-PROD-1 của một Project. check=False, fresh=False: không gọi mạng (chưa kiểm thì chua_kiem).
- status(ws, fresh): hàm đăng ký với prod_access, gộp mọi Project của workspace (ca xấu nhất). prod_access chỉ gọi nó khi fresh (nen=False):
  mở app không gọi Keycloak (AC-370).
- co(ws) (AC-415, FR-243, Q-415-1): «đã cấu hình» của nguồn keycloak trong prod_access = có Project của workspace với kc.server và kc.realm.PROD.
  Chỉ đọc api.json: không mạng, không thread, không tiến trình con, không tệp secret.
"""

from __future__ import annotations

import du_an

from cau import workspaces
from man.api.cau import goi_api

XAU = ("tu_choi", "thieu", "loi", "chua_kiem", "san_sang")  # thứ tự gộp: đầu là xấu nhất
KHONG_DUNG = "No Keycloak PROD settings in API."


def co(ws: str) -> bool:
    """AC-415 (Q-415-1): Keycloak PROD đã cấu hình cho workspace khi một Project của nó có kc.server và kc.realm.PROD khác rỗng. Chỉ đọc api.json."""
    w = workspaces.find(str(ws or "")) or {}
    for code in w.get("du_an") or []:
        kc = goi_api.config(str(code))["kc"]
        if str(kc.get("server") or "").strip() and str((kc.get("realm") or {}).get(du_an.PROD) or "").strip():
            return True
    return False


def project_status(code: str, fresh: bool = False, check: bool = True) -> dict:
    """C-PROD-1 Keycloak PROD của một Project. khong_dung: Project không dùng Keycloak (không request kc, không server, không realm PROD).
    AC-415 (D-80): màn API luôn có PROD, nên Project không khai PROD vẫn được kiểm như mọi Project.
    fresh: bỏ kết quả cũ rồi gọi Keycloak (Check again). check: gọi Keycloak khi chưa có kết quả (mở PROD ở API). Cả hai False: chỉ đọc kết quả."""
    from man.api.cau import api  # api nạp module này: nạp muộn để tránh vòng

    with du_an.scope(code):
        env = du_an.PROD
        c = goi_api.config(code)
        if not (goi_api.kc_uses(c, env=env) or c["kc"]["server"] or c["kc"]["realm"].get(env)):
            return goi_api.kc_row("khong_dung", KHONG_DUNG)
        if fresh:
            goi_api.kc_forget(code, env)
        with goi_api.lock:
            run = {k: v[0] for k, v in (goi_api.run_vars.get((code, env)) or {}).items()}
        var, memo = {**(c["bien"].get(env) or {}), **run}, {}

        def sec():
            if "v" not in memo:
                memo["v"] = api.env_secrets(env) or {}
            return memo["v"]
        _, row = goi_api.kc_login(code, env, c, var, sec, "check" if fresh or check else "peek")
    return row


def status(ws: str, fresh: bool = False) -> dict:
    """C-PROD-1 của workspace: ca xấu nhất trong các Project dùng Keycloak PROD; ly_do nêu Project khi có hơn một Project áp dụng;
    danh_tinh: các danh tính khác nhau, tối đa 3. ws truyền tường minh (luồng nền của prod_access không có contextvar của yêu cầu)."""
    w = workspaces.find(str(ws or "")) or {}
    rows = []
    for code in w.get("du_an") or []:
        try:
            r = project_status(code, fresh=fresh, check=False)
        except Exception:  # noqa: BLE001 — Project vừa mất hay tệp hỏng: không làm hỏng cả dòng
            r = goi_api.kc_row("loi", "Jig could not check Keycloak PROD.")
        if r["trang_thai"] != "khong_dung":
            rows.append((code, r))
    if not rows:
        return goi_api.kc_row("khong_dung", KHONG_DUNG)
    code, worst = min(rows, key=lambda x: XAU.index(x[1]["trang_thai"]) if x[1]["trang_thai"] in XAU else 2)
    out = dict(worst)
    if len(rows) > 1 and out["trang_thai"] != "san_sang":
        p = du_an.find(code) or {}
        out["ly_do"] = f"Project {p.get('ten') or code}: {out['ly_do']}"
    who = []
    for _, r in rows:
        if r.get("danh_tinh") and r["danh_tinh"] not in who:
            who.append(r["danh_tinh"])
    out["danh_tinh"] = ", ".join(who[:3]) or None
    return out
