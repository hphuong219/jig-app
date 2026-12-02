#!/usr/bin/env python3
"""imports.py — hướng import: module trong srcroot không được import package của module khác.

Ranh giới boundary ép bằng module graph (review-architect S1). Vi phạm là dòng import trỏ vào tên
module của boundary hoặc BFF khác.

vd: file trong srcroot/bff/bff-portal import "classforme.vn/storefront-catalog/domain" → vi phạm
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _common import Finding, go_files, modules, read, rel, run  # noqa: E402

IMPORT = re.compile(r'^\s*(?:\w+\s+)?"([^"]+)"\s*$')


def check(root: Path, args) -> list[Finding]:
    mods = modules(root)
    names = sorted(mods.values(), key=len, reverse=True)
    out = []
    for d, own in mods.items():
        for f in go_files(d, include_generated=True):
            in_block = False
            for i, l in enumerate(read(f).splitlines()):
                s = l.strip()
                if s.startswith("import ("):
                    in_block = True
                    continue
                if in_block and s == ")":
                    in_block = False
                    continue
                m = IMPORT.match(l) if in_block else (re.match(r'^\s*import\s+(?:\w+\s+)?"([^"]+)"', l))
                if not m:
                    continue
                path = m.group(1)
                for other in names:
                    if other == own:
                        continue
                    if path == other or path.startswith(other + "/"):
                        out.append(Finding(rel(root, f), i + 1, f"{own} import {path}: xuyên ranh giới module"))
                        break
    return out


if __name__ == "__main__":
    run(check, {"id": "FIT-imports", "title": "hướng import theo module graph",
                "fix": "gọi boundary khác qua HTTP/event, không import package của nó"})
