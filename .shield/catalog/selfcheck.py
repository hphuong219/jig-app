#!/usr/bin/env python3
"""selfcheck.py — bộ dò tự kiểm trên mẫu của chính nó trước khi được tin.

Với mỗi `P-<id>/`: chạy `detect.py samples/positive` phải đỏ (exit 1, ≥1 phát hiện),
chạy `detect.py samples/negative` phải xanh (exit 0). Mục thiếu mẫu dương là lỗi.

vd: `python3 selfcheck.py` → bảng 6 dòng, exit 0 khi mọi mục đúng; exit 1 khi có mục sai.
"""
from __future__ import annotations

import json
import subprocess
import sys
import tomllib
from pathlib import Path

HERE = Path(__file__).resolve().parent


def load_catalog() -> list[dict]:
    return tomllib.loads((HERE / "catalog.toml").read_text(encoding="utf-8"))["pattern"]


def run_detect(pid: str, root: Path) -> tuple[int, int]:
    """Chạy detect của mục pid trên root. Trả (exit code, số phát hiện).

    vd: run_detect("IB-1", HERE/"P-IB-1/samples/positive") → (1, 1)
    """
    p = subprocess.run([sys.executable, str(HERE / f"P-{pid}" / "detect.py"), str(root), "--json"],
                       capture_output=True, text=True)
    n = 0
    if p.stdout.strip():
        try:
            n = len(json.loads(p.stdout)["findings"])
        except (json.JSONDecodeError, KeyError):
            n = -1
    return p.returncode, n


def main() -> int:
    bad = 0
    print(f"{'mục':9s} {'mode':6s} {'dương':>7s} {'âm':>5s}  kết luận")
    for pat in load_catalog():
        pid = pat["id"]
        d = HERE / f"P-{pid}"
        pos, neg = d / "samples" / "positive", d / "samples" / "negative"
        if not (d / "detect.py").exists() or not pos.is_dir():
            print(f"{pid:9s} {pat['mode']:6s} {'thiếu':>7s} {'':>5s}  ✗ thiếu detect.py hoặc mẫu dương")
            bad += 1
            continue
        rc_p, n_p = run_detect(pid, pos)
        rc_n, n_n = run_detect(pid, neg) if neg.is_dir() else (0, 0)
        ok = rc_p == 1 and n_p >= 1 and rc_n == 0 and n_n == 0
        verdict = "✓" if ok else "✗ " + ("mẫu dương không đỏ" if not (rc_p == 1 and n_p >= 1) else "mẫu âm bị đỏ")
        print(f"{pid:9s} {pat['mode']:6s} {n_p:>7d} {n_n:>5d}  {verdict}")
        bad += 0 if ok else 1
    print("-" * 48)
    print("selfcheck: " + ("mọi bộ dò còn cắn đúng mẫu" if not bad else f"{bad} bộ dò sai, KHÔNG được tin"))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
