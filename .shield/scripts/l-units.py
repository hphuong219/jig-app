#!/usr/bin/env python3
"""l-units.py — chạy receipt_cmd của mọi đơn vị `L` (cơ chế của chính Shield), xuất khẳng định DO.

    python3 .shield/scripts/l-units.py --root . --round 7 --json > /tmp/l.jsonl
    python3 .shield/core/shield.py claim add --round 7 --lens machine --file /tmp/l.jsonl

Không nộp `verdict`: nhãn do `receipt mint` suy khi nó chạy lại lệnh. Đây là chỗ thì M của Shield
đứng cùng hàng với sản phẩm — lăng kính, hook, script có biên lai như một AD, và luật ngủ §6 chạy
trên con số thật thay vì trên trí nhớ.
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import tomllib
from datetime import datetime, timezone
from pathlib import Path


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=".")
    ap.add_argument("--round", type=int, required=True)
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--timeout", type=int, default=120)
    a = ap.parse_args(argv)
    root = Path(a.root).resolve()
    units = []
    for f in ("units.toml", "units.candidate.toml"):
        p = root / ".shield" / f
        if p.is_file():
            units += [u for u in tomllib.load(p.open("rb")).get("unit", []) if str(u.get("id", "")).startswith("L-")]
    if not units:
        print("không có đơn vị L nào — chạy `shield dig --shield` rồi promote", file=sys.stderr)
        return 3
    snap = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=root, capture_output=True, text=True).stdout.strip() or "worktree"
    env = dict(os.environ, SHIELD_ROUND=str(a.round), SHIELD_ROOT=str(root))
    dem = {0: 0, 1: 0, 3: 0}
    for u in units:
        cmd = str(u.get("receipt_cmd", "")).strip()
        if not cmd:
            continue
        try:
            p = subprocess.run(cmd, shell=True, cwd=root, env=env, capture_output=True, text=True,
                               timeout=a.timeout, stdin=subprocess.DEVNULL)
            ma, cuoi = p.returncode, (p.stdout.strip().splitlines() or [""])[-1][:200]
        except subprocess.TimeoutExpired:
            ma, cuoi = 3, "timeout"
        dem[ma if ma in (0, 1) else 3] += 1
        c = {"unit": u["id"], "kind": "DO", "lens": "machine",
             "claim": f"cơ chế Shield · {u.get('title', u['id'])[:120]}",
             "reproduce": cmd, "evidence": f"exit {ma} · {cuoi}",
             "by": f"agent:l-units@r{a.round}", "snapshot": snap,
             "falsifier_tried": u.get("falsifier", "chưa có phản chứng"),
             "ts": datetime.now(timezone.utc).isoformat(timespec="seconds")}
        if a.json:
            print(json.dumps(c, ensure_ascii=False))
    if not a.json:
        print(f"L: {len(units)} đơn vị — giữ {dem[0]} · bác {dem[1]} · chưa rõ {dem[3]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
