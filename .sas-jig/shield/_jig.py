"""_jig.py — khung chung cho bộ dò và phép đo của SAS-Jig.

Jig không giống classforme: mã là Python (cầu), Swift (app) và JS. Phần lớn JS nằm TRONG CHUỖI Python (TRANG_SSH, TRANG_SM…)
hoặc trong thẻ <script> của tệp .html, nên `node --check` và grep theo đuôi .js đều không nhìn thấy. Khung này lấy ra từng khối
JS kèm vị trí gốc (tệp:dòng) để bộ dò báo đúng chỗ người cần sửa.

Mỗi detect.py viết `scan(root) -> list[Finding]` rồi gọi `chay(scan, META)`: in `tệp:dòng: đoạn — lời`, `--json`,
exit 1 khi có phát hiện, 0 khi sạch, 3 khi lỗi.
"""
from __future__ import annotations

import argparse
import ast
import json
import os
import re
import sys
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Callable, Iterator

BO_THU_MUC = {".git", "node_modules", "build", "dist", "__pycache__", ".shield", ".bmv", ".sas-jig", ".claude", "tests", "docs", "bo-mau"}
BO_TEP = {"ssh_cm.js"}  # bản đóng gói CodeMirror, không phải mã của Jig
SCRIPT = re.compile(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", re.S | re.I)


@dataclass
class Finding:
    path: str
    line: int
    snippet: str
    msg: str


@dataclass
class KhoiJS:
    """Một khối JS và chỗ nó bắt đầu trong tệp gốc. `dong(i)` đổi vị trí ký tự trong khối ra dòng của tệp gốc."""
    path: str
    line0: int
    text: str

    def dong(self, i: int) -> int:
        return self.line0 + self.text.count("\n", 0, i)


def duyet(root: Path, duoi: tuple[str, ...]) -> Iterator[Path]:
    for d, dirs, files in os.walk(root):
        dirs[:] = sorted(x for x in dirs if x not in BO_THU_MUC)
        for f in sorted(files):
            if f.endswith(duoi) and f not in BO_TEP:
                yield Path(d) / f


def _script_trong(path: str, chu: str, line0: int) -> Iterator[KhoiJS]:
    for m in SCRIPT.finditer(chu):
        if m.group(1).strip():
            yield KhoiJS(path, line0 + chu.count("\n", 0, m.start(1)), m.group(1))


def khoi_js(root: Path) -> Iterator[KhoiJS]:
    """Mọi khối JS của Jig: tệp .js, <script> trong .html, <script> trong hằng chuỗi của tệp .py.
    vd: khoi_js(Path("cfm-devops-console")) → KhoiJS("devops_cau.py", 4031, "const $=…"), KhoiJS("shell.html", 85, …), …
    """
    for p in duyet(root, (".js", ".mjs", ".cjs")):
        yield KhoiJS(str(p.relative_to(root)), 1, p.read_text(encoding="utf-8", errors="replace"))
    for p in duyet(root, (".html",)):
        yield from _script_trong(str(p.relative_to(root)), p.read_text(encoding="utf-8", errors="replace"), 1)
    for p in duyet(root, (".py",)):
        try:
            cay = ast.parse(p.read_text(encoding="utf-8", errors="replace"))
        except SyntaxError:
            continue
        for n in ast.walk(cay):
            if isinstance(n, ast.Constant) and isinstance(n.value, str) and "<script" in n.value:
                yield from _script_trong(str(p.relative_to(root)), n.value, n.lineno)


def tep_py(root: Path) -> Iterator[tuple[str, ast.Module]]:
    for p in duyet(root, (".py",)):
        try:
            yield str(p.relative_to(root)), ast.parse(p.read_text(encoding="utf-8", errors="replace"))
        except SyntaxError:
            continue


def ham_async(js: str) -> Iterator[tuple[int, int]]:
    """(đầu thân, cuối thân) của mọi hàm async trong khối JS, đếm ngoặc nhọn có bỏ qua chuỗi và comment.
    vd: ham_async("const f=async()=>{await x;a=1}") → (18, 29)
    """
    for m in re.finditer(r"\basync\b\s*(?:function\b\s*[\w$]*\s*)?(?:\([^()]*\)|[\w$]+)\s*(?:=>)?\s*\{", js):
        i = m.end()
        yield i, khop_ngoac(js, i)


def khop_ngoac(js: str, i: int) -> int:
    """Vị trí ngay sau `}` khớp với `{` đứng trước i. Bỏ qua chuỗi '…' "…" `…` và comment."""
    sau, n, j = 1, len(js), i
    while j < n and sau:
        c = js[j]
        if c in "'\"`":
            j += 1
            while j < n and js[j] != c:
                j += 2 if js[j] == "\\" else 1
        elif c == "/" and j + 1 < n and js[j + 1] == "/":
            j = js.find("\n", j)
            j = n if j < 0 else j
        elif c == "/" and j + 1 < n and js[j + 1] == "*":
            j = js.find("*/", j + 2)
            j = n if j < 0 else j + 1
        elif c == "{":
            sau += 1
        elif c == "}":
            sau -= 1
        j += 1
    return j


def doan(text: str, i: int, rong: int = 70) -> str:
    return " ".join(text[max(0, i - rong // 2): i + rong].split())[:rong + 30]


def chay(scan: Callable[[Path], list[Finding]], meta: dict) -> int:
    ap = argparse.ArgumentParser(description=meta["title"])
    ap.add_argument("root", nargs="?", default=".")
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    try:
        ra = scan(Path(a.root).resolve())
    except Exception as e:  # noqa: BLE001  bộ dò hỏng phải nói ra, không được im thành "sạch"
        print(f"{meta['id']}: lỗi bộ dò: {e}", file=sys.stderr)
        return 3
    if a.json:
        print(json.dumps({"id": meta["id"], "findings": [asdict(f) for f in ra]}, ensure_ascii=False))
    else:
        for f in ra:
            print(f"{f.path}:{f.line}: {f.snippet} — {f.msg}")
    return 1 if ra else 0
