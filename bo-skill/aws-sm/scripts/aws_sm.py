#!/usr/bin/env python3
"""aws-sm: fetch / upload AWS Secrets Manager theo plan đã được user duyệt.

Mọi thao tác chạm tới value đều đi qua 2 bước:
  1. sinh plan (chỉ tên key + trạng thái, KHÔNG in value)  -> user duyệt
  2. thực thi đúng plan đó (fetch --plan / upload --execute --plan)

Subcommand:
  profiles        liệt kê AWS profile trong ~/.aws/config
  locate          dò profile nào đã login và chứa secret của env (không đoán account)
  sso-guide       in hướng dẫn configure / login SSO cho user
  where / clean   in đường dẫn gốc devops-tool / xoá plans/
  check-auth      kiểm tra profile đã login SSO chưa
  scan-services   đọc thư mục project, đoán danh sách service + SM key được tham chiếu
  match           map service -> SM key trên AWS, ghi fetch plan
  fetch           lấy value theo fetch plan -> file JSON [{secret_key, secret_value}]
  upload          dry-run (ghi upload plan) hoặc --execute theo upload plan

File: output secret -> <devops-tool>/resources/<project>/<env>/aws_secrets_<env>.json
      plan trung gian -> <devops-tool>/plans/...   (gốc devops-tool: xem `where`, override bằng DEVOPS_TOOL_HOME)

Exit code: 0 OK | 1 lỗi chung | 2 profile không tồn tại | 3 SSO chưa login/hết hạn
           4 lỗi credential khác | 5 plan không còn khớp (file/account/value đã đổi)
"""
from __future__ import annotations

import argparse
import base64
import configparser
import datetime as dt
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys

ENV_NAMES = ("dev", "sit", "uat", "pt", "stg", "staging", "preprod", "prod")
SKIP_DIRS = {".git", "node_modules", "vendor", "target", "build", "dist", "venv", ".venv",
             "__pycache__", ".idea", ".vscode", ".gradle", ".next", "coverage", ".terraform"}
REF_FILE_EXT = (".yaml", ".yml", ".json", ".tf", ".tfvars", ".properties", ".env", ".ts",
                ".js", ".py", ".go", ".java", ".kt", ".sh", ".toml", ".hcl")
def _tool_root() -> str:
    """Gốc devops-tool: DEVOPS_TOOL_HOME, hoặc thư mục chứa '.skills/' (đi theo đường dẫn thật, nên symlink/junction
    trong ~/.claude/skills vẫn trỏ về đúng devops-tool). Không thấy '.skills/' -> dùng chính thư mục skill."""
    env = os.environ.get("DEVOPS_TOOL_HOME")
    if env:
        return os.path.abspath(os.path.expanduser(env))
    skill_dir = os.path.dirname(os.path.dirname(os.path.realpath(__file__)))
    parent = os.path.dirname(skill_dir)
    return os.path.dirname(parent) if os.path.basename(parent) == ".skills" else skill_dir


TOOL_ROOT = _tool_root()
RESOURCES_DIR = os.path.join(TOOL_ROOT, "resources")   # output secret
PLANS_DIR = os.path.join(TOOL_ROOT, "plans")           # file trung gian (chỉ tên key)


SM_REF_RE = re.compile(r"\b(?:%s)/[a-z0-9][a-z0-9_-]*(?:/[a-z0-9][a-z0-9_-]*)+" % "|".join(ENV_NAMES))


# ---------------------------------------------------------------- helpers

def die(msg: str, code: int = 1) -> None:
    print(f"[LỖI] {msg}", file=sys.stderr)
    sys.exit(code)


def boto():
    try:
        import boto3
        import botocore.exceptions as bexc
    except ImportError:
        die("Thiếu boto3. Cài: `pip install boto3` trong venv, hoặc chạy qua "
            "`uv run --with boto3 python <script> ...`")
    return boto3, bexc


def aws_config_path() -> str:
    return os.environ.get("AWS_CONFIG_FILE", os.path.expanduser("~/.aws/config"))


def read_profiles() -> dict:
    cp = configparser.ConfigParser()
    cp.read(aws_config_path())
    profiles = {}
    for sec in cp.sections():
        if sec == "default" or sec.startswith("profile "):
            name = "default" if sec == "default" else sec[len("profile "):]
            profiles[name] = dict(cp[sec])
    return profiles


def session(profile: str, region: str):
    boto3, _ = boto()
    return boto3.Session(profile_name=profile, region_name=region)


SSO_GUIDE_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                              "references", "sso-setup.md")


def sso_guide(sections=("2", "3"), profile: "str | None" = None) -> str:
    """Trích nguyên văn các mục '## <n>.' từ references/sso-setup.md (1 nguồn duy nhất)."""
    try:
        txt = open(SSO_GUIDE_PATH, encoding="utf-8").read()
    except OSError:
        return "(không đọc được references/sso-setup.md) -> chạy: aws configure sso ; aws sso login --profile <profile>"
    parts = re.split(r"(?m)^(?=## )", txt)
    picked = [part.strip() for part in parts if any(part.startswith(f"## {n}.") for n in sections)]
    out = "\n\n".join(picked)
    return out.replace("<profile-name>", profile) if profile else out


def print_guide(sections, profile=None) -> None:
    print("\n===== HƯỚNG DẪN CHO USER (trình nguyên văn) =====\n")
    print(sso_guide(sections, profile))
    print("\n===== HẾT HƯỚNG DẪN =====")


def probe(profile: str, region: str) -> "tuple[str, dict]":
    """Kiểm tra credential, KHÔNG exit. -> (STATUS, info)."""
    boto3, bexc = boto()
    if profile not in read_profiles():
        return "PROFILE_NOT_FOUND", {}
    sso_errors = tuple(getattr(bexc, n) for n in
                       ("SSOTokenLoadError", "UnauthorizedSSOTokenError", "TokenRetrievalError", "SSOError")
                       if hasattr(bexc, n))
    try:
        ident = boto3.Session(profile_name=profile, region_name=region).client("sts").get_caller_identity()
    except sso_errors as e:
        return "SSO_NOT_LOGGED_IN", {"error": type(e).__name__}
    except bexc.ClientError as e:
        if e.response["Error"]["Code"] in ("ExpiredToken", "ExpiredTokenException", "UnauthorizedException"):
            return "SSO_NOT_LOGGED_IN", {"error": e.response["Error"]["Code"]}
        return "AUTH_ERROR", {"error": e.response["Error"]["Message"]}
    except bexc.BotoCoreError as e:
        return "AUTH_ERROR", {"error": str(e)}
    return "OK", {"account": ident["Account"], "arn": ident["Arn"]}


def caller_identity(profile: str, region: str) -> dict:
    """Trả identity hoặc exit kèm hướng dẫn (trích từ sso-setup.md)."""
    status, info = probe(profile, region)
    if status == "OK":
        return info
    print(f"STATUS={status} profile={profile}")
    if status == "PROFILE_NOT_FOUND":
        print(f"Profile '{profile}' không có trong {aws_config_path()}.")
        print_guide(("2", "3"))
        sys.exit(2)
    if status == "SSO_NOT_LOGGED_IN":
        print(f"SSO token của profile '{profile}' chưa có hoặc đã hết hạn ({info.get('error')}).")
        print_guide(("3",), profile)
        sys.exit(3)
    print(f"Lỗi credential: {info.get('error')}")
    print_guide(("2", "3"), profile)
    sys.exit(4)


def normalize_value(raw):
    """Giống crawler gốc: rỗng -> "", chuỗi JSON -> object, còn lại giữ string."""
    if not raw:
        return ""
    try:
        return json.loads(raw)
    except (json.JSONDecodeError, ValueError):
        return raw


def serialize_value(value) -> str:
    if isinstance(value, str):
        return value
    if isinstance(value, (dict, list)):
        return json.dumps(value, ensure_ascii=False)
    return str(value)


def canon(value) -> str:
    return json.dumps(value, sort_keys=True, ensure_ascii=False)


def is_empty(value) -> bool:
    return value in ("", {}, [], None)


def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def ensure_gitignored(path: str) -> None:
    """File nằm dưới resources/ hoặc plans/ của devops-tool -> đặt '.gitignore' ('*') ở thư mục đó nếu chưa có,
    để không ai commit nhầm secret kể cả khi copy devops-tool đi nơi khác."""
    ap = os.path.abspath(path)
    for d in (RESOURCES_DIR, PLANS_DIR):
        if ap.startswith(d + os.sep):
            gi = os.path.join(d, ".gitignore")
            if not os.path.exists(gi):
                os.makedirs(d, exist_ok=True)
                with open(gi, "w", encoding="utf-8") as f:
                    f.write("*\n")


def write_json(path: str, data) -> None:
    """Ghi atomic (file tạm rồi os.replace) để không để lại file dở dang."""
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    ensure_gitignored(path)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    os.replace(tmp, path)


def load_json(path: str):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        die(f"Không tìm thấy {path}")


def warn_if_git_tracked(path: str) -> None:
    """Cảnh báo nếu file secret nằm trong git repo mà không bị ignore."""
    d = os.path.dirname(os.path.abspath(path))
    if not shutil.which("git"):
        return
    inside = subprocess.run(["git", "-C", d, "rev-parse", "--is-inside-work-tree"],
                            capture_output=True, text=True)
    if inside.returncode != 0:
        return
    ignored = subprocess.run(["git", "-C", d, "check-ignore", "-q", os.path.abspath(path)])
    if ignored.returncode != 0:
        print(f"[CẢNH BÁO] {path} nằm trong git repo và KHÔNG bị .gitignore -> đừng commit file này.")


def split_csv(s: "str | None") -> list:
    return [x.strip() for x in (s or "").split(",") if x.strip()]


def now() -> str:
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")


def print_table(rows: list, headers: list) -> None:
    widths = [max(len(str(h)), *(len(str(r[i])) for r in rows)) if rows else len(h)
              for i, h in enumerate(headers)]
    line = "  ".join(h.ljust(w) for h, w in zip(headers, widths))
    print(line)
    print("  ".join("-" * w for w in widths))
    for r in rows:
        print("  ".join(str(c).ljust(w) for c, w in zip(r, widths)))


# ---------------------------------------------------------------- profiles / auth

def cmd_profiles(args) -> None:
    profiles = read_profiles()
    if not profiles:
        print(f"STATUS=NO_PROFILE  Chưa có profile nào trong {aws_config_path()}.")
        print_guide(("2", "3"))
        sys.exit(2)
    rows = [(n, p.get("sso_account_id", "-"), p.get("sso_role_name", "-"),
             p.get("sso_session", p.get("sso_start_url", "-")), p.get("region", "-"))
            for n, p in sorted(profiles.items())]
    print_table(rows, ["profile", "account", "role", "sso_session", "region"])


def cmd_check_auth(args) -> None:
    if not shutil.which("aws"):
        print("[CẢNH BÁO] Không thấy AWS CLI v2 trong PATH; cần nó để chạy `aws configure sso` / `aws sso login`.")
    ident = caller_identity(args.profile, args.region)
    print(f"STATUS=OK profile={args.profile} account={ident['account']}")
    print(f"identity: {ident['arn']}")


def cmd_locate(args) -> None:
    """Dò profile nào đã login và có secret của env -> không phải đoán account."""
    profiles = read_profiles()
    if not profiles:
        print("STATUS=NO_PROFILE")
        print_guide(("2", "3"))
        sys.exit(2)
    boto3, bexc = boto()
    rows, hits, not_logged = [], [], []
    for name, cfg in sorted(profiles.items()):
        if not (cfg.get("sso_account_id") or cfg.get("sso_session") or cfg.get("sso_start_url")):
            continue
        region = cfg.get("region") or args.region
        status, info = probe(name, region)
        count = "-"
        if status == "OK":
            try:
                client = boto3.Session(profile_name=name, region_name=region).client("secretsmanager")
                pat = re.compile(rf"^{re.escape(args.env)}[/-]")
                n = 0
                for page in client.get_paginator("list_secrets").paginate(
                        Filters=[{"Key": "name", "Values": [args.env]}]):
                    n += sum(1 for x in page.get("SecretList", []) if pat.match(x["Name"]))
                count = str(n)
                if n:
                    hits.append(name)
            except bexc.ClientError as e:
                count = f"lỗi: {e.response['Error']['Code']}"
        elif status == "SSO_NOT_LOGGED_IN":
            not_logged.append(name)
        rows.append((name, cfg.get("sso_account_id", "-"), cfg.get("sso_role_name", "-"), region, status, count))
    print_table(rows, ["profile", "account", "role", "region", "status", f"secret '{args.env}*'"])
    print()
    if hits:
        print(f"RESULT=FOUND profile có secret env '{args.env}': {', '.join(hits)}")
        print("-> Trình cho user xác nhận profile/account này trước khi đi tiếp.")
    else:
        print(f"RESULT=NOT_FOUND chưa có profile ĐÃ LOGIN nào chứa secret env '{args.env}'.")
        if not_logged:
            print(f"Profile chưa login / hết hạn: {', '.join(not_logged)}")
            sessions = sorted({profiles[n].get("sso_session") for n in not_logged if profiles[n].get("sso_session")})
            if sessions:
                print("Mẹo: các profile dùng chung SSO session -> login 1 lần theo session là dùng được cho mọi profile của")
                print("session đó, rồi chạy lại `locate` để tìm đúng account chứa env (không cần đoán):")
                for sess in sessions:
                    members = [n for n in not_logged if profiles[n].get("sso_session") == sess]
                    print(f"  aws sso login --sso-session {sess} [--use-device-code]   # {', '.join(members)}")
        print("-> KHÔNG đoán account. Hỏi user env này thuộc account/profile nào, và trình hướng dẫn dưới đây.")
        print_guide(("2", "3"))


def cmd_clean(args) -> None:
    """Xoá file plan trung gian (chỉ chứa tên key). Không đụng resources/ (output secret)."""
    if os.path.isdir(PLANS_DIR):
        shutil.rmtree(PLANS_DIR)
        print(f"Đã xoá {PLANS_DIR}")
    else:
        print(f"Không có {PLANS_DIR}")


def cmd_where(args) -> None:
    print(f"TOOL_ROOT={TOOL_ROOT}\nRESOURCES_DIR={RESOURCES_DIR}\nPLANS_DIR={PLANS_DIR}")


def cmd_sso_guide(args) -> None:
    print_guide(tuple(split_csv(args.sections)) or ("2", "3"), args.profile)


# ---------------------------------------------------------------- scan-services

def _pkg_json_name(path: str) -> "str | None":
    try:
        name = json.load(open(path, encoding="utf-8")).get("name")
    except (ValueError, OSError):
        return None
    return name.split("/")[-1] if isinstance(name, str) and name else None


def _pom_artifact(path: str) -> "str | None":
    try:
        txt = open(path, encoding="utf-8", errors="ignore").read()
    except OSError:
        return None
    txt = re.sub(r"<parent>.*?</parent>", "", txt, flags=re.S)
    txt = re.sub(r"<dependencies>.*?</dependencies>", "", txt, flags=re.S)
    m = re.search(r"<artifactId>\s*([^<\s]+)\s*</artifactId>", txt)
    return m.group(1) if m else None


def _regex_first(path: str, pattern: str) -> "str | None":
    try:
        m = re.search(pattern, open(path, encoding="utf-8", errors="ignore").read(), flags=re.M)
    except OSError:
        return None
    return m.group(1).strip().strip("'\"") if m else None


def _looks_like_path(root: str, key: str) -> bool:
    """Loại nhiễu: chuỗi là đường dẫn có thật trong repo, hoặc toàn tên env ('dev/sit/uat')."""
    if all(seg in ENV_NAMES for seg in key.split("/")):
        return True
    full = os.path.join(root, key)
    if os.path.exists(full):
        return True
    parent, base = os.path.split(full)
    return os.path.isdir(parent) and any(f.startswith(base + ".") for f in os.listdir(parent))


def cmd_scan_services(args) -> None:
    root = os.path.abspath(args.dir)
    if not os.path.isdir(root):
        die(f"{root} không phải thư mục")
    services: dict = {}
    refs: dict = {}

    def add(name, kind, path):
        if not name:
            return
        services.setdefault(name, []).append({"signal": kind, "path": os.path.relpath(path, root)})

    base_depth = root.rstrip(os.sep).count(os.sep)
    for cur, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS and not d.startswith(".")]
        if cur.count(os.sep) - base_depth >= args.max_depth:
            dirs[:] = []
        dname = os.path.basename(cur)
        fs = set(files)
        if "Dockerfile" in fs:
            add(dname, "Dockerfile", os.path.join(cur, "Dockerfile"))
        if "package.json" in fs:
            add(_pkg_json_name(os.path.join(cur, "package.json")), "package.json", os.path.join(cur, "package.json"))
        if "pom.xml" in fs:
            add(_pom_artifact(os.path.join(cur, "pom.xml")), "pom.xml", os.path.join(cur, "pom.xml"))
        if "go.mod" in fs:
            mod = _regex_first(os.path.join(cur, "go.mod"), r"^module\s+(\S+)")
            add(mod.split("/")[-1] if mod else None, "go.mod", os.path.join(cur, "go.mod"))
        for g in ("settings.gradle", "settings.gradle.kts"):
            if g in fs:
                add(_regex_first(os.path.join(cur, g), r"rootProject\.name\s*=\s*(\S+)"), g, os.path.join(cur, g))
        if "Chart.yaml" in fs:
            add(_regex_first(os.path.join(cur, "Chart.yaml"), r"^name:\s*(\S+)"), "Chart.yaml", os.path.join(cur, "Chart.yaml"))
        for fn in files:
            if not fn.endswith(REF_FILE_EXT) and not fn.startswith(".env"):
                continue
            fp = os.path.join(cur, fn)
            try:
                if os.path.getsize(fp) > 1_000_000:
                    continue
                txt = open(fp, encoding="utf-8", errors="ignore").read()
            except OSError:
                continue
            for key in set(SM_REF_RE.findall(txt)):
                if _looks_like_path(root, key):
                    continue
                refs.setdefault(key, set()).add(os.path.relpath(fp, root))

    out = {
        "root": root,
        "services": [{"name": n, "signals": s} for n, s in sorted(services.items())],
        "sm_key_refs": [{"key": k, "files": sorted(v)[:5]} for k, v in sorted(refs.items())],
    }
    args.out = args.out or os.path.join(PLANS_DIR, os.path.basename(root), "services.json")
    write_json(args.out, out)
    print(f"Thư mục: {root}")
    print(f"\nService ứng viên ({len(services)}):")
    print_table([(n, ", ".join(sorted({x['signal'] for x in s})), s[0]["path"]) for n, s in sorted(services.items())],
                ["service", "signals", "ví dụ path"])
    print(f"\nSM key được tham chiếu trong code/manifest ({len(refs)}):")
    for k, v in sorted(refs.items()):
        print(f"  {k}   <- {sorted(v)[0]}{' (+%d)' % (len(v) - 1) if len(v) > 1 else ''}")
    print(f"\nĐã ghi {args.out}  (dùng làm --services-file cho match)")


# ---------------------------------------------------------------- match -> fetch plan

def list_env_secrets(client, env: str) -> list:
    """Mọi secret có tên bắt đầu '<env>/' hoặc '<env>-' (chỉ metadata, không value)."""
    out = []
    pat = re.compile(rf"^{re.escape(env)}[/-]")
    for page in client.get_paginator("list_secrets").paginate(Filters=[{"Key": "name", "Values": [env]}]):
        for s in page.get("SecretList", []):
            if pat.match(s["Name"]):
                out.append(s)
    return out


def leaf_of(name: str, env: str) -> str:
    rest = name[len(env) + 1:]
    return rest.split("/")[-1] if name[len(env)] == "/" else rest


def tag_project_hit(provisioned_by: str, project: str) -> bool:
    segs = provisioned_by.split("/")
    return any(s == project or s.startswith(project + "-") for s in segs)


def cmd_match(args) -> None:
    services = split_csv(args.services)
    if args.services_file:
        data = load_json(args.services_file)
        services += [s["name"] if isinstance(s, dict) else s for s in data.get("services", data)]
    services = sorted({s.lower() for s in services})
    if not services and not args.project:
        die("Cần --services/--services-file hoặc --project")
    ident = caller_identity(args.profile, args.region)
    client = session(args.profile, args.region).client("secretsmanager")
    secrets = list_env_secrets(client, args.env)
    explicit = set(split_csv(args.keys))

    items, by_service = [], {s: [] for s in services}
    for s in secrets:
        name = s["Name"]
        tags = {t["Key"]: t["Value"] for t in s.get("Tags", [])}
        pb = tags.get("ProvisionedBy", "")
        leaf = leaf_of(name, args.env).lower()
        reasons, svc = [], None
        if leaf in by_service:
            reasons.append("leaf==service"); svc = leaf
        else:
            for cand in services:
                # FE 'aeh-nonprod-<app>' ~ '<app>' ; repo 'sf-acn-iam' ~ leaf 'acn-iam' (leaf phải có '-')
                if leaf.endswith("-" + cand) or ("-" in leaf and cand.endswith("-" + leaf)):
                    reasons.append("leaf~service"); svc = cand
                    break
        if args.project and pb:
            if tag_project_hit(pb, args.project):
                reasons.append("tag:ProvisionedBy")
            elif reasons == ["leaf~service"]:
                reasons, svc = [], None          # khớp lỏng nhưng thuộc project khác -> bỏ
            elif reasons:
                reasons.append("tag:OTHER_PROJECT")
        if name in explicit:
            reasons.append("explicit")
        if not reasons:
            continue
        stages = s.get("SecretVersionsToStages") or {}
        has_value = any("AWSCURRENT" in v for v in stages.values())
        kind = "FE" if re.search(r"/(experiences|web-experiences|application)/", pb) else ("BE" if pb else "?")
        items.append({"secret_key": name, "service": svc, "type": kind, "match": reasons,
                      "has_value": has_value, "provisioned_by": pb or None})
        if svc:
            by_service[svc].append(name)

    # service đã có key khớp đúng tên -> bỏ các key chỉ khớp lỏng theo đuôi cho service đó
    exact = {i["service"] for i in items if "leaf==service" in i["match"]}
    items = [i for i in items if not (i["match"] == ["leaf~service"] and i["service"] in exact)]
    by_service = {s: [i["secret_key"] for i in items if i["service"] == s] for s in services}

    missing_explicit = sorted(explicit - {i["secret_key"] for i in items})
    items.sort(key=lambda i: i["secret_key"])
    plan = {
        "kind": "fetch", "created_at": now(), "profile": args.profile, "region": args.region,
        "account": ident["account"], "env": args.env, "project": args.project,
        "services": services, "items": items,
        "unmatched_services": sorted(s for s, ks in by_service.items() if not ks),
        "multi_key_services": {s: ks for s, ks in by_service.items() if len(ks) > 1},
        "explicit_keys_not_found": missing_explicit,
    }
    args.out = args.out or os.path.join(PLANS_DIR, args.project or "default", args.env, "fetch_plan.json")
    write_json(args.out, plan)

    print(f"account={ident['account']} env={args.env} project={args.project or '-'} "
          f"(quét {len(secrets)} secret của env)\n")
    print_table([(i["secret_key"], i["type"], i["service"] or "-", "+".join(i["match"]),
                  "yes" if i["has_value"] else "NO VALUE") for i in items],
                ["secret_key", "type", "service", "match", "value"])
    print(f"\nTổng {len(items)} key | không có value trên AWS: {sum(not i['has_value'] for i in items)}")
    if plan["unmatched_services"]:
        print(f"Service KHÔNG tìm thấy SM key: {', '.join(plan['unmatched_services'])}")
    for s, ks in plan["multi_key_services"].items():
        print(f"Service '{s}' khớp nhiều key: {', '.join(ks)}")
    weak = [i["secret_key"] for i in items if i["match"] == ["leaf~service"]]
    if weak:
        print(f"Khớp lỏng (chỉ theo đuôi tên, cần user xác nhận): {', '.join(weak)}")
    other = [i["secret_key"] for i in items if "tag:OTHER_PROJECT" in i["match"]]
    if other:
        print(f"Trùng tên service nhưng tag thuộc project KHÁC (cần user xác nhận): {', '.join(other)}")
    if args.project:
        tag_only = [i["secret_key"] for i in items if i["match"] == ["tag:ProvisionedBy"]]
        if tag_only:
            print(f"Chỉ khớp theo tag project (không thấy service tương ứng trong code): {', '.join(tag_only)}")
    if missing_explicit:
        print(f"Key chỉ định nhưng không tồn tại: {', '.join(missing_explicit)}")
    print(f"\nĐã ghi fetch plan: {args.out}  -> trình danh sách trên cho user DUYỆT trước khi chạy fetch.")


# ---------------------------------------------------------------- fetch

def cmd_fetch(args) -> None:
    _, bexc = boto()
    plan = load_json(args.plan)
    if plan.get("kind") != "fetch":
        die("File plan không phải fetch plan")
    items = plan["items"]
    only, exclude = set(split_csv(args.only)), set(split_csv(args.exclude))
    if only:
        items = [i for i in items if i["secret_key"] in only]
    items = [i for i in items if i["secret_key"] not in exclude]
    if not items:
        die("Plan không còn key nào để fetch")
    env = plan["env"]
    args.out = args.out or os.path.join(RESOURCES_DIR, plan.get("project") or "default", env, f"aws_secrets_{env}.json")
    if os.path.exists(args.out) and not args.force:
        die(f"{args.out} đã tồn tại. Dùng --force để ghi đè (hỏi user trước).")

    profile = args.profile or plan["profile"]
    ident = caller_identity(profile, plan["region"])
    if ident["account"] != plan["account"]:
        print(f"[DỪNG] Account hiện tại {ident['account']} khác account trong plan {plan['account']}.")
        sys.exit(5)
    client = session(profile, plan["region"]).client("secretsmanager")

    result, no_value, errors = [], [], []
    for it in items:
        key = it["secret_key"]
        try:
            resp = client.get_secret_value(SecretId=key)
        except bexc.ClientError as e:
            msg = e.response["Error"]["Message"]
            if e.response["Error"]["Code"] == "ResourceNotFoundException" and "staging label" in msg:
                result.append({"secret_key": key, "secret_value": ""})
                no_value.append(key)
            else:
                errors.append((key, msg))
            continue
        if "SecretString" in resp:
            result.append({"secret_key": key, "secret_value": normalize_value(resp["SecretString"])})
        else:
            result.append({"secret_key": key, "secret_value": base64.b64encode(resp["SecretBinary"]).decode(),
                           "binary": True})

    result.sort(key=lambda x: x["secret_key"])
    write_json(args.out, result)
    warn_if_git_tracked(args.out)
    print(f"Đã ghi {len(result)}/{len(items)} key -> {args.out}")
    for r in result:
        mark = "  [NO VALUE trên AWS -> ghi \"\"]" if r["secret_key"] in no_value else ""
        print(f"  {r['secret_key']}{mark}")
    if errors:
        print(f"\n[LỖI] {len(errors)} key không lấy được:")
        for k, m in errors:
            print(f"  {k}: {m}")
        sys.exit(1)


# ---------------------------------------------------------------- upload

def _current_value(client, bexc, key):
    """-> (exists, value|None). value None = secret tồn tại nhưng chưa có AWSCURRENT."""
    try:
        resp = client.get_secret_value(SecretId=key)
    except bexc.ClientError as e:
        code, msg = e.response["Error"]["Code"], e.response["Error"]["Message"]
        if code == "ResourceNotFoundException":
            return ("staging label" in msg), None
        raise
    if "SecretString" in resp:
        return True, normalize_value(resp["SecretString"])
    return True, base64.b64encode(resp["SecretBinary"]).decode()


def _field_diff(old, new) -> str:
    """Chỉ tên field thay đổi (không lộ value)."""
    if isinstance(old, dict) and isinstance(new, dict):
        add = sorted(set(new) - set(old))
        rem = sorted(set(old) - set(new))
        chg = sorted(k for k in set(old) & set(new) if canon(old[k]) != canon(new[k]))
        parts = [f"+{','.join(add)}" if add else "", f"-{','.join(rem)}" if rem else "",
                 f"~{','.join(chg)}" if chg else ""]
        return " ".join(p for p in parts if p)
    return "value"


def cmd_upload(args) -> None:
    _, bexc = boto()
    if args.execute:
        return upload_execute(args, bexc)
    if not args.file:
        die("Cần --file (dry-run) hoặc --execute --plan")
    data = load_json(args.file)
    keys = split_csv(args.keys)
    entries = {d["secret_key"]: d for d in data}
    selected = [entries[k] for k in keys if k in entries] if keys else data
    not_in_file = [k for k in keys if k not in entries]

    ident = caller_identity(args.profile, args.region)
    client = session(args.profile, args.region).client("secretsmanager")
    items = []
    for d in selected:
        key, new = d["secret_key"], d["secret_value"]
        exists, cur = _current_value(client, bexc, key)
        cur_hash = hashlib.sha256(canon(cur).encode()).hexdigest()
        if not exists:
            status, detail = "NOT_FOUND", "secret chưa tồn tại -> bỏ qua (không tạo mới)"
        elif is_empty(new) and not args.allow_empty:
            status, detail = "SKIP_EMPTY", "value trong file rỗng -> bỏ qua (dùng --allow-empty để ghi rỗng)"
        elif cur is not None and canon(cur) == canon(new):
            status, detail = "UNCHANGED", "giống AWS -> bỏ qua"
        else:
            status = "UPDATE"
            detail = "chưa có value trên AWS -> set mới" if cur is None else _field_diff(cur, new)
            if is_empty(new):
                detail += " [GHI RỖNG]"
        items.append({"secret_key": key, "status": status, "detail": detail, "current_sha256": cur_hash,
                      "binary": bool(d.get("binary"))})

    plan = {"kind": "upload", "created_at": now(), "profile": args.profile, "region": args.region,
            "account": ident["account"], "file": os.path.abspath(args.file),
            "file_sha256": sha256_file(args.file), "items": items}
    args.plan_out = args.plan_out or os.path.join(PLANS_DIR, "upload_plan.json")
    write_json(args.plan_out, plan)

    print(f"DRY-RUN upload -> account={ident['account']} region={args.region} file={args.file}\n")
    print_table([(i["secret_key"], i["status"], i["detail"]) for i in items], ["secret_key", "status", "chi tiết"])
    counts = {}
    for i in items:
        counts[i["status"]] = counts.get(i["status"], 0) + 1
    print("\n" + " | ".join(f"{k}={v}" for k, v in sorted(counts.items())))
    if not_in_file:
        print(f"Key chỉ định nhưng không có trong file: {', '.join(not_in_file)}")
    print(f"\nĐã ghi upload plan: {args.plan_out}. Chỉ các key UPDATE sẽ được ghi khi chạy --execute "
          f"(sau khi user DUYỆT).")


def upload_execute(args, bexc) -> None:
    if not args.plan:
        die("--execute cần --plan <upload_plan.json> đã được user duyệt")
    plan = load_json(args.plan)
    if plan.get("kind") != "upload":
        die("File plan không phải upload plan")
    if sha256_file(plan["file"]) != plan["file_sha256"]:
        print(f"[DỪNG] {plan['file']} đã thay đổi sau khi lập plan -> chạy lại dry-run và xin duyệt lại.")
        sys.exit(5)
    profile = args.profile or plan["profile"]
    ident = caller_identity(profile, plan["region"])
    if ident["account"] != plan["account"]:
        print(f"[DỪNG] Account hiện tại {ident['account']} khác account trong plan {plan['account']}.")
        sys.exit(5)
    entries = {d["secret_key"]: d for d in load_json(plan["file"])}
    client = session(profile, plan["region"]).client("secretsmanager")
    todo = [i for i in plan["items"] if i["status"] == "UPDATE"]
    if not todo:
        print("Plan không có key UPDATE nào. Không ghi gì.")
        return
    ok, drift, fail = [], [], []
    for it in todo:
        key = it["secret_key"]
        _, cur = _current_value(client, bexc, key)
        if hashlib.sha256(canon(cur).encode()).hexdigest() != it["current_sha256"]:
            drift.append(key)
            continue
        val = entries[key]["secret_value"]
        try:
            if it.get("binary"):
                client.put_secret_value(SecretId=key, SecretBinary=base64.b64decode(val))
            else:
                client.put_secret_value(SecretId=key, SecretString=serialize_value(val))
            ok.append(key)
            print(f"  [OK] {key}")
        except bexc.ClientError as e:
            fail.append((key, e.response["Error"]["Message"]))
            print(f"  [LỖI] {key}: {e.response['Error']['Message']}")
    print(f"\nHoàn tất: {len(ok)} OK, {len(drift)} bỏ qua do value trên AWS đã đổi sau dry-run, {len(fail)} lỗi.")
    for k in drift:
        print(f"  [DRIFT] {k} -> chạy lại dry-run để xem lại")
    if drift or fail:
        sys.exit(1)


# ---------------------------------------------------------------- main

def main() -> None:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    region_default = os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION") or "ap-southeast-1"
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)

    def auth_args(sp, required=True):
        sp.add_argument("--profile", required=required, help="AWS profile (SSO)")
        sp.add_argument("--region", default=region_default)

    sp = sub.add_parser("profiles", help="liệt kê AWS profile")
    sp.set_defaults(fn=cmd_profiles)

    sp = sub.add_parser("check-auth", help="kiểm tra login SSO")
    auth_args(sp)
    sp.set_defaults(fn=cmd_check_auth)

    sp = sub.add_parser("locate", help="dò profile nào đã login và có secret của env")
    sp.add_argument("--env", required=True)
    sp.add_argument("--region", default=region_default)
    sp.set_defaults(fn=cmd_locate)

    sp = sub.add_parser("sso-guide", help="in hướng dẫn configure/login SSO (từ references/sso-setup.md)")
    sp.add_argument("--sections", default="2,3", help="mục cần in, vd 2,3 hoặc 3")
    sp.add_argument("--profile", help="điền sẵn tên profile vào lệnh login")
    sp.set_defaults(fn=cmd_sso_guide)

    sp = sub.add_parser("where", help="in đường dẫn gốc devops-tool / resources / plans")
    sp.set_defaults(fn=cmd_where)

    sp = sub.add_parser("clean", help="xoá thư mục plans/ (file trung gian)")
    sp.set_defaults(fn=cmd_clean)

    sp = sub.add_parser("scan-services", help="đoán service trong thư mục project")
    sp.add_argument("dir")
    sp.add_argument("--max-depth", type=int, default=4)
    sp.add_argument("--out", help="mặc định: plans/<tên thư mục>/services.json")
    sp.set_defaults(fn=cmd_scan_services)

    sp = sub.add_parser("match", help="map service -> SM key, ghi fetch plan")
    auth_args(sp)
    sp.add_argument("--env", required=True, help="sit, uat, dev, ...")
    sp.add_argument("--services", help="danh sách service, phân tách bằng dấu phẩy")
    sp.add_argument("--services-file", help="output JSON của scan-services")
    sp.add_argument("--project", help="tên project để khớp thêm theo tag ProvisionedBy (vd acn4e, classforme)")
    sp.add_argument("--keys", help="SM key chỉ định thêm (dấu phẩy)")
    sp.add_argument("--out", help="mặc định: plans/<project>/<env>/fetch_plan.json")
    sp.set_defaults(fn=cmd_match)

    sp = sub.add_parser("fetch", help="lấy value theo fetch plan đã duyệt")
    sp.add_argument("--plan", required=True)
    sp.add_argument("--out", help="mặc định: resources/<project>/<env>/aws_secrets_<env>.json")
    sp.add_argument("--only", help="chỉ fetch các key này (dấu phẩy)")
    sp.add_argument("--exclude", help="bỏ các key này (dấu phẩy)")
    sp.add_argument("--profile", help="override profile trong plan (account phải trùng)")
    sp.add_argument("--force", action="store_true", help="ghi đè file output đã có")
    sp.set_defaults(fn=cmd_fetch)

    sp = sub.add_parser("upload", help="dry-run (mặc định) hoặc --execute theo plan")
    sp.add_argument("--file", help="file JSON [{secret_key, secret_value}]")
    sp.add_argument("--keys", help="chỉ upload các key này (dấu phẩy)")
    sp.add_argument("--allow-empty", action="store_true", help="cho phép ghi value rỗng")
    sp.add_argument("--plan-out", help="mặc định: plans/upload_plan.json")
    sp.add_argument("--execute", action="store_true", help="THỰC THI theo --plan đã duyệt")
    sp.add_argument("--plan", help="upload plan đã duyệt (dùng với --execute)")
    sp.add_argument("--profile", help="AWS profile (bắt buộc khi dry-run)")
    sp.add_argument("--region", default=region_default)
    sp.set_defaults(fn=cmd_upload)

    args = p.parse_args()
    if args.cmd == "upload" and not args.execute and not args.profile:
        p.error("upload dry-run cần --profile")
    args.fn(args)


if __name__ == "__main__":
    main()
