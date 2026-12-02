"""_common.py — khung dùng chung cho 5 fitness script của Shield.

Fitness = phép kiểm cấu trúc xuyên file, 0 token, chạy trong `make check`. Mỗi script:
`python3 <tên>.py <root> [--json]` → in vi phạm, exit 1 nếu có, 0 nếu sạch, 3 nếu lỗi.

vd: modules(Path("/repo")) → {Path("/repo/srcroot/boundaries/file-asset"): "classforme.vn/file-asset", ...}
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from dataclasses import dataclass, asdict
from pathlib import Path
from typing import Callable, Iterable

SKIP_DIRS = {".git", "node_modules", "vendor", "dist", "build", ".shield", "_bmad", ".claude", "bin"}
SKIP_FILE_RE = re.compile(r"(generated\.go|_test\.go|\.pb\.go)$")
MODULE_GLOBS = ("srcroot/boundaries/*/go.mod", "srcroot/bff/*/go.mod")


@dataclass
class Finding:
    path: str
    line: int
    msg: str
    extra: dict | None = None


def modules(root: Path) -> dict[Path, str]:
    """Thư mục module Go → tên module, đọc từ dòng `module ...` của go.mod."""
    out: dict[Path, str] = {}
    for g in MODULE_GLOBS:
        for gm in sorted(root.glob(g)):
            m = re.search(r"^module\s+(\S+)", gm.read_text(encoding="utf-8", errors="replace"), re.M)
            if m:
                out[gm.parent] = m.group(1)
    return out


def go_files(d: Path, include_generated: bool = False) -> Iterable[Path]:
    for dirpath, dirnames, filenames in os.walk(d):
        dirnames[:] = [x for x in dirnames if x not in SKIP_DIRS]
        for fn in filenames:
            if fn.endswith(".go") and (include_generated or not SKIP_FILE_RE.search(fn)):
                yield Path(dirpath) / fn


def read(p: Path) -> str:
    try:
        return p.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return ""


def rel(root: Path, p: Path) -> str:
    try:
        return str(p.resolve().relative_to(root.resolve()))
    except ValueError:
        return str(p)


def strip_code(line: str) -> str:
    """Bỏ chuỗi và comment để đếm ngoặc/từ khoá không bị đánh lừa."""
    return re.sub(r'"(?:\\.|[^"\\])*"|`[^`]*`|//.*$', "", line)


def run(check: Callable[[Path, argparse.Namespace], list[Finding]], meta: dict, extra_args: Callable | None = None) -> None:
    ap = argparse.ArgumentParser(description=f"{meta['id']} — {meta['title']}")
    ap.add_argument("root", nargs="?", default=".")
    ap.add_argument("--json", action="store_true")
    if extra_args:
        extra_args(ap)
    args = ap.parse_args()
    root = Path(args.root)
    if not root.is_dir():
        print(f"[{meta['id']}] root không tồn tại: {root}", file=sys.stderr)
        sys.exit(3)
    try:
        findings = check(root, args)
    except Exception as e:
        print(f"[{meta['id']}] lỗi: {e}", file=sys.stderr)
        sys.exit(3)
    findings.sort(key=lambda f: (f.path, f.line))
    if args.json:
        print(json.dumps({"id": meta["id"], "title": meta["title"], "fix": meta.get("fix", ""),
                          "findings": [asdict(f) for f in findings]}, ensure_ascii=False))
    else:
        for f in findings:
            print(f"{f.path}:{f.line}: {f.msg}")
        if findings:
            print(f"{meta['id']}: {len(findings)} vi phạm. Sửa: {meta.get('fix', '')}", file=sys.stderr)
    sys.exit(1 if findings else 0)
