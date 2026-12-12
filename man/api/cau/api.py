"""Cầu sang goi_api: trang API, biến theo env, gửi (AC-101 đến AC-103; FR-214 Midnight).

FR-214 (PRD Jig Midnight §4.8): trang dựng theo prototype (man/api/trang/api.{html,js,css}). Cầu thêm cho trang:
- view(): mỗi request mang cờ ghi (not is_read) và gql (thân JSON có "query"), cùng danh sách env của Project, để cây vẽ `W`, `GQL` như prototype;
- đường chỉ đọc /api/doc, /api/luong/doc: request đọc (GET, HEAD, query GraphQL) gửi thẳng như prototype và 1.22, không qua luật mã của
  /api/gui, /api/luong (cau/confirm.CODE áp cho cả đường, không biết request là đọc hay ghi). Request ghi gặp đường đọc thì bị từ chối với can_xn,
  trang hỏi xác nhận (FR-171: mã ở env thấp, gõ tên env ở PREPROD, PROD) rồi gửi lại qua /api/gui, /api/luong.
AC-387 (FR-239, PRD bỏ phiên PROD): không còn phiên PROD, đọc ở PROD đi qua. Ở PROD, request hay luồng dùng Keycloak mà C-PROD-1 Keycloak PROD
(kc_prod) đã biết là chưa sẵn sàng thì trả {loi, kc} và không gửi gì (chốt thứ hai sau nút tắt trên trang); chưa kiểm thì để get_kc_card kiểm.
"""

from __future__ import annotations

import json
from pathlib import Path

import du_an
from man.api.cau import goi_api

from cau import activity, codes, config
from man.api.cau import kc_prod

from nguon.aws import client as aws
PAGE_API = Path(__file__).resolve().parent.parent / "trang" / "api.html"  # khuôn trang (tests/ssh_luu.py kiểm script thường của nó); trang ghép ở cau/__init__.page


def env_secrets(env: str) -> dict:
    """{dịch vụ: {trường: giá trị}} trong tệp secret đã Fetch của env, cho biến {{dich-vu.TRUONG}} của trang API. Không ghi ra đâu."""
    e = env.lower()
    file = config.ROOT / "resources" / du_an.tag() / e / f"aws_secrets_{e}.json"
    if e not in config.SM_ENV or not file.is_file():
        return {}
    try:
        items = json.loads(file.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return {aws.key_of(x["secret_key"]): x["secret_value"] for x in items if isinstance(x, dict) and isinstance(x.get("secret_value"), dict) and x.get("secret_key")}


def env_name(env: object) -> str:
    """Env của Project khớp không phân biệt hoa thường (trang Midnight gửi chữ hoa, JIG_ENVS); lạ thì giữ nguyên để goi_api báo."""
    e = str(env or "")
    return next((str(x) for x in config.ENV_ORDER if str(x).upper() == e.upper()), e)


def is_gql(r: dict) -> bool:
    """Thân là tài liệu GraphQL ({"query": "…"}): cây ghi `GQL`, tab đầu là `Query` (prototype)."""
    try:
        d = json.loads(r.get("than") or "")
    except ValueError:
        return False
    return isinstance(d, dict) and isinstance(d.get("query"), str) and bool(d["query"].strip())


def view(k: dict) -> dict:
    """Câu trả lời có danh sách request (trang, lưu, xoá, nhập) mang thêm cờ ghi, gql của từng request và env của Project."""
    if isinstance(k, dict) and isinstance(k.get("req"), list):
        k["req"] = [{**r, "ghi": not goi_api.is_read(r), "gql": is_gql(r)} for r in k["req"]]
        k["envs"] = [str(e) for e in config.ENV_ORDER]
    return k


def api_vars(env: str) -> dict:
    """Tên biến dùng được cho env. Chỉ tên: giá trị secret không bao giờ ra trang."""
    env = env_name(env)
    if env not in config.ENV_ORDER:
        return {"ten": [], "secret": []}
    c = goi_api.config(du_an.code())
    return {"ten": sorted((c["bien"].get(env) or {}).keys()), "secret": sorted(f"{svc}.{t}" for svc, d in env_secrets(env).items() for t in d)[:800],
            "chay": goi_api.run_name(du_an.code(), env)}


def write_api(k: dict, env: str) -> None:
    """Request ghi đã rời Mac thì vào Nhật ký thao tác: phương thức và đường mẫu, mã HTTP, không có giá trị đã thay."""
    if k.get("ok") and k.get("ghi"):
        activity.log_action("api-call", "ok" if k["ma_http"] < 400 else "loi", env=env, doi_tuong=k["mau"], ghi_chu=f"HTTP {k['ma_http']}")
    elif k.get("da_gui"):
        activity.log_action("api-call", "khong_ro", env=env, doi_tuong=k.get("mau", ""), ghi_chu=k.get("loi", "")[:120])


def kc_refuse(env: str, uses: bool) -> dict | None:
    """AC-387: chốt Keycloak PROD ở cầu. Chỉ đọc kết quả đã có (không gọi mạng); chua_kiem đi qua (get_kc_card kiểm, có chốt chống khoá)."""
    if not uses or not goi_api.is_prod(env):
        return None
    row = kc_prod.project_status(du_an.code(), check=False)
    if row["trang_thai"] in ("san_sang", "chua_kiem", "khong_dung"):
        return None
    return {"loi": row["ly_do"] or "Keycloak PROD is not ready.", "kc": row}


def kc_after(env: str, uses: bool, k: dict) -> dict:
    """Gửi (hay luồng có bước lỗi) ở PROD với Keycloak mà không thành: kèm C-PROD-1 mới (vừa kiểm trong get_kc_card) để trang tắt nút ngay."""
    bad = isinstance(k, dict) and (not k.get("ok") or any(b.get("loi") for b in k.get("buoc") or []))
    if uses and bad and goi_api.is_prod(env) and "kc" not in k:
        row = kc_prod.project_status(du_an.code(), check=False)
        if row["trang_thai"] not in ("san_sang", "chua_kiem", "khong_dung"):
            k["kc"] = row
    return k


def _uses_req(x: dict) -> bool:
    return isinstance(x, dict) and str(x.get("xac_thuc") or "") == "kc"


def _uses_flow(env: str, ids: list) -> bool:
    return goi_api.kc_uses(goi_api.config(du_an.code()), [i for i in ids if isinstance(i, str)], env)


def api_flow(env: str, ids: list, confirm: str, confirm_code: str, stop_on_error: bool) -> dict:
    env = env_name(env)
    uses = _uses_flow(env, ids)
    refuse = kc_refuse(env, uses)
    if refuse:
        return refuse
    k = goi_api.run_flow(du_an.code(), env, ids, list(config.ENV_ORDER), env_secrets, confirm, lambda: codes.check_code(confirm_code), write_api, stop_on_error)
    return kc_after(env, uses, k)


def api_send(env: str, x: dict, confirm: str, confirm_code: str) -> dict:
    """Gửi một request của trang API. Request ghi đã gửi đi thì vào Nhật ký thao tác với phương thức và đường mẫu, không có giá trị đã thay."""
    env = env_name(env)
    uses = _uses_req(x)
    refuse = kc_refuse(env, uses)
    if refuse:
        return refuse
    k = goi_api.send(du_an.code(), env, x, list(config.ENV_ORDER), env_secrets, confirm, lambda: codes.check_code(confirm_code))
    write_api(k, env)
    return kc_after(env, uses, k)


def api_read(env: str, x: dict) -> dict:
    """FR-214: gửi một request ĐỌC (prototype: request đọc không có hộp xác nhận). Request ghi: {can_xn, ghi}, không gửi gì.
    AC-387: đọc ở PROD đi qua (không phiên PROD); chỉ request dùng Keycloak gặp chốt Keycloak PROD."""
    env = env_name(env)
    uses = _uses_req(x)
    refuse = kc_refuse(env, uses)
    if refuse:
        return refuse
    return kc_after(env, uses, goi_api.send(du_an.code(), env, x, list(config.ENV_ORDER), env_secrets, read_only=True))


def api_flow_read(env: str, ids: list, stop_on_error: bool) -> dict:
    """FR-214 (M-P4): chạy luồng chỉ có request đọc (kể cả bước Jig tự thêm). Có request ghi: {can_xn, ghi: số}, không gửi gì; trang hỏi một lần rồi gọi /api/luong."""
    env = env_name(env)
    uses = _uses_flow(env, ids)
    refuse = kc_refuse(env, uses)
    if refuse:
        return refuse
    k = goi_api.run_flow(du_an.code(), env, ids, list(config.ENV_ORDER), env_secrets, stop_on_error=stop_on_error, read_only=True)
    return kc_after(env, uses, k)
