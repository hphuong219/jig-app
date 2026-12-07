#!/usr/bin/env python3
"""Lệnh boto3 của Jig cho Secrets Manager (PRD Jig Midnight §7 «Secrets», FR-202, FR-204; nguon/aws). Chạy trong venv boto3 của bộ tool,
gọi qua nguon/aws/sm_ds.py. Không sửa skill aws-sm (bo-skill, sha256 ghim): dùng chung khuôn tên `<env>/…` và tag `ProvisionedBy` của skill.

  list --profile P --region R --project TAG --envs sit,uat [--services a,b] [--theo-repo]
       In JSON {"own": [...], "hidden": n}. Mọi secret của account (list_secrets, cả account), env theo tiền tố tên `<env>/` hay `<env>-`.
       Secret của project: tag ProvisionedBy khớp TAG (như skill: đoạn đường == TAG hay bắt đầu TAG-); không có tag thì đuôi tên là service (khớp lỏng như skill).
       --theo-repo (Project thêm ở Setup): đuôi tên phải là một service trong --services; tag ProvisionedBy chỉ để loại secret cùng tên của project khác.
       Còn lại có env thì đếm vào hidden. Tên key đọc bằng GetSecretValue NGAY TRONG TIẾN TRÌNH NÀY, chỉ in tên; value không ra khỏi đây.
  get --profile P --region R --out F --name N [--name N2 …]
       Ghi [{secret_key, secret_value}] (khuôn tệp của skill) vào F, quyền 600. stdout chỉ có số secret đã ghi.
Mã thoát: 0 được · 3 SSO chưa đăng nhập hay hết hạn · 4 lỗi credential khác · 1 lỗi khác.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys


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


def client(a):
    try:
        import boto3
        import botocore.exceptions as bexc
    except ImportError:
        print("install boto3", file=sys.stderr)
        sys.exit(1)
    try:
        return boto3.Session(profile_name=a.profile, region_name=a.region).client("secretsmanager"), bexc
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
                own.append({"name": name, "env": env.upper(), "svc": svc, "arn": s.get("ARN", ""), "changed": int(when.timestamp()) if when else 0, "keys": None})
    except (bexc.BotoCoreError, bexc.ClientError) as e:
        return sso_error(e, bexc)
    for x in own:  # tên key: đọc value trong tiến trình này, chỉ giữ tên
        try:
            r = c.get_secret_value(SecretId=x["name"])
            v = normalize(r.get("SecretString", ""))
            x["keys"] = sorted(v) if isinstance(v, dict) else []
            del v, r
        except bexc.ClientError as e:
            x["keys"] = [] if e.response["Error"]["Code"] == "ResourceNotFoundException" else None
    own.sort(key=lambda x: (envs.index(x["env"].lower()), x["name"]))
    print(json.dumps({"own": own, "hidden": hidden}))
    return 0


def cmd_get(a) -> int:
    import base64
    c, bexc = client(a)
    if isinstance(c, int):
        return c
    out = []
    try:
        for n in a.name:
            try:
                r = c.get_secret_value(SecretId=n)
            except bexc.ClientError as e:
                if e.response["Error"]["Code"] == "ResourceNotFoundException" and "staging label" in e.response["Error"]["Message"]:
                    out.append({"secret_key": n, "secret_value": ""})
                    continue
                raise
            if "SecretString" in r:
                out.append({"secret_key": n, "secret_value": normalize(r["SecretString"])})
            else:
                out.append({"secret_key": n, "secret_value": base64.b64encode(r["SecretBinary"]).decode(), "binary": True})
    except (bexc.BotoCoreError, bexc.ClientError) as e:
        return sso_error(e, bexc)
    fd = os.open(a.out, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    print(len(out))
    return 0


def main() -> int:
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="cmd", required=True)
    for n in ("list", "get"):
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
    a = p.parse_args()
    return cmd_list(a) if a.cmd == "list" else cmd_get(a)


if __name__ == "__main__":
    sys.exit(main())
