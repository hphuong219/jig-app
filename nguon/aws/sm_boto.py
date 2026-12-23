#!/usr/bin/env python3
"""Lệnh boto3 của Jig cho Secrets Manager (PRD Jig Midnight §7 «Secrets», FR-202, FR-204; nguon/aws). Chạy trong venv boto3 của bộ tool,
gọi qua nguon/aws/sm_ds.py. Không sửa skill aws-sm (bo-skill, sha256 ghim): dùng chung khuôn tên `<env>/…` và tag `ProvisionedBy` của skill.

  list --profile P --region R --project TAG --envs sit,uat [--services a,b] [--theo-repo]
       In JSON {"own": [...], "hidden": n}. Mọi secret của account (list_secrets, cả account), env theo tiền tố tên `<env>/` hay `<env>-`.
       Secret của project: tag ProvisionedBy khớp TAG (như skill: đoạn đường == TAG hay bắt đầu TAG-); không có tag thì đuôi tên là service (khớp lỏng như skill).
       --theo-repo (Project thêm ở Setup): đuôi tên phải là một service trong --services; tag ProvisionedBy chỉ để loại secret cùng tên của project khác.
       Còn lại có env thì đếm vào hidden. Tên key đọc bằng GetSecretValue NGAY TRONG TIẾN TRÌNH NÀY, chỉ in tên; value không ra khỏi đây.
       AC-383 (FR-238): mỗi secret có `doc` — True đọc được, False AWS từ chối (AccessDenied của GetSecretValue), None lỗi khác. Không thêm lời gọi AWS.
       AC-702 (FR-316, B-5): --nho - đọc stdin JSON {arn: [stamp, keys]} (bản nhớ của cầu, chỉ tên key). stamp = LastChangedDate.isoformat() (đủ micro giây),
       vắng thì CreatedDate, vắng cả hai "" = chưa biết (E-S13). stamp khác rỗng và khớp bản nhớ → keys nhớ, KHÔNG GetSecretValue, doc None (không nhớ doc, E-S14).
       Mỗi hàng thêm `stamp`: "" khi không được nhớ (chưa biết ngày, bị từ chối, lỗi, NotFound). Không Filters (§8).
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
  so --skill S --profile P --file F [--keys a,b] [--region R]
       AC-699 (FR-316, D-130, D-131): dry-run `upload` của skill aws-sm ĐÃ GHIM (S = client.SM_PY), chỉ phần đọc GetSecretValue chạy song song (pool LUONG).
       Nạp hàm của skill bằng importlib (không sửa skill); phần quyết định status chép y `cmd_upload` của skill (chuỗi detail nguyên văn, allow_empty False).
       Ghi PLANS_DIR/upload_plan.json bằng write_json của skill; stdout như skill. Một secret lỗi (AccessDenied, chờ xoá…) → cả lệnh rc 1 như skill;
       SSO hỏng → rc 2/3/4 của caller_identity. Vùng mặc định như skill: AWS_REGION → AWS_DEFAULT_REGION → ap-southeast-1 (không theo vùng của profile).
  probe --envs sit,pt,uat,preprod --profile P --region R [--profile P2 --region R2 …]
       AC-516 (FR-276): dò env của mọi profile SSO trong MỘT tiến trình, thay `locate` của skill chạy mỗi env một lần. Mỗi profile một việc trên pool LUONG:
       một sts get_caller_identity, được thì một lượt list_secrets (paginate) với Filters name = các env (như cmd_locate của skill, ≤ 10 giá trị mỗi lượt),
       đếm theo env_of. In JSON {"p": {P: {"st": ok|sso|auth, "arn", "account", "envs": {env: n}, "loi_list"?}}}: không value, không tên secret.
       --region rỗng → vùng mặc định như skill (AWS_REGION → AWS_DEFAULT_REGION → ap-southeast-1).
AC-732 (hồi quy AC-516): `probe` (trước pool) và `who` (đầu lệnh) làm mới access token SSO trước, MỘT lần mỗi sso-session dưới khoá tệp (_am_token):
IAM Identity Center có thể từ chối refreshToken dùng lần hai, nên N luồng/tiến trình cùng CreateToken thì N-1 cái thua, giữ token cũ đã hết hạn → «sso»/rc 3.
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
    nho = read_memo(a)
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
                own.append({"name": name, "env": env.upper(), "svc": svc, "arn": s.get("ARN", ""), "changed": int(when.timestamp()) if when else 0, "keys": None, "doc": None,
                            "stamp": when.isoformat() if when else ""})
    except (bexc.BotoCoreError, bexc.ClientError) as e:
        return sso_error(e, bexc)
    def keys_of(name):  # tên key: đọc value trong tiến trình này, chỉ giữ tên. AC-383: kèm doc (đọc được hay AWS từ chối), không lời gọi thêm
        try:
            v = normalize(c.get_secret_value(SecretId=name).get("SecretString", ""))
            return (sorted(v) if isinstance(v, dict) else []), True, True
        except bexc.ClientError as e:  # AccessDenied của một secret: keys=None, secret khác vẫn đọc
            code = e.response["Error"]["Code"]
            if code == "ResourceNotFoundException":
                return [], True, False  # AC-702: không nhớ (secret vừa biến mất giữa list và get)
            return None, (False if code in DENIED else None), False

    doc = []
    for x in own:  # AC-702: ngày khớp bản nhớ → keys nhớ, không đọc AWS
        m = nho.get(x["arn"]) if x["arn"] and x["stamp"] else None
        if m and m[0] == x["stamp"]:
            x["keys"] = list(m[1])
        else:
            doc.append(x)
    with ThreadPoolExecutor(max_workers=LUONG) as ex:
        for x, (k, d, ok) in zip(doc, ex.map(keys_of, [x["name"] for x in doc])):
            x["keys"], x["doc"] = k, d
            if not ok:
                x["stamp"] = ""
    own.sort(key=lambda x: (envs.index(x["env"].lower()), x["name"]))
    print(json.dumps({"own": own, "hidden": hidden}))
    return 0


def read_memo(a) -> dict:
    """AC-702: bản nhớ {arn: (stamp, keys)} từ stdin (--nho -); hỏng hay vắng → {} (đọc mọi secret như cũ). Chỉ giữ mục đúng khuôn."""
    if getattr(a, "nho", None) != "-":
        return {}
    try:
        d = json.loads(sys.stdin.read() or "{}")
    except ValueError:
        return {}
    if not isinstance(d, dict):
        return {}
    return {k: (v[0], [str(x) for x in v[1]]) for k, v in d.items()
            if isinstance(k, str) and isinstance(v, list) and len(v) == 2 and isinstance(v[0], str) and v[0] and isinstance(v[1], list)}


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


SSO_KHOA_CHO = 5.0  # AC-732: giây tối đa chờ khoá làm mới token của một sso-session; quá trần thì đi tiếp (như trước vá)


def _sso_khoa_dir() -> str:
    """AC-732: thư mục khoá trong dữ liệu Jig (~/.config/fa-cau), không đặt trong ~/.aws/sso/cache (thư mục của AWS CLI)."""
    return os.path.expanduser(os.environ.get("CAU_AWS_SSO_KHOA") or "~/.config/fa-cau/sso-khoa")


def _am_token(profiles, han: float = SSO_KHOA_CHO) -> None:
    """AC-732: làm mới access token SSO một lần mỗi sso-session, dưới khoá tệp (fcntl.flock), TRƯỚC khi các luồng/tiến trình song song dựng Session.
    Người giữ khoá đầu tiên gọi botocore get_auth_token(): token còn hơn 15 phút thì chỉ đọc cache; sắp hay đã hết hạn thì một CreateToken và ghi cache.
    Người đến sau (cùng session) chờ khoá rồi đọc cache vừa ghi, không CreateToken lần nữa. Profile legacy (không sso_session) bỏ qua.
    Mọi lỗi bỏ qua: phân loại lỗi SSO vẫn ở lời gọi sts sau đó, như trước. Không in, không giữ token."""
    try:
        import fcntl
        import hashlib
        import time
        import botocore.session
    except ImportError:
        return
    seen = set()
    for p in dict.fromkeys(x for x in profiles if x):
        try:
            s = botocore.session.Session(profile=p)
            sess = str((s.full_config.get("profiles", {}).get(p) or {}).get("sso_session") or "")
        except Exception:
            continue
        if not sess or sess in seen:
            continue
        seen.add(sess)
        try:
            d = _sso_khoa_dir()
            os.makedirs(d, mode=0o700, exist_ok=True)
            fd = os.open(os.path.join(d, hashlib.sha1(sess.encode("utf-8")).hexdigest() + ".lock"), os.O_WRONLY | os.O_CREAT, 0o600)
        except OSError:
            fd = -1
        try:
            if fd >= 0:
                end = time.monotonic() + han
                while True:
                    try:
                        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                        break
                    except OSError:
                        if time.monotonic() >= end:
                            break  # quá trần: làm mới không khoá, như trước vá
                        time.sleep(0.05)
            try:
                t = s.get_auth_token()
                if t is not None:
                    t.get_frozen_token()
            except Exception:
                pass
        finally:
            if fd >= 0:
                os.close(fd)  # đóng fd là nhả flock


def cmd_probe(a) -> int:
    """AC-516: env của mọi profile trong một tiến trình. Phân loại như skill (probe + cmd_locate): SSO hỏng → st «sso» (bỏ qua, không phải lỗi dò);
    lỗi credential khác → «auth»; ClientError của list (AccessDenied) → st «ok», envs 0, loi_list = mã lỗi, profile khác vẫn chạy.
    D-130 theo từng profile: Session và client dựng một lần trong việc của profile đó (mỗi profile một Session, không dùng chung giữa luồng)."""
    try:
        import boto3
        import botocore.exceptions as bexc
    except ImportError:
        print("install boto3", file=sys.stderr)
        return 1
    envs = [e for e in a.envs.split(",") if e]
    vung = os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION") or "ap-southeast-1"
    regions = list(a.region or [])
    items = list(dict.fromkeys((p, (regions[i] if i < len(regions) else "") or vung) for i, p in enumerate(a.profile or [])))

    def one(item):
        p, r = item
        out = {"st": "auth", "arn": "", "account": "", "envs": {e: 0 for e in envs}}
        try:
            ses = boto3.Session(profile_name=p, region_name=r)
            ident = ses.client("sts").get_caller_identity()
        except (bexc.BotoCoreError, bexc.ClientError) as e:
            out["st"] = "sso" if sso_error(e, bexc) == 3 else "auth"
            return p, out
        except Exception:  # AC-740 (S-4): lỗi lạ của một profile (config hỏng...) chỉ làm profile đó auth; không in thông điệp (có thể chứa ARN)
            return p, out
        out.update(st="ok", arn=str(ident.get("Arn") or ""), account=str(ident.get("Account") or ""))
        try:
            c = ses.client("secretsmanager")
            for i in range(0, len(envs), 10):  # Filters name: tối đa 10 giá trị mỗi lượt
                for page in c.get_paginator("list_secrets").paginate(Filters=[{"Key": "name", "Values": envs[i:i + 10]}]):
                    for x in page.get("SecretList", []):
                        e = env_of(str(x.get("Name") or ""), envs)
                        if e:
                            out["envs"][e] += 1
        except (bexc.BotoCoreError, bexc.ClientError) as e:
            out["envs"] = {e: 0 for e in envs}
            out["loi_list"] = str((e.response.get("Error") or {}).get("Code") or type(e).__name__) if isinstance(e, bexc.ClientError) else type(e).__name__
        except Exception as e:  # AC-740 (S-4): lỗi lạ khi list chỉ hỏng profile này; chỉ ghi tên lớp lỗi
            out["envs"] = {e: 0 for e in envs}
            out["loi_list"] = type(e).__name__
        return p, out

    if not items:
        print(json.dumps({"p": {}}))
        return 0
    _am_token([p for p, _ in items])  # AC-732: một CreateToken mỗi sso-session trước pool, không để 8 luồng cùng dùng một refreshToken
    with ThreadPoolExecutor(max_workers=min(LUONG, len(items))) as ex:
        got = dict(ex.map(one, items))
    print(json.dumps({"p": got}))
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
    _am_token([a.profile])  # AC-732: sso.profiles chạy tới 8 `who` song song đúng lúc token hết hạn; chỉ người giữ khoá làm mới
    c, bexc = client(a, "sts")
    if isinstance(c, int):
        return c
    try:
        d = c.get_caller_identity()
    except (bexc.BotoCoreError, bexc.ClientError) as e:
        return sso_error(e, bexc)
    print(json.dumps({"Arn": d.get("Arn", ""), "Account": d.get("Account", "")}))
    return 0


def cmd_so(a) -> int:
    """AC-699: dry-run Push song song. Trình tự y `cmd_upload` của skill (aws_sm.py); client dựng một lần trước pool, SystemExit bắt trong luồng (D-130)."""
    import hashlib
    import importlib.util
    for stream in (sys.stdout, sys.stderr):  # chuỗi detail tiếng Việt, như main() của skill
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    try:
        spec = importlib.util.spec_from_file_location("jig_aws_sm", a.skill)
        sk = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(sk)
    except Exception as e:  # E-S6: skill thiếu hay không nạp được → so hỏng như --execute sẽ hỏng
        print(f"Could not load the aws-sm skill {a.skill}: {type(e).__name__}", file=sys.stderr)
        return 1
    _, bexc = sk.boto()  # thiếu boto3: skill tự dừng («pip install boto3»), mã 1
    data = sk.load_json(a.file)
    keys = sk.split_csv(a.keys)
    entries = {d["secret_key"]: d for d in data}
    selected = [entries[k] for k in keys if k in entries] if keys else data
    not_in_file = [k for k in keys if k not in entries]
    ident = sk.caller_identity(a.profile, a.region)  # luồng chính: SystemExit 2/3/4 kèm hướng dẫn của skill giữ nguyên
    client = sk.session(a.profile, a.region).client("secretsmanager")

    def read(d):
        try:
            return sk._current_value(client, bexc, d["secret_key"]), None
        except BaseException as e:  # noqa: BLE001 — D-130: cả SystemExit; ném lại ở luồng chính theo thứ tự tên
            return (False, None), e

    ex = ThreadPoolExecutor(max_workers=LUONG)
    try:
        got = list(ex.map(read, selected))  # thứ tự như tệp (E-0.1)
    finally:
        ex.shutdown(wait=True, cancel_futures=True)
    for d, (_, e) in zip(selected, got):  # E-S3: một secret hỏng là cả lệnh hỏng, như vòng tuần tự của skill (không status từng secret)
        if isinstance(e, SystemExit):
            raise e
        if e is not None:
            print(f"[LỖI] {d['secret_key']}: {type(e).__name__}: {e}", file=sys.stderr)
            return 1
    allow_empty = False  # cầu không bao giờ truyền --allow-empty cho dry-run
    items = []
    for d, ((exists, cur), _) in zip(selected, got):  # chép y aws_sm.py cmd_upload (chuỗi detail nguyên văn: sm.parse_diff đọc chúng)
        key, new = d["secret_key"], d["secret_value"]
        cur_hash = hashlib.sha256(sk.canon(cur).encode()).hexdigest()
        if not exists:
            status, detail = "NOT_FOUND", "secret chưa tồn tại -> bỏ qua (không tạo mới)"
        elif sk.is_empty(new) and not allow_empty:
            status, detail = "SKIP_EMPTY", "value trong file rỗng -> bỏ qua (dùng --allow-empty để ghi rỗng)"
        elif cur is not None and sk.canon(cur) == sk.canon(new):
            status, detail = "UNCHANGED", "giống AWS -> bỏ qua"
        else:
            status = "UPDATE"
            detail = "chưa có value trên AWS -> set mới" if cur is None else sk._field_diff(cur, new)
            if sk.is_empty(new):
                detail += " [GHI RỖNG]"
        items.append({"secret_key": key, "status": status, "detail": detail, "current_sha256": cur_hash, "binary": bool(d.get("binary"))})
    plan = {"kind": "upload", "created_at": sk.now(), "profile": a.profile, "region": a.region, "account": ident["account"], "file": os.path.abspath(a.file),
            "file_sha256": sk.sha256_file(a.file), "items": items}
    out = os.path.join(sk.PLANS_DIR, "upload_plan.json")
    sk.write_json(out, plan)
    print(f"DRY-RUN upload -> account={ident['account']} region={a.region} file={a.file}\n")
    sk.print_table([(i["secret_key"], i["status"], i["detail"]) for i in items], ["secret_key", "status", "chi tiết"])
    counts = {}
    for i in items:
        counts[i["status"]] = counts.get(i["status"], 0) + 1
    print("\n" + " | ".join(f"{k}={v}" for k, v in sorted(counts.items())))
    if not_in_file:
        print(f"Key chỉ định nhưng không có trong file: {', '.join(not_in_file)}")
    print(f"\nĐã ghi upload plan: {out}. Chỉ các key UPDATE sẽ được ghi khi chạy --execute (sau khi user DUYỆT).")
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
    s.add_argument("--nho")  # AC-702: «-» = bản nhớ {arn: [stamp, keys]} ở stdin
    s.add_argument("--theo-repo", action="store_true")  # chỉ secret khớp repo của Project (Project thêm ở Setup); không có: luật cũ của ClassForMe
    s = sub.choices["get"]
    s.add_argument("--out", required=True)
    s.add_argument("--name", action="append", required=True)
    sub.choices["quyen"].add_argument("--arn", action="append", required=True)
    s = sub.add_parser("so")  # AC-699: vùng mặc định như skill, không như các lệnh trên
    s.add_argument("--skill", required=True)
    s.add_argument("--profile", required=True)
    s.add_argument("--file", required=True)
    s.add_argument("--keys")
    s.add_argument("--region", default=os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION") or "ap-southeast-1")
    s = sub.add_parser("probe")  # AC-516: --profile/--region theo cặp, cùng thứ tự
    s.add_argument("--envs", required=True)
    s.add_argument("--profile", action="append", default=[])
    s.add_argument("--region", action="append", default=[])
    a = p.parse_args()
    return {"list": cmd_list, "get": cmd_get, "quyen": cmd_quyen, "who": cmd_who, "so": cmd_so, "probe": cmd_probe}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
