#!/usr/bin/env python3
"""chuyen_thu_muc_loi.py — FR-140, AC-211: cài lỗi cố ý vào bản chép của mã, chạy tests/chuyen_thu_muc.py trên bản đó (JIG_GOC),
lỗi nào test không bắt được thì HONG. Mỗi lỗi một bản chép riêng trong thư mục tạm; mã gốc không bị sửa.

    python3 tests/chuyen_thu_muc_loi.py        (make loi-chuyen)
"""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
# (mã, tệp, đoạn đúng, đoạn lỗi): đoạn đúng phải có đúng một lần, không thì chính bộ cài lỗi hỏng
MUTANTS = [
    ("L1 bỏ kiểm sha256", "jig_move.py", "        if sha_of(dst) != digest:", "        if False:"),
    ("L2 chép cả .skills, .venv", "jig_move.py", 'SKIP = (".skills", ".venv")', "SKIP = ()"),
    ("L3 tệp 644 thay vì 600", "jig_move.py", "        os.fchmod(fd, 0o600)\n        with open(src", "        os.fchmod(fd, 0o644)\n        with open(src"),
    ("L4 không khoá", "jig_move.py", "                fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)", "                pass"),
    ("L5 hỏng mà không xoá thư mục tạm", "jig_move.py", "            shutil.rmtree(tmp, ignore_errors=True)\n            _write_fail(new, _reason(e), False)", "            _write_fail(new, _reason(e), False)"),
    ("L6 hỏng thì dùng NEW (mất dữ liệu phiên)", "jig_move.py", '            return _done(old, "failed", _reason(e))', '            return _done(new, "failed", _reason(e))'),
    ("L7 bỏ luật NEW đang dùng (trộn, chạm Documents)", "jig_move.py", '    if [n for n in names if n != ".DS_Store"] and not side(new, "loi.json").exists():', "    if False:"),
    ("L8 SKILLS theo ROOT/.skills như trước 1.21", "jig_cfg.py", '    if SELF_SET and (root / ".skills").is_dir():', '    if (root / ".skills").is_dir():'),
    ("L9 không giữ giờ sửa", "jig_move.py", "        os.utime(dst, ns=(st.st_atime_ns, st.st_mtime_ns))", "        pass"),
    ("L10 bỏ kiểm chỗ trống trước khi chép", "jig_move.py", "    if need + SPARE > free:", "    if False:"),
    ("L11 macOS chặn Documents coi như không có dữ liệu", "jig_move.py", '        raise MoveError("macOS did not let Jig read that folder", denied=True) from None', "        return False"),
    ("L12 Fetch không chờ venv dựng lại", "cai_dat.py", "    if settings_lock.acquire(timeout=max(1.0, limit)):", "    if False:"),
    ("L13 không dựng lại venv", "cai_dat.py", "    return _start_install(venv_commands())\n", "    return False\n"),
    ("L14 không dọn thư mục tạm còn sót", "jig_move.py", "        _clean_tmp(new)\n", ""),
    ("L15 .skills, .venv tính là dữ liệu", "jig_move.py", 'NOT_DATA = SKIP + (".DS_Store",)', 'NOT_DATA = (".DS_Store",)'),
    ("L16 NEW có tệp thì xoá thay vì dời sang bên", "jig_move.py", '    os.rename(new, new.parent / f"{new.name}-truoc-chuyen-{time.strftime(\'%Y%m%d-%H%M%S\')}")', "    shutil.rmtree(new)"),
    ("L17 không truyền JIG_SKILLS cho tiến trình con", "jig_cfg.py", '    os.environ["JIG_SKILLS"] = str(SKILLS)', "    pass"),
    ("L18 Setup không vẽ dòng đã chuyển", "man/setup/trang/setup.js", "notes() + sec('You'", "sec('You'"),
]
SKIP_DIRS = shutil.ignore_patterns(".git", "node_modules", "docs", ".shield", ".sas-jig", "build", "__pycache__", "spike", "*.png")

missed, base = 0, Path(tempfile.mkdtemp(prefix="jig-chuyen-loi-"))
try:
    for code, name, good, bad in MUTANTS:
        tree = base / code.split()[0]
        shutil.copytree(G, tree, ignore=SKIP_DIRS, symlinks=True)
        f = tree / name
        text = f.read_text(encoding="utf-8")
        if text.count(good) != 1:
            print(f"HONG {code}: đoạn đúng có {text.count(good)} lần trong {name}, bộ cài lỗi cần sửa")
            missed += 1
            continue
        f.write_text(text.replace(good, bad), encoding="utf-8")
        env = {k: v for k, v in os.environ.items() if k not in ("DEVOPS_TOOL_HOME", "JIG_SKILLS")}
        try:
            r = subprocess.run([sys.executable, str(G / "tests/chuyen_thu_muc.py")], env={**env, "JIG_GOC": str(tree)}, capture_output=True, text=True, timeout=600)
            out, rc = r.stdout + r.stderr, r.returncode
        except subprocess.TimeoutExpired:
            out, rc = "quá giờ", -1
        first = next((d for d in out.splitlines() if d.startswith("HONG ")), out.strip().splitlines()[-1] if out.strip() else "")
        print(("ok   " if rc else "HONG ") + f"{code}: " + (f"test bắt được — {first[:160]}" if rc else "test KHÔNG bắt được"), flush=True)
        missed += 0 if rc else 1
        shutil.rmtree(tree, ignore_errors=True)
finally:
    shutil.rmtree(base, ignore_errors=True)
print(f"{len(MUTANTS) - missed}/{len(MUTANTS)} lỗi cố ý bị bắt")
sys.exit(1 if missed else 0)
