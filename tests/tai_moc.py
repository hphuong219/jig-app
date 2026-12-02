#!/usr/bin/env python3
"""tai_moc.py: chạy một phép đo trên đúng một commit đã ghim, không trên cây đang làm.

    python3 tests/tai_moc.py <mã> <commit> <lệnh…>     vd: python3 tests/tai_moc.py AC-129 63b1244 python3 tests/tach_fe.py

Dành cho biên lai chứng minh một việc ĐÃ XẢY RA, ví dụ "lần tách mã không đổi hành vi" (AC-128, AC-129).
Phép so với bản gốc chỉ đúng nghĩa ở commit tách; các thay đổi hành vi về sau (route mới, JS mới) có test riêng.
Dựng worktree tách rời ở thư mục tạm, chạy lệnh trong cfm-devops-console/ của commit đó, rồi gỡ worktree.
Xanh khi lệnh thoát 0, đầu ra có dòng chấm đúng mã và không có dòng HONG. Chỉ nhận mã trong DUNG_CHO.
"""
from __future__ import annotations

import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

GOC = Path(__file__).resolve().parent.parent  # cfm-devops-console/
DUNG_CHO = {"AC-128": "63b1244", "AC-129": "63b1244"}  # mã → mốc đã ghim: lần tách gói cầu và frontend cùng xanh


def main() -> int:
    if len(sys.argv) < 4:
        print(__doc__)
        return 2
    ma, moc, lenh = sys.argv[1], sys.argv[2], sys.argv[3:]
    if DUNG_CHO.get(ma) != moc:
        print(f"HONG {ma} không ghim ở mốc {moc} (DUNG_CHO: {DUNG_CHO})")
        return 1
    tam = Path(tempfile.mkdtemp(prefix="jig-moc-"))
    wt = tam / "wt"
    try:
        r = subprocess.run(["git", "-C", str(GOC), "worktree", "add", "--detach", "-q", str(wt), moc], capture_output=True, text=True, timeout=120)
        if r.returncode:
            print(f"HONG không dựng được worktree ở {moc}: {r.stderr.strip()}")
            return 1
        print(f"chạy trên mốc {moc}: {' '.join(lenh)}", flush=True)
        r = subprocess.run(lenh, cwd=wt / "cfm-devops-console", capture_output=True, text=True, timeout=600)
        print(r.stdout, end="")
        print(r.stderr, end="", file=sys.stderr)
        dong = r.stdout.splitlines()
        cham = [d for d in dong if ma in d and ("ok" in d.lower())]
        hong = [d for d in dong if "HONG" in d]
        if r.returncode or not cham or hong:
            print(f"HONG {ma} trên mốc {moc}: thoát {r.returncode}, {len(cham)} dòng chấm, {len(hong)} dòng HONG")
            return 1
        print(f"ok   {ma} trên mốc {moc}: {len(cham)} dòng chấm, 0 HONG")
        return 0
    finally:
        subprocess.run(["git", "-C", str(GOC), "worktree", "remove", "--force", str(wt)], capture_output=True, timeout=120)
        shutil.rmtree(tam, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
