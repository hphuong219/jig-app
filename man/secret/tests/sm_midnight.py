#!/usr/bin/env python3
"""sm_midnight.py — PRD Jig Midnight §4.6, AC-293 đến AC-297 (FR-200 đến FR-204), phần cầu của màn Secrets dựng theo prototype.

    python3 man/secret/tests/sm_midnight.py

Không gọi AWS, không mạng: ~/.aws/config và cache SSO ở HOME tạm; `aws` giả (CAU_AWS) in mã thiết bị; lệnh boto3 của Jig (nguon/aws/sm_boto.py) chạy với
một gói boto3 giả đặt trước trên PYTHONPATH (đo «chỉ in tên, không in value» trên chính mã thật); cầu gọi nguon/aws/sm_ds qua CAU_AWS_BOTO_PY trỏ tệp
bọc ghi lại từng lời gọi. Value đều giả, có dấu riêng để soi trong mọi phản hồi, nhật ký, tệp tạm.
"""
import datetime
import hashlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

G = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-sm-midnight-"))
DAU = "GIA-TRI-BI-MAT-7Q"  # dấu của mọi value giả: không được thấy ở phản hồi đọc danh sách, nhật ký, tệp ngoài tệp secret
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:500] if not ok else ""))
    sai += not ok


# ── AWS giả: tệp «aws.json» giữ secret của account: tên → {tags, value} ──
AWS = T / "aws.json"
AWS.write_text(json.dumps({
    "sit/classforme/order": {"tags": {"ProvisionedBy": "infra/classforme/order"}, "value": {"DB_URL": DAU + "-db", "JWT_KEY": DAU + "-jwt", "NEW_KEY": DAU + "-new"}},
    "sit/classforme/notification": {"tags": {"ProvisionedBy": "infra/classforme-core/notification"}, "value": {"SMTP_PASSWORD": DAU + "-smtp"}},
    "uat/classforme/order": {"tags": {"ProvisionedBy": "infra/classforme/order"}, "value": {"DB_URL": DAU + "-uat"}},
    "sit/lms/api": {"tags": {"ProvisionedBy": "infra/lms/api"}, "value": {"X": DAU + "-lms"}},
    "sit/eduai/web": {"tags": {"ProvisionedBy": "infra/eduai/web"}, "value": {"Y": DAU + "-edu"}},
    "other-no-env": {"tags": {}, "value": {"Z": DAU}},
}), encoding="utf-8")
FB = T / "boto3gia"
(FB / "boto3").mkdir(parents=True)
(FB / "botocore").mkdir()
(FB / "botocore" / "__init__.py").write_text("", encoding="utf-8")
(FB / "botocore" / "exceptions.py").write_text("""
class BotoCoreError(Exception): pass
class ClientError(Exception):
    def __init__(self, code, msg=''):
        self.response = {'Error': {'Code': code, 'Message': msg}}
class SSOTokenLoadError(BotoCoreError): pass
""", encoding="utf-8")
(FB / "boto3" / "__init__.py").write_text(f"""
import json, datetime, os, sys, time
from botocore.exceptions import ClientError, SSOTokenLoadError
AWS = {str(AWS)!r}
LOG = {str(T / "boto.log")!r}
class _P:
    def __init__(self, c): self.c = c
    def paginate(self, **k):
        if sys.argv[1:2] == ['probe']:  # AC-516: lượt dò nền không ghi boto.log (ca khác đếm dòng list), chỉ secret khớp Filters name
            n = [v for f in k.get('Filters') or [] for v in f['Values']]
            yield {{'SecretList': [{{'Name': x}} for x in json.load(open(AWS)) if any(x.startswith(v) for v in n)]}}
            return
        open(LOG, 'a').write('list\\n')
        yield {{'SecretList': [{{'Name': n, 'ARN': 'arn:aws:secretsmanager:ap-southeast-1:111122223333:secret:' + n, 'Tags': [{{'Key': a, 'Value': b}} for a, b in s['tags'].items()],
                                 'LastChangedDate': datetime.datetime(2026, 11, 30, tzinfo=datetime.timezone.utc)}} for n, s in json.load(open(AWS)).items()]}}
class _C:
    def __init__(self, prof):
        if os.environ.get('BOTO_GIA_HET') == prof: raise SSOTokenLoadError('expired')
    def get_paginator(self, n): return _P(self)
    def get_secret_value(self, SecretId):
        open(LOG, 'a').write('get ' + SecretId + '\\n')
        a = json.load(open(AWS))
        if SecretId not in a: raise ClientError('ResourceNotFoundException', 'nope')
        if SecretId in os.environ.get('BOTO_GIA_CAM_DOC', '').split(','): raise ClientError('AccessDeniedException', 'User is not authorized to perform: secretsmanager:GetSecretValue')
        return {{'SecretString': json.dumps(a[SecretId]['value'])}}
    def put_secret_value(self, **k):  # AC-383: không đường nào của Jig được gọi tới đây để thử quyền
        open(LOG, 'a').write('put ' + str(k.get('SecretId')) + '\\n')
        return {{}}
class _STS:  # AC-383: sts giả cho lệnh quyen. Lệnh who (sso.sts, AC-355): theo AWS_STS ok (ghi lại cache +60 phút, như boto3 làm mới bằng refreshToken) | ok-giu | het | treo
    def __init__(self, prof): self.p = prof
    def get_caller_identity(self):
        if sys.argv[1:2] == ['probe']:  # AC-516: cùng boto3 với who: phiên theo cache SSO, quá hạn thì theo AWS_STS (không ghi nhật ký)
            import configparser, datetime, hashlib
            c = configparser.RawConfigParser(); c.read(os.environ['AWS_CONFIG_FILE'])
            f = os.path.join(os.path.expanduser('~/.aws/sso/cache'), hashlib.sha1(c.get('profile ' + self.p, 'sso_session').encode()).hexdigest() + '.json')
            try: con = datetime.datetime.fromisoformat(json.load(open(f))['expiresAt'].replace('Z', '+00:00')) > datetime.datetime.now(datetime.timezone.utc)
            except Exception: con = False
            if not con and os.environ.get('AWS_STS', 'het') not in ('ok', 'ok-giu'): raise SSOTokenLoadError('expired')
            return {{'UserId': 'AROA:u@x', 'Account': '111', 'Arn': 'arn:aws:sts::111:assumed-role/AWSReservedSSO_Dev_abc/u@x'}}
        if sys.argv[1:2] != ['who']:
            open(LOG, 'a').write('sts\\n')
            return {{'Arn': 'arn:aws:sts::111122223333:assumed-role/AWSReservedSSO_ProdOps_abc123/u@x'}}
        open({str(T / "aws_cli.log")!r}, 'a').write('who --profile ' + self.p + '\\n')
        m = os.environ.get('AWS_STS', 'het')
        if m == 'treo': time.sleep(30)
        if m not in ('ok', 'ok-giu'):
            sys.stderr.write('invalid_grant: Invalid refresh token provided STDERR-STS-KHONG-GHI\\n'); raise SSOTokenLoadError('expired')
        if m == 'ok':
            import configparser, datetime, hashlib
            c = configparser.RawConfigParser(); c.read(os.environ['AWS_CONFIG_FILE'])
            s = c.get('profile ' + self.p, 'sso_session')
            d = os.path.expanduser('~/.aws/sso/cache'); os.makedirs(d, exist_ok=True)
            exp = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(minutes=60)).strftime('%Y-%m-%dT%H:%M:%SZ')
            json.dump({{'expiresAt': exp, 'accessToken': 'AT-GIA-TOKEN-9K', 'refreshToken': 'RT-GIA-TOKEN-9K'}}, open(os.path.join(d, hashlib.sha1(s.encode()).hexdigest() + '.json'), 'w'))
        return {{'UserId': 'AROA:u@x', 'Account': '111', 'Arn': 'arn:aws:sts::111:assumed-role/AWSReservedSSO_Dev_abc/u@x'}}
class _IAM:  # AC-383: BOTO_GIA_IAM=cam → GetRole AccessDenied; BOTO_GIA_CAM_GHI: tên bị implicitDeny, BOTO_GIA_CAM_ORG: tên bị SCP chặn
    def get_role(self, RoleName):
        open(LOG, 'a').write('get_role ' + RoleName + '\\n')
        if os.environ.get('BOTO_GIA_IAM') == 'cam': raise ClientError('AccessDenied', 'not authorized to perform: iam:GetRole')
        return {{'Role': {{'Arn': 'arn:aws:iam::111122223333:role/aws-reserved/sso.amazonaws.com/' + RoleName}}}}
    def simulate_principal_policy(self, PolicySourceArn, ActionNames, ResourceArns, Marker=None):
        open(LOG, 'a').write('simulate ' + str(len(ResourceArns)) + ' ' + ','.join(ActionNames) + (' marker' if Marker else '') + '\\n')
        cam, org = os.environ.get('BOTO_GIA_CAM_GHI', '').split(','), os.environ.get('BOTO_GIA_CAM_ORG', '').split(',')
        half = ResourceArns[1:] if Marker else ResourceArns[:1]  # trang 1 một ARN, trang 2 phần còn lại: đo phân trang
        res = [{{'EvalActionName': ActionNames[0], 'EvalResourceName': r, 'EvalDecision': 'implicitDeny' if r.split(':secret:')[-1] in cam + org else 'allowed',
                 **({{'OrganizationsDecisionDetail': {{'AllowedByOrganizations': False}}}} if r.split(':secret:')[-1] in org else {{}})}} for r in half]
        return {{'EvaluationResults': res, 'IsTruncated': not Marker and len(ResourceArns) > 1, **({{}} if Marker else {{'Marker': 'm2'}})}}
class Session:
    def __init__(self, profile_name=None, region_name=None): self.p = profile_name
    def client(self, n): return _STS(self.p) if n == 'sts' else _IAM() if n == 'iam' else _C(self.p)
""", encoding="utf-8")
WRAP = T / "boto_wrap.py"  # cầu gọi tệp này; nó chạy nguon/aws/sm_boto.py thật với boto3 giả
WRAP.write_text(f"""
import os, runpy, sys
sys.path.insert(0, {str(FB)!r})
open({str(T / "goi.log")!r}, 'a').write(' '.join(sys.argv[1:]) + '\\n')
sys.argv = [{str(G / "nguon/aws/sm_boto.py")!r}] + sys.argv[1:]
runpy.run_path(sys.argv[0], run_name='__main__')
""", encoding="utf-8")
# aws CLI giả: --version theo AWS_VER (mặc định 2.15.0, AC-357), mỗi lần ghi một dòng vào aws_ver.log (AC-705); sso login --use-device-code in mã thiết bị, không cờ (PKCE) thì không có mã; rồi chờ (AWS_GIA: ok | treo)
AWSCLI = T / "bin" / "aws"
AWSCLI.parent.mkdir()
AWSCLI.write_text(f"""#!{sys.executable}
import os, sys, time, hashlib, json, datetime
a = sys.argv[1:]
if a == ['--version']: open({str(T / "aws_ver.log")!r}, 'a').write('--version\\n'); print('aws-cli/' + os.environ.get('AWS_VER', '2.15.0') + ' Python/3.11'); sys.exit(0)
open({str(T / "aws_cli.log")!r}, 'a').write(' '.join(a) + '\\n')
print('Attempting to automatically open the SSO authorization page in your default browser.', flush=True)
if '--use-device-code' in a:
    print('Then enter the code:', flush=True)
    print('', flush=True)
    print('WXKD-PLQM', flush=True)
else:  # PKCE (AC-357): CLI mở trình duyệt, in URL có state ngẫu nhiên, không có mã thiết bị
    print('https://oidc.ap-southeast-1.amazonaws.com/authorize?response_type=code&code_challenge_method=S256&state=ABCD-EFGH', flush=True)
print('OUTPUT-KHONG-DUOC-GHI-LAI', flush=True)
if os.environ.get('AWS_GIA') == 'treo': time.sleep(60)
time.sleep(1.2)
s = a[a.index('--sso-session') + 1]
d = os.path.expanduser('~/.aws/sso/cache'); os.makedirs(d, exist_ok=True)
exp = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=8)).strftime('%Y-%m-%dT%H:%M:%SZ')
json.dump({{'expiresAt': exp, 'accessToken': 'tok'}}, open(os.path.join(d, hashlib.sha1(s.encode()).hexdigest() + '.json'), 'w'))
""", encoding="utf-8")
AWSCLI.chmod(0o755)
(T / ".aws").mkdir()
(T / ".aws" / "config").write_text("""[sso-session aeh]
sso_start_url = https://aeh.awsapps.com/start
sso_region = ap-southeast-1

[sso-session other]
sso_start_url = https://other.awsapps.com/start
sso_region = ap-southeast-1

[profile cfm-nonprod]
sso_session = aeh
sso_account_id = 301877645120
sso_role_name = Developer
region = ap-southeast-1

[profile cfm-preprod]
sso_session = other
sso_account_id = 301877649981
sso_role_name = Developer
region = ap-southeast-1

[profile cfm-prod]
sso_session = nocache
sso_account_id = 622019348870
sso_role_name = ProdSecretsRead
region = ap-southeast-1
""", encoding="utf-8")
CACHE = T / ".aws" / "sso" / "cache"
CACHE.mkdir(parents=True)


def put_cache(session: str, minutes: float | None) -> None:
    f = CACHE / (hashlib.sha1(session.encode()).hexdigest() + ".json")
    if minutes is None:
        f.write_text(json.dumps({"accessToken": "x"}), encoding="utf-8")  # ca biên: cache không có expiresAt
        return
    exp = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(minutes=minutes)
    f.write_text(json.dumps({"expiresAt": exp.strftime("%Y-%m-%dT%H:%M:%SZ"), "accessToken": "x"}), encoding="utf-8")


put_cache("aeh", 130.5)   # ok, 2h 10m
put_cache("other", -5)    # expired
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_AWS_BOTO_PY=str(WRAP), CAU_AWS_ENV_TEP=str(T / "aws-env.json"), CAU_AWS=str(AWSCLI), CAU_DOI_CHIEU_PY=str(T / "khong-co.py"), AWS_CONFIG_FILE=str(T / ".aws/config"), PYTHONDONTWRITEBYTECODE="1")
(T / "goc").mkdir()
(T / "cfg").mkdir()

try:
    import du_an  # noqa: E402
    from cau import config  # noqa: E402
    from man.secret.cau import midnight, sm  # noqa: E402
    from nguon.aws import sso  # noqa: E402

    if hasattr(du_an, "pin"):
        du_an.pin()
    sm.start_compare = lambda *a, **k: {"loi": "off in test"}
    TAG = du_an.tag()
    from cau import workspaces  # noqa: E402
    from nguon.aws import env_profile  # noqa: E402
    WS = workspaces.active()["ma"]  # D-76 S6: Setup › Workspaces lưu {ENV: profile} theo mã workspace đang mở (env_profile), Secrets đọc đúng chỗ đó

    def gan(m: dict) -> None:
        (T / "aws-env.json").write_text(json.dumps({WS: m} if m else {}), encoding="utf-8")

    def gan_them(e: str, p: str | None) -> None:
        m = dict(env_profile.read().get(WS, {}))
        if p:
            m[e] = p
        else:
            m.pop(e, None)
        gan(m)

    # ── AC-293 (FR-200): chỉ tên profile; thời gian còn lại từ expiresAt; env từ Setup ──
    k = midnight.profiles()
    ids = [p["id"] for p in k["profile"]]
    check("AC-293", "liệt kê profile của ~/.aws/config", set(ids) == {"cfm-nonprod", "cfm-preprod", "cfm-prod"} or set(ids) <= {"cfm-nonprod", "cfm-preprod", "cfm-prod"}, k)
    check("AC-293", "chỉ tên profile: không có account id trong phản hồi (Q-G6)", "301877645120" not in json.dumps(k) and all("acct" not in p for p in k["profile"]), k)
    st = {p["id"]: (p["status"], p["left"]) for p in sso.profiles()}
    check("AC-293", "phiên ok kèm phút còn lại theo expiresAt (2h 10m)", st["cfm-nonprod"][0] == "ok" and 128 <= st["cfm-nonprod"][1] <= 130, st)
    check("AC-293", "cache quá hạn: Session expired; không có cache: Not signed in", st["cfm-preprod"] == ("expired", 0) and st["cfm-prod"] == ("none", 0), st)
    put_cache("nocache", None)
    check("AC-293", "ca biên: cache SSO không có expiresAt là chưa đăng nhập, không lỗi", dict((p["id"], p["status"]) for p in sso.profiles())["cfm-prod"] == "none")
    (CACHE / (hashlib.sha1(b"nocache").hexdigest() + ".json")).unlink()
    cur = du_an.current()
    cur.pop("aws_profile", None)
    gan({"SIT": "cfm-nonprod", "PT": "cfm-nonprod", "UAT": "cfm-nonprod", "PREPROD": "cfm-nonprod"})
    k = midnight.profiles()
    envs = {p["id"]: p["envs"] for p in k["profile"]}
    check("D-76 AC-317 S6", "Setup › Workspaces gán cả 4 env (env_profile), Project không có aws_profile: Secrets theo Setup, co_setup",
          envs == {"cfm-nonprod": [e for e in ("SIT", "PT", "UAT", "PREPROD") if e in midnight.project_envs()]} and k["co_setup"] is True, [envs, k["co_setup"]])
    cur["aws_profile"] = {"SIT": "cfm-prod"}  # trường cũ của Project không còn là nguồn
    check("D-76 S6", "trường aws_profile của Project không còn là nguồn", {p["id"]: p["envs"] for p in midnight.profiles()["profile"]} == envs)
    cur.pop("aws_profile")
    gan({"SIT": "cfm-nonprod", "UAT": "cfm-nonprod", "PREPROD": "cfm-preprod"})
    (T / "aws-env.json").write_text(json.dumps({**env_profile.read(), "ws-khac": {"SIT": "cfm-preprod"}}), encoding="utf-8")
    k = midnight.profiles()
    envs = {p["id"]: p["envs"] for p in k["profile"]}
    check("AC-293", "env của profile lấy từ Setup › Workspaces (env_profile, M-SM5); profile ngoài bảng không thuộc workspace", envs == {"cfm-nonprod": ["SIT", "UAT"], "cfm-preprod": ["PREPROD"]} and k["co_setup"], envs)
    check("D-76 AC-317 S1", "Setup đã gán profile hết phiên (cfm-preprod): vẫn liệt kê kèm env để Sign in", any(p["id"] == "cfm-preprod" and p["status"] == "expired" and p["envs"] == ["PREPROD"] for p in k["profile"]), k["profile"])
    check("D-76 S6", "badge shared: profile mà workspace khác cũng gán ở Setup", {p["id"]: p["shared"] for p in k["profile"]} == {"cfm-nonprod": False, "cfm-preprod": True}, k["profile"])
    check("D-76 S3", "Setup đã gán thì không chạy locate, không báo loi_do", k.get("loi_do") == {} and not k.get("dang_do"), k)
    gan({"SIT": "cfm-nonprod", "UAT": "cfm-nonprod", "PREPROD": "cfm-preprod"})
    # D-76: Setup chưa gán → `locate` (chạy nền) quyết env của profile, xét từng env; env không dò ra mới đoán theo tên. Lỗi 2.0.0: account của
    # SIT/UAT mang tên không chứa env (ở đây cfm-prod) bị bỏ, màn chỉ còn PREPROD.
    # AC-516 (FR-276): dò bằng MỘT tiến trình `sm_boto probe` mỗi lượt cho mọi env (sm_ds.probe), thay `locate` của skill mỗi env một lần.
    sds = midnight.sm_ds
    luu_setup, luu_probe, goi = dict(env_profile.read().get(WS, {})), sds.probe, []
    THAP = [e.lower() for e in midnight.project_envs() if e != "PROD"]  # E-S21: đúng tập env env_map đưa vào _locate (env của Project trừ PROD)

    def cho_do() -> None:
        for _ in range(100):
            if not midnight.profiles().get("dang_do"):
                return
            time.sleep(0.05)

    def gia_probe(items, envs):
        goi.append(list(envs))
        time.sleep(0.2)
        return {"env": {e: (["cfm-prod"] if e in ("sit", "uat") else []) for e in envs}, "sts": []}

    for _ in range(200):  # lượt dò thật của các ca trên (Setup trống) còn chạy thì chờ xong, kẻo nó ghi _loc_at sau khi xoá
        if not any(midnight._loc_run.get(e.upper()) for e in THAP):
            break
        time.sleep(0.05)
    sds.probe = gia_probe
    midnight._loc_at.clear()
    midnight._loc_run.clear()
    midnight.profiles(True)  # Setup đã gán (gan ở trên)
    time.sleep(0.3)
    check("AC-516 e", "Setup đã gán: không gọi probe", goi == [], goi)
    gan({})  # tệp Setup rỗng: hành vi D-76 (dò rồi đoán tên)
    try:
        k1 = midnight.profiles()
        cho_do()
        k2 = midnight.profiles()
        envs2 = {p["id"]: p["envs"] for p in k2["profile"]}
        check("D-76", "lần đầu trả ngay (dang_do) không chờ dò", k1.get("dang_do") is True, k1.get("dang_do"))
        check("AC-516 a", f"lượt đầu của {len(THAP)} env: đúng 1 lần probe, mang đủ các env (không PROD)", goi == [THAP] and "prod" not in THAP and len(THAP) >= 3, goi)
        check("D-76", "dò xong: SIT, UAT theo profile probe chứng minh dù tên không mang env; PREPROD đoán theo tên",
              envs2.get("cfm-prod") == [e for e in ("SIT", "UAT") if e in midnight.project_envs()] and envs2.get("cfm-preprod") == ["PREPROD"] and not k2.get("dang_do"), envs2)
        check("D-76", "profile theo thứ tự env: profile có SIT đứng trước profile PREPROD", [p["id"] for p in k2["profile"]][0] == "cfm-prod" and [p["id"] for p in k2["profile"]][-1] == "cfm-preprod", [p["id"] for p in k2["profile"]])
        check("AC-516", "mọi env đã dò đều ghi aws.measured, kể cả tập rỗng", all(e in sm.aws.measured for e in THAP) and sm.aws.measured.get("pt", {1}) == set(), dict(sm.aws.measured))
        n = len(goi)
        midnight.profiles()
        check("D-76", "dò đệm theo Project: mở lại trang không dò lại", len(goi) == n, goi)
        midnight.profiles(True)
        cho_do()
        check("D-76", "Refresh (moi) dò lại, vẫn một lần probe cho cả lượt", len(goi) == n + 1 and goi[-1] == THAP, goi)

        # S1: dò bỏ qua profile chưa đăng nhập (st sso, như skill aws_sm.py cmd_locate), tên không mang env → trước đây bị lọc, không có nút Sign in
        def chi_nonprod(items, envs):
            goi.append(list(envs))
            return {"env": {e: (["cfm-nonprod"] if e == "sit" else []) for e in envs}, "sts": []}

        sds.probe = chi_nonprod
        midnight.profiles(True)
        cho_do()
        k3 = midnight.profiles()
        p3 = {p["id"]: (p["envs"], p["status"]) for p in k3["profile"]}
        check("D-76 S1", "profile chưa đăng nhập (none), dò không chứng minh, tên không mang env: vẫn liệt kê, env rỗng, để Sign in",
              p3.get("cfm-prod") == ([], "none") and "SIT" in p3.get("cfm-nonprod", ([], ""))[0], p3)
        check("D-76 S1", "profile chưa đăng nhập mà không env nào đứng sau profile có env", [p["id"] for p in k3["profile"]][-1] == "cfm-prod", [p["id"] for p in k3["profile"]])

        # S3 (viết lại theo AC-516): tiến trình dò hỏng → MỌI env của lượt nhận cùng một câu lỗi, đã che account id; aws.measured cũ giữ nguyên
        sds.probe = lambda items, envs: (goi.append(list(envs)), {"loi": "Not finished after 240 s. account 301877645120"})[1]
        sm.aws.measured["sit"] = {"cfm-nonprod"}
        midnight.profiles(True)
        cho_do()
        k4 = midnight.profiles()
        ld = k4.get("loi_do") or {}
        check("D-76 S3", "probe hỏng: loi_do cùng một câu cho mọi env đang dò (SIT, PT, UAT, PREPROD)",
              sorted(ld) == sorted(e.upper() for e in THAP) and len(set(ld.values())) == 1 and "240 s" in ld.get("SIT", ""), ld)
        check("D-76 S3", "câu lỗi không lộ account id (Q-G6)", "301877645120" not in json.dumps(k4), ld)
        check("D-76 S3", "lần dò hỏng không xoá profile đã chứng minh trước đó", "cfm-nonprod" in sm.aws.measured.get("sit", ()), dict(sm.aws.measured))
        # S3 qua sm_ds.probe thật: tiến trình rc 1 (Traceback) hay 124 → cùng câu cho mọi env, đã che account id
        sds.probe = luu_probe
        luu_run = sds._run
        sds._run = lambda *a, **kw: (1, "", "Traceback (most recent call last):\nbotocore.exceptions.X: account 301877645120 denied\n")
        try:
            midnight.profiles(True)
            cho_do()
            ld = midnight.profiles().get("loi_do") or {}
            check("D-76 S3", "sm_ds.probe: rc 1 → dòng cuối stderr, cùng câu mọi env, che account id",
                  sorted(ld) == sorted(e.upper() for e in THAP) and len(set(ld.values())) == 1 and "denied" in ld.get("UAT", "") and "301877645120" not in json.dumps(ld), ld)
            sds._run = lambda *a, **kw: (124, "", "Not finished after 240 s.")
            midnight.profiles(True)
            cho_do()
            ld = midnight.profiles().get("loi_do") or {}
            check("D-76 S3", "sm_ds.probe: quá giờ (124) → «did not answer in time» cho mọi env", len(ld) == len(THAP) and all("in time" in v for v in ld.values()), ld)
        finally:
            sds._run = luu_run
        sds.probe = gia_probe
        midnight.profiles(True)
        cho_do()
        check("D-76 S3", "dò lại ổn: hết loi_do", midnight.profiles().get("loi_do") == {}, midnight.profiles().get("loi_do"))

        # S2: trang gọi /sm/profile?moi=1 sau Sign in; nếu lượt dò cũ (bắt đầu trước khi đăng nhập) còn chạy thì dò thêm đúng một lượt sau nó
        luot = []

        def cham(items, envs):
            luot.append(list(envs))
            time.sleep(0.3)
            return {"env": {}, "sts": []}

        sds.probe = cham
        midnight.profiles(True)
        time.sleep(0.1)
        n = len(luot)
        midnight.profiles(True)  # đến khi lượt đầu còn chạy
        cho_do()
        check("D-76 S2", "Refresh khi đang dò: dò thêm đúng một lượt sau lượt đang chạy (lượt cũ có thể bắt đầu trước khi Sign in)",
              n == 1 and luot == [THAP, THAP], luot)

        # (d) AC-516: profile có sts thành công trong lượt dò → sso.remember; sso.sts(p) sau đó trúng bản nhớ, không chạy lệnh who
        ARN = "arn:aws:sts::622019348870:assumed-role/AWSReservedSSO_ProdSecretsRead_x/u@x"
        sds.probe = lambda items, envs: {"env": {e: [] for e in envs}, "sts": [("cfm-prod", ARN, "622019348870"), ("khong-trong-config", ARN, "1")]}
        os.environ["AWS_STS"] = "het"
        midnight.profiles(True)  # forget() mọi sts rồi dò
        cho_do()
        log = T / "aws_cli.log"
        truoc = log.read_text(encoding="utf-8").count("who --profile cfm-prod") if log.exists() else 0
        r = sso.sts("cfm-prod")
        sau = log.read_text(encoding="utf-8").count("who --profile cfm-prod") if log.exists() else 0
        check("AC-516 d", "sau lượt dò: sso.sts(p) trúng bản nhớ remember (không chạy who), rc 0, arn của lượt dò", sau == truoc and r["rc"] == 0 and r["arn"] == ARN, [truoc, sau, r])
        check("AC-516 d", "profile ngoài ~/.aws/config trong kết quả dò: không ghi", sso.sts_peek("khong-trong-config") is None)
        sso.forget("cfm-prod")
        check("E-S20", "remember(p, '', '') không ghi (chỉ rc=0)", sso.remember("cfm-prod", "", "", time.time(), sso.sts_gen("cfm-prod")) is False and sso.sts_peek("cfm-prod") is None)
        # E-S20: sts fresh xong SAU khi lượt dò bắt đầu → remember không đè
        luc0, g0 = time.time(), sso.sts_gen("cfm-prod")
        time.sleep(0.01)
        os.environ["AWS_STS"] = "ok-giu"
        moi = sso.sts("cfm-prod", fresh=True)
        ghi = sso.remember("cfm-prod", ARN, "622019348870", luc0, g0)
        check("E-S20", "sts(fresh) xong sau lúc dò bắt đầu: remember không đè kết quả mới hơn", ghi is False and moi["rc"] == 0 and sso.sts_peek("cfm-prod")["arn"] == moi["arn"] != ARN, [ghi, moi, sso.sts_peek("cfm-prod")])
        # E-S20: forget() giữa lượt dò → remember không ghi; forget profile khác không chặn
        sso.forget()
        luc0, g0 = time.time(), sso.sts_gen("cfm-prod")
        sso.forget("cfm-prod")
        check("E-S20", "forget(p) giữa lượt dò: remember không ghi", sso.remember("cfm-prod", ARN, "1", luc0, g0) is False and sso.sts_peek("cfm-prod") is None)
        luc0, g0 = time.time(), sso.sts_gen("cfm-prod")
        sso.forget()
        check("E-S20", "forget() mọi profile giữa lượt dò: remember không ghi", sso.remember("cfm-prod", ARN, "1", luc0, g0) is False and sso.sts_peek("cfm-prod") is None)
        luc0, g0 = time.time(), sso.sts_gen("cfm-prod")
        sso.forget("cfm-nonprod")
        check("E-S20", "forget profile khác: remember vẫn ghi", sso.remember("cfm-prod", ARN, "1", luc0, g0) is True and sso.sts_peek("cfm-prod")["arn"] == ARN)

        def dua_forget(items, envs):  # Refresh/Sign in (forget) đến lúc tiến trình dò còn chạy: kết quả sts của lượt cũ không vào bản nhớ
            time.sleep(0.1)
            sso.forget()
            return {"env": {e: [] for e in envs}, "sts": [("cfm-prod", ARN, "622019348870")]}

        sds.probe = dua_forget
        midnight.profiles(True)
        cho_do()
        check("E-S20", "forget() giữa lượt dò của midnight: sso.sts_peek(p) rỗng sau lượt", sso.sts_peek("cfm-prod") is None, sso.sts_peek("cfm-prod"))
        os.environ.pop("AWS_STS", None)
        sso.forget()
    finally:
        sds.probe = luu_probe
        gan(luu_setup)
        sm.aws.measured.clear()
    lbl = subprocess.run(["node", "-e", "const m=s=>s>=60?`${Math.floor(s/60)}h ${s%60}m left`:`${s}m left`;console.log(m(130)+'|'+m(59))"], capture_output=True, text=True).stdout.strip()
    src = (G / "man/secret/trang/sm.js").read_text(encoding="utf-8")
    check("AC-293", "trang: khuôn «<h>h <m>m left» / «<m>m left» như prototype, đếm lùi mỗi phút (setInterval 60000) rồi Session expired",
          lbl == "2h 10m left|59m left" and "m >= H ? `${Math.floor(m / H)}h ${m % H}m left` : `${m}m left`)" in src and "60000" in src and "p.status = 'expired'" in src, lbl)

    # ── AC-294 (FR-201): mã thiết bị hiện trên trang; output không ra đĩa hay nhật ký; Cancel; hết 300 giây ──
    r = sso.start("cfm-preprod")
    check("AC-294", "Sign in chạy aws sso login --sso-session <session của profile> --use-device-code", r.get("ok") and "--sso-session other --use-device-code" in r.get("lenh", ""), r)
    for _ in range(50):
        if sso.view().get("pha") in ("wait", "xong", "loi"):
            break
        time.sleep(0.1)
    v = sso.view()
    check("AC-294", "pha wait có mã thiết bị XXXX-XXXX đọc từ stdout", v.get("pha") == "wait" and v.get("ma") == "WXKD-PLQM", v)
    for _ in range(60):
        if sso.view().get("pha") in ("xong", "loi"):
            break
        time.sleep(0.1)
    v = sso.view()
    check("AC-294", "xong: pha xong, không còn mã, có phút còn lại của phiên thật", v.get("pha") == "xong" and "ma" not in v and v.get("left", 0) > 400, v)
    check("AC-294", "đăng nhập một sso-session: profile cùng session ok", dict((p["id"], p["status"]) for p in sso.profiles())["cfm-preprod"] == "ok")
    leak = [str(p) for p in T.rglob("*") if p.is_file() and p.name not in ("aws",) and p.suffix != ".py" and "OUTPUT-KHONG-DUOC-GHI-LAI" in p.read_text(encoding="utf-8", errors="ignore")]
    check("AC-294", "output của aws sso login không ghi ra đĩa hay nhật ký (chỉ giữ mã trong bộ nhớ)", not leak and "OUTPUT-KHONG" not in json.dumps(sso.login), leak)
    os.environ["AWS_GIA"] = "treo"
    sso.start("cfm-nonprod")
    time.sleep(0.6)
    sso.cancel()
    for _ in range(50):
        if not sso._child.get("p"):
            break
        time.sleep(0.1)
    check("AC-294", "Cancel giết tiến trình con, pha huy, không câu lỗi", not sso._child.get("p") and sso.view().get("pha") == "huy" and not sso.view().get("loi"), sso.view())
    os.environ["AWS_GIA"] = "treo"
    sso.start("cfm-nonprod")
    sso.cancel()  # ca biên: Cancel tới trước khi tiến trình con kịp mở
    for _ in range(40):
        if not sso._child.get("p") and not sso._lock.locked():
            break
        time.sleep(0.1)
    check("AC-294", "ca biên Cancel ngay sau Sign in (trước khi aws kịp mở): tiến trình vẫn bị giết, khoá nhả, Sign in lại được",
          not sso._child.get("p") and not sso._lock.locked() and sso.view().get("pha") == "huy", [sso.view(), sso._lock.locked()])
    sso.LOGIN_LIMIT = 1
    sso.start("cfm-nonprod")
    for _ in range(60):
        if sso.view().get("pha") == "loi":
            break
        time.sleep(0.1)
    check("AC-294", "ca biên hết trần thời gian: tiến trình bị giết, câu lỗi «did not finish in … minutes»", sso.view().get("pha") == "loi" and "did not finish" in sso.view().get("loi", "") and not sso._child.get("p"), sso.view())
    os.environ.pop("AWS_GIA")
    sso.LOGIN_LIMIT = 300
    put_cache("other", -5)

    # ── AC-357 (FR-229): CLI ≥ 2.22 đăng nhập PKCE (không --use-device-code, trang không có mã); CLI < 2.22 giữ device code; Cancel và trần 300 giây ở cả hai ──
    LOG357 = T / "aws_cli.log"

    def lan_login() -> list[str]:
        return [x for x in (LOG357.read_text().splitlines() if LOG357.exists() else []) if x.startswith("sso login")]

    def cho357(pha: tuple) -> dict:
        for _ in range(80):
            if sso.view().get("pha") in pha:
                break
            time.sleep(0.1)
        return sso.view()

    try:
        check("AC-357", "đọc phiên bản: 2.43.3 → (2, 43); 2.22.0 ≥ 2.22; 2.21.9 < 2.22; dòng lạ → (0, 0) (coi là cũ)",
              sso._cli_version("aws-cli/2.43.3 Python/3.13.7 Darwin/24 exe/arm64") == (2, 43) and sso._cli_version("aws-cli/2.22.0 P") >= sso.PKCE_FROM
              and sso._cli_version("aws-cli/2.21.9 P") < sso.PKCE_FROM and sso._cli_version("garbage") == (0, 0) and sso._cli_version("") == (0, 0))
        for ver, pkce in (("2.43.3", True), ("2.22.0", True), ("2.21.9", False), ("garbage", False)):
            os.environ["AWS_VER"] = ver
            sso.forget_version()  # AC-705: cùng tệp aws giả, chỉ đổi AWS_VER → bỏ nhớ phiên bản
            put_cache("other", -5)
            sso.forget()
            LOG357.write_text("")
            r = sso.start("cfm-preprod")
            v = cho357(("wait", "xong", "loi"))
            ma_luc_cho = v.get("ma")
            xong = cho357(("xong", "loi"))
            argv = lan_login()
            if pkce:
                check("AC-357", f"CLI {ver}: argv không có --use-device-code; lenh cũng không; view có pkce", r.get("ok") and argv == ["sso login --sso-session other"]
                      and "--use-device-code" not in r.get("lenh", "") and r.get("pkce") is True and v.get("pkce") is True, [ver, r, argv])
                check("AC-357", f"CLI {ver}: pha wait không có mã (output PKCE có chuỗi giống mã cũng không lấy), xong bình thường",
                      v.get("pha") == "wait" and "ma" not in v and not sso.login.get("ma") and xong.get("pha") == "xong" and "ma" not in xong, [v, xong])
            else:
                check("AC-357", f"CLI {ver}: argv có --use-device-code, view pkce False", argv == ["sso login --sso-session other --use-device-code"]
                      and r.get("lenh", "").endswith("--use-device-code") and r.get("pkce") is False and v.get("pkce") is False, [ver, r, argv])
                check("AC-357", f"CLI {ver}: pha wait có mã thiết bị như AC-294", v.get("pha") == "wait" and ma_luc_cho == "WXKD-PLQM" and xong.get("pha") == "xong", [v, xong])
        leak = [str(p) for p in T.rglob("*") if p.is_file() and p.name != "aws" and p.suffix != ".py"
                and any(m in p.read_text(encoding="utf-8", errors="ignore") for m in ("OUTPUT-KHONG-DUOC-GHI-LAI", "code_challenge_method"))]
        check("AC-357", "PKCE: output của aws sso login (URL, dòng khác) không ghi ra đĩa hay nhật ký", not leak and "code_challenge" not in json.dumps(sso.login), leak)
        for ver in ("2.43.3", "2.15.0"):
            os.environ["AWS_VER"] = ver
            sso.forget_version()  # AC-705
            os.environ["AWS_GIA"] = "treo"
            put_cache("other", -5)
            sso.start("cfm-preprod")
            cho357(("wait",))
            sso.cancel()
            for _ in range(50):
                if not sso._child.get("p") and not sso._lock.locked():
                    break
                time.sleep(0.1)
            check("AC-357", f"CLI {ver}: Cancel giết tiến trình con, pha huy, không câu lỗi, khoá nhả",
                  not sso._child.get("p") and not sso._lock.locked() and sso.view().get("pha") == "huy" and not sso.view().get("loi"), sso.view())
            sso.LOGIN_LIMIT = 1
            sso.start("cfm-preprod")
            v = cho357(("loi",))
            for _ in range(30):
                if not sso._lock.locked():
                    break
                time.sleep(0.1)
            check("AC-357", f"CLI {ver}: hết trần thời gian → tiến trình bị giết, «did not finish in … minutes»",
                  v.get("pha") == "loi" and "did not finish" in v.get("loi", "") and not sso._child.get("p"), v)
            sso.LOGIN_LIMIT = 300
    finally:
        os.environ.pop("AWS_VER", None)
        os.environ.pop("AWS_GIA", None)
        sso.forget_version()  # AC-705
        sso.LOGIN_LIMIT = 300
        sso.forget()
        put_cache("other", -5)

    # ── AC-705 (FR-316): Sign in nhớ phiên bản AWS CLI theo (realpath, mtime, cỡ); đổi đích symlink (brew upgrade) thì đọc lại; (0, 0) không nhớ ──
    VLOG = T / "aws_ver.log"
    AWS_THAT = T / "bin" / "aws705"  # tệp thật sau symlink; CAU_AWS trỏ vào symlink như /opt/homebrew/bin/aws
    AWS_LINK = T / "bin" / "aws-link"
    cau_aws_cu = os.environ.get("CAU_AWS")

    def lan_ver() -> int:
        return len(VLOG.read_text().splitlines()) if VLOG.exists() else 0

    def sign_in(ver: str) -> dict:
        os.environ["AWS_VER"] = ver
        put_cache("other", -5)
        sso.forget()
        r = sso.start("cfm-preprod")
        cho357(("xong", "loi"))
        for _ in range(30):
            if not sso._lock.locked():
                break
            time.sleep(0.1)
        return r

    try:
        AWS_THAT.write_text(AWSCLI.read_text())
        AWS_THAT.chmod(0o755)
        if AWS_LINK.exists() or AWS_LINK.is_symlink():
            AWS_LINK.unlink()
        AWS_LINK.symlink_to(AWS_THAT)
        os.environ["CAU_AWS"] = str(AWS_LINK)
        sso.forget_version()
        VLOG.write_text("")
        r1 = sign_in("2.43.3")
        r2 = sign_in("2.43.3")
        check("AC-705", "hai lần Sign in liền nhau: `aws --version` chạy 1 lần, lần hai vẫn PKCE",
              lan_ver() == 1 and r1.get("pkce") is True and r2.get("pkce") is True, [lan_ver(), r1.get("pkce"), r2.get("pkce")])
        r3 = sign_in("2.15.0")  # cùng tệp, AWS_VER đổi nhưng khoá không đổi → vẫn dùng bản nhớ (chứng minh là nhớ, không phải đọc lại)
        check("AC-705", "cùng tệp aws (khoá không đổi): không chạy lại `aws --version`", lan_ver() == 1 and r3.get("pkce") is True, [lan_ver(), r3.get("pkce")])
        AWS2 = T / "bin" / "aws705-2"  # brew upgrade: đích mới, symlink trỏ lại
        AWS2.write_text(AWSCLI.read_text())
        AWS2.chmod(0o755)
        AWS_LINK.unlink()
        AWS_LINK.symlink_to(AWS2)
        r4 = sign_in("2.15.0")
        check("AC-705", "đổi đích symlink (brew upgrade): chạy lại `aws --version`, cờ theo bản mới (device code)",
              lan_ver() == 2 and r4.get("pkce") is False and r4.get("lenh", "").endswith("--use-device-code"), [lan_ver(), r4])
        AWS2.write_text(AWSCLI.read_text() + "\n# doi co\n")  # khoá mới: tệp đổi cỡ
        r5 = sign_in("garbage")
        r6 = sign_in("garbage")
        check("AC-705", "đọc ra (0, 0) (in rác) → không nhớ, lần sau chạy lại `aws --version`", lan_ver() == 4 and r5.get("pkce") is False and r6.get("pkce") is False, [lan_ver(), r5, r6])
        r7 = sign_in("2.43.3")
        check("AC-705", "sau (0, 0) mà CLI đọc được: nhớ lại bản mới", lan_ver() == 5 and r7.get("pkce") is True and len(sso._ver_nho) == 1, [lan_ver(), r7, sso._ver_nho])
        sso.forget()
        check("AC-705", "forget() (sau mỗi lần đăng nhập) không bỏ nhớ phiên bản", len(sso._ver_nho) == 1, sso._ver_nho)
    finally:
        os.environ.pop("AWS_VER", None)
        if cau_aws_cu is None:
            os.environ.pop("CAU_AWS", None)
        else:
            os.environ["CAU_AWS"] = cau_aws_cu
        sso.forget_version()
        sso.forget()
        put_cache("other", -5)

    # ── AC-355 (FR-228): cache SSO quá hạn (access token ~1 giờ) mà phiên còn: sts rc=0 thì ok, không «Session expired», Sign in không mở sso login ──
    LOG = T / "aws_cli.log"

    def dong(cmd: str) -> int:
        return sum(1 for x in (LOG.read_text().splitlines() if LOG.exists() else []) if x.startswith(cmd))

    def cho_login() -> dict:
        for _ in range(80):
            if sso.view().get("pha") in ("xong", "loi", "huy"):
                break
            time.sleep(0.1)
        return sso.view()

    luu355 = dict(env_profile.read().get(WS, {}))
    gan({"SIT": "cfm-nonprod", "UAT": "cfm-preprod", "PREPROD": "cfm-preprod"})  # cfm-preprod (session other, cache quá hạn) có secret UAT để /sm/ds ra danh sách
    phan_hoi = []
    try:
        sso.forget()
        LOG.write_text("")
        os.environ["AWS_STS"] = "ok"
        k = midnight.profiles()
        phan_hoi.append(k)
        p = next(x for x in k["profile"] if x["id"] == "cfm-preprod")
        check("AC-355", "cache quá hạn + sts rc=0: profile ok, left None (không «Session expired», không số)", p["status"] == "ok" and p["left"] is None, p)
        d355 = midnight.secrets("cfm-preprod", True)
        phan_hoi.append(d355)
        check("AC-355", "/sm/ds trả danh sách (không dang_nhap)", not d355.get("loi") and [x["name"] for x in d355.get("own", [])] == ["uat/classforme/order"], d355)
        check("AC-355", "không chạy sso login; sts (boto3, lệnh who) đúng --profile", dong("sso login") == 0 and "who --profile cfm-preprod" in LOG.read_text(), LOG.read_text())
        check("AC-355", "cfm-nonprod (cache còn hạn) không hỏi sts", "--profile cfm-nonprod" not in LOG.read_text(), LOG.read_text())

        # memo 60 giây theo profile; Refresh (moi) bỏ nhớ
        put_cache("other", -5)
        sso.forget()
        LOG.write_text("")
        os.environ["AWS_STS"] = "ok-giu"  # ok mà không ghi lại cache: lần hai chỉ còn memo giữ «ok»
        a1, a2 = midnight.profiles(), midnight.profiles()
        st2 = [next(x for x in v["profile"] if x["id"] == "cfm-preprod")["status"] for v in (a1, a2)]
        check("AC-355", "hai lần profiles() trong 60 giây: một dòng sts (memo), cả hai ok", dong("who") == 1 and st2 == ["ok", "ok"], [LOG.read_text(), st2])
        midnight.profiles(True)
        check("AC-355", "Refresh (moi): hỏi sts lại → hai dòng", dong("who") == 2, LOG.read_text())
        os.environ["AWS_STS"] = "het"
        sso.forget()
        LOG.write_text("")
        b1, b2 = midnight.profiles(), midnight.profiles()
        check("AC-355", "sts rc≠0 cũng nhớ 60 giây (không chạy lại mỗi lần mở trang)", dong("who") == 1, LOG.read_text())

        # sts rc≠0: «Session expired»; Sign in chạy sso login
        p = next(x for x in b2["profile"] if x["id"] == "cfm-preprod")
        check("AC-355", "sts rc≠0: profile expired (trang «Session expired»)", p["status"] == "expired" and p["left"] == 0, p)
        d355 = midnight.secrets("cfm-preprod", True)
        phan_hoi.append(d355)
        check("AC-355", "sts rc≠0: /sm/ds báo đăng nhập", d355.get("dang_nhap") is True, d355)
        r = sso.start("cfm-preprod")
        v = cho_login()
        phan_hoi += [r, v]
        check("AC-355", "sts rc≠0: Sign in hỏi sts (fresh) rồi chạy sso login", v.get("pha") == "xong" and dong("sso login") == 1 and dong("who") == 2, [v, LOG.read_text()])

        # Sign in khi sts rc=0: không mở sso login, pha xong
        put_cache("other", -5)
        LOG.write_text("")
        os.environ["AWS_STS"] = "ok"
        r = sso.start("cfm-preprod")
        v = cho_login()
        phan_hoi += [r, v]
        check("AC-355", "Sign in: sts rc=0 thì xong ngay, KHÔNG chạy sso login", v.get("pha") == "xong" and dong("sso login") == 0 and dong("who") == 1, [v, LOG.read_text()])
        check("AC-355", "Sign in xong do sts: left None (không biết hạn phiên, trang không ghi «valid for»)", "left" in v and v["left"] is None, v)

        # AC-665: sts rc=0 nhờ credential role CLI giữ ở ~/.aws/cli/cache, token SSO vẫn hết (cache không được ghi lại) → vẫn chạy sso login như Setup
        # AC-701: sts single-flight không được làm Sign in gộp vào lượt cũ: fresh=True luôn chạy who mới (đếm who == 1 mỗi lần dưới đây)
        put_cache("other", -5)
        sso.forget()
        LOG.write_text("")
        os.environ["AWS_STS"] = "ok-giu"
        r = sso.start("cfm-preprod")
        v = cho_login()
        phan_hoi += [r, v]
        check("AC-665", "Sign in: sts rc=0 mà cache SSO vẫn quá hạn sau sts → chạy đúng một sso login --sso-session other",
              v.get("pha") == "xong" and dong("sso login") == 1 and "sso login --sso-session other" in LOG.read_text() and dong("who") == 1, [v, LOG.read_text()])
        # đối chứng: sts rc=0 và cache còn hạn (CLI vừa làm mới token) → không sso login
        put_cache("other", 45)
        sso.forget()
        LOG.write_text("")
        r = sso.start("cfm-preprod")
        v = cho_login()
        phan_hoi += [r, v]
        check("AC-665", "đối chứng: sts rc=0 và cache SSO còn hạn → xong, KHÔNG chạy sso login", v.get("pha") == "xong" and dong("sso login") == 0 and dong("who") == 1, [v, LOG.read_text()])
        # ca biên: cache không có expiresAt (không đọc ra hạn) mà sts rc=0 → coi như không làm mới được → sso login
        put_cache("other", None)
        sso.forget()
        LOG.write_text("")
        sso.start("cfm-preprod")
        v = cho_login()
        check("AC-665", "ca biên: cache không đọc ra hạn, sts rc=0 → vẫn chạy sso login", v.get("pha") == "xong" and dong("sso login") == 1, [v, LOG.read_text()])
        put_cache("other", 60)  # trả lại trạng thái như sau Sign in của AC-355 (cache được ghi lại), cho ca refreshToken bên dưới
        os.environ["AWS_STS"] = "ok"
        sso.start("cfm-preprod")
        cho_login()

        # cache có refreshToken: mốc expiresAt (~1 giờ) không phải hạn phiên → left None, không đếm lùi
        p = next(x for x in sso.profiles() if x["id"] == "cfm-preprod")
        check("AC-355", "cache còn hạn có refreshToken: ok, left None", p["status"] == "ok" and p["left"] is None, p)

        # chỉ profile của workspace mới hỏi sts
        put_cache("other", -5)
        sso.forget()
        LOG.write_text("")
        gan({"SIT": "cfm-nonprod", "UAT": "cfm-nonprod"})
        midnight.profiles()
        check("AC-355", "profile ngoài workspace (cfm-preprod) cache quá hạn: không hỏi sts", dong("who") == 0, LOG.read_text())
        gan({"SIT": "cfm-nonprod", "UAT": "cfm-preprod", "PREPROD": "cfm-preprod"})

        # lệnh AWS báo hết phiên (rc=3) → quên memo của profile đó
        os.environ["AWS_STS"] = "ok-giu"
        midnight.profiles()
        had = "cfm-preprod" in sso._sts_memo
        os.environ["BOTO_GIA_HET"] = "cfm-preprod"
        d355 = midnight.secrets("cfm-preprod", True)
        os.environ.pop("BOTO_GIA_HET")
        check("AC-355", "/sm/ds rc=3 (dang_nhap): sso.forget(profile) xoá nhớ sts", had and d355.get("dang_nhap") is True and "cfm-preprod" not in sso._sts_memo, [had, d355, list(sso._sts_memo)])

        # session_ok (cho Connections, AC-356)
        sso.forget()
        check("AC-355", "session_ok: session còn hạn → (True, phút)", sso.session_ok("aeh")[0] is True and 128 <= (sso.session_ok("aeh")[1] or 0) <= 130, sso.session_ok("aeh"))
        check("AC-355", "session_ok: cache quá hạn, sts rc=0 → (True, None)", sso.session_ok("other") == (True, None), sso.session_ok("other"))
        os.environ["AWS_STS"] = "het"
        sso.forget()
        check("AC-355", "session_ok: sts rc≠0 → (False, None); session lạ → (False, None)", sso.session_ok("other") == (False, None) and sso.session_ok("khong-co") == (False, None))

        # sts treo: hết trần → rc=124, không treo cầu
        os.environ["AWS_STS"] = "treo"
        sso.STS_LIMIT = 1
        t0 = time.time()
        r = sso.sts("cfm-preprod", fresh=True)
        check("AC-355", "ca biên sts treo: hết trần thời gian → rc=124, arn rỗng", r["rc"] == 124 and r["arn"] == "" and time.time() - t0 < 5, [r, time.time() - t0])
        os.environ["AWS_STS"] = "ok-giu"
        r = sso.sts("cfm-preprod", fresh=True)
        check("AC-355", "sts chỉ giữ Arn, Account (không UserId, không stderr)", r["rc"] == 0 and r["arn"].endswith("/u@x") and r["account"] == "111" and set(r) == {"rc", "arn", "account", "luc"}, r)

        # không lộ token: nhật ký, Activity, phản hồi cầu, bộ nhớ của sso
        lo = [str(x) for x in T.rglob("*") if x.is_file() and x.name != "aws" and x.suffix != ".py" and CACHE not in x.parents
              and any(m in x.read_text(encoding="utf-8", errors="ignore") for m in ("AT-GIA-TOKEN-9K", "RT-GIA-TOKEN-9K", "STDERR-STS-KHONG-GHI"))]
        blob = json.dumps(phan_hoi, default=str) + json.dumps(sso._sts_memo) + json.dumps(sso.login, default=str)
        check("AC-355", "không lộ token hay stderr của sts ở nhật ký, Activity, phản hồi cầu", not lo and not any(m in blob for m in ("AT-GIA", "RT-GIA", "STDERR-STS", "refreshToken")), lo)
    finally:
        sso.STS_LIMIT = 8
        os.environ.pop("AWS_STS", None)
        sso.forget()
        gan(luu355)
        put_cache("other", -5)

    # ── AC-382 (FR-238): C-PROD-1 của AWS PROD (nguon/aws/prod.py) qua sso.sts của AC-355; nền chỉ đọc cache SSO; đăng ký vào cau/prod_access ──
    import cai_dat  # noqa: E402
    from cau import prod_access  # noqa: E402
    from nguon.aws import prod as aws_prod  # noqa: E402
    luu382, sts_that, cli_that = dict(env_profile.read().get(WS, {})), sso.sts, cai_dat.aws_cli
    nocache = CACHE / (hashlib.sha1(b"nocache").hexdigest() + ".json")
    try:
        sso.forget()
        aws_prod._moi["luc"] = 0.0
        LOG.write_text("")
        gan_them("PROD", "cfm-prod")
        reg = prod_access._dang_ky.get("aws")
        check("AC-382", "nạp man/secret/cau là đăng ký aws vào prod_access, quen = forget_prod", bool(reg) and reg[0] is aws_prod.prod_ready and reg[2] is aws_prod.forget_prod, reg)
        os.environ["AWS_STS"] = "ok-giu"
        r = aws_prod.prod_ready(WS, nen=False)
        check("AC-382", "sts rc=0 → san_sang, danh_tinh «profile · người (role)», sua setup:prod:aws", r["trang_thai"] == "san_sang" and r["danh_tinh"].startswith("cfm-prod · u@x (")
              and r["sua"] == "setup:prod:aws" and r["ly_do"] == "" and r["nguon"] == "aws", r)
        sso.forget()
        os.environ["AWS_STS"] = "het"
        r = aws_prod.prod_ready(WS, nen=False)
        check("AC-382", "sts rc≠0 → het_phien «AWS sign-in has expired for cfm-prod»", r["trang_thai"] == "het_phien" and "expired for cfm-prod" in r["ly_do"], r)
        put_cache("nocache", 30)
        r = aws_prod.prod_ready(WS, nen=True)
        check("AC-382", "nền: sts rc≠0 còn nhớ (60 s) thắng cache còn hạn → het_phien, không chạy sts lần nữa", r["trang_thai"] == "het_phien" and dong("who") == 2, [r, LOG.read_text()])
        sso.forget()
        os.environ["AWS_STS"] = "treo"
        sso.STS_LIMIT = 1
        r = aws_prod.prod_ready(WS, nen=False)
        sso.STS_LIMIT = 8
        check("AC-382", "ca biên sts treo (rc 124) → loi qua_gio «AWS did not answer»", r["trang_thai"] == "loi" and r["ma"] == "qua_gio" and "did not answer" in r["ly_do"], r)
        # Falsifier: phép kiểm gọi sts bằng đường khác hàm của AC-355; chế độ nền gọi sts
        dem = []
        sso.sts = lambda prof, fresh=False: (dem.append(prof), {"rc": 0, "arn": "arn:aws:sts::1:assumed-role/AWSReservedSSO_Ops_0123456789ab/v@y", "account": "1", "luc": time.time()})[1]
        sso.forget()
        LOG.write_text("")
        r = aws_prod.prod_ready(WS, nen=False)
        check("AC-382", "kiểm đầy đủ chỉ qua sso.sts (hàm AC-355): một lời gọi, aws CLI không thấy sts nào khác", dem == ["cfm-prod"] and dong("who") == 0
              and r["trang_thai"] == "san_sang" and r["danh_tinh"] == "cfm-prod · v@y (Ops)", [dem, r, LOG.read_text()])
        r = aws_prod.prod_ready(WS, nen=True)
        check("AC-382", "nền + cache còn hạn: san_sang, KHÔNG gọi sts", r["trang_thai"] == "san_sang" and dem == ["cfm-prod"], [dem, r])
        nocache.unlink()
        r = aws_prod.prod_ready(WS, nen=True)
        check("AC-382", "nền + không có cache (aws sso logout): het_phien, KHÔNG gọi sts", r["trang_thai"] == "het_phien" and dem == ["cfm-prod"], [dem, r])
        aws_prod.forget_prod()
        r = aws_prod.prod_ready(WS, nen=True)
        check("AC-382", "sau forget_prod (Check, Retry, mở PROD ở Secrets) lượt nền kế tiếp hỏi sts", len(dem) == 2 and r["trang_thai"] == "san_sang", [dem, r])
        aws_prod._moi["luc"] = 0.0
        nocache.write_text(json.dumps({"expiresAt": "2020-01-01T00:00:00Z", "accessToken": "x", "refreshToken": "RT-GIA-TOKEN-9K"}), encoding="utf-8")
        prod_access.forget("aws", WS)
        aws_prod._moi["luc"] = 0.0
        r = aws_prod.prod_ready(WS, nen=True)
        check("AC-382", "nền + access token quá hạn còn refreshToken, chưa sts: chua_kiem (không đoán het_phien), không gọi sts", r["trang_thai"] == "chua_kiem" and len(dem) == 2, [dem, r])
        prod_access.put(WS, "aws", {"trang_thai": "san_sang", "danh_tinh": "cfm-prod · v@y (Ops)"})
        r = aws_prod.prod_ready(WS, nen=True)
        check("AC-382", "nền + refreshToken: giữ dòng đã biết (san_sang từ sts trước), không tắt Fetch vì phiên", r["trang_thai"] == "san_sang" and r["danh_tinh"] == "cfm-prod · v@y (Ops)" and len(dem) == 2, r)
        check("AC-382", "dòng không có token hay khoá ngoài C-PROD-1", set(r) <= set(prod_access.KHOA) and "RT-GIA" not in json.dumps(r), r)
        sso.sts = sts_that
        nocache.unlink()
        # thiếu: profile không có trong ~/.aws/config; chưa cài AWS CLI; không dùng PROD
        gan_them("PROD", "khong-co-profile")
        r = aws_prod.prod_ready(WS, nen=False)
        check("AC-382", "profile PROD không có trong ~/.aws/config → thieu chua_dat", r["trang_thai"] == "thieu" and r["ma"] == "chua_dat" and "khong-co-profile" in r["ly_do"], r)
        gan_them("PROD", "cfm-prod")
        cai_dat.aws_cli = lambda: None
        r = aws_prod.prod_ready(WS, nen=False)
        cai_dat.aws_cli = cli_that
        check("AC-382", "chưa có AWS CLI → thieu «Install the AWS tools in Setup»", r["trang_thai"] == "thieu" and "Install the AWS tools" in r["ly_do"], r)
        # AC-416 (D-80): «dùng PROD» theo nguồn (Setup gán profile PROD hoặc có tệp PROD đã lưu), không theo Project khai PROD
        shutil.rmtree(config.ROOT / "resources" / TAG / "prod", ignore_errors=True)
        gan_them("PROD", None)
        r = aws_prod.prod_ready(WS, nen=False)
        check("AC-382", "không tệp PROD, Setup không gán PROD → khong_dung (AC-416)", r["trang_thai"] == "khong_dung", r)
        gan_them("PROD", "cfm-prod")
        # qua prod_access (đường của /sm/prod): moi xoá đệm + forget_prod → lượt kiểm hỏi sts thật (aws giả) → het_phien
        sso.forget()
        LOG.write_text("")
        os.environ["AWS_STS"] = "het"
        r0 = midnight.prod_row(True)
        r = r0
        for _ in range(100):
            r = prod_access.peek("aws", WS)
            if r and r["trang_thai"] != "dang_kiem":
                break
            time.sleep(0.05)
        check("AC-382", "/sm/prod?moi: không chặn (dang_kiem), lượt kiểm chạy sts qua sso.sts → het_phien", r0["trang_thai"] == "dang_kiem" and r and r["trang_thai"] == "het_phien"
              and dong("who --profile cfm-prod") == 1, [r0, r, LOG.read_text()])
        os.environ["AWS_STS"] = "ok-giu"  # đăng nhập ở Terminal: Retry (moi) không được kẹt ở nhớ sts het 60 s
        midnight.prod_row(True)
        for _ in range(100):
            r = prod_access.peek("aws", WS)
            if r and r["trang_thai"] != "dang_kiem":
                break
            time.sleep(0.05)
        check("AC-382", "Retry (moi) sau khi phiên đã có lại: bỏ nhớ sts het → san_sang ngay", bool(r) and r["trang_thai"] == "san_sang" and dong("who --profile cfm-prod") == 2, [r, LOG.read_text()])
        os.environ["AWS_STS"] = "het"
        sso.forget()
        prod_access.put(WS, "aws", {"trang_thai": "het_phien", "ly_do": "AWS sign-in has expired for cfm-prod."})
        k = midnight.push_plan("PROD")
        check("AC-382", "push_plan PROD kèm prod (C-PROD-1 aws) để trang tắt Push có lý do", (k.get("prod") or {}).get("nguon") == "aws" and (k.get("prod") or {}).get("trang_thai") == "het_phien", k)
        k = midnight.push_plan("SIT")
        check("AC-382", "push_plan env khác PROD không kèm prod", "prod" not in k, k)
    finally:
        sso.sts = sts_that
        cai_dat.aws_cli = cli_that
        sso.STS_LIMIT = 8
        os.environ.pop("AWS_STS", None)
        sso.forget()
        aws_prod._moi["luc"] = 0.0
        prod_access.forget("aws")
        nocache.unlink(missing_ok=True)
        gan(luu382)

    # ── AC-416 (FR-244, D-80): PROD ở Secrets theo nguồn — Setup gán profile PROD, HOẶC resources/<tag>/prod có tệp PROD đã lưu (trừ .moi.json);
    #    không theo Project khai PROD; PROD không `locate`, không đoán tên. cau_hinh(ws) = hàm co= của prod_access, xét mọi Project của workspace ──
    from cau import codes  # noqa: E402
    from nguon.aws import sm_ds  # noqa: E402
    luu416, probe416, ls416 = dict(env_profile.read().get(WS, {})), sm_ds.probe, sm_ds.list_secrets
    DUAN, WSF = config.ROOT / "du-an.json", config.ROOT / "workspace.json"
    duan_cu = DUAN.read_text(encoding="utf-8") if DUAN.is_file() else None
    wsf_cu = WSF.read_text(encoding="utf-8") if WSF.is_file() else None
    PD = config.ROOT / "resources" / TAG / "prod"
    measured_cu = set(sm.aws.measured.get("prod") or ())

    def tep(*names: str, thu_muc: Path = PD) -> None:
        shutil.rmtree(thu_muc, ignore_errors=True)
        thu_muc.mkdir(parents=True)
        for n in names:
            (thu_muc / n).write_text(json.dumps([{"secret_key": "prod/classforme/order", "secret_value": {"PORT": "80"}}]), encoding="utf-8")

    def envs416() -> list:
        return midnight.profiles()["envs"]

    try:
        reg = prod_access._dang_ky.get("aws")
        check("AC-416", "nạp man/secret/cau đăng ký aws với co = aws_prod.cau_hinh (Connections, Setup, prodGate theo nguồn)", bool(reg) and len(reg) > 3 and reg[3] is aws_prod.cau_hinh, reg)
        gan({k: v for k, v in luu416.items() if k != "PROD"})  # Setup gán env thấp, không gán PROD
        tep()
        e0 = envs416()
        check("AC-416", "không tệp PROD, không profile PROD: không PROD, cau_hinh False", "PROD" not in e0 and aws_prod.cau_hinh(WS) is False and prod_access.cau_hinh(WS, "aws") is False, e0)
        # F1: có tệp aws_secrets_prod.json, aws-env.json không PROD, du-an.json không cờ → PROD có, cau_hinh True
        tep("aws_secrets_prod.json")
        e1 = envs416()
        check("AC-416", "F1 có tệp prod/aws_secrets_prod.json, Setup không gán PROD: envs của /sm/profile có PROD (cuối), cau_hinh(ws) True",
              e1[-1:] == ["PROD"] and e1.count("PROD") == 1 and aws_prod.cau_hinh(WS) is True and prod_access.cau_hinh(WS, "aws") is True, e1)
        prod_access.forget("aws")
        r = aws_prod.prod_ready(WS, nen=False)
        check("AC-416", "F1 chỉ có tệp: C-PROD-1 aws là thieu chua_dat «No AWS profile is set for PROD» (không khong_dung: nút ghi PROD tắt có lý do)",
              r["trang_thai"] == "thieu" and r["ma"] == "chua_dat" and "No AWS profile is set for PROD" in r["ly_do"], r)
        # F2: chỉ tệp đang ghi (.moi.json) và tệp ẩn → không PROD; còn .backup- → có PROD (Q-S1)
        tep("aws_secrets_prod.moi.json")
        (PD / ".aws_secrets_prod.jig").write_text("x", encoding="utf-8")
        e2 = envs416()
        check("AC-416", "F2 prod/ chỉ còn aws_secrets_prod.moi.json và .aws_secrets_prod.jig: không PROD, cau_hinh False", "PROD" not in e2 and aws_prod.cau_hinh(WS) is False, e2)
        tep("aws_secrets_prod.backup-1.json")
        e2 = envs416()
        check("AC-416", "F2 chỉ còn aws_secrets_prod.backup-1.json: có PROD, cau_hinh True (Q-S1)", "PROD" in e2 and aws_prod.cau_hinh(WS) is True, e2)
        # F3: du-an.json «prod»: true (AC-422: envs ClassForMe không còn PROD), không tệp, không profile → Secrets không có PROD
        tep()
        DUAN.write_text(json.dumps({**json.loads(duan_cu or "{}"), "prod": True}), encoding="utf-8")
        with du_an.scope(du_an.code()):
            khai, e3 = du_an.current()["envs"], midnight.project_envs()
            e3p = midnight.profiles()["envs"]
        check("AC-416", "F3 du-an.json prod:true (AC-601: envs của Project không có PROD), không tệp, không profile: Secrets không có PROD",
              "PROD" not in khai and "PROD" not in e3 and "PROD" not in e3p, [khai, e3, e3p])
        if duan_cu is None:
            DUAN.unlink(missing_ok=True)
        else:
            DUAN.write_text(duan_cu, encoding="utf-8")
        # F4 (phần cầu): chỉ có tệp, không profile, không token → Fill «Save to file» (/sm/luu) ghi được tệp PROD; Push PROD khoá kèm C-PROD-1
        tep("aws_secrets_prod.json")
        codes.request.needed = False  # như server với /sm/luu (FR-171: đường Secrets không hỏi mã)
        try:
            r = sm.sm_save("prod", {"prod/classforme/order": {"PORT": "81"}}, "")
        finally:
            del codes.request.needed
        luu = json.loads((PD / "aws_secrets_prod.json").read_text(encoding="utf-8"))
        check("AC-416", "F4 chỉ có tệp: /sm/luu env prod ghi tệp (không loi, không cần profile hay phiên PROD)", not r.get("loi") and luu[0]["secret_value"]["PORT"] == "81", r)
        prod_access.forget("aws")
        k = midnight.push_plan("PROD")
        check("AC-416", "F4 push_plan PROD: khoa (không profile mang PROD) kèm prod thieu chua_dat để trang tắt Push có lý do",
              bool(k.get("khoa")) and (k.get("prod") or {}).get("trang_thai") in ("thieu", "dang_kiem"), k)
        # F5: Setup trống, có tệp PROD, aeh-prod đăng nhập, aws.measured["prod"] có sẵn → không locate PROD, không đoán tên, profile_of rỗng
        gan({})
        put_cache("nocache", 30)
        sm.aws.measured["prod"] = {"cfm-prod"}
        goi5 = []
        sm_ds.probe = lambda items, envs: (goi5.extend(envs), {"env": {}, "sts": []})[1]  # AC-516: dò bằng sm_ds.probe
        midnight._loc_at.clear()
        midnight._loc_run.clear()
        k5 = midnight.profiles(True)
        for _ in range(100):
            if not any(midnight._loc_run.get(e) for e in ("SIT", "PT", "UAT", "PREPROD", "PROD")):
                break
            time.sleep(0.02)
        k5 = midnight.profiles()
        check("AC-416", "F5 Setup trống + tệp PROD: probe không dò prod; env thấp vẫn dò", "prod" not in goi5 and len(goi5) > 0, goi5)
        check("AC-416", "F5 không profile nào mang PROD (không locate, không đoán theo tên cfm-prod); PROD vẫn trên thanh env",
              not any("PROD" in p["envs"] for p in k5["profile"]) and "PROD" in k5["envs"], k5)
        check("AC-416", "F5 profile_of(ws) rỗng dù aws.measured['prod'] có cfm-prod (Q-S3)", aws_prod.profile_of(WS) == "", aws_prod.profile_of(WS))
        envs_ds = []
        gan({"SIT": "khong-co-profile"})  # không profile nào khớp env: màn liệt kê mọi profile, env rỗng → secrets() dùng fallback env của Project
        sm_ds.list_secrets = lambda pid, region, tag, envs, *a, **kw: (envs_ds.append(list(envs)), {"own": [], "hidden": 0})[1]
        d5 = midnight.secrets("cfm-prod", True)
        check("AC-416", "F5 secrets() của profile chưa gán env: fallback không kéo PROD (không liệt kê SM PROD bằng profile chưa gán)",
              envs_ds and "prod" not in envs_ds[-1] and "prod" not in [e.lower() for e in d5.get("envs") or []], [envs_ds, d5])
        sm_ds.list_secrets = ls416
        sm_ds.probe = probe416
        # F6: tệp chỉ trong repo code (ngoài resources/<tag>/prod) hay ở resources/<tag của Project ngoài ws> → không PROD, cau_hinh(ws) False
        gan({k: v for k, v in luu416.items() if k != "PROD"})
        tep()
        tep("aws_secrets_prod.json", thu_muc=T / "code" / "classforme-order" / "resources" / TAG / "prod")
        tep("aws_secrets_prod.json", thu_muc=config.ROOT / "code" / TAG / "prod")
        e6 = envs416()
        check("AC-416", "F6 tệp aws_secrets_prod.json chỉ có trong repo code: không PROD, cau_hinh False", "PROD" not in e6 and aws_prod.cau_hinh(WS) is False, e6)
        RP = {"svc": {"nhom": "nhom-khac", "jenkins": "khac/{env}/svc", "gitlab": "g/khac/svc"}}
        DUAN.write_text(json.dumps({**json.loads(duan_cu or "{}"), "ds": [*json.loads(duan_cu or "{}").get("ds", []),
                                    {"ma": "khac", "ten": "Khac", "sm_tag": "tag-khac", "envs": ["SIT"], "gitlab_nhom": "g/khac", "repos": RP}]}), encoding="utf-8")
        WSF.write_text(json.dumps({"dang": "", "ds": [{"ma": "aaaaaaaa", "ten": "Chi CFM", "mau": 1, "du_an": [du_an.code()], "cong_cu": ["secret"]},
                                                     {"ma": "bbbbbbbb", "ten": "Chi Khac", "mau": 2, "du_an": ["khac"], "cong_cu": ["secret"]},
                                                     {"ma": "cccccccc", "ten": "Ca hai", "mau": 3, "du_an": [du_an.code(), "khac"], "cong_cu": ["secret"]}]}), encoding="utf-8")
        tep("aws_secrets_prod.json", thu_muc=config.ROOT / "resources" / "tag-khac" / "prod")
        check("AC-416", "F6 tệp PROD ở resources/<tag của Project ngoài ws>: cau_hinh(ws) False; ws lạ False",
              aws_prod.cau_hinh("aaaaaaaa") is False and aws_prod.cau_hinh("ffffffff") is False, [workspaces.find("aaaaaaaa"), aws_prod.cau_hinh("aaaaaaaa")])
        check("AC-416", "Kèm: ws có Project KHÔNG mở mang tệp PROD → cau_hinh True (Q-S4); tab Secrets của Project đang mở vẫn không PROD",
              aws_prod.cau_hinh("bbbbbbbb") is True and aws_prod.cau_hinh("cccccccc") is True and "PROD" not in envs416(), [aws_prod.cau_hinh("cccccccc"), envs416()])
        # Kèm: cau_hinh không tiến trình con, không mạng
        import socket  # noqa: E402

        def cam(*a, **k):
            raise AssertionError("cau_hinh không được gọi tiến trình con hay mạng")

        goc = (subprocess.run, subprocess.Popen, socket.socket)
        subprocess.run, subprocess.Popen, socket.socket = cam, cam, cam
        try:
            kq = (aws_prod.cau_hinh("cccccccc"), aws_prod.cau_hinh("aaaaaaaa"))
            loi = None
        except AssertionError as e:
            kq, loi = None, str(e)
        finally:
            subprocess.run, subprocess.Popen, socket.socket = goc
        check("AC-416", "Kèm: cau_hinh chạy được khi subprocess/socket bị cấm, vẫn đúng (True, False)", kq == (True, False) and not loi, [kq, loi])
    finally:
        sm_ds.probe, sm_ds.list_secrets = probe416, ls416
        if measured_cu:
            sm.aws.measured["prod"] = measured_cu
        else:
            sm.aws.measured.pop("prod", None)
        for f, cu in ((DUAN, duan_cu), (WSF, wsf_cu)):
            if cu is None:
                f.unlink(missing_ok=True)
            else:
                f.write_text(cu, encoding="utf-8")
        shutil.rmtree(config.ROOT / "resources" / "tag-khac", ignore_errors=True)
        shutil.rmtree(config.ROOT / "code", ignore_errors=True)
        shutil.rmtree(PD, ignore_errors=True)
        nocache.unlink(missing_ok=True)
        midnight._loc_at.clear()
        midnight._loc_run.clear()
        prod_access.forget("aws")
        gan(luu416)

    # ── AC-295 (FR-202): chỉ SM của workspace; đếm phần bị ẩn; tên key không kèm value ──
    k = midnight.secrets("cfm-nonprod", True)
    names = sorted(x["name"] for x in k.get("own", []))
    check("AC-295", "chỉ secret của project (tag ProvisionedBy khớp tag, như skill) ở env của profile", names == ["sit/classforme/notification", "sit/classforme/order", "uat/classforme/order"], k)
    check("AC-295", "account có SM của project khác: không hiện, chỉ đếm hidden (2)", k.get("hidden") == 2, k)
    o = next(x for x in k["own"] if x["name"] == "sit/classforme/order")
    check("AC-295", "tên key đọc ở AWS, chỉ tên", o["keys"] == ["DB_URL", "JWT_KEY", "NEW_KEY"] and o["env"] == "SIT" and o["svc"] == "order" and o["arn"].endswith("sit/classforme/order"), o)
    check("AC-295", "phản hồi danh sách không có value (soi dấu value giả)", DAU not in json.dumps(k), k)
    out = subprocess.run([sys.executable, str(WRAP), "list", "--profile", "cfm-nonprod", "--project", TAG, "--envs", "sit,uat"], capture_output=True, text=True)
    check("AC-295", "lệnh boto3 của Jig (sm_boto.py list) không in value ra stdout hay stderr", out.returncode == 0 and DAU not in out.stdout + out.stderr, out.stdout[:300] + out.stderr[:300])
    n_list = (T / "boto.log").read_text().count("list")
    midnight.secrets("cfm-nonprod")
    check("AC-295", "đệm 60 giây: đọc lại không gọi AWS", (T / "boto.log").read_text().count("list") == n_list)
    os.environ["BOTO_GIA_HET"] = "cfm-nonprod"
    k = midnight.secrets("cfm-nonprod", True)
    check("AC-295", "SSO hết hạn giữa chừng: câu lỗi và dang_nhap để trang về thẻ khoá", k.get("dang_nhap") is True and "Sign in again" in k.get("loi", ""), k)
    os.environ.pop("BOTO_GIA_HET")
    k = midnight.secrets("cfm-preprod")
    check("AC-295", "profile chưa đăng nhập: không gọi AWS, báo đăng nhập", k.get("dang_nhap") is True)

    # ── AC-451 (P2): đệm sm-ds đã cũ thì trả ngay bản cũ, làm mới nền đúng một lượt (runner.memo cu_toi_da, AC-349) ──
    import threading  # noqa: E402
    from cau import runner  # noqa: E402
    goc_ds, dem_ds = midnight.sm_ds.list_secrets, []

    def ds_cham(*a, **kw):
        dem_ds.append(1)
        time.sleep(3)  # AWS chậm như lượt N+1 thật
        return goc_ds(*a, **kw)

    def cho_nen(kh: str) -> None:
        for _ in range(200):
            if kh not in runner._refreshing and not any(f[0] == kh for f in runner._flights):
                return
            time.sleep(0.05)
    midnight.sm_ds.list_secrets = ds_cham
    try:
        kh = runner.counter_lock("sm-ds:cfm-nonprod")
        midnight.secrets("cfm-nonprod", True)  # đệm có bản thật
        dem_ds.clear()
        runner.memory[kh] = (time.time() - 61, runner.memory[kh][1])  # đệm hết hạn 61 s trước
        ra, ms = [None, None], [0.0, 0.0]

        def mo(i):
            t0 = time.time()
            ra[i] = midnight.secrets("cfm-nonprod")
            ms[i] = (time.time() - t0) * 1000
        ts = [threading.Thread(target=mo, args=(i,)) for i in range(2)]
        for t in ts:
            t.start()
        for t in ts:
            t.join(15)
        print(f"     AC-451 đo: GET /sm/ds khi đệm cũ 61 s: {ms[0]:.0f} ms, {ms[1]:.0f} ms")
        check("AC-451", "đệm quá 60 s: 2 request /sm/ds đồng thời trả < 100 ms, đủ danh sách cũ", max(ms) < 100 and all(r and len(r.get("own", [])) == 3 for r in ra), [ms, ra])
        cho_nen(kh)
        check("AC-451", "nền chạy lại đúng một lượt list (2 request đồng thời), đệm có bản mới còn hạn", len(dem_ds) == 1 and runner.memory[kh][0] > time.time(), len(dem_ds))
        runner.memory[kh] = (time.time() - 61, runner.memory[kh][1])
        t0 = time.time()
        r = midnight.fetch({"profile": "cfm-nonprod", "env": "SIT", "ten": ["sit/lms/api"], "xac_nhan": "SIT"})
        check("AC-451", "fetch() kiểm tên trên bản cũ: không chặn chờ list (P3)", (time.time() - t0) < 0.5 and "not in the list" in r.get("loi", ""), [time.time() - t0, r])
        cho_nen(kh)
        runner.memory[kh] = (time.time() - 601, runner.memory[kh][1])
        dem_ds.clear()
        t0 = time.time()
        midnight.secrets("cfm-nonprod")
        check("AC-451", "đệm cũ quá 10 phút: đọc đồng bộ như cũ (một lượt list)", (time.time() - t0) >= 2.9 and len(dem_ds) == 1, [time.time() - t0, len(dem_ds)])
    finally:
        midnight.sm_ds.list_secrets = goc_ds

    # ── AC-297 (FR-204): Fetch một secret GỘP vào tệp; gõ env; Fetch PROD ──
    d = config.ROOT / "resources" / TAG / "sit"
    d.mkdir(parents=True)
    (d / "aws_secrets_sit.json").write_text(json.dumps([{"secret_key": "sit/classforme/notification", "secret_value": {"SMTP_PASSWORD": "giu-nguyen"}},
                                                       {"secret_key": "sit/classforme/order", "secret_value": {"DB_URL": "cu"}}]), encoding="utf-8")
    r = midnight.fetch({"profile": "cfm-nonprod", "env": "SIT", "ten": ["sit/classforme/order"]})
    check("AC-297", "Fetch không gõ env: từ chối can_go_env (gõ ở mọi env, FR-171)", r.get("can_go_env") == "SIT", r)
    r = midnight.fetch({"profile": "cfm-nonprod", "env": "SIT", "ten": ["sit/classforme/order"], "xac_nhan": "UAT"})
    check("AC-297", "gõ sai env: từ chối", r.get("can_go_env") == "SIT", r)
    r = midnight.fetch({"profile": "cfm-nonprod", "env": "SIT", "ten": ["sit/lms/api"], "xac_nhan": "SIT"})
    check("AC-297", "secret của workspace khác không fetch được qua đường này", r.get("loi") and "not in the list" in r["loi"], r)
    r = midnight.fetch({"profile": "cfm-nonprod", "env": "SIT", "ten": ["sit/classforme/order"], "xac_nhan": "SIT"})
    data = {e["secret_key"]: e["secret_value"] for e in json.loads((d / "aws_secrets_sit.json").read_text())}
    check("AC-297", "Fetch một secret: thay đúng mục đó, giữ secret khác của tệp", r.get("ok") and data["sit/classforme/order"]["NEW_KEY"] == DAU + "-new" and data["sit/classforme/notification"] == {"SMTP_PASSWORD": "giu-nguyen"}, [r, list(data)])
    check("AC-297", "bản trước giữ thành .backup-, tệp quyền 600, không còn tệp tạm", any(p.name.startswith("aws_secrets_sit.backup-") for p in d.iterdir()) and (d / "aws_secrets_sit.json").stat().st_mode & 0o777 == 0o600
          and not [p for p in d.iterdir() if p.name.startswith(".jig-lay-")], sorted(p.name for p in d.iterdir()))
    check("AC-297", "phản hồi Fetch không có value", DAU not in json.dumps(r), r)
    k = midnight.secrets("cfm-nonprod")
    o = next(x for x in k["own"] if x["name"] == "sit/classforme/order")
    check("AC-297", "sau Fetch: badge fetched đủ key (tên key của tệp, không value)", o["fetched"] and o["fetched"]["keys"] == ["DB_URL", "JWT_KEY", "NEW_KEY"] and DAU not in json.dumps(k), o)
    gan_them("PROD", "cfm-prod")
    r = midnight.fetch({"profile": "cfm-prod", "env": "PROD", "ten": ["prod/x"], "xac_nhan": "PROD"})
    check("AC-297", "ca biên Fetch PROD: chưa có phiên PROD thì từ chối, không gọi AWS", bool(r.get("loi")) and "get prod/x" not in (T / "boto.log").read_text(), r)
    gan_them("PROD", None)

    # Push: cảnh báo xoá field, không tích sẵn (M-SM8); profile từ Setup (M-SM5); chưa đăng nhập thì khoá
    sm.aws.run_sm = lambda *a, **kw: (0, "")
    plan = config.ROOT / "plans" / "upload_plan.json"

    def fake_upload(*a, **kw):
        if a[0] == "upload":
            plan.parent.mkdir(parents=True, exist_ok=True)
            plan.write_text(json.dumps({"file": str(d / "aws_secrets_sit.json"), "profile": a[a.index("--profile") + 1], "account": "a", "items": [
                {"secret_key": "sit/classforme/order", "status": "UPDATE", "detail": "+NEW_KEY -OLD ~DB_URL"},
                {"secret_key": "sit/classforme/notification", "status": "UPDATE", "detail": "~SMTP_PASSWORD"}]}), encoding="utf-8")
        return 0, ""
    sm.aws.run_sm = fake_upload
    PLAN_UP = sm.sm_ds.plan_upload  # AC-699: dry-run đi sm_ds.plan_upload (`sm_boto so`); bản giả theo tên lệnh của skill nhận lại đúng tham số upload

    def qua_so(f):
        return lambda profile, file, keys, skill: f("upload", "--profile", profile, "--file", file, *(("--keys", ",".join(keys)) if keys else ()))
    sm.sm_ds.plan_upload = qua_so(fake_upload)
    SM_PY_CU, sm.aws.SM_PY = sm.aws.SM_PY, str(G / "bo-skill/aws-sm/scripts/aws_sm.py")  # có skill (bản giả thay run_sm không cần tệp skill; so thì cần)

    class Dua(dict):  # D-76 S5: luồng probe nền (AC-516) ghi đè aws.measured ngay sau mỗi lần ghi (sm_measure), nên ghi gì vào đây cũng mất
        def __setitem__(self, k, v):
            pass

    luu_do, sm.aws.measured = sm.aws.measured, Dua()
    try:
        k = midnight.push_plan("SIT")
    finally:
        sm.aws.measured = luu_do
    check("D-76 S5", "Push không phụ thuộc aws.measured mà luồng locate nền ghi đè: không từ chối «Locate has not confirmed»", "muc" in k and not k.get("loi"), k)
    rows = {m["key"]: m for m in k.get("muc", [])}
    check("AC-297", "Push dùng profile của Setup cho env (M-SM5)", k.get("profile") == "cfm-nonprod", k)
    check("AC-297", "hàng xoá field: cảnh báo «Will delete on AWS» và không tích sẵn (M-SM8); hàng chỉ đổi thì tích sẵn",
          rows["sit/classforme/order"]["chon"] is False and "Will delete on AWS: OLD" in rows["sit/classforme/order"]["canh_bao"] and rows["sit/classforme/notification"]["chon"] is True, rows)
    k = midnight.push_plan("PREPROD")
    check("AC-297", "env có profile chưa đăng nhập: thẻ khoá nêu profile", k.get("khoa") == {"profile": "cfm-preprod", "env": "PREPROD"}, k)
    js = src[src.index("function drawSecrets"):src.index("function keysDrawer")]
    check("AC-297", "Push không đổi env chung (M-SM9): danh sách dùng bộ lọc env của màn, không gọi JIG.envTabs hay JIG.setEnv", "envFilter(" in js and "pushFlow(" in js and "envTabs" not in js and "setEnv" not in js)

    # ── AC-296 (FR-203): reveal đọc tệp, không gọi AWS; no-store; không ghi log; chưa fetch; key không có trong tệp ──
    before = (T / "boto.log").read_text()
    r = midnight.reveal("SIT", "sit/classforme/order")
    check("AC-296", "reveal trả mọi field của một secret từ tệp đã fetch (M-SM12)", r["gt"]["NEW_KEY"] == DAU + "-new" and len(r["gt"]) > 1, r)
    check("AC-296", "reveal không gọi AWS", (T / "boto.log").read_text() == before)
    logs = "".join(p.read_text(encoding="utf-8", errors="ignore") for p in (T / "nk.log", T / "tt.jsonl") if p.exists())
    check("AC-296", "nhật ký có tên secret, không có value", "reveal" in logs and DAU not in logs, logs[-300:])
    r = midnight.reveal("SIT", "order")
    check("AC-350", "reveal nhận tên ngắn (aws.key_of)", (r.get("gt") or {}).get("NEW_KEY") == DAU + "-new", r)
    r = midnight.reveal("SIT", "classforme/order")
    check("AC-350", "tên ngắn không khớp key_of nào thì vẫn «Not in local file»", r.get("khong_co") is True, r)
    r = midnight.reveal("UAT", "uat/classforme/order")
    check("AC-296", "ca biên chưa fetch env: câu «Fetch first — values are read from the local file»", r.get("chua_fetch") and r["loi"] == "Fetch first — values are read from the local file", r)
    r = midnight.reveal("SIT", "sit/classforme/not-there")
    check("AC-296", "ca biên secret không có trong tệp: «Not in local file — fetch again»", r.get("khong_co") and r["loi"] == "Not in local file — fetch again", r)
    r = midnight.reveal("PROD", "prod/x")
    check("AC-296", "PROD chưa fetch: từ chối «Fetch first», không value (AC-386: không còn chốt phiên)", r.get("chua_fetch") and "gt" not in r, r)
    # ── AC-384 (FR-238, D-79): value PROD che mặc định; ?field= trả đúng một field, nhật ký ghi <secret>:<field> ──
    dp = config.ROOT / "resources" / TAG / "prod"
    dp.mkdir(parents=True, exist_ok=True)
    pv = {"HOST": "PROD-VAL-host.prod.x", "PORT": 5432, "TOKEN": "PROD-VAL-tk"}
    (dp / "aws_secrets_prod.json").write_text(json.dumps([{"secret_key": "prod/classforme/order", "secret_value": pv},
                                                         {"secret_key": "prod/classforme/chuoi", "secret_value": "A=PROD-VAL-a\nB=PROD-VAL-b"}]), encoding="utf-8")
    # AC-386: không còn chốt phiên PROD trước reveal; Show PROD chạy thật theo luật che
    r = midnight.reveal("PROD", "prod/classforme/order")
    check("AC-384", "PROD không field: chỉ tên field, không value", r == {"an": True, "keys": ["HOST", "PORT", "TOKEN"]} and "PROD-VAL" not in json.dumps(r), r)
    r = midnight.reveal("PROD", "order", "HOST")
    check("AC-384", "PROD field=HOST (tên ngắn): đúng một field", r == {"gt": {"HOST": pv["HOST"]}}, r)
    r = midnight.reveal("prod", "prod/classforme/order", "PORT", "uat")
    check("AC-384", "PROD field số + dich: value dạng chuỗi, goi_y đổi env", r == {"gt": {"PORT": "5432"}, "goi_y": "5432"}, r)
    r = midnight.reveal("PROD", "prod/classforme/order", "HOST", "uat")
    check("AC-384", "goi_y đổi tên env PROD sang env đích", r.get("goi_y") == "UAT-VAL-host.uat.x", r)
    r = midnight.reveal("PROD", "prod/classforme/chuoi", "B")
    check("AC-384", "secret dạng chuỗi KEY=VALUE: Show từng field như Compare envs", r == {"gt": {"B": "PROD-VAL-b"}}, r)
    r = midnight.reveal("PROD", "prod/classforme/order", "NOPE")
    check("AC-384", "field không có: Not in local file, không value", r.get("khong_co") and "PROD-VAL" not in json.dumps(r), r)
    r = midnight.reveal("PROD", "prod/classforme/order", "HOST", "xyz")
    check("AC-384", "dich lạ bị từ chối", r.get("loi") == "Invalid request.", r)
    logs = (T / "tt.jsonl").read_text(encoding="utf-8", errors="ignore") if (T / "tt.jsonl").exists() else ""
    check("AC-384", "Activity reveal ghi <secret>:<field>, không value", "order:HOST" in logs and "order:PORT" in logs and "PROD-VAL" not in logs, logs[-400:])
    r = midnight.reveal("SIT", "sit/classforme/order", "NEW_KEY")
    check("AC-384", "env khác PROD: vẫn mọi field (field bị bỏ qua)", len(r.get("gt") or {}) > 1, r)
    r = midnight.reveal("SIT", "../../etc/passwd")
    check("AC-296", "tên secret lạ bị từ chối", r.get("loi") == "Invalid request.", r)

    import man.secret.cau as smc  # noqa: E402 — bảng đường và phạm vi của màn (không cần nạp đường của màn khác)
    check("AC-296", "đường GET /sm/gia-tri thuộc phạm vi project_get (PROJECT_GET)", smc.SCOPE.get(("GET", "/sm/gia-tri")) == "project_get", smc.SCOPE.get(("GET", "/sm/gia-tri")))
    heads = {}
    try:
        from cau import server  # noqa: E402 — nạp bảng đường của mọi màn
    except (OSError, ImportError) as e:  # màn khác đang dựng dở (thiếu tệp trang): đo phần tiêu đề bằng mã nguồn của server
        server = None
        print("chú ý: chưa nạp được cau.server (" + type(e).__name__ + ": " + str(e)[:120] + "); kiểm Cache-Control trong mã nguồn _send")
    if server:
        class H(server.Handler):
            def __init__(self, path):
                self.path = self.route = path
                self.command = "GET"
                self.headers = {"Host": "127.0.0.1:8301"}
                self.wfile = io.BytesIO()

            def send_response(self, code, message=None):
                heads["code"] = code

            def send_header(self, k, v):
                heads[k] = v

            def end_headers(self):
                pass
        smc.ROUTES[("GET", "/sm/gia-tri")](H("/sm/gia-tri"), {"env": ["SIT"], "secret": ["sit/classforme/order"]})
        check("AC-296", "GET /sm/gia-tri trả Cache-Control: no-store", heads.get("Cache-Control") == "no-store", heads)
    else:
        sv = (G / "cau/server.py").read_text(encoding="utf-8")
        body = sv[sv.index("def _send"):sv.index("def _json")]
        check("AC-296", "mọi phản hồi của cầu (_send, cả /sm/gia-tri) mang Cache-Control: no-store", 'self.send_header("Cache-Control", "no-store")' in body)
    js = src[src.index("function keysDrawer"):src.index("// ══ Tab Compare envs")]
    check("M-SM12", "trang: drawer Keys đọc value một lần, không che", js.count("/sm/gia-tri") == 1 and "pointerdown" not in js)

    # ── M-SM13: gợi ý value khi thêm field sang env khác ──
    from man.secret.cau import goi_y  # noqa: E402
    sw = goi_y.swap_env
    check("M-SM13", "đổi tên env đứng thành một từ, giữ kiểu chữ", [sw("https://sit-api.x/SIT/sit_db?e=Sit", "sit", "uat"), sw("transit site", "sit", "uat"), sw("a.uat.b", "uat", "preprod"), sw("?n=https%3A%2F%2Fsit-web", "sit", "uat")]
          == ["https://uat-api.x/UAT/uat_db?e=Uat", "transit site", "a.preprod.b", "?n=https%3A%2F%2Fuat-web"])
    check("M-SM13", "prod không khớp trong preprod, pre-prod, nonprod, non-prod", sw("preprod pre-prod nonprod non-prod prod-db", "prod", "uat") == "preprod pre-prod nonprod non-prod uat-db")
    check("M-SM13", "value sửa trên trang giữ kiểu của nguồn", [goi_y.same_kind("31", 30), goi_y.same_kind("false", True), goi_y.same_kind('{"u": "uat"}', {"u": "sit"}), goi_y.same_kind("31", "30"), goi_y.same_kind("abc", 30), goi_y.same_kind("1", True)]
          == [31, False, {"u": "uat"}, "31", "abc", "1"])
    row = goi_y.show({"nhac_chep": ["sit"]}, {"a": ("sit", True, "sit-1"), "b": ("uat", False, None)})
    check("M-SM13", "hàng so env có value nguồn và gợi ý", row == {"nhac_chep": ["sit"], "va": "sit-1", "goi_y": "uat-1"}, row)
    row = goi_y.show({"nhac_chep": []}, {"a": ("uat", False, None), "b": ("prod", True, "bi-mat")})
    check("AC-384", "so env bên PROD: không value, không gợi ý, chỉ cờ an_b (Show từng field)", row == {"nhac_chep": [], "an_b": True}, row)
    row = goi_y.show({}, {"a": ("uat", True, "u-1"), "b": ("PROD", True, "p-1")})
    check("AC-384", "PROD viết hoa cũng che; bên UAT vẫn có value", row == {"va": "u-1", "an_b": True}, row)

    # ── Soát chéo: các ca biên thêm ──
    import importlib.util  # noqa: E402
    spec = importlib.util.spec_from_file_location("sm_boto_thu", G / "nguon/aws/sm_boto.py")
    sb = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(sb)
    check("AC-295", "secret không có tag ProvisionedBy: khớp tên như skill (đuôi == service, 'aeh-nonprod-<svc>', 'acn-iam' ~ 'sf-acn-iam'); tên lạ không khớp",
          sb.name_hit("order", {"order"}) and sb.name_hit("aeh-nonprod-order", {"order"}) and sb.name_hit("acn-iam", {"sf-acn-iam"}) and not sb.name_hit("payment", {"order"}) and not sb.name_hit("iam", {"sf-acn-iam"}))
    du = config.ROOT / "resources" / TAG / "uat"
    du.mkdir(parents=True, exist_ok=True)
    (du / "aws_secrets_uat.fetch-2026-11-20-0900.json").write_text(json.dumps([{"secret_key": "uat/classforme/khac", "secret_value": {"A": "giu"}}]), encoding="utf-8")
    r = midnight.fetch({"profile": "cfm-nonprod", "env": "UAT", "ten": ["uat/classforme/order"], "xac_nhan": "UAT"})
    data = {e["secret_key"]: e["secret_value"] for e in json.loads((du / "aws_secrets_uat.json").read_text())} if (du / "aws_secrets_uat.json").is_file() else {}
    check("AC-297", "Fetch một secret khi env chỉ có bản .fetch- (chưa có tệp làm việc): gộp vào bản đó, không mất secret khác",
          r.get("ok") and data.get("uat/classforme/khac") == {"A": "giu"} and data.get("uat/classforme/order") == {"DB_URL": DAU + "-uat"}, [r, list(data)])
    gan_them("PROD", "cfm-nonprod")
    plan.unlink(missing_ok=True)
    goi_lap, lap_cu = [], midnight.sm.sm_push_plan
    midnight.sm.sm_push_plan = lambda *a, **kw: goi_lap.append(a) or {"loi": "gia"}
    try:
        k = midnight.push_plan("PROD")
    finally:
        midnight.sm.sm_push_plan = lap_cu
    check("AC-386", "Push PROD có profile đã đăng nhập: lập kế hoạch thật, không chốt phiên PROD (FR-238)", goi_lap == [("prod", "cfm-nonprod")] and not k.get("can_phien_" + "prod"), [goi_lap, k])
    gan_them("PROD", None)

    # ── D-22, AC-386: Delete backup không chốt phiên PROD; gõ env ở PREPROD, PROD do cau/confirm.py chặn ở server ──
    for e in ("prod", "sit"):
        d0 = config.ROOT / "resources" / TAG / e
        d0.mkdir(parents=True, exist_ok=True)
        (d0 / f"aws_secrets_{e}.backup-2026-11-20-0900.json").write_text("[]", encoding="utf-8")
    from cau import codes as _codes  # noqa: E402 — server đặt request.needed = False cho đường Secrets (FR-171), ở đây đặt như server
    _codes.request.needed = False
    r = sm.sm_delete("prod", "aws_secrets_prod.backup-2026-11-20-0900.json", "")
    from cau import confirm as _confirm  # noqa: E402
    go = _confirm.refusal("/sm/xoa", {"env": "prod", "ten": "x"})
    check("AC-386", "Delete backup PROD: không chốt phiên (FR-238), xoá được; thiếu gõ «PROD» thì server (confirm.refusal) từ chối",
          r.get("ket_qua", "").startswith("Deleted ") and not (config.ROOT / "resources" / TAG / "prod" / "aws_secrets_prod.backup-2026-11-20-0900.json").exists()
          and (go or {}).get("can_go_env") == "PROD", [r, go])
    r = sm.sm_delete("sit", "aws_secrets_sit.backup-2026-11-20-0900.json", "")
    _codes.request.needed = None
    check("D-22", "Delete backup SIT: không hỏi mã (Q-M2)", r.get("ket_qua", "").startswith("Deleted ") and not (config.ROOT / "resources" / TAG / "sit" / "aws_secrets_sit.backup-2026-11-20-0900.json").exists(), r)

    # ── AC-383 (FR-238): C-PROD-2 theo secret. S1 = prod/classforme/order đọc được mà không ghi được (simulate implicitDeny); S2 = prod/classforme/notification
    #    AWS từ chối đọc (AccessDenied của list). doc từ list/get, ghi từ iam simulate-principal-policy; AccessDenied thật ghi đè; không bao giờ PutSecretValue ──
    S1, S2 = "prod/classforme/order", "prod/classforme/notification"
    aws383, row383, run383 = AWS.read_text(), midnight.prod_row, sm.aws.run_sm
    a383 = json.loads(aws383)
    a383[S1] = {"tags": {"ProvisionedBy": "infra/classforme/order"}, "value": {"HOST": DAU + "-p1"}}
    a383[S2] = {"tags": {"ProvisionedBy": "infra/classforme-core/notification"}, "value": {"SMTP_PASSWORD": DAU + "-p2"}}
    AWS.write_text(json.dumps(a383))
    BL, GL, TT = T / "boto.log", T / "goi.log", T / "tt.jsonl"
    ok383 = {"nguon": "aws", "trang_thai": "san_sang", "ly_do": "", "danh_tinh": "cfm-nonprod · u@x (ProdOps)", "sua": "setup:prod:aws"}
    midnight.prod_row = lambda fresh=False: dict(ok383)
    os.environ.update(BOTO_GIA_CAM_DOC=S2, BOTO_GIA_CAM_GHI=S1)
    gan_them("PROD", "cfm-nonprod")
    pf = config.ROOT / "resources" / TAG / "prod" / "aws_secrets_prod.json"
    pf.parent.mkdir(parents=True, exist_ok=True)
    if not pf.is_file():
        pf.write_text(json.dumps([{"secret_key": S1, "secret_value": {"HOST": "cu"}}]), encoding="utf-8")

    def cho_quyen():
        for _ in range(300):
            if not sm_ds._quyen_chay:
                return
            time.sleep(0.05)

    def hang(k):
        return {x["name"]: x for x in k.get("own", []) if x["env"] == "PROD"}

    def moi(f):
        return f.read_text(encoding="utf-8") if f.exists() else ""
    try:
        sm_ds.forget()
        BL.write_text("")
        k = midnight.secrets("cfm-nonprod", True)
        h = hang(k)
        check("AC-383", "lượt đầu: quyền ghi kiểm ở nền (dang_kiem_quyen; ghi null «Checking permission…»), không chặn danh sách",
              k.get("dang_kiem_quyen") is True and S1 in h and h[S1]["quyen"]["ghi"] is None and "Checking" in h[S1]["quyen"]["ly_do_ghi"], [k.get("dang_kiem_quyen"), h])
        check("AC-383", "doc từ list: S1 đọc được; S2 AccessDenied → doc false kèm lý do", S2 in h and h[S1]["quyen"]["doc"] is True and h[S2]["quyen"]["doc"] is False
              and "cannot read" in h[S2]["quyen"]["ly_do_doc"], h)
        cho_quyen()
        h = hang(midnight.secrets("cfm-nonprod"))
        check("AC-383", "S1 đọc được mà không ghi được: quyen.ghi false, lý do IAM policy (falsifier PRD)", h[S1]["quyen"]["ghi"] is False
              and "PutSecretValue denied by IAM policy" in h[S1]["quyen"]["ly_do_ghi"] and "ProdOps" in h[S1]["quyen"]["ly_do_ghi"], h[S1])
        check("AC-383", "S2 ghi được theo simulate; hết dang_kiem_quyen", h[S2]["quyen"]["ghi"] is True and h[S2]["quyen"]["ly_do_ghi"] == "", h[S2])
        midnight.secrets("cfm-nonprod")
        bl = BL.read_text()
        check("AC-383", "ba lần mở trong 10 phút: một lượt simulate (2 trang, phân trang), get_role một lần, chỉ action PutSecretValue",
              bl.count("get_role ") == 1 and bl.count("simulate ") == 2 and bl.count(" marker") == 1 and "simulate 2 secretsmanager:PutSecretValue" in bl, bl)
        check("AC-383", "role theo ARN IAM có path SSO (get_role), tên role từ sts", "get_role AWSReservedSSO_ProdOps_abc123" in bl, bl)

        g0 = len(moi(GL))
        r = midnight.fetch({"profile": "cfm-nonprod", "env": "PROD", "ten": [S2], "xac_nhan": "PROD"})
        check("AC-383", "Fetch S2 (doc false): cầu từ chối trước, không chạy lệnh get", r.get("tu_choi") == [S2] and "cannot read" in r.get("loi", "")
              and "--out" not in moi(GL)[g0:], [r, moi(GL)[g0:]])
        # get bị AccessDenied (list cũ còn nói đọc được): rc=5, không ghi tệp, Activity tu_choi kèm tên, lần sau từ chối trước
        os.environ["BOTO_GIA_CAM_DOC"] = S2 + "," + S1
        truoc, n_tt = pf.read_text(encoding="utf-8"), len(moi(TT))
        r = midnight.fetch({"profile": "cfm-nonprod", "env": "PROD", "ten": [S1], "xac_nhan": "PROD"})
        check("AC-383", "get AccessDenied (rc=5): lỗi kèm tên, «The file is unchanged», tệp PROD không đổi, không còn tệp tạm",
              r.get("tu_choi") == [S1] and r.get("loi", "").endswith("The file is unchanged.") and S1 in r["loi"] and pf.read_text(encoding="utf-8") == truoc
              and not list(pf.parent.glob(".jig-lay-*")), r)
        dong = [json.loads(x) for x in moi(TT)[n_tt:].splitlines() if x.strip()]
        check("AC-383", "AC-389: Fetch PROD bị từ chối ghi Activity ket_qua tu_choi, nguon aws, kèm tên, không value",
              any(x.get("thao_tac") == "fetch" and x.get("ket_qua") == "tu_choi" and x.get("nguon") == "aws" and S1 in str(x.get("ghi_chu")) for x in dong)
              and DAU not in json.dumps(dong), dong)
        h = hang(midnight.secrets("cfm-nonprod"))
        check("AC-383", "AccessDenied thật ghi đè: S1 doc false dù list (đệm) nói đọc được", h[S1]["quyen"]["doc"] is False, h[S1])
        g0 = len(moi(GL))
        r = midnight.fetch({"profile": "cfm-nonprod", "env": "PROD", "ten": [S1], "xac_nhan": "PROD"})
        check("AC-383", "Fetch S1 lần sau: từ chối trước, không gọi AWS", r.get("tu_choi") == [S1] and "--out" not in moi(GL)[g0:], r)
        os.environ["BOTO_GIA_CAM_DOC"] = S2
        sm_ds.forget("cfm-nonprod")

        # Push: mục ghi=false bỏ tích, cầu từ chối; AccessDenied thật khi Push → lần sau ghi=false
        ex = []

        def up(*a, **kw):
            if a[0] == "upload" and "--execute" not in a:
                plan.write_text(json.dumps({"file": str(pf), "profile": a[a.index("--profile") + 1], "account": "p", "items": [
                    {"secret_key": S1, "status": "UPDATE", "detail": "~HOST"}, {"secret_key": S2, "status": "UPDATE", "detail": "~SMTP_PASSWORD"}]}), encoding="utf-8")
                return 0, ""
            ex.append(a)
            return 1, f"  [LỖI] {S2}: User: arn:aws:sts::1:assumed-role/X/u is not authorized to perform: secretsmanager:PutSecretValue on resource: {S2}\n"
        sm.aws.run_sm = up
        sm.sm_ds.plan_upload = qua_so(up)  # AC-699
        k = midnight.push_plan("PROD")
        m = {x["key"]: x for x in k.get("muc", [])}
        check("AC-383", "push_plan PROD: S1 quyen.ghi false kèm lý do, không tích sẵn; S2 ghi true",
              m.get(S1, {}).get("quyen", {}).get("ghi") is False and m[S1]["chon"] is False and "IAM policy" in m[S1]["quyen"]["ly_do"]
              and m.get(S2, {}).get("quyen", {}).get("ghi") is True, m)
        cho_quyen()
        check("AC-700", "push_plan PROD (luồng quyền sớm, skill + boto3 giả): xong thì không còn lượt `quyen` treo trong sm_ds._quyen_bay", not getattr(sm_ds, "_quyen_bay", {"cu": 1}),
              getattr(sm_ds, "_quyen_bay", None))
        _codes.request.needed = False
        r = sm.sm_push(k["ma"], "PROD", "", [S1])
        check("AC-383", "Push S1 (ghi false): cầu từ chối «not allowed», không chạy upload --execute", "not allowed" in r.get("loi", "") and r.get("tu_choi") == [S1] and not ex, [r, ex])
        k = midnight.push_plan("PROD")
        r = sm.sm_push(k["ma"], "PROD", "", [S2])
        check("AC-383", "Push S2: chạy, AWS AccessDenied → hỏng", len(ex) == 1 and r.get("hong") == [S2], [r, ex])
        k = midnight.push_plan("PROD")
        m = {x["key"]: x for x in k.get("muc", [])}
        check("AC-383", "Push bị AccessDenied: lần push_plan sau S2 ghi false (ghi đè simulate), không tích sẵn",
              m.get(S2, {}).get("quyen", {}).get("ghi") is False and m[S2]["chon"] is False and "AccessDenied" in m[S2]["quyen"]["ly_do"], m.get(S2))
        r = sm.sm_push(k["ma"], "PROD", "", [S2])
        check("AC-383", "Push S2 lần sau: cầu từ chối, không chạy lại", "not allowed" in r.get("loi", "") and len(ex) == 1, [r, ex])
        _codes.request.needed = None
        check("AC-383", "falsifier: cả lượt PROD không có lời gọi PutSecretValue nào để thử quyền; sm_boto không có put_secret_value",
              "put " not in BL.read_text() and "put_secret_value" not in (G / "nguon/aws/sm_boto.py").read_text(encoding="utf-8"), BL.read_text()[-300:])

        # iam:GetRole bị từ chối → ghi null, «Permission not checked» (Q-A: nút vẫn bật)
        os.environ["BOTO_GIA_IAM"] = "cam"
        midnight.secrets("cfm-nonprod", True)
        cho_quyen()
        h = hang(midnight.secrets("cfm-nonprod"))
        check("AC-383", "iam.get_role AccessDenied → ghi null, «Permission not checked»", h[S1]["quyen"]["ghi"] is None and "Permission not checked" in h[S1]["quyen"]["ly_do_ghi"], h[S1])
        os.environ.pop("BOTO_GIA_IAM")
        # C-PROD-1 khác san_sang: không simulate, ghi null, lý do từ C-PROD-1
        midnight.prod_row = lambda fresh=False: {"nguon": "aws", "trang_thai": "het_phien", "ly_do": "AWS sign-in has expired for cfm-nonprod.", "sua": "setup:prod:aws"}
        BL.write_text("")
        h = hang(midnight.secrets("cfm-nonprod", True))
        check("AC-383", "C-PROD-1 het_phien: không simulate, ghi null, lý do từ C-PROD-1", "simulate" not in BL.read_text() and h[S1]["quyen"]["ghi"] is None
              and "expired" in h[S1]["quyen"]["ly_do_ghi"], [h[S1], BL.read_text()])
        check("AC-383", "lý do SCP: «organization policy» khi OrganizationsDecisionDetail.AllowedByOrganizations false",
              "organization policy" in sb._why_denied("R", {"OrganizationsDecisionDetail": {"AllowedByOrganizations": False}}) and "IAM policy" in sb._why_denied("R", {}))
    finally:
        _codes.request.needed = None
        AWS.write_text(aws383)
        midnight.prod_row, sm.aws.run_sm = row383, run383
        sm.sm_ds.plan_upload, sm.aws.SM_PY = PLAN_UP, SM_PY_CU
        for v in ("BOTO_GIA_CAM_DOC", "BOTO_GIA_CAM_GHI", "BOTO_GIA_IAM"):
            os.environ.pop(v, None)
        sm_ds.forget()
        gan_them("PROD", None)

    # ── AC-632: Fetch bỏ secret AWS từ chối đọc ở MỌI env (SIT ở đây), không chỉ PROD. N1 đọc được, N2 bị AccessDenied ──
    N1, N2 = "sit/classforme/order", "sit/classforme/notification"
    sf = config.ROOT / "resources" / TAG / "sit" / "aws_secrets_sit.json"
    GL630 = T / "goi.log"
    try:
        sm_ds.forget()
        os.environ["BOTO_GIA_CAM_DOC"] = N2
        k = midnight.secrets("cfm-nonprod", True)
        h = {x["name"]: x for x in k.get("own", []) if x["env"] == "SIT"}
        check("AC-632", "hàng SIT có quyen.doc: N1 đọc được, N2 doc false kèm lý do; ghi null (env thấp không kiểm ghi)",
              h.get(N1, {}).get("quyen", {}).get("doc") is True and h.get(N2, {}).get("quyen", {}).get("doc") is False
              and "cannot read" in h[N2]["quyen"]["ly_do_doc"] and h[N2]["quyen"]["ghi"] is None, h)
        g0 = len(GL630.read_text(encoding="utf-8"))
        r = midnight.fetch({"profile": "cfm-nonprod", "env": "SIT", "ten": [N1, N2], "xac_nhan": "SIT"})
        check("AC-632", "Fetch SIT có tên doc false: cầu từ chối trước (tu_choi), không chạy lệnh get", r.get("tu_choi") == [N2]
              and "--out" not in GL630.read_text(encoding="utf-8")[g0:], [r, GL630.read_text(encoding="utf-8")[g0:]])
        # list (đệm) nói cả hai đọc được, AWS từ chối N2 lúc get: cầu bỏ N2, thử lại một lần với N1, gộp N1, giữ N2 cũ của tệp
        sm_ds.forget()
        os.environ.pop("BOTO_GIA_CAM_DOC")
        midnight.secrets("cfm-nonprod", True)
        os.environ["BOTO_GIA_CAM_DOC"] = N2
        truoc = {x["secret_key"]: x["secret_value"] for x in json.loads(sf.read_text(encoding="utf-8"))}
        r = midnight.fetch({"profile": "cfm-nonprod", "env": "SIT", "ten": [N1, N2], "xac_nhan": "SIT"})
        sau = {x["secret_key"]: x["secret_value"] for x in json.loads(sf.read_text(encoding="utf-8"))}
        check("AC-632", "get bị từ chối một tên: vẫn ghi phần đọc được, bo_qua [N2], ket_qua nói Skipped 1",
              r.get("ok") and r.get("bo_qua") == [N2] and "Skipped 1" in r.get("ket_qua", "") and sau.get(N1, {}).get("NEW_KEY") == DAU + "-new"
              and sau.get(N2) == truoc.get(N2) and DAU not in json.dumps(r), [r, list(sau)])
        h = {x["name"]: x for x in midnight.secrets("cfm-nonprod").get("own", []) if x["env"] == "SIT"}
        check("AC-632", "sau đó N2 doc false (AWS đã từ chối, ghi đè list)", h.get(N2, {}).get("quyen", {}).get("doc") is False, h.get(N2))
        sm_ds.forget()
        os.environ.pop("BOTO_GIA_CAM_DOC")
        midnight.secrets("cfm-nonprod", True)
        os.environ["BOTO_GIA_CAM_DOC"] = N1 + "," + N2
        truoc = sf.read_text(encoding="utf-8")
        r = midnight.fetch({"profile": "cfm-nonprod", "env": "SIT", "ten": [N1, N2], "xac_nhan": "SIT"})
        check("AC-632", "mọi tên bị từ chối: tu_choi đủ tên, tệp không đổi, không còn tệp tạm",
              sorted(r.get("tu_choi") or []) == sorted([N1, N2]) and sf.read_text(encoding="utf-8") == truoc and not list(sf.parent.glob(".jig-lay-*")), r)
    finally:
        os.environ.pop("BOTO_GIA_CAM_DOC", None)
        sm_ds.forget()

    # ── D-23: /sm/profile báo Compare with code của Project để Fill secrets nói đúng lý do khi chưa so ──
    cur["doi_chieu"] = False
    check("D-23", "profiles() có doi_chieu của Project (Fill: «Compare with code is off for this project»)", midnight.profiles().get("doi_chieu") is False)
    cur["doi_chieu"] = True
    check("D-23", "profiles() doi_chieu True khi Project bật Compare", midnight.profiles().get("doi_chieu") is True)
except Exception:
    import traceback
    traceback.print_exc()
    sai += 1
finally:
    try:
        sso.cancel()
    except Exception:  # noqa: BLE001
        pass
    shutil.rmtree(T, ignore_errors=True)

print(f"\n{'HONG' if sai else 'XANH'}: sm_midnight.py ({sai} hỏng)")
sys.exit(1 if sai else 0)
