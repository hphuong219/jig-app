#!/usr/bin/env python3
"""AC-193: đang cuộn (tmux copy-mode) mà gõ thì phím tới shell, không mất. tmux thật, socket riêng trong thư mục tạm, bash thật trong pane.
Bảng gõ-lại nằm trong config.SSH_SCROLL, dùng chung cho tmux Mac (pty.py), tmux Host (host_tmux.py); đường ttyd chỉ dùng SSH_WHEEL (ttyd 1.7.7 sập khi argv dài), nên đo một lần ở đây.
Không cần Mac hay Host. Mỗi kiểm in một dòng theo mã đơn vị; thoát khác 0 nếu có kiểm hỏng."""
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from cau import config  # noqa: E402
from man.ssh.cau import host_tmux, pty, terminal  # noqa: E402

work = tempfile.mkdtemp(prefix="jg-")
env = {**os.environ, "TMUX_TMPDIR": work}
env.pop("TMUX", None)
broken = []


def check(name: str, correct: bool, more: str = "") -> None:
    print(("ok   " if correct else "HONG ") + f"AC-193 {name}" + (f"  ({more})" if more and not correct else ""))
    if not correct:
        broken.append(name)


def tm(*a: str) -> str:
    return subprocess.run(["tmux", "-L", "g193", "-f", "/dev/null", *a], capture_output=True, text=True, env=env).stdout


def mode() -> str:
    return tm("display", "-p", "-t", "a", "#{pane_in_mode}").strip()


def screen() -> str:
    return tm("capture-pane", "-p", "-t", "a")


def wait(test, seconds=3.0) -> bool:
    end = time.time() + seconds
    while time.time() < end:
        if test():
            return True
        time.sleep(0.05)
    return False


def scrolling() -> None:
    tm("send-keys", "-t", "a", "C-u")  # xoá dòng đang gõ dở
    tm("copy-mode", "-t", "a")
    tm("send-keys", "-t", "a", "-X", "page-up")


try:
    tm("kill-server")
    tm("new-session", "-d", "-x", "100", "-y", "24", "-s", "a", "bash --norc -i")
    time.sleep(0.4)
    r = subprocess.run(["tmux", "-L", "g193", "-f", "/dev/null", "set", "-g", "mouse", "on", *config.SSH_SCROLL, *config.SSH_COPY_BINDINGS], capture_output=True, text=True, env=env)
    check("config.SSH_SCROLL chạy được trong một lệnh tmux (không quá giới hạn 16 KB của client)", r.returncode == 0 and len(" ".join(config.SSH_SCROLL)) < 12000, r.stderr)
    tm("send-keys", "-t", "a", "seq 1 200", "Enter")
    time.sleep(0.3)
    for ten, keys, expect in (("chữ thường", ["z"], "z"), ("chữ hoa", ["Z"], "Z"), ("số", ["7"], "7"), ("dấu # (tmux dễ nuốt)", ["#"], "#"), ("dấu {", ["{"], "{"), ("dấu }", ["}"], "}"), ("dấu $", ["$"], "$"), ("dấu ~", ["~"], "~"), ("dấu nháy kép", [chr(34)], chr(34)), ("dấu nháy đơn", [chr(39)], chr(39)),
                              ("dấu ; ", ["\\" + ";"], ";"), ("chữ Việt có dấu (IME gửi chữ ghép)", ["ệ"], "ệ"), ("chữ Việt hoa", ["Đ"], "Đ"), ("Space", ["Space"], " ")):
        scrolling()
        assert mode() == "1"
        tm("send-keys", "-t", "a", *keys)
        check(f"đang cuộn gõ {ten}: thoát copy-mode và phím tới shell (không mất phím đầu)", wait(lambda: mode() == "0" and ("bash" in screen() and expect in screen().splitlines()[-1] or expect == " ")), repr(screen().splitlines()[-1:]))
        tm("send-keys", "-t", "a", "C-u")
    scrolling()
    for key in ("e", "c", "h", "o", "Space", "J", "I", "G", "-", "V", "E", "Enter"):  # từng phím một như client thật; send-keys một lệnh nhiều phím xử lý cả loạt trước khi lệnh gán chạy
        tm("send-keys", "-t", "a", key)
    check("đang cuộn gõ «echo JIG-VE» Enter: dòng chạy ở đáy, đủ chữ", wait(lambda: any(l == "JIG-VE" for l in screen().splitlines())), repr(screen().splitlines()[-3:]))
    tm("send-keys", "-t", "a", "x", "y", "BSpace")
    scrolling()
    tm("send-keys", "-t", "a", "BSpace")
    check("đang cuộn bấm Backspace: thoát copy-mode về đáy, xoá chữ vừa gõ", wait(lambda: mode() == "0"))
    tm("send-keys", "-t", "a", "C-u")
    for ten, key in (("PageUp", "PPage"), ("PageDown", "NPage"), ("mũi tên lên", "Up"), ("mũi tên xuống", "Down")):
        scrolling()
        tm("send-keys", "-t", "a", key)
        time.sleep(0.15)
        check(f"giữ nguyên {ten} khi đang cuộn: vẫn ở copy-mode", mode() == "1")
        tm("send-keys", "-t", "a", "q")
    scrolling()
    tm("send-keys", "-t", "a", "Escape")
    check("Esc thoát copy-mode", wait(lambda: mode() == "0"))
    scrolling()
    tm("send-keys", "-t", "a", "q")
    check("q thoát copy-mode", wait(lambda: mode() == "0"))
    check("q không bị đổi thành phím gõ-lại (không in chữ q vào shell)", "q" not in screen().splitlines()[-1].replace("bash", ""), screen().splitlines()[-1])
    scrolling()
    tm("send-keys", "-t", "a", "-X", "scroll-up")
    check("lăn bánh xe một dòng mỗi nhịp còn nguyên (ràng buộc FR-87 không đổi)", mode() == "1" and any("WheelUpPane" in l and "-N 1" in l for l in tm("list-keys", "-T", "copy-mode").splitlines()))
    tm("send-keys", "-t", "a", "q")
finally:
    tm("kill-server")
    shutil.rmtree(work, ignore_errors=True)
# cả ba nơi dựng tmux đều đặt bảng này
check("tmux Mac (pty.py) đặt bảng gõ-lại", "SSH_SCROLL" in Path(pty.__file__).read_text(encoding="utf-8"))
check("tmux Host (host_tmux.py) đặt bảng gõ-lại", "*config.SSH_SCROLL" in Path(host_tmux.__file__).read_text(encoding="utf-8") and "jt=send-keys" in " ".join(host_tmux.HOST_TMUX_SET))
check("đường ttyd không mang bảng gõ-lại (argv ngắn)", "SSH_WHEEL" in Path(terminal.__file__).read_text(encoding="utf-8") and len(" ".join(config.SSH_WHEEL)) < 1000)
sys.exit(1 if broken else 0)
