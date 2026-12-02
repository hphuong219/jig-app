"""_common.py — khung dùng chung cho mọi `P-<id>/detect.py` trong catalog Shield.

Mỗi detect.py chỉ cần viết hàm `scan(path, text) -> list[Finding]` rồi gọi `run(scan, meta)`.
Khung lo: duyệt file Go (bỏ generated.go, _test.go, vendor, node_modules), đọc `--stdin-file`,
in `path:line: đoạn` hoặc `--json`, exit 1 khi có phát hiện, 0 khi sạch, 3 khi lỗi.

vd: `python3 detect.py /repo` → `srcroot/x/repos.go:954: OnConflict{DoNothing: true} ...` exit 1
    `python3 detect.py /repo --stdin-file /tmp/new.go` → kiểm đúng một file sắp ghi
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


@dataclass
class Finding:
    path: str
    line: int
    snippet: str
    msg: str


def go_files(root: Path, include_tests: bool = False) -> Iterable[Path]:
    """Duyệt file .go dưới root, bỏ thư mục rác và file sinh máy.

    vd: go_files(Path("/repo")) → Path("/repo/srcroot/.../repos.go"), ...
    """
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for fn in filenames:
            if not fn.endswith(".go"):
                continue
            if not include_tests and SKIP_FILE_RE.search(fn):
                continue
            yield Path(dirpath) / fn


TS_TEST_RE = re.compile(r"(\.(spec|test)\.[jt]sx?|\.d\.ts|\.stories\.tsx?)$")


def source_files(root: Path, suffixes: tuple[str, ...] = (".go",), include_tests: bool = False) -> Iterable[Path]:
    """Duyệt file mã theo đuôi, bỏ thư mục rác, file sinh máy và file test trừ khi include_tests.
    vd: source_files(root, (".ts", ".tsx")) → mọi .ts/.tsx ngoài node_modules, không lấy *.spec.ts
    """
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for fn in filenames:
            if not fn.endswith(suffixes):
                continue
            if not include_tests and (SKIP_FILE_RE.search(fn) or TS_TEST_RE.search(fn)):
                continue
            yield Path(dirpath) / fn


def read_text(p: Path) -> str:
    try:
        return p.read_text(encoding="utf-8", errors="replace")
    except OSError as e:  # file mất giữa chừng, quyền đọc
        print(f"[P] không đọc được {p}: {e}", file=sys.stderr)
        return ""


def rel(root: Path, p: Path) -> str:
    try:
        return str(p.resolve().relative_to(root.resolve()))
    except ValueError:
        return str(p)


def func_spans(lines: list[str]) -> list[tuple[int, int]]:
    """Cắt file Go thành các hàm top-level theo dòng bắt đầu `func ` ở cột 0.

    vd: ["package x", "func a() {", "}", "func b() {", "}"] → [(1, 2), (3, 4)]  (chỉ số 0-based)
    """
    starts = [i for i, l in enumerate(lines) if l.startswith("func ")]
    spans = []
    for k, s in enumerate(starts):
        e = starts[k + 1] - 1 if k + 1 < len(starts) else len(lines) - 1
        spans.append((s, e))
    return spans


def block_end(lines: list[str], open_idx: int) -> int:
    """Tìm dòng đóng của khối `{` mở ở dòng open_idx (đếm ngoặc thô, bỏ qua chuỗi và comment cơ bản).

    vd: lines[3] = "if x {", lines[5] = "}" → block_end(lines, 3) == 5
    """
    depth = 0
    opened = False
    for i in range(open_idx, len(lines)):
        code = re.sub(r'"(?:\\.|[^"\\])*"|`[^`]*`|//.*$', "", lines[i])
        for ch in code:
            if ch == "{":
                depth += 1
                opened = True
            elif ch == "}":
                if not opened:
                    continue  # `}); err != nil {` — ngoặc đóng của biểu thức trước, chưa vào khối
                depth -= 1
                if depth == 0:
                    return i  # dòng có `}` đóng khối, kể cả khi `else {` mở lại trên cùng dòng
    return len(lines) - 1


def has_vietnamese(s: str) -> bool:
    return re.search(r"[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ"
                     r"ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ]", s) is not None


def run(scan: Callable[[str, str], list[Finding]], meta: dict) -> None:
    """Điểm vào CLI chung. meta = {"id": "IB-1", "title": "...", "fix": "..."}.

    Exit: 1 có phát hiện · 0 sạch · 3 lỗi (root không tồn tại, stdin-file không đọc được).
    """
    ap = argparse.ArgumentParser(description=f"{meta['id']} — {meta['title']}")
    ap.add_argument("root", nargs="?", default=".")
    ap.add_argument("--stdin-file", help="chỉ kiểm một file (nội dung sắp ghi); path để báo cáo")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--include-tests", action="store_true")
    args = ap.parse_args()
    root = Path(args.root)
    findings: list[Finding] = []
    try:
        if args.stdin_file:
            p = Path(args.stdin_file)
            text = read_text(p) if p.exists() else sys.stdin.read()
            findings = scan(str(p), text)
        else:
            if not root.is_dir():
                print(f"[{meta['id']}] root không tồn tại: {root}", file=sys.stderr)
                sys.exit(3)
            for p in source_files(root, tuple(meta.get("suffixes", (".go",))), args.include_tests):
                findings.extend(scan(rel(root, p), read_text(p)))
    except Exception as e:  # lỗi bất ngờ trong scan → 3, không giả vờ sạch
        print(f"[{meta['id']}] lỗi: {e}", file=sys.stderr)
        sys.exit(3)
    findings.sort(key=lambda f: (f.path, f.line))
    if args.json:
        print(json.dumps({"id": meta["id"], "title": meta["title"], "fix": meta.get("fix", ""),
                          "findings": [asdict(f) for f in findings]}, ensure_ascii=False))
    else:
        for f in findings:
            print(f"{f.path}:{f.line}: {f.snippet.strip()}  [{f.msg}]")
        if findings:
            print(f"{meta['id']}: {len(findings)} phát hiện. Sửa: {meta.get('fix', '')}", file=sys.stderr)
    sys.exit(1 if findings else 0)
