#!/usr/bin/env python3
"""run.py — chạy 5 fitness script, xuất khẳng định lăng kính `machine` (SPEC §4, §12).

Mỗi script là một đơn vị `P-FIT-<tên>`. Vi phạm → DOC/BAC có loc; sạch → DO/GIU với reproduce là chính script.

SPEC §4 đòi DOC có `quote` là chuỗi CÓ THẬT trong dòng `loc` trỏ tới, nên `quote` phải đọc từ file,
không được để rỗng: `shield claim add` từ chối cả tệp nếu một dòng hỏng. Dòng không đọc được (file đã
xoá, `loc` trỏ ngoài file) thì hạ xuống SUY/CHUA_RO chứ không bịa quote.

vd: `python3 run.py --root _shield-trial/cfm-clean --json` → JSONL; exit 1 nếu có vi phạm.
    `python3 run.py --emit-units` → TOML khai 5 đơn vị.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
SCRIPTS = [("imports", "hướng import theo module graph"), ("twins", "file song sinh xuyên boundary"),
           ("tests_honest", "test xanh vô điều kiện"), ("fe_boundary", "app React không có ErrorBoundary"),
           ("envvars", "biến môi trường so với .env.example"), ("routes_bc", "route so với sổ BC §1a"),
           ("events", "tên event phát/nhận và bộ hằng giữa module")]


def trich(root: Path, path: str, line: int) -> str:
    """Dòng `line` (đếm từ 1) của `path`, đã cắt khoảng trắng — làm `quote` cho khẳng định DOC."""
    try:
        dong = (root / path).read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return ""
    if not 1 <= line <= len(dong):
        return ""
    return dong[line - 1].strip()[:200]


def snapshot(root: Path) -> str:
    try:
        return subprocess.run(["git", "-C", str(root), "rev-parse", "--short", "HEAD"], capture_output=True,
                              text=True, check=True).stdout.strip() or "worktree:unknown"
    except Exception:
        return "worktree:unknown"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=".")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--emit-units", action="store_true")
    args = ap.parse_args()
    if args.emit_units:
        for name, title in SCRIPTS:
            print("\n".join(["[[unit]]", f'id = "P-FIT-{name}"', 'type = "P"', "round_born = 1", f'title = "{title}"',
                             'scope = ["srcroot/**"]', f'receipt_cmd = "python3 .shield/fitness/{name}.py ."',
                             'needs = ["machine"]', "touches = []", ""]))
        return 0
    root = Path(args.root)
    if not root.is_dir():
        print(f"root không tồn tại: {root}", file=sys.stderr)
        return 3
    snap, red = snapshot(root), 0
    for name, title in SCRIPTS:
        p = subprocess.run([sys.executable, str(HERE / f"{name}.py"), str(root), "--json"], capture_output=True, text=True)
        unit, by, repro = f"P-FIT-{name}", "agent:machine@fitness", f"python3 .shield/fitness/{name}.py ."
        if p.returncode == 3 or not p.stdout.strip():
            claims = [{"unit": unit, "claim": f"script lỗi: {p.stderr.strip()[:200]}", "kind": "SUY", "verdict": "CHUA_RO",
                       "lens": "machine", "by": by, "snapshot": snap, "chuaro_reason": f"{name}.py exit {p.returncode}"}]
        else:
            res = json.loads(p.stdout)
            if res["findings"]:
                red += len(res["findings"])
                claims = []
                for f in res["findings"]:
                    q = trich(root, f["path"], f["line"])
                    chung = {"unit": unit, "claim": f"{title}: {f['path']}:{f['line']} {f['msg']}",
                             "lens": "machine", "reproduce": repro, "by": by, "snapshot": snap}
                    if q:
                        claims.append({**chung, "kind": "DOC", "verdict": "BAC",
                                       "loc": f"{f['path']}:{f['line']}", "quote": q})
                    else:
                        claims.append({**chung, "kind": "SUY", "verdict": "CHUA_RO",
                                       "chuaro_reason": f"không đọc được dòng {f['path']}:{f['line']} để trích"})
            else:
                claims = [{"unit": unit, "claim": f"{title}: sạch", "kind": "DO", "verdict": "GIU", "lens": "machine",
                           "reproduce": repro, "evidence": f"fitness/{name}.py exit 0", "by": by, "snapshot": snap}]
        if args.json:
            for c in claims:
                c["ts"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
                print(json.dumps(c, ensure_ascii=False))
        else:
            n = sum(1 for c in claims if c["verdict"] == "BAC")
            print(f"{unit:16s} {'BÁC ' + str(n) if n else 'sạch'}")
    if not args.json:
        print("-" * 30)
        print("fitness: " + (f"{red} vi phạm, ĐỎ" if red else "sạch"))
    return 1 if red else 0


if __name__ == "__main__":
    sys.exit(main())
