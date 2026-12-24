#!/usr/bin/env python3
"""devops_xuat.py — gom bộ devops-tool-skill thành `devops/devops.json` cho màn DevOps. Chạy TRÊN MAC.

web-client mở ra LAN và không có đăng nhập, nên tệp ra chỉ có: tên skill/lệnh, tên secret, tên field, số đếm,
giá trị cờ true/false và kết quả khớp/lệch. KHÔNG có value secret. Không mở `devops.env`.
Thư mục devops-tool-skill không mount vào container: container chỉ thấy tệp ra này.

Tắt mặc định (FR-46): chỉ chạy khi người dùng bật trong Setup, và chỉ xuất các Project đã chọn. Cầu nối và
`web-client/sync.sh` cùng đọc một tệp cài đặt, nên tắt ở Setup là tắt ở cả hai đường.
"""
from __future__ import annotations

import errno
import json
import os
import re
import shutil
import sys
import threading
import time
from pathlib import Path

import du_an
from jig_cfg import ROOT, SKILLS

OUT = Path(os.environ.get("CAU_DEVOPS_RA", "~/cfm-bmv/web-client/devops/devops.json")).expanduser()  # màn DevOps của factory-agent đọc tệp này
SETTINGS = Path(os.environ.get("CAU_XUAT_TEP", "~/.config/fa-cau/xuat.json")).expanduser()
TEMP_RE = re.compile(r"^devops\.(\d+)(?:\.\d+)?\.tmp$")  # tệp tạm của lượt xuất: số đầu là pid
TEMP_MAX_AGE = 600  # giây; lượt của cầu dài nhất 60 s, cũ hơn mức này là tệp sót dù pid đã được cấp lại
BROKEN = "broken: "  # dòng stdout báo Project không đọc được, cau/export.py đọc lại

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
    """Ghi cài đặt qua tệp tạm: ghi hỏng thì ném OSError và cài đặt cũ còn nguyên.
    vd: (True, ["pay"]) → xuat.json = {"bat": true, "du_an": ["pay"]}, quyền 600"""
    SETTINGS.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    tmp = SETTINGS.with_name(f".{SETTINGS.name}.{os.getpid()}.{threading.get_ident()}")
    try:
        with os.fdopen(os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="utf-8") as f:
            json.dump({"bat": start, "du_an": items}, f)
        tmp.replace(SETTINGS)
    finally:
        tmp.unlink(missing_ok=True)


def tag_allowed_export(settings: dict) -> set[str]:
    """Thư mục resources/ đặt theo tag Secrets của Project, không theo mã. Danh sách Project không đọc được thì ném lỗi, không coi là đã bỏ.
    vd: {"du_an": ["pay"]} → {"tag-pay"}"""
    items = du_an.all_items()
    if set(settings["du_an"]) - {p["ma"] for p in items}:
        json.loads(du_an.file().read_text(encoding="utf-8"))
    return {p["sm_tag"] for p in items if p["ma"] in settings["du_an"]}


def allowed_now() -> set[str] | None:
    """Tag được chia sẻ theo cài đặt lúc này, đọc lại từ đĩa.
    vd: đang bật, tick Pay → {"tag-pay"}; đang tắt → None"""
    settings = read_settings()
    return tag_allowed_export(settings) if settings["bat"] else None


def temp_files(directory: Path) -> list[Path]:
    """Tệp tạm của lượt xuất trong một thư mục, không gồm tệp lạ.
    vd: [devops.json, devops.12.tmp, khac.tmp] → [devops.12.tmp]"""
    try:
        return [f for f in directory.iterdir() if TEMP_RE.match(f.name)]
    except OSError:
        return []


def abandoned(file: Path) -> bool:
    """Tệp tạm không còn lượt nào giữ: pid đã hết, hoặc tệp quá TEMP_MAX_AGE.
    vd: devops.<pid đang chạy>.tmp vừa ghi → False; devops.<pid đã hết>.tmp → True"""
    pid = int(TEMP_RE.match(file.name).group(1))
    try:
        if time.time() - file.stat().st_mtime > TEMP_MAX_AGE:
            return True
        os.kill(pid, 0)
    except (ProcessLookupError, OverflowError):
        return True
    except OSError:
        return False
    return False


def sweep_temp() -> None:
    """Dọn tệp tạm bỏ lại, ở thư mục riêng của Jig và ở nơi chia sẻ. Không xoá được thì leftovers báo.
    vd: devops.<pid đã hết>.tmp → bị xoá; devops.<pid đang chạy>.tmp, khac.tmp → còn"""
    for f in [*temp_files(SETTINGS.parent), *temp_files(OUT.parent)]:
        if abandoned(f):
            try:
                f.unlink(missing_ok=True)
            except OSError:
                pass


def shared(raw: str) -> dict | None:
    """Nội dung tệp ra nếu đúng khuôn do chính file này sinh.
    vd: '{"sinh_luc": …, "skill": [], "moi_truong": []}' → dict đó; '{}' hay JSON hỏng → None"""
    try:
        d = json.loads(raw)
    except ValueError:
        return None
    return d if isinstance(d, dict) and {"sinh_luc", "skill", "moi_truong"} <= set(d) and isinstance(d["moi_truong"], list) else None


def ours(raw: str) -> bool:
    """Tệp do chính file này sinh, kể cả tệp ghi dở.
    vd: tệp ra đủ hay chỉ có phần đầu của nó → True; '{}' → False"""
    return shared(raw) is not None or raw.startswith('{\n "sinh_luc"')


def read_shared() -> dict | None:
    """Tệp đang chia sẻ; không có, không đọc được hay sai khuôn thì None.
    vd: devops.json có Pay → {"moi_truong": [{"du_an": "tag-pay", …}], …}"""
    try:
        return shared(OUT.read_text(encoding="utf-8", errors="replace"))
    except OSError:
        return None


def leftovers(allowed: set[str] | None) -> list[Path]:
    """Tệp ở nơi chia sẻ còn giữ phần không được chia sẻ. Tắt (None) thì mọi tệp do lượt xuất sinh đều tính; không đọc được cũng tính.
    vd: tệp có Pay và Vay, allowed {"tag-pay"} → [devops.json]; allowed cả hai → []"""
    found = []
    for f in [*([OUT] if OUT.is_file() else []), *temp_files(OUT.parent)]:
        try:
            raw = f.read_text(encoding="utf-8", errors="replace")
            if allowed is None:
                keep = f == OUT and not ours(raw)
            else:
                keep = set(re.findall(r'"du_an":\s*"([^"]*)"', raw)) <= allowed
        except FileNotFoundError:
            continue
        except OSError:
            keep = False
        if not keep:
            found.append(f)
    return found


def save_shared(data: dict, still_ok=lambda: True) -> bool:
    """Ghi tệp ra qua tệp tạm ở thư mục riêng của Jig rồi thay một lần; still_ok hỏi lại ngay trước khi thay.
    vd: (data, lambda: True) → True, devops.json mới; (data, lambda: False) → False, devops.json như cũ"""
    SETTINGS.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    tmp = SETTINGS.parent / f"devops.{os.getpid()}.{threading.get_ident()}.tmp"
    try:
        tmp.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
        tmp.chmod(0o644)
        if not still_ok():
            return False
        try:
            tmp.replace(OUT)
        except OSError as e:
            if e.errno != errno.EXDEV:
                raise
            copy_over(tmp)
        return True
    finally:
        tmp.unlink(missing_ok=True)


def copy_over(tmp: Path) -> None:
    """Hai thư mục ở hai ổ thì không thay một lần được: chép đè, hỏng thì trả nội dung cũ.
    vd: tmp ở ổ A, devops.json ở ổ B → devops.json có nội dung của tmp"""
    old = OUT.read_bytes() if OUT.is_file() else None
    try:
        shutil.copyfile(tmp, OUT)
        OUT.chmod(0o644)
    except OSError:
        if old is None:
            OUT.unlink(missing_ok=True)
        else:
            OUT.write_bytes(old)
        raise


def retract() -> list[Path]:
    """AC-777: đưa nơi chia sẻ về đúng lựa chọn hiện tại, không cần đọc dữ liệu mới; trả tệp chưa đưa về được. Đang tắt thì chỉ soát.
    Lọc phần đã bỏ khỏi tệp ra; không ghi được bản lọc thì gỡ tệp. Không có phần nào bị bỏ thì không đụng tệp.
    vd: tệp có Pay và Vay, chỉ còn tick Pay → tệp còn Pay, trả []"""
    sweep_temp()
    allowed = allowed_now()
    if allowed is not None and OUT in leftovers(allowed):
        data = read_shared()
        try:
            if data is None:
                delete_out()
            else:
                save_shared({**data, "moi_truong": [e for e in data["moi_truong"] if isinstance(e, dict) and e.get("du_an") in allowed]})
        except OSError:
            delete_out()
    return leftovers(allowed)


def delete_out() -> bool:
    """Gỡ tệp đã xuất và tệp tạm bỏ lại. Chỉ xoá tệp do chính file này sinh, kể cả tệp ghi dở; không xoá được thì leftovers báo.
    vd: devops.json đúng khuôn → True, tệp mất; tệp lạ, không có tệp hay không có quyền → False"""
    sweep_temp()
    try:
        if not ours(OUT.read_text(encoding="utf-8", errors="replace")):
            return False
        OUT.unlink()
    except OSError:
        return False
    return True


def read_all(tags: set[str], old: dict) -> tuple[list, list]:
    """Đọc mọi env của các Project được chia sẻ. Env không đọc được thì giữ bản đang chia sẻ của riêng nó (nếu có) và ghi vào danh sách hỏng.
    vd: Pay hỏng, Vay tốt, old có Pay → ([Pay cũ, Vay mới], [("tag-pay", "sit")])"""
    found, broken = [], []
    base = ROOT / "resources"
    for done in sorted(p for p in base.iterdir() if p.is_dir() and p.name in tags) if base.is_dir() else []:
        for th in sorted((p for p in done.iterdir() if p.is_dir()), key=lambda p: (ENV_SEQUENCE.index(p.name) if p.name in ENV_SEQUENCE else 99, p.name)):
            try:
                e = read_env(th, done.name)
            except (OSError, ValueError, KeyError, TypeError, AttributeError):
                e = old.get((done.name, th.name))
                broken.append((done.name, th.name))
            if e:
                found.append(e)
    return found, broken


def broken_names(broken: list) -> list[str]:
    """Tên người dùng thấy của các env hỏng.
    vd: [("tag-pay", "sit")] → ["Pay (SIT)"]"""
    name = {p["sm_tag"]: p["ten"] for p in du_an.all_items() if p["ma"] in read_settings()["du_an"]}
    return [f"{name.get(tag, tag)} ({env.upper()})" for tag, env in broken]


def still_shared(tags: set[str]) -> bool:
    """Mọi tag của lượt này còn được chia sẻ không, theo cài đặt lúc này.
    vd: {"tag-pay"} khi Pay còn tick → True; khi đã bỏ tick, hay đã tắt → False"""
    allowed = allowed_now()
    return allowed is not None and tags <= allowed


def main(tags: set[str]) -> int:
    """Một lượt xuất; trả mã thoát. AC-715: đọc lại cài đặt ngay trước khi thay tệp. AC-777: soát nơi chia sẻ ở đầu và cuối lượt.
    vd: {"tag-pay"} → 0, devops.json có Pay; tệp của Pay hỏng → 1, stdout có 'broken: ["Pay (SIT)"]'"""
    retract()
    old = {(e.get("du_an"), e.get("env")): e for e in (read_shared() or {}).get("moi_truong", []) if isinstance(e, dict)}
    environment, broken = read_all(tags, old)
    found = {"sinh_luc": iso(time.time()), "skill": [read_skill(k, v) for k, v in SKILL.items() if (SKILLS / k / "SKILL.md").is_file()], "moi_truong": environment, "upload_gan_nhat": read_plan()}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    if not save_shared(found, lambda: still_shared(tags)):
        print("devops: sharing was turned off or changed. Nothing written.")
        return 0
    if allowed_now() is None:  # tắt đúng lúc đang thay tệp: gỡ tệp vừa ghi
        delete_out()
    left = retract()
    print(f"devops: {len(found['skill'])} skills · {len(environment)} environments → {OUT}")
    if broken:
        print(BROKEN + json.dumps(broken_names(broken)))
    return 1 if broken or left else 0


if __name__ == "__main__":
    settings = read_settings()
    if not settings["bat"]:
        print("devops: sharing with the DevOps page is off. Turn it on in Jig Setup.")
    elif not has_receiver():
        print("devops: this Mac has no factory-agent DevOps page. Nothing written.")
    else:
        sys.exit(main(tag_allowed_export(settings)))
