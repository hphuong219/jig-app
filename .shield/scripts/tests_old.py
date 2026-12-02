#!/usr/bin/env python3
"""tests_old.py — chạy test CŨ của dự án cho đơn vị `AC`, xuất khẳng định lăng kính `machine`.

`shield dig` đào đơn vị `AC` từ file test có sẵn: mỗi test cũ là một điều đã từng được ai đó cho là
đúng. Nhưng đào xong thì không có gì chạy chúng, nên `AC` đứng mãi ở `CHUA_CO` và gate không bao
giờ xanh nổi trên brownfield.

Test cũ là nguồn thô `ma` — CÙNG nguồn với bộ dò, nên nó KHÔNG làm tăng độc lập. Nó chỉ trả lời
một câu hẹp: điều test khẳng định có còn đúng trên cây mã hiện tại không. Đơn vị `AC` nào có fake
hay mock thì `dig` đã ghi "chỉ là nguồn thứ hai" ngay trong tiêu đề.

Nhiều `AC` dùng chung một lệnh (`go test ./db` phủ cả bốn file test trong gói): chạy MỘT lần rồi
chia kết quả cho mọi đơn vị dùng chung lệnh ấy — chạy lại n lần không thêm thông tin, chỉ thêm phút.

vd: `python3 tests_old.py --root . --json` → JSONL; exit 1 nếu có test đỏ.
"""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import tomllib
from datetime import datetime, timezone
from pathlib import Path

BY = "agent:machine@tests-old"

# Dấu hiệu «không chạy được», khác hẳn «chạy rồi và đỏ». Lẫn hai thứ này là biến lỗi môi trường
# thành lời buộc tội: 122 lệnh TS của dự án đều thoát khác 0 chỉ vì chưa `npm install`, mà mã
# thoát ấy đọc thành BÁC thì sổ ghi 122 test hỏng trên một cây mã không ai đụng tới.
KHONG_CHAY_DUOC = (
    "command not found", "cannot find module", "could not determine executable",
    "no such file or directory", "cannot find package", "build failed", "permission denied",
    "npm error", "enoent", "is not recognized",
    # `python3 -m pytest` khi chưa cài pytest in đúng dòng này rồi thoát 1 — chỉ nhìn mã thoát
    # thì y hệt một test đỏ. Vòng 7 ghi 2 «test cũ ĐỎ» chỉ vì thiếu gói.
    "no module named", "modulenotfounderror",
)


def chay_duoc(root: Path, lenh: str) -> str:
    """Lý do lệnh KHÔNG chạy được, "" nếu chạy được. Kiểm trước khi tốn thời gian chạy.

    vd: lệnh vitest ở gói chưa `npm install` → "thiếu node_modules ở srcroot/web-experiences/..."
    """
    if "vitest" in lenh or "jest" in lenh:
        duong = lenh.split()[-1] if lenh.split() else ""
        for kh in (root / duong).parents if duong else []:
            if (kh / "package.json").is_file():
                if not (kh / "node_modules").is_dir():
                    return f"thiếu node_modules ở {kh.relative_to(root)} — chưa `npm install`"
                return ""
            if kh == root:
                break
        return ""
    if "go test" in lenh and not shutil.which("go"):
        return "không có `go` trên PATH"
    if lenh.startswith("python3 -m pytest") and not shutil.which("python3"):
        return "không có `python3` trên PATH"
    return ""


def snapshot(root: Path) -> str:
    try:
        return subprocess.run(["git", "-C", str(root), "rev-parse", "--short", "HEAD"],
                              capture_output=True, text=True, check=True).stdout.strip() or "worktree:unknown"
    except Exception:
        return "worktree:unknown"


def don_vi_ac(root: Path, chi: str) -> list[dict]:
    f = root / ".shield" / "units.toml"
    if not f.is_file():
        return []
    doc = tomllib.loads(f.read_text(encoding="utf-8"))
    return [u for u in doc.get("unit", [])
            if u.get("type") == "AC" and u.get("receipt_cmd") and u["receipt_cmd"] != "TODO"
            and (not chi or u["id"].startswith(chi))]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=".")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--only", default="", help="chỉ đơn vị có id bắt đầu bằng chuỗi này")
    ap.add_argument("--round", type=int, default=0)
    ap.add_argument("--timeout", type=int, default=600)
    args = ap.parse_args()
    root = Path(args.root).resolve()
    if not root.is_dir():
        print(f"root không tồn tại: {root}", file=sys.stderr)
        return 3
    units = don_vi_ac(root, args.only)
    if not units:
        print("không có đơn vị AC nào có lệnh chạy trong .shield/units.toml", file=sys.stderr)
        return 3

    theo_lenh: dict[str, list[dict]] = {}
    for u in units:
        theo_lenh.setdefault(u["receipt_cmd"], []).append(u)

    snap, do, chua_ro = snapshot(root), 0, 0
    log_dir = root / ".shield" / "pack" / str(args.round) / "tests-old-log"
    for lenh, nhom in theo_lenh.items():
        vi_sao = chay_duoc(root, lenh)
        if vi_sao:
            ma, cuoi = None, vi_sao
        else:
            p = subprocess.run(lenh, shell=True, cwd=str(root), stdin=subprocess.DEVNULL,
                               capture_output=True, text=True, timeout=args.timeout)
            ra = p.stdout + p.stderr
            dong = [l for l in ra.splitlines() if l.strip()]
            ma, cuoi = p.returncode, (dong[-1][:200] if dong else f"exit {p.returncode}")
            if ma != 0 and any(k in ra.lower() for k in KHONG_CHAY_DUOC):
                vi_sao = cuoi
        if vi_sao:
            verdict, nhan = "CHUA_RO", "?   "
            chua_ro += len(nhom)
        elif ma == 0:
            verdict, nhan = "GIU", "xanh"
        else:
            verdict, nhan = "BAC", "ĐỎ  "
            do += len(nhom)
        loi_khai = {"GIU": "test cũ xanh", "BAC": "test cũ ĐỎ",
                    "CHUA_RO": "test cũ KHÔNG CHẠY ĐƯỢC (môi trường, không phải hành vi)"}[verdict]
        for u in nhom:
            c = {"unit": u["id"], "claim": f"{loi_khai}: {u.get('title', u['id'])[:120]}",
                 "kind": "DO", "lens": "machine",   # nhãn do mint suy từ mã thoát, không nộp
                 "reproduce": lenh, "evidence": f"exit {ma} · {cuoi}",
                 "by": BY, "snapshot": snap,
                 "ts": datetime.now(timezone.utc).isoformat(timespec="seconds")}
            if verdict == "CHUA_RO":
                log_dir.mkdir(parents=True, exist_ok=True)
                lp = log_dir / (u["id"].replace("/", "_") + ".log")
                lp.write_text(f"$ {lenh}\nexit {ma}\n{cuoi}\n", encoding="utf-8")
                c["chuaro_reason"] = str(lp.relative_to(root))
            if args.json:
                print(json.dumps(c, ensure_ascii=False))
        if not args.json:
            print(f"{nhan} [{len(nhom):3d} đơn vị] {lenh[:90]}")
    if not args.json:
        print("-" * 30)
        print(f"test cũ: {len(theo_lenh)} lệnh cho {len(units)} đơn vị AC · ĐỎ {do} · CHƯA RÕ {chua_ro}")
    return 1 if do else 0


if __name__ == "__main__":
    sys.exit(main())
