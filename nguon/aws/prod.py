"""AC-382 (FR-238, PRD bỏ phiên PROD): phép kiểm C-PROD-1 của AWS PROD, đăng ký vào cau/prod_access (màn Secrets register lúc cầu nạp man/secret/cau).

- prod_ready(ws, nen=True) -> C-PROD-1 với nguon "aws", sua "setup:prod:aws". Không token, không value, không thông điệp thô.
  nen=True (prod_access gọi fn(ws) ở nền, như lúc mở app): chỉ đọc hạn trong cache SSO và kết quả sts đã nhớ (sso.sts_peek), KHÔNG chạy sts —
  trừ khi vừa có forget_prod() (Check của Setup, Retry hay mở PROD ở Secrets) trong MOI_TTL giây. nen=False: luôn hỏi sso.sts() (hàm của AC-355).
  Cache không nói được gì (access token quá hạn nhưng còn refreshToken) mà chưa có sts: giữ dòng đã biết (prod_access.peek), chưa có thì chua_kiem.
- who(arn): tên ngắn «người (role)» từ ARN assumed-role (chép từ hàm _who của module phiên PROD cũ, đã xoá ở AC-367).
- forget_prod(): quen của prod_access.forget("aws"): bỏ nhớ sts; lượt kiểm kế tiếp (trong MOI_TTL giây) hỏi sts.
- AC-416 (FR-244, D-80): AWS PROD «đã cấu hình» theo nguồn, không theo Project khai PROD. co_tep(tag): resources/<tag>/prod có tệp PROD đã lưu
  (aws_secrets_*.json trừ *.moi.json); cau_hinh(ws) = Setup gán profile PROD hoặc co_tep của một Project trong workspace (hàm co= của prod_access).
  profile PROD chỉ từ Setup › Workspaces: không lấy profile `locate` đã đo, không đoán tên (Q-S3).
"""

from __future__ import annotations

import re
import time

import cai_dat
import du_an

from cau import config, prod_access, workspaces
from nguon.aws import env_profile, sso

NGUON = "aws"
MOI_TTL = 20  # giây: sau forget_prod, phép kiểm ở nền vẫn hỏi sts (Check của Setup gọi forget rồi one(fresh) ngay sau đó)
_moi = {"luc": 0.0}  # lúc forget_prod gần nhất; chỉ một số, không token


def _row(trang_thai: str, ly_do: str = "", ma: str | None = None, danh_tinh: str | None = None) -> dict:
    return {"nguon": NGUON, "trang_thai": trang_thai, "ma": ma, "ly_do": "" if trang_thai == "san_sang" else ly_do, "danh_tinh": danh_tinh,
            "sua": "setup:prod:aws", "luc": int(time.time())}


def who(arn: str) -> str:
    """'arn:aws:sts::1:assumed-role/AWSReservedSSO_Dev_abc123def/u@x' → 'u@x (Dev)'; ARN khác dạng → ''."""
    m = re.search(r":assumed-role/([^/]+)/(.+)$", str(arn or ""))
    if not m:
        return ""
    return f"{m.group(2)[:80]} ({re.sub(r'^AWSReservedSSO_|_[0-9a-f]{8,}$', '', m.group(1))[:60]})"


def _danh_tinh(profile: str, arn: str = "") -> str:
    w = who(arn)
    return f"{profile} · {w}" if w else profile


def _setup_prod(ws: str) -> str:
    """Profile mà Setup › Workspaces gán cho PROD của workspace (env_profile, khoá ws; chưa có khoá thì bảng '' của All projects, Q-S2)."""
    d = env_profile.read()
    m = d[ws] if ws in d else d.get("", {})
    p = m.get("PROD", "") if isinstance(m, dict) else ""
    return p if isinstance(p, str) else ""


def profile_of(ws: str) -> str:
    """Profile PROD của workspace: chỉ Setup › Workspaces (AC-416, Q-S3: PROD không đi qua `locate` hay đoán tên)."""
    return _setup_prod(str(ws or ""))


def co_tep(tag: str) -> bool:
    """AC-416 (Q-S1): resources/<tag>/prod có tệp PROD đã lưu: aws_secrets_*.json (gồm .backup-, .fetch-, .tay-), trừ *.moi.json (tệp đang ghi).
    Chỉ glob, không tiến trình con, không mạng (cùng luật sm.secret_files). Tệp trong repo code không tính."""
    if not tag:
        return False
    try:
        return any(not p.name.endswith(".moi.json") for p in (config.ROOT / "resources" / str(tag) / "prod").glob("aws_secrets_*.json"))
    except OSError:
        return False


def cau_hinh(ws: str) -> bool:
    """AC-416 (FR-244): co(ws) của prod_access cho AWS: Setup gán profile PROD, hoặc một Project của workspace có tệp PROD đã lưu (Q-S4: mọi Project
    trong ws, không riêng Project đang mở). Workspace lạ → False. Rẻ: đọc JSON và glob."""
    ws = str(ws or "")
    if _setup_prod(ws):
        return True
    w = workspaces.find(ws)
    if not w:
        return False
    for c in w.get("du_an") or []:
        p = du_an.find(c)
        if p and co_tep(p.get("sm_tag") or ""):
            return True
    return False


def forget_prod() -> None:
    """quen của prod_access.forget("aws") (Check, Retry, mở PROD ở Secrets): bỏ nhớ sts (đăng nhập ở Terminal không phải chờ 60 s) và cho
    lượt kiểm kế tiếp trong MOI_TTL giây hỏi sts dù chạy ở nền."""
    sso.forget()
    _moi["luc"] = time.time()


def _from_sts(profile: str, r: dict) -> dict:
    if r["rc"] == 0:
        return _row("san_sang", danh_tinh=_danh_tinh(profile, r.get("arn", "")))
    if r["rc"] == 124:
        return _row("loi", "AWS did not answer. Try again.", "qua_gio")
    if r["rc"] == 127:
        return _row("loi", "Jig could not run the AWS CLI. Check the AWS tools in Setup.")
    return _row("het_phien", f"AWS sign-in has expired for {profile}.")


def prod_ready(ws: str, nen: bool = True) -> dict:
    ws = str(ws or "")
    if not prod_access.dung(ws, NGUON):
        return _row("khong_dung", "Not used in this workspace.")
    profile = profile_of(ws)
    if not profile:
        return _row("thieu", "No AWS profile is set for PROD. Choose one in Setup › Workspaces.", "chua_dat")
    if not cai_dat.aws_cli():
        return _row("thieu", "Install the AWS tools in Setup.")
    p = next((x for x in sso.profiles() if x["id"] == profile), None)  # không truyền check: không hỏi sts ở đây
    if not p:
        return _row("thieu", f"Profile {profile} is not in ~/.aws/config.", "chua_dat")
    if not nen or time.time() - _moi["luc"] < MOI_TTL:
        return _from_sts(profile, sso.sts(profile))
    seen = sso.sts_peek(profile)
    if seen:
        return _from_sts(profile, seen)
    if p["status"] == "ok":
        return _row("san_sang", danh_tinh=profile)
    if sso.refreshable(p["session"]):  # access token quá hạn mà CLI còn tự làm mới được: cache không nói được phiên còn hay không
        old = prod_access.peek(NGUON, ws)
        if old and old.get("trang_thai") in ("san_sang", "het_phien", "loi"):
            return {k: v for k, v in old.items() if k in prod_access.KHOA}
        return _row("chua_kiem", "AWS sign-in has not been checked yet. Press Check.")
    return _row("het_phien", f"AWS sign-in has expired for {profile}.")
