#!/usr/bin/env python3
"""Màn Open a Host, nút Open ~/.ssh/config (P:657): cầu mở tệp bằng open -t của Mac; chưa có tệp thì tạo rỗng quyền 600; không có open thì trả đường dẫn.
Lệnh open giả trong thư mục tạm, không cần Mac. Mỗi kiểm in một dòng; thoát khác 0 nếu có kiểm hỏng."""
import os
import stat
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from man.ssh.cau import machines  # noqa: E402

broken = []


def check(name: str, correct: bool, more: str = "") -> None:
    print(("ok   " if correct else "HONG ") + f"FR-62 {name}" + (f"  ({more})" if more and not correct else ""))
    if not correct:
        broken.append(name)


with tempfile.TemporaryDirectory() as tm:
    t = Path(tm)
    opener = t / "open"
    opener.write_text('#!/bin/sh\nprintf "%s\\n" "$@" > "$0.ra"\n')
    opener.chmod(0o755)
    cfg = t / "ssh" / "config"
    os.environ["CAU_SSH_CONFIG"] = str(cfg)
    r = machines.ssh_open_config(str(opener))
    check("mở bằng open -t đúng tệp", r.get("ok") is True and (t / "open.ra").read_text().split() == ["-t", str(cfg)], repr(r))
    check("chưa có tệp thì tạo rỗng, quyền 600, thư mục 700",
          cfg.is_file() and cfg.read_text() == "" and stat.S_IMODE(cfg.stat().st_mode) == 0o600 and stat.S_IMODE(cfg.parent.stat().st_mode) == 0o700)
    cfg.write_text("Host a\n")
    machines.ssh_open_config(str(opener))
    check("có tệp rồi thì giữ nguyên nội dung", cfg.read_text() == "Host a\n")
    r = machines.ssh_open_config(str(t / "khong-co"))
    check("không có open: báo kèm đường dẫn, không tạo gì", "loi" in r and r.get("duong") == str(cfg), repr(r))
    bad = t / "hong"
    bad.write_text("#!/bin/sh\nexit 1\n")
    bad.chmod(0o755)
    r = machines.ssh_open_config(str(bad))
    check("open báo lỗi: trả câu lỗi và đường dẫn", r.get("loi", "").startswith("Could not open ") and r.get("duong") == str(cfg), repr(r))
    os.environ["CAU_SSH_CONFIG"] = "~/.ssh/config"
    check("đường trong thư mục nhà hiện bằng ~", machines.ssh_open_config(str(t / "khong-co")).get("duong") == "~/.ssh/config")
sys.exit(1 if broken else 0)
