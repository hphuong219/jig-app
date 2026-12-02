#!/usr/bin/env python3
"""run.py — chạy mọi bộ dò catalog trên một repo, xuất khẳng định cho lăng kính `machine`.

Mỗi mục catalog thành một đơn vị `P-<id>`. Phát hiện → khẳng định kind DOC verdict BAC có loc và
quote (mint kiểm được file/dòng/đoạn). Sạch → khẳng định kind DO verdict GIU với reproduce là
chính detect.py (mint chạy lại, exit 0 = giữ). Schema theo shield/SPEC.md §4.

vd: `python3 run.py --root _shield-trial/cfm-clean --json` → mỗi dòng một khẳng định JSON; exit 1 nếu
    có BAC ở mục mode=block, 0 nếu chỉ warn hoặc sạch.
    `python3 run.py --emit-units` → đoạn TOML khai các đơn vị P-* để dán vào units.toml.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import tomllib
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent


def snapshot(root: Path) -> str:
    try:
        out = subprocess.run(["git", "-C", str(root), "rev-parse", "--short", "HEAD"],
                             capture_output=True, text=True, check=True).stdout.strip()
        return out or "worktree:unknown"
    except Exception:
        return "worktree:unknown"


def detect(pid: str, root: Path) -> dict:
    p = subprocess.run([sys.executable, str(HERE / f"P-{pid}" / "detect.py"), str(root), "--json"],
                       capture_output=True, text=True)
    if p.returncode == 3:
        return {"error": p.stderr.strip(), "findings": []}
    try:
        return json.loads(p.stdout)
    except json.JSONDecodeError:
        return {"error": "output không phải JSON", "findings": []}


def claims_for(pat: dict, res: dict, snap: str) -> list[dict]:
    """Biến kết quả detect thành khẳng định theo SPEC §4.

    vd: 1 phát hiện ở a.go:9 → [{"unit":"P-IB-1","kind":"DOC","verdict":"BAC","loc":"a.go:9",...}]
        0 phát hiện → [{"unit":"P-IB-1","kind":"DO","verdict":"GIU","reproduce":"python3 .shield/catalog/P-IB-1/detect.py ."}]
    """
    pid = pat["id"]
    unit = f"P-{pid}"
    by = "agent:machine@catalog"
    repro = f"python3 .shield/catalog/P-{pid}/detect.py ."
    if res.get("error"):
        return [{"unit": unit, "claim": f"bộ dò lỗi: {res['error']}", "kind": "SUY", "verdict": "CHUA_RO",
                 "lens": "machine", "by": by, "snapshot": snap, "chuaro_reason": "detect.py exit 3"}]
    if not res["findings"]:
        return [{"unit": unit, "claim": f"{pat['title']}: sạch trên toàn repo", "kind": "DO", "verdict": "GIU",
                 "lens": "machine", "reproduce": repro, "evidence": f"catalog/P-{pid}/detect.py exit 0",
                 "by": by, "snapshot": snap}]
    out = []
    for f in res["findings"]:
        out.append({"unit": unit, "claim": f"{pat['title']}: {f['path']}:{f['line']}", "kind": "DOC",
                    "verdict": "BAC", "lens": "machine", "reproduce": repro,
                    "loc": f"{f['path']}:{f['line']}", "quote": f["snippet"].strip(),
                    "by": by, "snapshot": snap, "severity": pat["severity"], "mode": pat["mode"]})
    return out


def emit_units(patterns: list[dict]) -> str:
    lines = []
    for pat in patterns:
        lines += [
            "[[unit]]", f'id = "P-{pat["id"]}"', 'type = "P"', "round_born = 1",
            f'title = "{pat["title"]}"', 'scope = ["**/*.go"]',
            f'receipt_cmd = "python3 .shield/catalog/P-{pat["id"]}/detect.py ."', 'needs = ["machine"]',
            f'touches = []', "",
        ]
    return "\n".join(lines)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=".")
    ap.add_argument("--json", action="store_true", help="in khẳng định JSONL")
    ap.add_argument("--mode", choices=["block", "warn", "all"], default="all")
    ap.add_argument("--emit-units", action="store_true")
    args = ap.parse_args()
    patterns = tomllib.loads((HERE / "catalog.toml").read_text(encoding="utf-8"))["pattern"]
    if args.emit_units:
        print(emit_units(patterns))
        return 0
    root = Path(args.root)
    if not root.is_dir():
        print(f"root không tồn tại: {root}", file=sys.stderr)
        return 3
    snap = snapshot(root)
    red_block = 0
    summary = []
    for pat in patterns:
        if args.mode != "all" and pat["mode"] != args.mode:
            continue
        res = detect(pat["id"], root)
        cl = claims_for(pat, res, snap)
        n_bac = sum(1 for c in cl if c["verdict"] == "BAC")
        if n_bac and pat["mode"] == "block":
            red_block += n_bac
        summary.append((pat["id"], pat["mode"], n_bac, res.get("error")))
        if args.json:
            for c in cl:
                c["ts"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
                print(json.dumps(c, ensure_ascii=False))
    if not args.json:
        print(f"{'mục':9s} {'mode':6s} {'BÁC':>5s}")
        for pid, mode, n, err in summary:
            print(f"{pid:9s} {mode:6s} {n:>5d}" + (f"  lỗi: {err}" if err else ""))
        print("-" * 30)
        print("catalog: " + (f"{red_block} phát hiện ở mục chặn, ĐỎ" if red_block else "không phát hiện ở mục chặn"))
    return 1 if red_block else 0


if __name__ == "__main__":
    sys.exit(main())
