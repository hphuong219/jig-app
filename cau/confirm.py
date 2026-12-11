"""FR-171 (góp ý §0.4, Q-M2 chốt 30/11 theo prototype): luật xác nhận của mọi thao tác ghi, một chỗ cho cả cầu.

- Mã xác nhận CHỈ ở chỗ prototype hỏi: Jenkins Replay, Retrigger Helm, Rebuild, Trigger builds; Waiting Approve, Reject build; API gửi request ghi
  ở env thấp và ở PROD (FR-233, AC-366: PROD của API gõ tên env KÈM mã; PREPROD chỉ gõ tên env). Mã cầu đang nhớ hay Touch ID thay việc gõ mã (D-15, Q-C). GitLab, Argo, Secrets, SSH không hỏi mã: codes.check_code của các đường đó trả None
  (server.py đặt ngữ cảnh đường cho codes). Đường cần mã thì server kiểm mã TRƯỚC khi gọi hàm của màn, kể cả khi trang gửi thẳng (AC-264).
- Gõ tên env: mọi ghi ở PREPROD, PROD; thêm các đường prototype đòi gõ ở mọi env (Trigger, Sync, Fetch, Push, Reload secrets). Cầu so chữ hoa (M-SM7):
  trường `xac_nhan` của thân yêu cầu phải là tên env. Server kiểm cho đường mà env đọc được từ thân hay từ kế hoạch đã lập (ENV_FROM, PLAN_ENV của màn);
  đường mà env chỉ biết sau khi tra (duyệt build theo URL, Argo theo app) thì hàm của màn gọi typed(env, d) (Waiting, Argo dựng lại theo FR-176, FR-194).
- Câu báo tiếng Anh; trả kèm can_ma (thiếu hay sai mã) hay can_go_env (thiếu hay sai tên env) để trang mở lại đúng ô.
Màn thêm đường ghi mới: khai ở CODE / TYPE_ALWAYS / ENV_FROM dưới đây (phần chung, điều phối khung) để trang và cầu khớp nhau.
"""

from __future__ import annotations

HIGH = ("PREPROD", "PROD")

# Đường cần mã: "always" mọi env; "low" chỉ env không phải PREPROD, PROD; "low+prod" mọi env trừ PREPROD (API, FR-233 thay Q-M2).
# Mã nhớ (D-15) hay Touch ID vẫn qua: server gọi codes.check_code với mã rỗng, cầu đang nhớ thì cho đi. Tên 1.22 là khoá (cau/routes.canonical đổi tên mới về đây);
# đường mới của màn dựng lại (Replay, Helm, Rebuild) khai theo tên màn sẽ dùng.
CODE = {
    "/chay": "always",  # Jenkins Trigger builds (bước 2 drawer Trigger)
    "/jenkins/replay": "always", "/jenkins/helm": "always", "/jenkins/rebuild": "always",  # FR-182 đến FR-184
    "/duyet": "always", "/duyet/nhieu": "always", "/duyet/tu-choi": "always",  # Waiting Approve, Reject (FR-176)
    "/api/gui": "low+prod", "/api/luong": "low+prod",  # API gửi request ghi (AC-366)
}
# Đường prototype đòi gõ tên env ở MỌI env, không chỉ PREPROD, PROD
TYPE_ALWAYS = frozenset({"/chay", "/argo/sync", "/argo/xoa", "/sm/fetch", "/sm/fetch-mot", "/sm/day"})  # /argo/xoa: Reload secrets, Restart pods, Delete pod (env của kế hoạch); /sm/fetch-mot: Fetch của Secrets Midnight
# Env của yêu cầu đọc ở trường nào của thân (đường không có kế hoạch). Đường có kế hoạch: server đưa env của kế hoạch (routes.PLAN_ENV).
ENV_FROM = {"/sm/luu": "env", "/sm/xoa": "env", "/sm/them-thieu": "dich", "/sm/bo-qua": "env", "/sm/fetch-mot": "env", "/api/gui": "env", "/api/luong": "env"}

CODE_PLACES = "Jenkins (Replay, Retrigger Helm, Rebuild, Trigger builds), Waiting (Approve, Reject) and API write requests outside PREPROD"


def norm(env: object) -> str:
    return str(env or "").strip().upper()


def is_high(env: object) -> bool:
    return norm(env) in HIGH


def env_of(path: str, d: dict, plan_env: object = None) -> str | None:
    """Env của yêu cầu ghi: của kế hoạch (server tra), hay trường ENV_FROM của thân; None khi cầu chưa biết ở bước này."""
    if plan_env:
        return norm(plan_env)
    key = ENV_FROM.get(path)
    return norm(d.get(key)) if key and d.get(key) else None


def needs_code(path: str, d: dict, plan_env: object = None) -> bool:
    rule = CODE.get(path)
    if rule == "always":
        return True
    if rule == "low":
        e = env_of(path, d, plan_env)
        return not (e and e in HIGH)
    if rule == "low+prod":  # AC-366: env_of đã viết hoa, nên prod viết thường cũng đòi mã
        e = env_of(path, d, plan_env)
        return not (e and e in HIGH) or e == "PROD"
    return False


def typed(env: object, d: dict, always: bool = False) -> dict | None:
    """Tên env gõ ở trường xac_nhan có khớp không. Chỉ đòi ở PREPROD, PROD, hay khi always (đường TYPE_ALWAYS). None là qua."""
    e = norm(env)
    if not e or not (always or e in HIGH):
        return None
    if norm(d.get("xac_nhan")) == e:
        return None
    return {"loi": f"Type {e} to confirm. Nothing was sent.", "can_go_env": e}


def refusal(path: str, d: dict, plan_env: object = None) -> dict | None:
    """Chốt gõ tên env ở server cho đường biết env (thân hay kế hoạch). Đường không biết env ở đây thì hàm của màn gọi typed()."""
    e = env_of(path, d, plan_env)
    if e is None:
        return None
    return typed(e, d, path in TYPE_ALWAYS)
