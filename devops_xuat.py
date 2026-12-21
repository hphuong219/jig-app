#!/usr/bin/env python3
"""devops_xuat.py — gom bộ devops-tool-skill thành `devops/devops.json` cho màn DevOps. Chạy TRÊN MAC.

web-client mở ra LAN và không có đăng nhập, nên tệp ra chỉ có: tên skill/lệnh, tên secret, tên field, số đếm,
giá trị cờ true/false và kết quả khớp/lệch. KHÔNG có value secret. Không mở `devops.env`.
Thư mục devops-tool-skill không mount vào container: container chỉ thấy tệp ra này.

Tắt mặc định (FR-46): chỉ chạy khi người dùng bật trong Setup, và chỉ xuất các Project đã chọn. Cầu nối và
`web-client/sync.sh` cùng đọc một tệp cài đặt, nên tắt ở Setup là tắt ở cả hai đường.
"""
from __future__ import annotations

import json
import os
import re
import time
from pathlib import Path

import du_an
from jig_cfg import ROOT, SKILLS

OUT = Path(os.environ.get("CAU_DEVOPS_RA", "~/cfm-bmv/web-client/devops/devops.json")).expanduser()  # màn DevOps của factory-agent đọc tệp này
SETTINGS = Path(os.environ.get("CAU_XUAT_TEP", "~/.config/fa-cau/xuat.json")).expanduser()

ENV_SEQUENCE = ["dev", "sit", "uat", "pt", "preprod", "prod"]
SKILL = {"aws-sm": "aws_sm.py", "jenkins": "jenkins.py", "argo": "argo.py"}
APPEND = {"upload", "clean", "fetch"}  # aws-sm không ghi tiền tố GHI: trong help (fetch ghi secret thật ra đĩa)

SECRET = re.compile(r"(PASSWORD|TOKEN|SECRET|_KEY$|_KEY_ID$|PRIVATE|CREDENTIAL|CONNECTION_STRING|HMAC|DSN|^DATABASE_URL$|^KAFKA_ENDPOINT$)")
NOT_SECRET = re.compile(r"(_TTL|_LABEL|_TICK|_INTERVAL|_URL|_TIMEOUT\w*)$")
INFRA = re.compile(r"^(DB_|REDIS_|KAFKA_|R2_|PROVISIONING_|\w*_BUCKET\w*)")
FLAG_RE = re.compile(r"^(MIGRATE_[A-Z_]+|INT_ENABLE_\w+|ACN_\w+_DA_CHOT|STORE_PROVISION_ENABLED|INT_REQUIRE_STORE_CLASS_POLICY|MARKETPLACE_MOCK_RATING|CFM_GIA_HANG_VE_CHUAN)$")
VALUE_FLAGS = {"true", "false", "1", "0", ""}
# Biến phải cùng một giá trị ở mọi service có khai nó
MUST_MATCH = ["INTERNAL_SERVICE_TOKEN", "MKT_STORE_CONTEXT_SECRET", "JENKINS_ENVIRONMENT", "JENKINS_BASE_DOMAIN",
             "JENKINS_PROXIED", "PROVISIONING_CNAME_TARGET"]


def is_secret(name: str) -> bool:
    return bool(SECRET.search(name)) and not NOT_SECRET.search(name)


def iso(ts: float) -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%S", time.localtime(ts))


def read_skill(name: str, file: str) -> dict:
    directory = SKILLS / name
    body = (directory / "SKILL.md").read_text(encoding="utf-8", errors="ignore")
    description = re.search(r"^description:\s*(.+)$", body, re.M)
    code = (directory / "scripts" / file).read_text(encoding="utf-8", errors="ignore")
    command = re.findall(r'add_parser\("([a-z-]+)", help="([^"]*)"', code) + re.findall(r'\(?(?:add\()?"([a-z-]+)", cmd_\w+, "([^"]*)"', code)
    items = [{"ten": t, "giup": re.sub(r"^GHI:\s*", "", g), "ghi": g.startswith("GHI") or (name == "aws-sm" and t in APPEND)}
          for t, g in dict(command).items()]
    items.sort(key=lambda x: (x["ghi"], x["ten"]))
    return {"ten": name, "mo_ta": description.group(1).strip() if description else "", "chay": f".skills/{name}/scripts/{file}", "lenh": items}


def read_secret(key: str, value) -> dict:
    if not isinstance(value, dict):
        return {"key": key, "so_field": 0, "dang_chuoi": True, "trong": {"bi_mat": [], "ha_tang": [], "khac": []}, "co": {}}
    empty_flag = {"bi_mat": [], "ha_tang": [], "khac": []}
    has = {}
    for name, v in value.items():
        s = "" if v is None else str(v).strip()
        if FLAG_RE.match(name):
            has[name] = s.lower() if s.lower() in VALUE_FLAGS else "?"
        if not s:
            empty_flag["bi_mat" if is_secret(name) else "ha_tang" if INFRA.match(name) else "khac"].append(name)
    return {"key": key, "so_field": len(value), "dang_chuoi": False, "trong": {k: sorted(v) for k, v in empty_flag.items()}, "co": has}


def check_match(items: list) -> list:
    found = []
    for name in MUST_MATCH:
        has = [e for e in items if isinstance(e["secret_value"], dict) and name in e["secret_value"]]
        if not has:
            continue
        vals = {str(e["secret_value"][name]) for e in has if e["secret_value"][name] not in ("", None)}
        found.append({"ten": name, "so_service": len(has), "da_dien": sum(1 for e in has if e["secret_value"][name] not in ("", None)),
                   "so_gia_tri": len(vals), "service": [e["secret_key"].rstrip("/").split("/")[-1] for e in has]})
    return found


def read_env(directory: Path, du_an: str) -> dict | None:
    env = directory.name
    file = directory / f"aws_secrets_{env}.json"
    if not file.is_file():
        return None
    items = json.loads(file.read_text(encoding="utf-8"))
    sec = [read_secret(e["secret_key"], e.get("secret_value")) for e in items]
    return {"du_an": du_an, "env": env, "luc": iso(file.stat().st_mtime), "so_ban": len(list(directory.glob("aws_secrets_*.json"))),
            "so_secret": len(sec), "so_field": sum(s["so_field"] for s in sec),
            "so_trong": sum(len(v) for s in sec for v in s["trong"].values()), "secret": sec, "khop": check_match(items)}


def read_plan() -> dict | None:
    file = ROOT / "plans" / "upload_plan.json"
    if not file.is_file():
        return None
    d = json.loads(file.read_text(encoding="utf-8"))
    return {"luc": iso(file.stat().st_mtime), "profile": d.get("profile"), "so_muc": len(d.get("items") or [])}


def has_receiver() -> bool:
    """Chỉ máy có factory-agent mới có màn DevOps đọc tệp này. Chỉ kiểm, không tạo thư mục nào."""
    return "CAU_DEVOPS_RA" in os.environ or OUT.parent.parent.is_dir()


def read_settings() -> dict:
    try:
        d = json.loads(SETTINGS.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {"bat": False, "du_an": []}
    if not isinstance(d, dict):
        return {"bat": False, "du_an": []}
    return {"bat": d.get("bat") is True, "du_an": [x for x in d.get("du_an") or [] if isinstance(x, str)]}


def write_settings(start: bool, items: list[str]) -> None:
    SETTINGS.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    fd = os.open(SETTINGS, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump({"bat": start, "du_an": items}, f)


def tag_allowed_export(settings: dict) -> set[str]:
    """Thư mục resources/ đặt theo tag Secrets của Project, không theo mã."""
    return {p["sm_tag"] for p in du_an.all_items() if p["ma"] in settings["du_an"]}


def delete_out() -> bool:
    """Tắt thì gỡ tệp đã xuất, kẻo tên secret cũ vẫn nằm trên trang LAN. Chỉ xoá tệp đúng khuôn do chính file này sinh."""
    try:
        d = json.loads(OUT.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return False
    if not (isinstance(d, dict) and {"sinh_luc", "skill", "moi_truong"} <= set(d)):
        return False
    OUT.unlink()
    return True


def main(tags: set[str]) -> None:
    environment = []
    for done in sorted(p for p in (ROOT / "resources").iterdir() if p.is_dir() and p.name in tags) if (ROOT / "resources").is_dir() else []:
        for th in sorted((p for p in done.iterdir() if p.is_dir()), key=lambda p: (ENV_SEQUENCE.index(p.name) if p.name in ENV_SEQUENCE else 99, p.name)):
            e = read_env(th, done.name)
            if e:
                environment.append(e)
    found = {"sinh_luc": iso(time.time()), "skill": [read_skill(k, v) for k, v in SKILL.items() if (SKILLS / k / "SKILL.md").is_file()], "moi_truong": environment, "upload_gan_nhat": read_plan()}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    tmp = OUT.with_suffix(f".{os.getpid()}.tmp")  # AC-715: tệp tạm riêng mỗi tiến trình, hai lượt không ghi chồng
    tmp.write_text(json.dumps(found, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.chmod(0o644)
    if not read_settings()["bat"]:  # AC-715: tắt chia sẻ giữa lượt thì không để tệp hiện lại
        tmp.unlink(missing_ok=True)
        print("devops: sharing was turned off. Nothing written.")
        return
    tmp.replace(OUT)
    print(f"devops: {len(found['skill'])} skills · {len(environment)} environments → {OUT}")


if __name__ == "__main__":
    settings = read_settings()
    if not settings["bat"]:
        print("devops: sharing with the DevOps page is off. Turn it on in Jig Setup.")
    elif not has_receiver():
        print("devops: this Mac has no factory-agent DevOps page. Nothing written.")
    else:
        main(tag_allowed_export(settings))
