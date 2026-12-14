#!/usr/bin/env python3
"""tools/bien_lai.py — D-20: biên lai của một đơn vị không được «xanh mà không thử gì».

    python3 tools/bien_lai.py <MÃ> <tệp test>…

- Tệp `.cjs`, `.mjs`: chạy `node --test` chỉ các test có tên chứa đúng mã (`AC-279` không khớp `AC-2790`). Đỏ khi không có test nào
  khớp, khi mọi test khớp đều bị skip (test 1.22 đã gỡ ở bước Ghép, tests/go_122.cjs), hay khi có test hỏng.
- Tệp `.py`: chạy cả tệp; đỏ khi thoát khác 0, hay khi tệp không chấm mã này ở đâu cả (check/kiem với mã, hay mã trong tên phép thử).
- Tệp `.sh` (e2e chạy trên Mac): chạy `/bin/bash <tệp>` với `CA=<số của mã>` (tệp chọn ca theo biến này, vd tests/e2e_capnhat_mang.sh);
  đỏ khi thoát khác 0, khi tệp không nhắc mã, hay khi không có dòng `ok` nào mang mã.
- Mọi tệp phải xanh. In một dòng cho mỗi tệp: số test khớp đã chạy, số bị skip.

Không gọi mạng; mỗi tệp tối đa 600 giây.
"""
import os
import re
import subprocess
import sys
from pathlib import Path

G = Path(__file__).resolve().parent.parent
TAP_OK = re.compile(r"^\s*(ok|not ok) \d+ - (.*)$")


def node(uid: str, f: str) -> tuple[bool, str]:
    pat = re.escape(uid) + r"(?![0-9])"
    r = subprocess.run(["node", "--test", "--test-reporter=tap", f"--test-name-pattern={pat}", f], cwd=str(G), capture_output=True, text=True, timeout=600)
    ran = skip = bad = 0
    for line in r.stdout.splitlines():
        m = TAP_OK.match(line)
        if not m or not re.search(pat, m.group(2)):
            continue
        if m.group(1) == "not ok":
            bad += 1
        elif re.search(r"#\s*SKIP\b", m.group(2), re.I):
            skip += 1
        else:
            ran += 1
    ok = r.returncode == 0 and ran > 0 and bad == 0
    why = "" if ok else (" — hỏng" if bad or r.returncode else " — không có test nào khớp mà chạy thật" if not skip else " — mọi test khớp đều skip")
    return ok, f"{f}: {ran} test chạy, {skip} skip, {bad} hỏng{why}"


def python(uid: str, f: str) -> tuple[bool, str]:
    src = (G / f).read_text(encoding="utf-8", errors="replace")
    if not re.search(re.escape(uid) + r"(?![0-9])", src):
        return False, f"{f}: tệp không chấm {uid}"
    r = subprocess.run([sys.executable, f], cwd=str(G), capture_output=True, text=True, timeout=600)
    n = len(re.findall(r"^ok\s+.*" + re.escape(uid) + r"(?![0-9])", r.stdout, re.M))
    last = (r.stdout.strip().splitlines() or [""])[-1][:120]
    return r.returncode == 0, f"{f}: thoát {r.returncode}, {n} dòng ok mang mã ({last})"


def bash(uid: str, f: str) -> tuple[bool, str]:
    src = (G / f).read_text(encoding="utf-8", errors="replace")
    if not re.search(re.escape(uid) + r"(?![0-9])", src):
        return False, f"{f}: tệp không chấm {uid}"
    env = {**os.environ, "CA": uid.split("-")[-1]}
    r = subprocess.run(["/bin/bash", f], cwd=str(G), capture_output=True, text=True, timeout=600, env=env)
    n = len(re.findall(r"^ok\s+" + re.escape(uid) + r"(?![0-9])", r.stdout, re.M))
    last = (r.stdout.strip().splitlines() or [""])[-1][:120]
    return r.returncode == 0 and n > 0, f"{f}: thoát {r.returncode}, {n} dòng ok mang mã ({last})"


def main() -> int:
    if len(sys.argv) < 3:
        print(__doc__)
        return 2
    uid, files = sys.argv[1], sys.argv[2:]
    all_ok = True
    for f in files:
        if not (G / f).is_file():
            print(f"HONG {uid} {f}: không có tệp")
            all_ok = False
            continue
        try:
            ok, msg = (node if f.endswith((".cjs", ".mjs")) else bash if f.endswith(".sh") else python)(uid, f)
        except subprocess.TimeoutExpired:
            ok, msg = False, f"{f}: quá 600 giây"
        print(("ok   " if ok else "HONG ") + uid + " " + msg, flush=True)
        all_ok &= ok
    return 0 if all_ok else 1


if __name__ == "__main__":
    sys.exit(main())
