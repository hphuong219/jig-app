#!/usr/bin/env python3
"""install.py — cài runtime Shield vào một dự án, đo drift hai chiều, kéo ngược khi đích mới hơn.

    python3 shield/scripts/install.py --install <dự án> [--canonical <shield/>]
    python3 shield/scripts/install.py --check   <dự án>      # exit 1 khi lệch, nói bên nào mới hơn
    python3 shield/scripts/install.py --pull    <dự án>      # chép file đích mới hơn về canonical
    python3 shield/scripts/install.py --list

Không ghi đè claims/receipts/debt/units đã có. Nối hook vào .claude/settings.json bằng merge.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

RUNTIME_DIRS = ("core", "hooks", "catalog", "fitness", "scripts")
# Thư mục Claude Code đọc trực tiếp: chép ra <dự án>/.claude/<tên>, không vào .shield/
CLAUDE_DIRS = ("agents", "commands")


def dest_path(project: Path, rel: str) -> Path:
    """Đích của một file canonical trong dự án.
    vd: "agents/shield-hunter-arch.md" → project/.claude/agents/shield-hunter-arch.md; "core/util.py" → project/.shield/core/util.py
    """
    top = rel.split("/", 1)[0]
    return (project / ".claude" / rel) if top in CLAUDE_DIRS else (project / ".shield" / rel)
SKIP = {"__pycache__", "tests", ".pytest_cache"}
STATE_SUBDIRS = ("claims", "receipts", "pack", "replay", "fixtures/external")

HOOK_WIRING = [
    ("PreToolUse", "Write|Edit|MultiEdit", "guard_pattern.py"),
    ("PreToolUse", "Write|Edit|MultiEdit", "guard_twin.py"),
    ("PreToolUse", "Bash", "guard_commit.py"),
    ("PreToolUse", "Bash", "guard_sql.py"),
    ("PostToolUse", "Write|Edit|MultiEdit", "post_write.py"),
    ("PostToolUse", "Bash", "post_bash.py"),
    ("SubagentStop", None, "receipt_check.py"),
    ("Stop", None, "guard_dod.py"),
    ("PreCompact", None, "ledger_snapshot.py"),
]

SAMPLE_ENV = """# .shield/env — ĐOẠN SHELL, `shield` source trước mọi lệnh. KHÔNG commit (đã có .shield/.gitignore).
# Đây là chỗ duy nhất khai cấu hình môi trường của DỰ ÁN cho lệnh tái hiện. Không chép mật khẩu
# sang đây: source thẳng tệp .env của hạ tầng rồi ghép lại. Biến đã có sẵn khi chạy sẽ THẮNG.
#
# vd (classforme):
#   set -a; . /home/.../classforme-infra/.env; set +a
#   export PGPASSWORD="$DB_PASSWORD"
#   export SHIELD_DSN="postgres://$DB_USERNAME@$DB_HOST:${DB_PORT:-5432}/$DB_NAME"
#   export SHIELD_INTERNAL_TOKEN="$INTERNAL_SERVICE_TOKEN"
#
# SHIELD_BASE_URL để trống thì probe route tự dùng cổng mặc định đọc từ cmd/server/main.go.
"""

GITIGNORE = """# Cấu hình môi trường và vết chạy: không commit.
env
hooks.log
CHECK.json
"""

SAMPLE_UNITS = """# units.toml — đơn vị có ID. Không có ID hoặc không có receipt_cmd thì gate không thấy.
# [[unit]]
# id = "AD-7"
# type = "AD"
# round_born = 1
# title = "Dedup inbox nguyên tử"
# scope = ["srcroot/boundaries/*/adapter/postgres/repos.go"]
# receipt_cmd = "bash .shield/replay/race_inbox.sh 6"
# falsifier = "SELECT count(*) FROM projections WHERE event_id = $1 -- > 1 là sai"
# needs = ["state", "machine"]
# touches = ["trigger-table"]
"""
SAMPLE_LENSES = """# lenses.toml — lăng kính và nguồn thô của nó. `machine` và `human` luôn có.
# `sources` quyết định độc lập: hai biên lai chỉ độc lập khi sources rời nhau.
# `runner`: "agent" panel spawn · "script" bộ dò tự chạy · "nguoi" chờ chữ ký.
# `mode`: "phu" phủ 100% bảng đơn vị · "san" cấm đọc PACK, tự do, không phủ ai.
# rules.toml đòi `san_min` — một vòng KHÔNG có lăng kính săn chỉ trả lời được ô đã có người viết ra.
[[lens]]
id = "machine"
agent = "shield-catalog"
sources = ["ma"]
covers = []
runner = "script"
writes = false

[[lens]]
id = "human"
agent = "nguoi"
sources = ["nguoi-ky"]
covers = []
runner = "nguoi"
writes = false

# Khai thêm ít nhất một lăng kính SĂN, vd:
# [[lens]]
# id = "blind"
# agent = "shield-hunter-blind"
# sources = ["persona"]
# covers = []
# mode = "san"
# writes = false
"""
SAMPLE_RULES = """# rules.toml — luật pha, gate đọc, không viết cứng trong code.
[phase.V]
require_sign = true

[phase.I]
forbid_states = ["CHUA_CO", "MOT_NGUON", "BI_BAC", "MAU_THUAN"]
require_summary = true
coverage = 1.0
chuaro_max = 0.10
require_prev_leak = true
# Bề rộng — gate chấm chính cấu hình của vòng, không chỉ chấm đơn vị trong vòng.
# Không có ba dòng này thì một vòng soi 25/693 đơn vị trên 3/9 module với 0 lăng kính săn
# vẫn xanh, và số `coverage` xanh được bằng cách chọn ÍT đơn vị hơn.
require_dig = true            # chưa chạy `shield dig` thì không đo được bề rộng ⇒ đỏ
be_rong = 0.90                # đơn vị trong vòng / đơn vị dig đào được
module_trong_toi_da = 0       # module dig có đơn vị mà vòng bỏ trắng
san_min = 1                   # số lăng kính SĂN phải nộp biên lai trong vòng

[phase.P]
require_external_fixture = true

[debt]
max_moves_without_sign = 1
"""


def sha(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def default_canonical() -> Path:
    """Canonical shield/: thư mục cha của scripts/, hoặc từ INSTALL.json khi chạy từ bản cài.
    vd: chạy từ factory-agent/shield/scripts/install.py → factory-agent/shield
    """
    here = Path(__file__).resolve().parent.parent
    if here.name == ".shield" and (here / "INSTALL.json").exists():
        try:
            return Path(json.loads((here / "INSTALL.json").read_text())["canonical"])
        except Exception:
            pass
    return here


def runtime_files(base: Path, dirs: tuple[str, ...] = RUNTIME_DIRS) -> dict[str, Path]:
    """Mọi file runtime dưới base theo path tương đối.
    vd: {"hooks/common.py": Path(...), ...}
    """
    out: dict[str, Path] = {}
    for d in dirs:
        root = base / d
        if not root.is_dir():
            continue
        for f in root.rglob("*"):
            if f.is_file() and not any(s in f.relative_to(base).parts for s in SKIP):
                out[f.relative_to(base).as_posix()] = f
    return out


def merge_settings(settings_path: Path) -> int:
    """Nối 8 hook vào settings.json, giữ hook có sẵn, không trùng. Trả số entry mới.
    vd: settings có sẵn guard_ask → thêm 8, guard_ask còn nguyên
    """
    data: dict = {}
    if settings_path.exists():
        try:
            data = json.loads(settings_path.read_text(encoding="utf-8"))
        except Exception:
            data = {}
    hooks = data.setdefault("hooks", {})
    added = 0
    for event, matcher, script in HOOK_WIRING:
        entries = hooks.setdefault(event, [])
        if any(script in str(h.get("command", "")) + " ".join(h.get("args", []))
               for e in entries for h in e.get("hooks", [])):
            continue
        target = None
        for e in entries:
            if (e.get("matcher") or None) == matcher:
                target = e
                break
        if target is None:
            target = {"hooks": []}
            if matcher:
                target["matcher"] = matcher
            entries.append(target)
        target["hooks"].append({"type": "command",
                                "command": f"python3 ${{CLAUDE_PROJECT_DIR}}/.shield/hooks/{script}"})
        added += 1
    settings_path.parent.mkdir(parents=True, exist_ok=True)
    settings_path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return added


def do_install(canonical: Path, project: Path, only_claude: bool = False) -> int:
    """Cài runtime vào .shield/ và agents/commands vào .claude/. only_claude: chỉ phần .claude (dùng cho --self).
    vd: --self-install → chép shield/agents/*.md, shield/commands/*.md vào factory/.claude/
    """
    cfiles = runtime_files(canonical, CLAUDE_DIRS)
    for rel, src in cfiles.items():
        dst = dest_path(project, rel)
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)
    if only_claude:
        (project / ".claude" / "SHIELD-INSTALL.json").write_text(json.dumps({
            "canonical": str(canonical), "installed_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "files": {rel: sha(p) for rel, p in cfiles.items()}}, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"OK — đồng bộ {len(cfiles)} file agents/commands vào {project / '.claude'}")
        return 0
    dest = project / ".shield"
    dest.mkdir(parents=True, exist_ok=True)
    files = runtime_files(canonical)
    for rel, src in files.items():
        dst = dest / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)
    files = {**files, **cfiles}
    for sub in STATE_SUBDIRS:
        (dest / sub).mkdir(parents=True, exist_ok=True)
    for name, body in (("units.toml", SAMPLE_UNITS), ("lenses.toml", SAMPLE_LENSES), ("rules.toml", SAMPLE_RULES),
                       ("env.example", SAMPLE_ENV), (".gitignore", GITIGNORE)):
        p = dest / name
        if not p.exists():
            p.write_text(body, encoding="utf-8")
    for name in ("ROUND", "debt.jsonl", "hooks.log"):
        p = dest / name
        if not p.exists():
            p.write_text("1\n" if name == "ROUND" else "", encoding="utf-8")
    (dest / "INSTALL.json").write_text(json.dumps({
        "canonical": str(canonical), "installed_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "files": {rel: sha(p) for rel, p in files.items()},
    }, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    added = merge_settings(project / ".claude" / "settings.json")
    reg = canonical / ".installs.json"
    try:
        lst = json.loads(reg.read_text()) if reg.exists() else {"projects": []}
    except Exception:
        lst = {"projects": []}
    if str(project) not in lst["projects"]:
        lst["projects"].append(str(project))
        reg.write_text(json.dumps(lst, indent=2) + "\n", encoding="utf-8")
    print(f"OK — cài {len(files)} file (runtime vào {dest}, agents/commands vào .claude/); nối {added} hook vào .claude/settings.json")
    print("Bước kế: điền .shield/units.toml và lenses.toml, đặt .shield/ROUND, rồi `shield gate V --round N`.")
    return 0


def canonical_time(canonical: Path, rel: str, p: Path) -> float:
    """Mốc thời gian của file canonical: git commit cuối, không có git thì mtime.
    vd: file chưa commit → mtime
    """
    try:
        r = subprocess.run(["git", "-C", str(canonical), "log", "-1", "--format=%ct", "--", rel],
                           capture_output=True, text=True, timeout=20)
        if r.returncode == 0 and r.stdout.strip():
            return float(r.stdout.strip())
    except Exception:
        pass
    return p.stat().st_mtime


def claude_extras(project: Path) -> dict[str, Path]:
    """File mang tên `shield-*` nằm ở .claude/ của dự án — Shield sở hữu tiền tố này.

    Không quét cả thư mục: `.claude/agents/` còn agent riêng của dự án (`ds-comp-writer.md`),
    kéo nhầm chúng về canonical là biến bộ cài của Shield thành cái sọt. Tiền tố là ranh giới
    duy nhất khai được, nên nó là ranh giới dùng.

    Lý do phải có hàm này: `drift` cũ chỉ so file mà canonical ĐÃ CÓ, nên 15 agent viết thẳng
    ở `.claude/agents/` không bao giờ được kéo về `shield/agents/`, và `install.py` chép sang dự án
    khác đúng 3 cái. Vòng 6 chạy panel với 2 agent vì lý do đó.
    vd: → {"agents/shield-hunter-blind.md": Path(".claude/agents/shield-hunter-blind.md")}
    """
    out: dict[str, Path] = {}
    for d in CLAUDE_DIRS:
        root = project / ".claude" / d
        if not root.is_dir():
            continue
        for f in sorted(root.rglob("shield-*")):
            if f.is_file() and not any(s in f.parts for s in SKIP):
                out[f"{d}/{f.relative_to(root).as_posix()}"] = f
    return out


def drift(canonical: Path, project: Path, only_claude: bool = False) -> list[tuple[str, str]]:
    """Danh sách (rel, tình trạng): 'đích mới hơn' | 'canonical mới hơn' | 'thiếu ở đích' | 'thừa ở đích'.
    So cả runtime trong .shield/ lẫn agents/commands trong .claude/. Ở .claude/ chỉ soi file `shield-*`
    (xem `claude_extras`), nên agent riêng của dự án không bị đụng tới.
    vd: sửa hooks/common.py ở đích → [("hooks/common.py", "đích mới hơn")]
    """
    cfiles = runtime_files(canonical, CLAUDE_DIRS if only_claude else RUNTIME_DIRS + CLAUDE_DIRS)
    dfiles = {} if only_claude else runtime_files(project / ".shield")
    dfiles = {**dfiles, **claude_extras(project)}
    out: list[tuple[str, str]] = []
    for rel, cp in cfiles.items():
        dp = dest_path(project, rel)
        if not dp.exists():
            out.append((rel, "thiếu ở đích"))
            continue
        if sha(cp) == sha(dp):
            continue
        newer = "đích mới hơn" if dp.stat().st_mtime >= canonical_time(canonical, rel, cp) else "canonical mới hơn"
        out.append((rel, newer))
    for rel in dfiles:
        if rel not in cfiles:
            out.append((rel, "thừa ở đích"))
    return out


def do_check(canonical: Path, project: Path, only_claude: bool = False) -> int:
    d = drift(canonical, project, only_claude)
    if not d:
        print("SẠCH — runtime ở đích khớp canonical.")
        return 0
    for rel, st in d:
        print(f"  ✗ {st:18s} {rel}")
    # "thừa ở đích" cũng chỉ kéo được, không cài lại được — hint sai là hint vô dụng.
    n_pull = sum(1 for _, s in d if s in ("đích mới hơn", "thừa ở đích"))
    print(f"{len(d)} lệch. {'Kéo về canonical: --pull ' + str(project) if n_pull else 'Cài lại: --install ' + str(project)}")
    return 1


def do_pull(canonical: Path, project: Path, only_claude: bool = False) -> int:
    n = 0
    for rel, st in drift(canonical, project, only_claude):
        if st in ("đích mới hơn", "thừa ở đích"):
            src = dest_path(project, rel)
            dst = canonical / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dst)
            print(f"  ← {rel}")
            n += 1
    print(f"OK — kéo {n} file về {canonical}")
    return 0


def do_list(canonical: Path) -> int:
    reg = canonical / ".installs.json"
    projs = json.loads(reg.read_text()).get("projects", []) if reg.exists() else []
    if not projs:
        print("(chưa cài vào dự án nào)")
        return 0
    for p in projs:
        print(f"  {p}  {'(mất)' if not (Path(p) / '.shield').is_dir() else ''}")
    return 0


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--install", metavar="DỰ_ÁN")
    g.add_argument("--check", metavar="DỰ_ÁN")
    g.add_argument("--pull", metavar="DỰ_ÁN")
    g.add_argument("--list", action="store_true")
    g.add_argument("--self-install", action="store_true", help="đồng bộ shield/agents, shield/commands vào .claude/ của chính factory")
    g.add_argument("--self-check", action="store_true", help="đo drift agents/commands của chính factory")
    g.add_argument("--self-pull", action="store_true", help="kéo agents/commands sửa ở .claude/ về shield/")
    ap.add_argument("--canonical", help="thư mục shield/ nguồn (mặc định: nơi chứa script này)")
    a = ap.parse_args(argv)
    canonical = Path(a.canonical).resolve() if a.canonical else default_canonical()
    if a.list:
        return do_list(canonical)
    if a.self_install or a.self_check or a.self_pull:
        factory = canonical.parent
        if a.self_install:
            return do_install(canonical, factory, only_claude=True)
        if a.self_check:
            return do_check(canonical, factory, only_claude=True)
        return do_pull(canonical, factory, only_claude=True)
    project = Path(a.install or a.check or a.pull).resolve()
    if a.install:
        return do_install(canonical, project)
    if not (project / ".shield").is_dir():
        print(f"[ERR] {project} chưa cài Shield (không có .shield/).", file=sys.stderr)
        return 2
    return do_check(canonical, project) if a.check else do_pull(canonical, project)


if __name__ == "__main__":
    raise SystemExit(main())
