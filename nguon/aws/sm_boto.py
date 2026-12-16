#!/usr/bin/env python3
"""Lệnh boto3 của Jig cho Secrets Manager (PRD Jig Midnight §7 «Secrets», FR-202, FR-204; nguon/aws). Chạy trong venv boto3 của bộ tool,
gọi qua nguon/aws/sm_ds.py. Không sửa skill aws-sm (bo-skill, sha256 ghim): dùng chung khuôn tên `<env>/…` và tag `ProvisionedBy` của skill.

  list --profile P --region R --project TAG --envs sit,uat [--services a,b] [--theo-repo]
       In JSON {"own": [...], "hidden": n}. Mọi secret của account (list_secrets, cả account), env theo tiền tố tên `<env>/` hay `<env>-`.
       Secret của project: tag ProvisionedBy khớp TAG (như skill: đoạn đường == TAG hay bắt đầu TAG-); không có tag thì đuôi tên là service (khớp lỏng như skill).
       --theo-repo (Project thêm ở Setup): đuôi tên phải là một service trong --services; tag ProvisionedBy chỉ để loại secret cùng tên của project khác.
       Còn lại có env thì đếm vào hidden. Tên key đọc bằng GetSecretValue NGAY TRONG TIẾN TRÌNH NÀY, chỉ in tên; value không ra khỏi đây.
       AC-383 (FR-238): mỗi secret có `doc` — True đọc được, False AWS từ chối (AccessDenied của GetSecretValue), None lỗi khác. Không thêm lời gọi AWS.
  get --profile P --region R --out F --name N [--name N2 …]
       Ghi [{secret_key, secret_value}] (khuôn tệp của skill) vào F, quyền 600. stdout chỉ có số secret đã ghi.
       AC-383: AccessDenied của một tên không dừng cả lô; có tên bị từ chối thì KHÔNG ghi F, stdout {"tu_choi": [tên…]}, mã 5.
  who --profile P [--region R]
       In JSON {"Arn", "Account"} của sts get_caller_identity: phép kiểm phiên SSO của nguon/aws/sso.sts(), bằng đúng boto3 mà list/get dùng
       (AWS CLI v2 còn dùng được role credentials trong cache riêng khi refresh token SSO đã bị từ chối; boto3 thì không).
  quyen --profile P --region R --arn A [--arn A2 …]
       AC-383 (C-PROD-2): quyền GHI (secretsmanager:PutSecretValue) của role đang đăng nhập trên từng secret, bằng iam simulate-principal-policy
       (sts → role → iam.get_role lấy ARN có path → một lượt simulate, có phân trang). KHÔNG BAO GIỜ gọi PutSecretValue.
       In JSON {"role_arn": ..., "quyen": {arn: {"ghi": true|false|null, "ly_do": ...}}}; iam bị từ chối hay lỗi → mọi ARN ghi null («Permission not checked»).
Mã thoát: 0 được · 3 SSO chưa đăng nhập hay hết hạn · 4 lỗi credential khác · 5 AWS từ chối đọc một số secret (get) · 1 lỗi khác.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from concurrent.futures import ThreadPoolExecutor

DENIED = ("AccessDeniedException", "AccessDenied")  # AC-383: AWS từ chối danh tính trên một secret
PUT = "secretsmanager:PutSecretValue"
SIM_LO = 100  # AC-383: ARN mỗi lượt simulate (giới hạn ResourceArns của IAM); thường một lượt
LUONG = 8  # AC-450: GetSecretValue song song, tối đa 8 luồng (client boto3 dùng chung giữa luồng được); thứ tự kết quả giữ như bản tuần tự


def tag_hit(pb: str, project: str) -> bool:
    return any(s == project or s.startswith(project + "-") for s in pb.split("/"))


def env_of(name: str, envs: list[str]) -> str:
    return next((e for e in envs if re.match(rf"^{re.escape(e)}[/-]", name)), "")


def leaf(name: str, env: str) -> str:
    rest = name[len(env) + 1:]
    return rest.split("/")[-1] if name[len(env)] == "/" else rest


def name_hit(svc: str, services: set[str]) -> bool:
    """Secret không có tag ProvisionedBy: đuôi tên là service, hay khớp lỏng như skill (cmd_match: 'aeh-nonprod-<app>' ~ '<app>', 'acn-iam' ~ 'sf-acn-iam')."""
    leaf = svc.lower()
    return leaf in services or any(leaf.endswith("-" + c) or ("-" in leaf and c.endswith("-" + leaf)) for c in services)


def normalize(raw):
    if not raw:
        return ""
    try:
        return json.loads(raw)
    except ValueError:
        return raw


def client(a, kind: str = "secretsmanager"):
    try:
        import boto3
        import botocore.exceptions as bexc
    except ImportError:
        print("install boto3", file=sys.stderr)
        sys.exit(1)
    try:
        return boto3.Session(profile_name=a.profile, region_name=a.region).client(kind), bexc
    except (bexc.BotoCoreError, bexc.ClientError) as e:  # profile lạ, token SSO không nạp được ngay lúc dựng client
        return sso_error(e, bexc), bexc


def sso_error(e, bexc) -> int:
    names = ("SSOTokenLoadError", "UnauthorizedSSOTokenError", "TokenRetrievalError", "SSOError")
    if any(isinstance(e, getattr(bexc, n)) for n in names if hasattr(bexc, n)):
        return 3
    if isinstance(e, bexc.ClientError) and e.response["Error"]["Code"] in ("ExpiredToken", "ExpiredTokenException", "UnauthorizedException"):
        return 3
    return 4


def cmd_list(a) -> int:
    c, bexc = client(a)
    if isinstance(c, int):
        return c
    envs = [e for e in a.envs.split(",") if e]
    services = {s.lower() for s in (a.services or "").split(",") if s}
    own, hidden = [], 0
    try:
        for page in c.get_paginator("list_secrets").paginate():
            for s in page.get("SecretList", []):
                name = s["Name"]
                env = env_of(name, envs)
                if not env:
                    continue
                tags = {t["Key"]: t["Value"] for t in s.get("Tags", [])}
                pb = tags.get("ProvisionedBy", "")
                svc = leaf(name, env)
                if a.theo_repo:  # tên phải là repo của Project; tag ProvisionedBy chỉ loại secret cùng tên của project khác
                    mine = name_hit(svc, services) and (not pb or tag_hit(pb, a.project))
                else:
                    mine = tag_hit(pb, a.project) if pb else name_hit(svc, services)
                if not mine:
                    hidden += 1
                    continue
                when = s.get("LastChangedDate") or s.get("CreatedDate")
                own.append({"name": name, "env": env.upper(), "svc": svc, "arn": s.get("ARN", ""), "changed": int(when.timestamp()) if when else 0, "keys": None, "doc": None})
    except (bexc.BotoCoreError, bexc.ClientError) as e:
        return sso_error(e, bexc)
    def keys_of(name):  # tên key: đọc value trong tiến trình này, chỉ giữ tên. AC-383: kèm doc (đọc được hay AWS từ chối), không lời gọi thêm
        try:
            v = normalize(c.get_secret_value(SecretId=name).get("SecretString", ""))
            return (sorted(v) if isinstance(v, dict) else []), True
        except bexc.ClientError as e:  # AccessDenied của một secret: keys=None, secret khác vẫn đọc
            code = e.response["Error"]["Code"]
            if code == "ResourceNotFoundException":
                return [], True
            return None, (False if code in DENIED else None)

    with ThreadPoolExecutor(max_workers=LUONG) as ex:
        for x, (k, d) in zip(own, ex.map(keys_of, [x["name"] for x in own])):
            x["keys"], x["doc"] = k, d
    own.sort(key=lambda x: (envs.index(x["env"].lower()), x["name"]))
    print(json.dumps({"own": own, "hidden": hidden}))
    return 0


def cmd_get(a) -> int:
    import base64
    c, bexc = client(a)
    if isinstance(c, int):
        return c

    def one(n):
        try:
            r = c.get_secret_value(SecretId=n)
        except bexc.ClientError as e:
            if e.response["Error"]["Code"] == "ResourceNotFoundException" and "staging label" in e.response["Error"]["Message"]:
                return {"secret_key": n, "secret_value": ""}
            if e.response["Error"]["Code"] in DENIED:  # AC-383: một tên bị từ chối không dừng cả lô
                return {"tu_choi": n}
            raise
        if "SecretString" in r:
            return {"secret_key": n, "secret_value": normalize(r["SecretString"])}
        return {"secret_key": n, "secret_value": base64.b64encode(r["SecretBinary"]).decode(), "binary": True}

    ex = ThreadPoolExecutor(max_workers=LUONG)
    try:
        out = list(ex.map(one, a.name))  # lỗi đầu tiên THEO THỨ TỰ tên quyết định mã thoát, như bản tuần tự
    except (bexc.BotoCoreError, bexc.ClientError) as e:
        return sso_error(e, bexc)
    finally:
        ex.shutdown(wait=True, cancel_futures=True)
    denied = [x["tu_choi"] for x in out if "tu_choi" in x]
    if denied:  # AC-383: không ghi tệp ra (cầu giữ «The file is unchanged»), chỉ tên bị từ chối
        print(json.dumps({"tu_choi": denied}))
        return 5
    fd = os.open(a.out, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    print(len(out))
    return 0


def _why_denied(role: str, r: dict) -> str:
    org = r.get("OrganizationsDecisionDetail") or {}
    if org.get("AllowedByOrganizations") is False:
        return f"Role {role} cannot write this secret (PutSecretValue denied by an organization policy)."
    return f"Role {role} cannot write this secret (PutSecretValue denied by IAM policy)."


def cmd_quyen(a) -> int:
    """AC-383: quyền ghi theo secret bằng iam simulate-principal-policy. Chỉ đọc chính sách; không gọi PutSecretValue."""
    arns = list(dict.fromkeys(x for x in a.arn if x))
    sts, bexc = client(a, "sts")
    if isinstance(sts, int):
        return sts
    try:
        me = sts.get_caller_identity().get("Arn", "")
    except (bexc.BotoCoreError, bexc.ClientError) as e:
        return sso_error(e, bexc)
    m = re.search(r":assumed-role/([^/]+)/", me)
    role, role_arn, out = (m.group(1) if m else ""), "", {}
    unchecked = {x: {"ghi": None, "ly_do": "Permission not checked: Jig could not read the IAM policy of this role."} for x in arns}
    try:
        if not role:
            raise ValueError("not an assumed role")
        iam, _ = client(a, "iam")
        if isinstance(iam, int):
            raise ValueError("no iam client")
        role_arn = iam.get_role(RoleName=role)["Role"]["Arn"]  # ARN đủ, có path /aws-reserved/sso.amazonaws.com/
        for i in range(0, len(arns), SIM_LO):
            kw = {"PolicySourceArn": role_arn, "ActionNames": [PUT], "ResourceArns": arns[i:i + SIM_LO]}
            while True:
                r = iam.simulate_principal_policy(**kw)
                for x in r.get("EvaluationResults") or []:
                    res = x.get("EvalResourceName")
                    if res in unchecked and x.get("EvalActionName", PUT) == PUT:
                        ok = x.get("EvalDecision") == "allowed"
                        out[res] = {"ghi": ok, "ly_do": "" if ok else _why_denied(role, x)}
                if not r.get("IsTruncated"):
                    break
                kw["Marker"] = r["Marker"]
    except (bexc.BotoCoreError, bexc.ClientError, KeyError, ValueError):  # iam:GetRole / SimulatePrincipalPolicy bị từ chối: Q-A, bật kèm «Permission not checked»
        out = {}
    print(json.dumps({"role_arn": role_arn or me, "quyen": {x: out.get(x, unchecked[x]) for x in arns}}))
    return 0


def cmd_who(a) -> int:
    c, bexc = client(a, "sts")
    if isinstance(c, int):
        return c
    try:
        d = c.get_caller_identity()
    except (bexc.BotoCoreError, bexc.ClientError) as e:
        return sso_error(e, bexc)
    print(json.dumps({"Arn": d.get("Arn", ""), "Account": d.get("Account", "")}))
    return 0


def main() -> int:
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="cmd", required=True)
    for n in ("list", "get", "quyen", "who"):
        s = sub.add_parser(n)
        s.add_argument("--profile", required=True)
        s.add_argument("--region", default=os.environ.get("AWS_REGION") or "ap-southeast-1")
    s = sub.choices["list"]
    s.add_argument("--project", required=True)
    s.add_argument("--envs", required=True)
    s.add_argument("--services", default="")
    s.add_argument("--theo-repo", action="store_true")  # chỉ secret khớp repo của Project (Project thêm ở Setup); không có: luật cũ của ClassForMe
    s = sub.choices["get"]
    s.add_argument("--out", required=True)
    s.add_argument("--name", action="append", required=True)
    sub.choices["quyen"].add_argument("--arn", action="append", required=True)
    a = p.parse_args()
    return {"list": cmd_list, "get": cmd_get, "quyen": cmd_quyen, "who": cmd_who}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
