"""Lệnh của terminal và ttyd; lệnh dài đi qua tệp (TTYD_COMMAND_MAX)."""

from __future__ import annotations

import hashlib
import os
import shlex
import socket
import subprocess
import sys
import threading
import time
from pathlib import Path

import do_may

from cau import config, tools
from man.ssh.cau import files, host_tmux, mac_tmux, machines, remote_run


TTYD = do_may.path_of("ttyd")  # launchd không có /opt/homebrew trong PATH: bộ dò của FR-83
tools.register("ttyd", sys.modules[__name__], "TTYD")  # FR-83: Setup dò lại ttyd thì đổi đường ở đây
SSH_IDLE_TICK = 24  # số nhịp 5 giây không có phản hồi trước khi ssh tự thoát
SSH_CONNECT_TIMEOUT = 15  # giây chờ bắt tay khi mở lại: mặc định của macOS là 75 giây, tự nối lại thì mỗi lần thử phải ngắn
SSH_MASTER_KEEP = 60  # master tách khỏi tab đầu: đóng tab nào cũng không kéo các tab khác chết theo
TTYD_COMMAND_MAX = 2000  # ttyd 1.7.7 sập (SIGTRAP) khi lệnh dài cỡ 6000 byte, 4000 byte còn sống: giữ lệnh của tab dưới mức này
# Đường pty (ADR-1): lệnh đi thẳng từ cầu vào argv của tmux, trần là một thông điệp client → server của tmux. Spike: 16 300 byte được, 16 384 bị
# "command too long". Chừa chỗ cho phần còn lại của argv (new-window, respawn-pane, tên phiên): quá mức này thì lệnh Host vẫn qua tệp như ttyd.
PTY_COMMAND_MAX = 15000


def host_command_text(host: str, directory: str = "", claude: bool | str = False, login: bool = False) -> str:
    """Lệnh chạy trên Host khi giữ chạy bằng tmux (AC-114): Host nhận số pane của Mac làm $1. login (AC-672): lệnh có pha đăng nhập GitLab, chỉ khi người dùng bấm nút."""
    return "exec /bin/sh -c " + shlex.quote(host_tmux.script_host_tmux(host, directory, claude, login=login)) + " jig"


def host_command_file(host: str, directory: str = "", claude: bool | str = False, login: bool = False) -> Path:
    """Lệnh cho Host ghi ra tệp trên Mac, tên theo nội dung nên ghi lại bao nhiêu lần cũng vậy. Ghi ngay lúc dựng lệnh: Reconnect và tab mới luôn có tệp."""
    text = host_command_text(host, directory, claude, login)
    f = config.SSH_CONTROL_DIR / ("lenh-" + hashlib.sha256(text.encode()).hexdigest()[:16])
    try:
        if not f.is_file() or f.read_text(encoding="utf-8") != text:
            config.SSH_CONTROL_DIR.mkdir(mode=0o700, parents=True, exist_ok=True)
            tmp = f.with_name(f"{f.name}.{os.getpid()}.{threading.get_ident()}.tmp")  # nhiều luồng cùng dựng lệnh không ghi đè tệp tạm của nhau
            fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            with os.fdopen(fd, "w", encoding="utf-8") as w:
                w.write(text)
            tmp.replace(f)
    except OSError:
        pass  # lệnh của tab tự rơi về login shell thường khi không đọc được tệp
    return f


def terminal_command(host: str, directory: str = "", claude: bool | str = False, via_file: bool = False, login: bool = False) -> str:
    # Bọc ssh: lỗi kết nối thì tmux đóng ngay, người dùng không kịp đọc lý do. Mã 255 là lỗi của chính ssh.
    # ServerAlive: mạng im lặng thì ssh chờ khoảng 2 phút rồi mới thoát. Shell trên Host chỉ sống khi ssh còn, cắt sớm thì mất cả những lần rớt mạng ngắn mà TCP tự nối lại được.
    # Chỉ đúng khi IP của Mac giữ nguyên. Wi-Fi chuyển AP sang mạng con khác là IP đổi, kết nối chết hẳn: nhip_mang tắt master đó và tự nối lại.
    head = shlex.quote(str(mac_tmux.broken_mark(host))) + '"$TMUX_PANE"'
    hook = shlex.quote(str(mac_tmux.open_hook(host))) + '"$TMUX_PANE"'
    # Có thư mục thì shell vẫn là login shell của Host. $SHELL trần vì Host có thể dùng fish. Thư mục đã mất thì vẫn mở terminal, không để tab đóng ngay.
    target = shlex.quote(host)
    inline = host_tmux.HOST_KEEP and config.TERM_MODE == "pty" and not via_file
    if inline:  # đường pty: lệnh Host ngay trong argv, không qua tệp (FR-73). Quá trần của tmux thì dựng lại qua tệp ở cuối hàm
        target = "-t " + target + " " + shlex.quote(host_command_text(host, directory, claude, login)) + ' "${TMUX_PANE#%}"'
    elif host_tmux.HOST_KEEP:  # lệnh cho Host nằm trong tệp: ttyd 1.7.7 sập khi lệnh dài cỡ 6 KB, và lệnh quá trần của tmux. Số pane do shell ở Mac điền, Host nhận làm $1
        f = shlex.quote(str(host_command_file(host, directory, claude, login)))
        target = "-t " + target + f' "$(cat {f} 2>/dev/null || printf %s ' + shlex.quote("exec $SHELL -l #") + ')" "${TMUX_PANE#%}"'
    elif directory:
        target = "-t " + target + " " + shlex.quote(f"cd {shlex.quote(directory)} || echo 'Jig could not open this folder.'; exec $SHELL -l")
    # Đặt lại tiêu đề pane để lần báo sau của Host (cùng chữ) vẫn kích móc. Giữ @jig_host cũ: đang đứt hay đang tự nối lại vẫn biết Host có tmux.
    # AC-645 (C-G2): mở pha đăng nhập GitLab của pane (@jig_gl_pha=1) và xoá mốc gl cũ: móc HOST_MARK_HOOK chỉ nhận mốc jig:gl-… từ lúc này tới mốc host.
    # AC-643: xoá cả mốc hạn token cũ (@jig_gh): Reconnect thì không còn chỉ báo của lần nối trước.
    clear = (f"{shlex.quote(config.TMUX)} select-pane -t \"$TMUX_PANE\" -T jig 2>/dev/null; "
             f"{shlex.quote(config.TMUX)} set -p -t \"$TMUX_PANE\" @jig_gl_pha 1 ';' set -pu -t \"$TMUX_PANE\" @jig_gl ';' set -pu -t \"$TMUX_PANE\" @jig_gh 2>/dev/null; ") if host_tmux.HOST_KEEP else ""
    command = (f'rm -f {head}; : > {hook}; {clear}{shlex.quote(config.SSH_BIN)} -o ControlMaster=auto -o {shlex.quote(config.SSH_CTL)} -o ControlPersist={SSH_MASTER_KEEP} '
            f'-o ServerAliveInterval=5 -o ServerAliveCountMax={SSH_IDLE_TICK} -o ConnectTimeout={SSH_CONNECT_TIMEOUT} {target}; '
            f'if [ $? = 255 ]; then : > {head}; echo; echo "Lost connection to {host}. Jig reconnects when the network is back, or click Reconnect. Press Enter to close this terminal."; read x; fi')
    return terminal_command(host, directory, claude, via_file=True, login=login) if inline and len(command.encode()) > PTY_COMMAND_MAX else command


def scrub_server_env() -> None:
    """AC-747: pane mới lấy env toàn cục của server tmux, chụp lúc server khởi động. Server dựng từ bản cũ (hay trước khi lọc) còn biến của app:
    gỡ bằng set-environment -gu, chỉ khi giá trị là của Jig (remote_run.app_value). Pane đang sống giữ env cũ. Server chưa chạy thì thôi."""
    names = remote_run.app_env_names()
    try:
        r = subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "show-environment", "-g"], capture_output=True, text=True, timeout=5)
        if r.returncode:
            return
        gone = [k for k, eq, v in (line.partition("=") for line in r.stdout.splitlines()) if eq and k in names and remote_run.app_value(k, v)]
        if gone:
            subprocess.run([config.TMUX, "-L", config.SSH_SOCK, *sum(([";", "set-environment", "-gu", k] for k in gone), [])[1:]], capture_output=True, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        pass


def start_ttyd(port: int, code: str, host: str, expire: int, limit: int, directory: str = ""):
    config.SSH_CONTROL_DIR.mkdir(parents=True, exist_ok=True, mode=0o700)
    mac_tmux.timer_file(host).write_text(mac_tmux.script_timer(host, code), encoding="utf-8")
    command = terminal_command(host, directory if directory.startswith("/") and files.valid_path(directory) else "")
    scrub_server_env()  # server đã chạy từ bản cũ: new-session -A nối vào server đó, env toàn cục không theo ttyd
    p = subprocess.Popen([TTYD, "-i", "127.0.0.1", "-p", str(port), "-b", "/" + code, "-O", "-W", "-t", "scrollback=0", "-t", "fontSize=13", "-t", "fontFamily=Menlo,monospace",  # scrollback trước fontSize: đổi font mới fit lại, và tmux giữ lịch sử nên xterm không cần chừa chỗ thanh cuộn
                          "-t", "disableLeaveAlert=true", "-t", "macOptionClickForcesSelection=true", "-t", "altClickMovesCursor=false", "-t", "disableResizeOverlay=true", "-t", "minimumContrastRatio=4.5",
                          config.TMUX, "-u", "-L", config.SSH_SOCK, "new-session", "-A", "-s", machines.session_name(host), "-n", "t", command, ";", "set", "status", "off", ";", "set", "mouse", "on",
                          # Chuỗi này chạy mỗi lần nối vào: Phiên đang sống của bản cũ cũng nhận, không phải giết. Phiên chỉ có khi trang nối vào nên bộ hẹn phải đặt ở đây.
                          ";", "set", "prefix", "None", *config.SSH_WHEEL, *config.SSH_COPY_BINDINGS, ";", *host_tmux.HOST_MARK_HOOK, ";", "run-shell", "-b", mac_tmux.timer_command(host, "mo", expire, limit)],
                         stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=remote_run.clean_env())
    for _ in range(30):
        if p.poll() is not None:
            return None
        try:
            socket.create_connection(("127.0.0.1", port), 0.2).close()
            return p
        except OSError:
            time.sleep(0.1)
    p.kill()
    return None
