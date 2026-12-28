"""mam.py — tệp trạng thái ban đầu trong thư mục tạm: Project, workspace, địa chỉ, token giả, ~/.aws, secret, API, Activity. Gieo một lần mỗi thư mục, gieo lại khi tệp này đổi."""
from __future__ import annotations

import base64
import datetime
import hashlib
import json
import os
import time
from pathlib import Path

ME, HO = "khoalv", {"khoalv": "Khoa Le Van", "congnt": "Cong Nguyen", "thutt": "Thu Tran", "huypq": "Huy Pham"}  # người giả của prototype
DA, WS_EDUAI, WS_CFM = "eduai-workshop-adlc", "e0a1e0a1", "cf0acf0a"
ENVS = ["SIT", "PT", "UAT", "PREPROD"]  # PROD theo nguồn (địa chỉ PROD ở Setup), không khai ở Project
NHOM = "aehtechx/agentic-development/eduai/eduai-workshop-adlc"
API = ["ai-store", "assignment-practice", "bff-master-workshop", "bff-platform-console", "bff-workshop", "classroom-session", "eaw-conversation", "eaw-notification", "eaw-payment",
       "file-management", "identity-workspace", "learning-insights", "lesson-authoring", "organization-seats", "platform-operations"]
WEB = ["master-workshop-web", "platform-console", "workshop-web"]
CU = "legacy-reporting"  # repo không có app Argo, không có build
KEYS = ["DATABASE_URL", "REDIS_URL", "JWT_PUBLIC_KEY", "JWT_ISSUER", "LOG_LEVEL", "SENTRY_DSN", "S3_BUCKET", "OPENAI_API_KEY", "KAFKA_BROKERS", "HTTP_TIMEOUT_MS", "FEATURE_FLAGS",
        "SMTP_PASSWORD", "PAYMENT_WEBHOOK_SECRET", "CORS_ORIGINS"]


def bam(s: str) -> int:
    """Hàm băm của prototype: cùng tên thì cùng dữ liệu ở mọi lần chạy."""
    a = 7
    for c in s:
        a = (a * 31 + ord(c)) & 0xFFFFFFFF
    return a


def gia_tri(env: str, svc: str, k: str) -> str:
    e = env.lower()
    return {"DATABASE_URL": f"postgres://{svc}:mock@db.{e}.eduai.example:5432/{svc.replace('-', '_')}", "REDIS_URL": f"redis://redis.{e}.eduai.example:6379/0", "JWT_ISSUER": f"https://id.{e}.eduai.example",
            "LOG_LEVEL": "info" if e != "sit" else "debug", "SENTRY_DSN": f"https://mock@sentry.eduai.example/{bam(svc + e) % 900}", "S3_BUCKET": f"eduai-{e}-{svc}", "HTTP_TIMEOUT_MS": "3000",
            "KAFKA_BROKERS": f"kafka.{e}.eduai.example:9092", "FEATURE_FLAGS": '{"streaming":true}', "CORS_ORIGINS": f"https://{e}.eduai.example"}.get(k, f"mock-{e}-{bam(svc + k) % 99999:05d}")


def secret(env: str, svc: str) -> dict:
    """Secret giả trên «AWS»: {field: value}."""
    h, e = bam("eduai" + svc), bam(env + svc)
    ds = [k for i, k in enumerate(KEYS) if (h >> i) & 1 or i < 3]
    if env != "SIT" and e % 4 == 0:  # vài env thiếu một field so với SIT: Compare envs có việc để sửa
        ds.pop(3 + e % max(1, len(ds) - 3) if len(ds) > 3 else -1)
    return {k: gia_tri(env, svc, k) for k in ds}


def ten_secret(env: str, svc: str) -> str:
    return f"eduai/{env.lower()}/{svc}"


def ghi(p: Path, x, moc: float | None = None) -> None:
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(x if isinstance(x, str) else json.dumps(x, ensure_ascii=False, indent=1), encoding="utf-8")
    p.chmod(0o600)
    if moc:
        os.utime(p, (moc, moc))


def jwt(gio: float) -> str:
    b = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")  # noqa: E731
    return f"{b({'alg': 'none'})}.{b({'exp': int(time.time() + gio * 3600), 'sub': ME})}.mock-signature"


def cache_sso(phien: str, gio: float = 24 * 30) -> None:
    """Phiên SSO giả còn hạn, có refreshToken: màn nói «Signed in» mà không cần hỏi AWS."""
    het = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=gio)
    ghi(Path(os.environ["CAU_AWS_SSO_CACHE"]) / (hashlib.sha1(phien.encode()).hexdigest() + ".json"), {"expiresAt": het.strftime("%Y-%m-%dT%H:%M:%SZ"), "accessToken": "mock", "refreshToken": "mock"})


def _project(goc: Path) -> None:
    repos = {r: {"nhom": n, "jenkins": f"AEH/agentic-development/{{env}}/eduai/eduai-workshop-adlc/{n}/{r}", "gitlab": f"{NHOM}/{n}/{r}"}
             for n, ds in (("boundaries", API + [CU]), ("experiences", WEB)) for r in ds}
    khuon = {"kieu": "node", "quet": {"luc": "2026-12-22 09:12", "phien_ban": 1},
             "repos": {r: {"muc": "co_the", "khuon": "web" if r in WEB else "node", "ly_do": "", "bang_chung": ["src/config.ts"]} for r in API + WEB + [CU]}}
    ghi(goc / "du-an.json", {"dang": DA, "ds": [{"ma": DA, "ten": DA, "mau": 2, "sm_tag": "eduai", "doi_chieu": True, "gitlab_nhom": NHOM, "envs": ENVS, "repos": repos, "khuon": khuon}]})
    cc = ["cho", "jenkins", "git", "argo", "secret", "ssh", "api"]
    ghi(goc / "workspace.json", {"dang": WS_EDUAI, "ds": [{"ma": WS_EDUAI, "ten": "EduAI", "mau": 1, "du_an": [DA], "cong_cu": cc}, {"ma": WS_CFM, "ten": "CFM", "mau": 2, "du_an": ["classforme"], "cong_cu": cc}]})


def _aws(cfg: Path) -> None:
    ds, dong = [("eduai-nonprod", "aeh", "412788901123", "DevOpsEngineer"), ("eduai-uat", "aeh", "412788901124", "DevOpsEngineer"), ("eduai-preprod", "aeh-preprod", "412788901125", "ReadOnlySecrets"),
                ("eduai-prod", "aeh", "412788901126", "ReadOnlySecrets"), ("cfm-nonprod", "aeh", "190233847562", "DevOpsEngineer")], []
    for ten, url in (("aeh", "https://aeh.awsapps.com/start"), ("aeh-preprod", "https://aeh-preprod.awsapps.com/start")):
        dong.append(f"[sso-session {ten}]\nsso_start_url = {url}\nsso_region = ap-southeast-1\n")
    for ten, phien, acc, vai in ds:
        dong.append(f"[profile {ten}]\nsso_session = {phien}\nsso_account_id = {acc}\nsso_role_name = {vai}\nregion = ap-southeast-1\n")
    ghi(Path(os.environ["AWS_CONFIG_FILE"]), "\n".join(dong))
    cache_sso("aeh")  # aeh-preprod chưa đăng nhập: để thử Sign in ở Secrets
    m = {"SIT": "eduai-nonprod", "PT": "eduai-nonprod", "UAT": "eduai-uat", "PREPROD": "eduai-preprod", "PROD": "eduai-prod"}
    ghi(Path(os.environ["CAU_AWS_ENV_TEP"]), {WS_EDUAI: m, "": m, WS_CFM: {e: "cfm-nonprod" for e in ENVS}})


def _secret(goc: Path) -> None:
    """Tệp đã Fetch trên máy: SIT đủ gần hết và lệch vài field với AWS, PT, UAT, PROD mỗi env một phần; kèm bản backup."""
    now = time.time()
    for i, e in enumerate(("SIT", "PT", "UAT", "PROD")):
        d = goc / "resources/eduai" / e.lower()
        muc = []
        for j, s in enumerate(API):
            if e != "SIT" and bam(e + s) % 13 == 0:
                continue
            v = secret(e, s)
            if j % 5 == 2:
                v.pop(sorted(v)[-1])
            if j % 6 == 1:
                v["LOG_LEVEL"] = "warn"
            if j % 7 == 3:
                v["SMTP_PASSWORD"] = ""
            muc.append({"secret_key": ten_secret(e, s), "secret_value": v})
        ghi(d / f"aws_secrets_{e.lower()}.json", muc, now - (40 + i * 190) * 60)
        for k in range(2 if e == "SIT" else 1):
            t = now - (2 + k * 3 + i) * 86400
            ghi(d / f"aws_secrets_{e.lower()}.backup-{time.strftime('%Y-%m-%d-%H%M', time.localtime(t))}.json", muc[:-1 - k], t)


def _api(port: int) -> None:
    import du_an
    from man.api.cau import goi_api

    r = lambda ten, m, d, than=None: {"name": ten, "request": {"method": m, "url": "{{baseUrl}}" + d, **({"header": [{"key": "Content-Type", "value": "application/json"}], "body": {"mode": "raw", "raw": than}} if than else {})}}  # noqa: E731
    gql = json.dumps({"query": "query Session($id: ID!) { session(id: $id) { id title status learners { id name } } }", "variables": {"id": "ss_51"}}, indent=2)
    bo = {"info": {"name": "EduAI workshop", "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"}, "variable": [{"key": "baseUrl", "value": "https://sit.eduai.example"}], "item": [
        {"name": "bff-workshop", "item": [r("Health", "GET", "/bff-workshop/health"), r("Active sessions", "GET", "/bff-workshop/v1/sessions/active?limit=2"),
                                          r("Create session", "POST", "/bff-workshop/v1/sessions", '{\n  "title": "Smoke test {{$timestamp}}",\n  "lessonId": "{{lessonId}}"\n}'), r("Session by id", "POST", "/bff-workshop/graphql", gql)]},
        {"name": "lesson-authoring", "item": [r("Drafts of a lesson", "GET", "/lesson-authoring/v1/lessons/{{lessonId}}/drafts"), r("Publish lesson", "PUT", "/lesson-authoring/v1/lessons/{{lessonId}}/publish", '{\n  "rev": 12\n}')]},
        {"name": "identity-workspace", "item": [r("Me", "GET", "/identity/v1/me"), r("Remove member", "DELETE", "/identity/v1/workspaces/eduai/members/u_test")]}]}
    envs = [*ENVS, "PROD"]
    with du_an.scope(DA):
        goi_api.import_postman(DA, bo, envs, "SIT")
        k = goi_api.save_settings(DA, {"goc": {e: f"http://127.0.0.1:{port}/gia-api/{e.lower()}" for e in envs}, "bien": {e: {"lessonId": "ls_204", "orgId": "eduai"} for e in envs}, "kc": {}}, envs)
    if k.get("loi"):
        raise RuntimeError("mock API seed: " + k["loi"])


def _nhat_ky() -> None:
    """Activity và History: vài dòng hôm nay và hôm qua, đúng khuôn cau/activity.log_action."""
    now = time.time()
    ds = [(1500, "trigger", "UAT", "classroom-session", "v2.4.0", "ok", "congnt", ""), (1440, "approve", "UAT", "classroom-session", "#360", "ok", ME, ""), (1310, "argo-sync", "SIT", "learning-insights", "", "ok", ME, ""),
          (420, "fetch", "SIT", "", "eduai-nonprod", "ok", ME, "15 secrets merged into aws_secrets_sit.json"), (300, "save", "SIT", "", "aws_secrets_sit.json", "ok", ME, "2 fields"),
          (250, "push", "SIT", "", "eduai-nonprod", "loi", ME, "0/1 pushed"), (190, "merge-mr", "", "learning-insights", "!203", "ok", "thutt", "fix/LI-90-tz -> develop"), (95, "tag", "", "bff-workshop", "v1.12.5", "ok", ME, ""),
          (62, "reject", "PREPROD", "eaw-payment", "#214", "ok", ME, "Webhook secret missing"), (31, "trigger", "SIT", "file-management", "c0ffee12", "ok", "congnt", ""), (12, "trigger", "SIT", "eaw-notification", "9e8fd664", "ok", ME, ""),
          (7, "api-call", "SIT", "", "GET /bff-workshop/health", "ok", ME, "HTTP 200"), (3, "trigger", "SIT", "assignment-practice", "5be1c0a9", "ok", ME, "")]
    dong = [json.dumps({"luc": time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(now - p * 60)), "du_an": DA, "thao_tac": t, "ket_qua": kq, "env": e, "repo": r, "doi_tuong": o, "ref": o if r else "", "gate": "", "ghi_chu": g, "nguoi": u},
                       ensure_ascii=False) for p, t, e, r, o, kq, u, g in ds]
    ghi(Path(os.environ["CAU_THAO_TAC"]), "\n".join(dong) + "\n")


def gieo(port: int, ma: str) -> None:
    t = Path(os.environ["JIG_MOCK_THU_MUC"])
    dau, ban = t / "da-gieo", hashlib.sha1(Path(__file__).read_bytes()).hexdigest()
    if dau.exists() and dau.read_text() == ban:  # nạp lại vì sửa giao diện: giữ nguyên những gì người dùng đã lưu
        return
    goc = Path(os.environ["DEVOPS_TOOL_HOME"])
    _project(goc)
    _aws(t)
    _secret(goc)
    ghi(Path(os.environ["CAU_SETUP_TEP"]), {"ten": HO[ME], "to_chuc": "AEH TechX", "ve_thap": True})
    import du_an
    import keychain
    import to_chuc
    from cau import codes

    du_an.apply(du_an.find(DA))  # gói cau nạp trước khi có tệp: đặt lại Project đang dùng
    codes.save_code(ma)
    to_chuc.save({"gitlab": "https://gitlab.corp.example", "aws": "https://aeh.awsapps.com/start", "jenkins": "https://jenkins.corp.example", "jenkins_prod": "https://jenkins-prod.corp.example",
                  "argo": "https://argocd.corp.example", "argo_prod": "https://argocd-prod.corp.example"})
    for k, v in (("GITLAB_PAT", "glpat-mock-not-a-token"), ("JENKINS_NONPROD_TOKEN", ME + ":mock"), ("JENKINS_PROD_TOKEN", ME + ":mock"), ("ARGO_NONPROD_TOKEN", jwt(24 * 6)), ("ARGO_PROD_TOKEN", jwt(24 * 6))):
        keychain.put(k, v)
    _api(port)
    _nhat_ky()
    dau.write_text(ban)
