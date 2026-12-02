"""util.py: tìm gốc dự án, đọc TOML, sổ JSONL nối hash, git sha, scope hash.

Mọi hàm thuần stdlib. Sổ nối hash: mỗi dòng mang `prev_hash` (hash dòng trước hoặc
64 số 0) và `hash` (sha256 của chính dòng đó không kể trường `hash`).
"""
from __future__ import annotations

import datetime as _dt
import hashlib
import json
import os
import subprocess
import tomllib
from pathlib import Path

ZERO_HASH = "0" * 64
SHIELD_DIRNAME = ".shield"


class BmvError(Exception):
    """Lỗi có thông điệp tiếng Việt, kèm exit code gợi ý."""

    def __init__(self, msg: str, code: int = 3):
        super().__init__(msg)
        self.code = code


def find_root(explicit: str | os.PathLike | None = None) -> Path:
    """Tìm gốc dự án chứa `.shield/`.

    Thứ tự: tham số → env SHIELD_ROOT → env CLAUDE_PROJECT_DIR → đi lên từ cwd.
    vd: explicit="/p" và /p/.shield tồn tại → Path("/p")
    """
    cands: list[Path] = []
    if explicit:
        cands.append(Path(explicit))
    for key in ("SHIELD_ROOT", "CLAUDE_PROJECT_DIR"):
        v = os.environ.get(key)
        if v:
            cands.append(Path(v))
    for c in cands:
        c = c.resolve()
        if (c / SHIELD_DIRNAME).is_dir():
            return c
    cur = Path.cwd().resolve()
    for p in (cur, *cur.parents):
        if (p / SHIELD_DIRNAME).is_dir():
            return p
    if cands:
        return cands[0].resolve()
    raise BmvError("[ERR] không tìm thấy thư mục .shield/ (dùng --root hoặc SHIELD_ROOT)", 3)


def shield_dir(root: Path) -> Path:
    return root / SHIELD_DIRNAME


def load_env(root: Path) -> list[str]:
    """Nạp `.shield/env` (đoạn shell) vào môi trường tiến trình. Trả về tên biến đã nạp.

    Lệnh tái hiện cần `SHIELD_DSN`, `SHIELD_BASE_URL`, token… mà những thứ đó là CẤU HÌNH CỦA DỰ ÁN,
    không phải của Shield. Nếu chỉ trông vào người gọi `export` bằng tay thì phiên sau — hoặc một
    agent khác — chạy đúng lệnh `shield next` in ra sẽ chết ở dòng đầu và gate đọc thành CHUA_RO
    mà không ai biết vì sao.

    `.shield/env` là ĐOẠN SHELL, không phải KEY=VALUE, nên dự án tự quyết lấy giá trị từ đâu —
    thường là `source` thẳng tệp `.env` của hạ tầng rồi ghép lại, KHÔNG chép mật khẩu sang chỗ thứ hai:

        set -a; . /đường/dẫn/hạ-tầng/.env; set +a
        export PGPASSWORD="$DB_PASSWORD"
        export SHIELD_DSN="postgres://$DB_USERNAME@$DB_HOST:${DB_PORT:-5432}/$DB_NAME"

    Biến đã có sẵn trong môi trường THẮNG, để chạy tay đè lên được. Không có tệp thì im lặng bỏ qua.
    """
    f = shield_dir(root) / "env"
    if not f.is_file():
        return []
    try:
        p = subprocess.run(["bash", "-c", f'set -a; . "$1"; set +a; env -0', "_", str(f)],
                           capture_output=True, timeout=30)
    except (OSError, subprocess.TimeoutExpired):
        return []
    if p.returncode != 0:
        raise BmvError(f".shield/env lỗi: {p.stderr.decode('utf-8', 'replace').strip()[:300]}", 3)
    da_nap = []
    for mau in p.stdout.decode("utf-8", "replace").split("\0"):
        if "=" not in mau:
            continue
        k, v = mau.split("=", 1)
        if k in os.environ or k in ("_", "PWD", "SHLVL", "OLDPWD"):
            continue
        os.environ[k] = v
        da_nap.append(k)
    if da_nap:
        # Ghi tên các khoá để `_run_reproduce` cho chúng đi qua context sạch: cấu hình dự án khai
        # tường minh ở `.shield/env` là CÓ CHỦ Ý, khác với biến môi trường vô tình của người chạy.
        os.environ["SHIELD_ENV_KEYS"] = " ".join(sorted(set(da_nap)))
    return da_nap


def read_toml(path: Path) -> dict:
    """Đọc TOML; file thiếu → {}.  vd: read_toml(Path("x.toml")) → {"unit": [...]}"""
    if not path.exists():
        return {}
    with path.open("rb") as f:
        return tomllib.load(f)


def now_iso() -> str:
    return _dt.datetime.now(_dt.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def canon(obj: dict) -> str:
    """Chuỗi JSON chuẩn hoá để hash: bỏ `hash`, sort key, không khoảng trắng."""
    o = {k: v for k, v in obj.items() if k != "hash"}
    return json.dumps(o, sort_keys=True, ensure_ascii=False, separators=(",", ":"))


def line_hash(obj: dict) -> str:
    """sha256 của dòng (không kể trường hash).  vd: {"a":1,"prev_hash":ZERO} → "9f..." """
    return hashlib.sha256(canon(obj).encode("utf-8")).hexdigest()


def read_jsonl(path: Path) -> list[dict]:
    """Đọc JSONL, bỏ dòng trống. File thiếu → []."""
    if not path.exists():
        return []
    out: list[dict] = []
    with path.open("r", encoding="utf-8") as f:
        for ln in f:
            ln = ln.strip()
            if ln:
                out.append(json.loads(ln))
    return out


def append_jsonl(path: Path, obj: dict, chained: bool = True) -> dict:
    """Ghi thêm một dòng. chained=True thì gắn prev_hash + hash.

    vd: append_jsonl(p, {"a":1}) → {"a":1,"prev_hash":"000…","hash":"ab…"}
    """
    path.parent.mkdir(parents=True, exist_ok=True)
    rec = dict(obj)
    if chained:
        rows = read_jsonl(path)
        rec["prev_hash"] = rows[-1]["hash"] if rows else ZERO_HASH
        rec["hash"] = line_hash(rec)
    with path.open("a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False, sort_keys=True) + "\n")
    return rec


def verify_chain(path: Path) -> tuple[bool, str | None]:
    """Kiểm chuỗi hash của một sổ.  vd: sổ nguyên vẹn → (True, None); sửa tay → (False, "dòng 3 …")"""
    rows = read_jsonl(path)
    prev = ZERO_HASH
    for i, r in enumerate(rows, 1):
        if r.get("prev_hash") != prev:
            return False, f"{path.name} dòng {i}: prev_hash lệch"
        if r.get("hash") != line_hash(r):
            return False, f"{path.name} dòng {i}: hash không khớp nội dung"
        prev = r["hash"]
    return True, None


def git(root: Path, *args: str) -> str | None:
    """Chạy git ở root, trả stdout hoặc None nếu không phải repo/không có git."""
    try:
        p = subprocess.run(["git", "-C", str(root), *args], capture_output=True, text=True, timeout=30)
    except (OSError, subprocess.TimeoutExpired):
        return None
    if p.returncode != 0:
        return None
    return p.stdout


def git_sha(root: Path) -> str:
    """SHA ngắn của HEAD; ngoài git → "worktree:<hash cây>".  vd: → "a05f3eb" """
    out = git(root, "rev-parse", "--short", "HEAD")
    if out and out.strip():
        return out.strip()
    return "worktree:" + tree_hash(root, ["**/*"])[:12]


def _match_files(root: Path, globs: list[str]) -> list[Path]:
    seen: set[Path] = set()
    for g in globs:
        for p in root.glob(g):
            if p.is_file() and SHIELD_DIRNAME not in p.parts and ".git" not in p.parts:
                seen.add(p)
    return sorted(seen)


def tree_hash(root: Path, globs: list[str]) -> str:
    """Hash tổng các file khớp glob (đường dẫn + nội dung).  vd: đổi 1 byte → hash khác"""
    h = hashlib.sha256()
    for p in _match_files(root, globs):
        h.update(str(p.relative_to(root)).encode("utf-8"))
        h.update(b"\0")
        h.update(hashlib.sha256(p.read_bytes()).digest())
    return h.hexdigest()


def scope_hash(root: Path, scope: list[str]) -> str:
    """Hash phạm vi của một đơn vị; scope rỗng → hash rỗng cố định."""
    if not scope:
        return hashlib.sha256(b"").hexdigest()
    return tree_hash(root, scope)


def sha256_dir(path: Path, exclude: set[str] | None = None) -> str:
    """sha256 nội dung thư mục (trừ tên trong exclude), dùng cho fixture ngoài."""
    exclude = exclude or set()
    h = hashlib.sha256()
    for p in sorted(x for x in path.rglob("*") if x.is_file() and x.name not in exclude):
        h.update(str(p.relative_to(path)).encode("utf-8"))
        h.update(hashlib.sha256(p.read_bytes()).digest())
    return h.hexdigest()


def round_dir(root: Path, rnd: int) -> Path:
    d = shield_dir(root) / "pack" / str(rnd)
    d.mkdir(parents=True, exist_ok=True)
    return d


def parse_loc(loc: str) -> tuple[str, int, int]:
    """'a/b.go:12' → ('a/b.go', 12, 12); 'a/b.go:12-15' → ('a/b.go', 12, 15)"""
    if ":" not in loc:
        raise BmvError(f"[ERR] loc không có số dòng: {loc}", 3)
    path, _, rng = loc.rpartition(":")
    if "-" in rng:
        a, b = rng.split("-", 1)
        return path, int(a), int(b)
    return path, int(rng), int(rng)


def worktree_hash(root: Path) -> str:
    """Hash cây làm việc: mọi file git thấy (tracked + untracked, không ignored) và nội dung.
    Không phụ thuộc HEAD, nên dùng được ở repo chưa có commit.
    vd: sửa một byte ở bất kỳ file nào → hash khác
    """
    import hashlib
    out = git(root, "ls-files", "-c", "-o", "--exclude-standard", "-z") or ""
    h = hashlib.sha256()
    for rel in sorted(p for p in out.split("\0") if p):
        if rel.startswith(".shield/"):
            continue  # trạng thái Shield (hooks.log, CHECK.json) không phải mã
        fp = root / rel
        if not fp.is_file():
            continue
        h.update(rel.encode("utf-8")); h.update(b"\0")
        h.update(hashlib.sha256(fp.read_bytes()).digest())
    return h.hexdigest()
