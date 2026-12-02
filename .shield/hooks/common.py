"""common.py — nền dùng chung cho mọi hook Shield. Chỉ stdlib; chỉ mượn core/util.worktree_hash để không có hai bản.

Hook chạy ở gốc dự án (có `.shield/`) hoặc ở canonical `shield/`. Mọi hook đều
gọi log_fire() trước khi thoát, kể cả khi cho qua (SPEC §10).
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import time
import tomllib
from datetime import datetime, timezone
from pathlib import Path

STATE_DIRNAME = ".shield"
HOOKS_DIR = Path(__file__).resolve().parent
RUNTIME_DIR = HOOKS_DIR.parent  # `.shield/` khi đã cài, `shield/` ở canonical
UNIT_ID_RE = re.compile(r"\b(AC|AD|C|S|P|X|M|L|D)-[A-Za-z0-9._-]+\b")
CODE_EXT = {".go", ".ts", ".tsx", ".js", ".jsx", ".py", ".java", ".sql", ".css", ".html", ".kt", ".rs"}
SKIP_DIRS = {".git", "node_modules", "vendor", "dist", "build", "_bmad-teams", ".shield", "__pycache__"}


def read_payload() -> dict:
    """Đọc JSON hook từ stdin; stdin rỗng hoặc hỏng thì trả {}.
    vd: '{"tool_name":"Write"}' → {"tool_name": "Write"}
    """
    try:
        raw = sys.stdin.read()
    except Exception:
        return {}
    if not raw.strip():
        return {}
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {}


def _arg(argv: list[str], name: str) -> str | None:
    """Lấy giá trị `--name X` hoặc `--name=X` trong argv.
    vd: ["--round", "4"] → "4"
    """
    for i, a in enumerate(argv):
        if a == name and i + 1 < len(argv):
            return argv[i + 1]
        if a.startswith(name + "="):
            return a.split("=", 1)[1]
    return None


def _walk_up(start: Path) -> Path | None:
    p = start.resolve()
    for cand in (p, *p.parents):
        if (cand / STATE_DIRNAME).is_dir():
            return cand
    return None


def find_root(payload: dict | None = None, argv: list[str] | None = None) -> Path | None:
    """Gốc dự án: --root, SHIELD_ROOT, CLAUDE_PROJECT_DIR, cwd của payload, rồi cwd đi lên.
    vd: env SHIELD_ROOT=/tmp/p có /tmp/p/.shield → Path("/tmp/p")
    """
    argv = argv if argv is not None else sys.argv[1:]
    for cand in (_arg(argv, "--root"), os.environ.get("SHIELD_ROOT"), os.environ.get("CLAUDE_PROJECT_DIR")):
        if cand and (Path(cand) / STATE_DIRNAME).is_dir():
            return Path(cand).resolve()
    cwd = (payload or {}).get("cwd")
    if cwd:
        r = _walk_up(Path(cwd))
        if r:
            return r
    return _walk_up(Path.cwd())


def state_dir(root: Path) -> Path:
    return root / STATE_DIRNAME


def current_round(root: Path, argv: list[str] | None = None) -> int:
    """Vòng hiện tại: --round, rồi file .shield/ROUND, mặc định 1.
    vd: ROUND chứa "4" → 4
    """
    argv = argv if argv is not None else sys.argv[1:]
    v = _arg(argv, "--round")
    if v and v.isdigit():
        return int(v)
    f = state_dir(root) / "ROUND"
    try:
        return int(f.read_text().strip())
    except Exception:
        return 1


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def log_fire(root: Path | None, hook: str, decision: str, reason: str, payload: dict | None = None) -> None:
    """Ghi một dòng JSON vào .shield/hooks.log. Không có gốc thì bỏ qua im lặng.
    vd: log_fire(root,"guard_sql","block","UPDATE ngoài migrations") → dòng {"hook":"guard_sql",...}
    """
    if root is None:
        return
    payload = payload or {}
    line = {
        "ts": now_iso(),
        "t": round(time.time(), 3),
        "hook": hook,
        "event": payload.get("hook_event_name"),
        "tool": payload.get("tool_name"),
        "decision": decision,
        "reason": (reason or "")[:300],
        "session": payload.get("session_id"),
    }
    try:
        sd = state_dir(root)
        sd.mkdir(parents=True, exist_ok=True)
        with (sd / "hooks.log").open("a", encoding="utf-8") as f:
            f.write(json.dumps(line, ensure_ascii=False) + "\n")
    except Exception:
        pass


def read_log(root: Path) -> list[dict]:
    """Đọc hooks.log thành list dict, bỏ dòng hỏng.
    vd: 2 dòng hợp lệ + 1 dòng rác → list 2 phần tử
    """
    p = state_dir(root) / "hooks.log"
    out: list[dict] = []
    if not p.exists():
        return out
    for ln in p.read_text(encoding="utf-8").splitlines():
        try:
            out.append(json.loads(ln))
        except Exception:
            continue
    return out


def block(lines: list[str] | str) -> None:
    """Chặn PreToolUse: in lý do ra stderr, exit 2.
    vd: block(["P-IB-1: ...", "a.go:3: ...", "Sửa: ..."]) → exit 2
    """
    if isinstance(lines, str):
        lines = [lines]
    sys.stderr.write("\n".join(lines) + "\n")
    sys.exit(2)


def block_json(reason: str) -> None:
    """Chặn Stop/SubagentStop: in {"decision":"block","reason":...} ra stdout, exit 0.
    vd: block_json("thiếu AD-7") → stdout {"decision":"block","reason":"thiếu AD-7"}
    """
    # Hai khuôn cùng lúc: {"decision":"block"} của hook Stop/SubagentStop, và {"ok":false} theo trang
    # Agent SDK; khoá lạ được bỏ qua nên gộp không hại, và không phải đoán phiên bản.
    sys.stdout.write(json.dumps({"decision": "block", "reason": reason, "ok": False, "impossible": False},
                                ensure_ascii=False) + "\n")
    sys.exit(0)


def allow() -> None:
    sys.exit(0)


def load_toml(path: Path) -> dict:
    """Đọc TOML; file thiếu hoặc hỏng → {}.
    vd: units.toml có 2 [[unit]] → {"unit": [..2 dict..]}
    """
    try:
        with path.open("rb") as f:
            return tomllib.load(f)
    except Exception:
        return {}


def units(root: Path) -> list[dict]:
    return load_toml(state_dir(root) / "units.toml").get("unit", [])


def lenses(root: Path) -> list[dict]:
    return load_toml(state_dir(root) / "lenses.toml").get("lens", [])


def lens_by_id(root: Path, lid: str) -> dict | None:
    for l in lenses(root):
        if l.get("id") == lid:
            return l
    return None


def catalog_dir(root: Path) -> Path | None:
    """Thư mục catalog: .shield/catalog trước, rồi runtime/catalog.
    vd: đã cài → root/.shield/catalog
    """
    for cand in (state_dir(root) / "catalog", RUNTIME_DIR / "catalog"):
        if (cand / "catalog.toml").exists():
            return cand
    return None


def patterns(root: Path) -> tuple[Path | None, list[dict]]:
    cd = catalog_dir(root)
    if cd is None:
        return None, []
    return cd, load_toml(cd / "catalog.toml").get("pattern", [])


def run_detector(cd: Path, pid: str, target: Path, root: Path) -> tuple[int, str]:
    """Chạy catalog/P-<id>/detect.py --stdin-file <target>; trả (exit, stdout).
    vd: mẫu có DoNothing → (1, "tmp.go:12: ...OnConflict{DoNothing: true}")
    """
    script = cd / f"P-{pid}" / "detect.py"
    if not script.exists():
        return 3, ""
    try:
        r = subprocess.run(
            [sys.executable, str(script), "--stdin-file", str(target)],
            cwd=str(root), capture_output=True, text=True, timeout=60,
        )
        return r.returncode, r.stdout
    except Exception:
        return 3, ""


def fitness_script(root: Path, name: str) -> Path | None:
    for cand in (state_dir(root) / "fitness" / name, RUNTIME_DIR / "fitness" / name):
        if cand.exists():
            return cand
    return None


def spike_active(root: Path) -> str | None:
    """Tên spike đang mở, đọc từ .shield/SPIKE; None khi không có.
    vd: file chứa "thu-cache" → "thu-cache"
    """
    p = state_dir(root) / "SPIKE"
    try:
        name = p.read_text(encoding="utf-8").strip()
        return name or None
    except Exception:
        return None


def pack_dir(root: Path, rnd: int) -> Path:
    p = state_dir(root) / "pack" / str(rnd)
    p.mkdir(parents=True, exist_ok=True)
    return p


def touched_set(root: Path, rnd: int) -> set[str]:
    """Các path đã ghi trong vòng, từ pack/<vòng>/TOUCHED.md.
    vd: file có 2 dòng path → set 2 phần tử
    """
    p = state_dir(root) / "pack" / str(rnd) / "TOUCHED.md"
    if not p.exists():
        return set()
    return {ln.strip().lstrip("- ").strip() for ln in p.read_text(encoding="utf-8").splitlines() if ln.strip()}


def written_text(tool_input: dict) -> str:
    """Nội dung sắp ghi từ Write (content), Edit (new_string) hoặc MultiEdit (edits[]).
    vd: {"edits":[{"new_string":"a"},{"new_string":"b"}]} → "a\\nb"
    """
    if "content" in tool_input:
        return str(tool_input.get("content") or "")
    if "new_string" in tool_input:
        return str(tool_input.get("new_string") or "")
    edits = tool_input.get("edits") or []
    return "\n".join(str(e.get("new_string") or "") for e in edits if isinstance(e, dict))


def rel_path(root: Path, file_path: str) -> str:
    """Path tương đối posix so với gốc; ngoài gốc thì trả nguyên.
    vd: root=/p, "/p/a/b.go" → "a/b.go"
    """
    try:
        return Path(file_path).resolve().relative_to(root).as_posix()
    except Exception:
        return file_path


def is_code(path: str) -> bool:
    return Path(path).suffix.lower() in CODE_EXT


def git(root: Path, *args: str) -> str:
    """Chạy git ở gốc, trả stdout hoặc "" khi lỗi.
    vd: git(root,"rev-parse","--short","HEAD") → "a05f3eb"
    """
    try:
        r = subprocess.run(["git", "-C", str(root), *args], capture_output=True, text=True, timeout=30)
        return r.stdout if r.returncode == 0 else ""
    except Exception:
        return ""


def worktree_hash(root: Path) -> str:
    """Uỷ quyền cho core/util.worktree_hash: một bản duy nhất, hook không chép lại (chống K1).
    core/ luôn nằm cạnh hooks/ ở cả canonical shield/ lẫn bản cài .shield/.
    vd: sửa một byte ở bất kỳ file nào → hash khác
    """
    if str(RUNTIME_DIR) not in sys.path:
        sys.path.insert(0, str(RUNTIME_DIR))
    try:
        from core import util as _util  # noqa: WPS433
    except Exception as e:
        raise SystemExit(f"[shield] thiếu core/util.py cạnh hooks/ ({RUNTIME_DIR}): cài lại bằng install.py. {e}")
    return _util.worktree_hash(root)


def check_evidence(root: Path, rnd: int) -> tuple[bool, str]:
    """Đọc pack/<vòng>/CHECK.json do `shield check` ghi: phải exit 0 và hash cây khớp hiện tại.
    vd: chưa chạy → (False, "chưa có CHECK.json"); đã xanh và chưa sửa gì → (True, "")
    """
    p = pack_dir(root, rnd) / "CHECK.json"
    if not p.exists():
        return False, f"chưa có bằng chứng `shield check` cho vòng {rnd} (pack/{rnd}/CHECK.json)"
    try:
        d = json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return False, "CHECK.json hỏng"
    if int(d.get("exit", 1)) != 0:
        return False, f"`{d.get('cmd')}` lần cuối exit {d.get('exit')}, chưa xanh"
    if d.get("tree") != worktree_hash(root):
        return False, "mã đã đổi sau lần `shield check` xanh cuối; chạy lại"
    return True, ""
