#!/usr/bin/env python3
"""AC-114: chương trình trong terminal chạy tiếp trên Host khi kết nối đứt. tmux thật với socket trong thư mục tạm, ssh giả chạy lệnh của Host ngay trên máy này.
Không cần Host hay Mac. Mỗi kiểm in một dòng theo mã đơn vị."""
import atexit
import os
import re
import shlex
import shutil
import signal
import subprocess
import sys
import tempfile
import time
from pathlib import Path
import co_lap  # noqa: F401  nhật ký, ~/.config, socket tmux ở chỗ tạm; trước khi nạp cầu
from nguon_cau import bridge_source  # mã cầu: vỏ devops_cau.py + gói cau/ + cau/trang/ (ADR-2)

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
work = os.path.realpath(tempfile.mkdtemp(prefix="jg-"))  # realpath: Mac /var -> /private/var, so với pane_current_path và $PWD; socket tmux dài quá 104 ký tự thì không mở được: giữ đường ngắn
os.environ["CAU_SSH_DK"] = work + "/dk/ssh"
os.environ["TMUX_TMPDIR"] = work
os.environ.pop("TMUX", None)


def clean_work() -> None:
    """Dọn cả khi một ca văng ngoại lệ hay `timeout` giết test: mọi server tmux có socket trong thư mục tạm, rồi thư mục.
    Chỉ dọn ở dòng cuối tệp thì một ngoại lệ giữa chừng để lại jg-* và các server tmux của nó trên máy dùng chung."""
    for sock in Path(work).glob("tmux-*/*"):
        subprocess.run(["tmux", "-S", str(sock), "kill-server"], capture_output=True, timeout=5)
    shutil.rmtree(work, ignore_errors=True)


atexit.register(clean_work)
signal.signal(signal.SIGTERM, lambda *_: sys.exit(143))  # timeout gửi SIGTERM: thoát qua SystemExit để atexit và các finally chạy
# AC-649/672: không bao giờ gọi gitlab-login thật. .203 có /usr/local/bin/gitlab-login. Lệnh GitLab là một giả (CAU_GITLAB_LOGIN_LENH, đặt trước khi nạp cầu)
# chỉ ghi lần gọi rồi thất bại. Mở tab không bao giờ đăng nhập (AC-672, D-G13): chỉ mượn token của phiên anh em, ở đây không phiên nào có, nên tệp này đo
# AC-114/117/119/FR-114 như trước pha đăng nhập; pha đó (login=True, nút AC-673) đo ở man/ssh/tests/ssh_gitlab_login.py. Lệnh có pha đăng nhập vẫn được
# kiểm chuỗi (AC-117) bằng login=True.
gl_calls = Path(work) / "gl-goi"
fake_gl = Path(work) / "gl" / "gitlab-login"
fake_gl.parent.mkdir()
fake_gl.write_text("#!/bin/sh\nprintf '%s\\n' \"$1\" >> " + shlex.quote(str(gl_calls)) + "\nexit 1\n")
fake_gl.chmod(0o755)
os.environ["CAU_GITLAB_LOGIN_LENH"] = str(fake_gl)
os.makedirs(os.environ["CAU_SSH_DK"], mode=0o700, exist_ok=True)
os.environ["CAU_TERM"] = "ttyd"  # FR-89: pty là mặc định; tệp này đo lệnh của tab ở đường ttyd (qua tệp lenh-<sha>). Lệnh nội tuyến của đường pty đo ở tests/pty_cau.py
import devops_cau as C  # noqa: E402

broken_set = []


def check(code: str, name: str, correct: bool, more: str = "") -> None:
    print(("ok   " if correct else "HONG ") + f"{code} {name}" + (f"  ({more})" if more and not correct else ""))
    if not correct:
        broken_set.append(code)


def wait(test, seconds=6.0):
    end = time.time() + seconds
    while time.time() < end:
        if test():
            return True
        time.sleep(0.1)
    return False


def stop(tm):
    """kill-server trả lời trước khi server thoát hẳn: mở phiên ngay sau đó là nối vào server đang chết. Chờ tới khi tiến trình server mất."""
    pid = subprocess.run([*tm, "display-message", "-p", "#{pid}"], capture_output=True, text=True).stdout.strip()
    subprocess.run([*tm, "kill-server"], capture_output=True)

    def gone():
        try:
            os.kill(int(pid), 0)
        except ProcessLookupError:
            return True
        return False
    if pid.isdigit():
        wait(gone)


check("AC-114", "bật mặc định, tắt được bằng CAU_SSH_GIU=0", C.HOST_KEEP is True)
check("AC-114", "mã Mac 8 ký tự hex, đọc lại vẫn vậy", re.fullmatch(r"[0-9a-f]{8}", C.mac_id()) is not None and C.mac_id() == C.mac_id())
check("AC-114", "tên phiên trên Host theo Mac, Host và pane; không có dấu chấm hay hai chấm", C.host_tmux_name("a.b", "%7") == f"jig-{C.mac_id()}-{C.session_name('a.b')}-7"
      and not re.search(r"[.:]", C.host_tmux_name("a.b", "%7")))
command = C.terminal_command("h", "/srv")
check("AC-114", "tab chạy qua /bin/sh trên Host, số pane do shell ở Mac điền", " -t h " in command and C.host_command_file("h", "/srv").read_text().startswith("exec /bin/sh -c ")
      and str(C.host_command_file("h", "/srv")) in command and command.count('"${TMUX_PANE#%}"') == 1)
long_dir = "/srv/" + "thư-mục-rất-dài/" * 12
check("AC-114", "lệnh của tab ngắn: ttyd 1.7.7 sập khi lệnh dài cỡ 6 KB (bản 1.9.1 dài 6046 byte nên không mở được Host)",
      all(len(C.terminal_command(x, d)) < C.TTYD_COMMAND_MAX for x in ("h", "a.b") for d in ("", long_dir)) and len(C.script_host_tmux("h", long_dir)) > C.TTYD_COMMAND_MAX)
check("AC-114", "tệp lệnh chỉ chủ đọc được, tên theo nội dung", oct(C.host_command_file("h").stat().st_mode & 0o777) == "0o600" and C.host_command_file("h") == C.host_command_file("h") != C.host_command_file("h", "/srv"))
check("AC-114", "lệnh trên Host không có gạch chéo ngược: shell fish đọc khác sh", "\\" not in C.script_host_tmux("h", "/srv") and "\\" not in C.script_host_tmux("h"))
check("AC-114", "vẫn giữ dấu đứt, ServerAlive và ControlPath theo tên Host", str(C.broken_mark("h")) in command and "ServerAliveCountMax=24" in command and C.SSH_CTL in command)
check("AC-114", "tmux trên Host giữ lịch sử và chuột, đặt bộ đệm chép theo phiên, không có phím tiền tố",
      all(x in C.HOST_TMUX_SET for x in ("mouse", "history-limit", "prefix", "prefix2")) and C.HOST_TMUX_SET[C.HOST_TMUX_SET.index("prefix") + 1] == "None"
      and all(x in C.HOST_TMUX_SET for x in C.SSH_COPY_BINDINGS))
check("AC-649", "lệnh GitLab là giả (không bao giờ tìm gitlab-login thật); lệnh mở tab không gọi login, chỉ login=True mới gọi (AC-672)",
      C.GITLAB_LOGIN_COMMAND == str(fake_gl) and str(fake_gl) in C.script_host_tmux("h", "/srv") and "else b; fi;" in C.script_host_tmux("h", "/srv")
      and "else b || k; fi;" in C.script_host_tmux("h", "/srv", login=True))
for script in (C.script_host_tmux("h", "/srv"), C.script_host_tmux("h", "/srv", login=True)):  # AC-642: cả lệnh có pha đăng nhập
    check("AC-117", "lệnh Host báo mốc: tmux ngay trước khi nối vào, shell ở cả ba nhánh rơi về shell thường", script.count('m "tmux${x:+:$x}";') == 1 and script.count("m shell;") == 3
          and script.index('m "tmux${x:+:$x}";') < script.index('j attach -t "=$n"') and C.HOST_MARK + "%s" in script)
check("AC-117", "mốc đi qua tiêu đề pane, không thêm lệnh dò: tmux ở Mac ghi vào @jig_host bằng móc pane-title-changed, ttyd đặt móc mỗi lần nối",
      C.HOST_MARK_HOOK[:3] == ["set-hook", "-g", "pane-title-changed"] and "@jig_host" in C.HOST_MARK_HOOK[3] and "*host_tmux.HOST_MARK_HOOK" in bridge_source())
check("AC-117", "lệnh của tab đặt lại tiêu đề pane trước khi chạy ssh, giữ mốc cũ: đang đứt vẫn biết Host có tmux", "select-pane" in command and "-T jig" in command
      and command.index("-T jig") < command.index(C.SSH_BIN) and "@jig_host" not in command)
check("AC-114", "Host cũ chưa nhận tên mới vẫn tìm được Host trong lệnh của pane", all(shlex.quote(x) in re.split(r"[\s;]+", C.terminal_command(x)) for x in ("h", "a.b", "srv-1")))

tmux = shutil.which("tmux")
if not tmux:
    print("bỏ qua phần chạy thật: không có tmux")
else:
    fake = Path(work) / "ssh"  # như sshd: bỏ tuỳ chọn và tên Host, nối phần còn lại rồi đưa cho shell của user
    fake.write_text('#!/bin/sh\nwhile [ $# -gt 0 ]; do case $1 in -o) shift 2;; -t) shift;; -O) exit 0;; *) break;; esac; done\nshift; exec /bin/sh -c "$*"\n')
    fake.chmod(0o755)
    C.SSH_BIN = str(fake)
    outer = [tmux, "-L", "jg-mac", "-f", "/dev/null"]
    host = [tmux, "-L", C.HOST_TMUX_SOCK]

    def sessions() -> dict:
        r = subprocess.run([*host, "list-sessions", "-F", "#{session_attached} #{session_name} #{pane_current_path}"], capture_output=True, text=True)
        return {p[1]: (p[0], p[2]) for p in (x.split(" ", 2) for x in r.stdout.splitlines())}

    def sh(script: str) -> subprocess.CompletedProcess:
        return subprocess.run(["/bin/sh", "-c", script], capture_output=True, timeout=10)

    try:
        d = Path(work) / "thu muc 'la'"
        d.mkdir()
        subprocess.run([*outer, "new-session", "-d", "-s", "o", "-x", "100", "-y", "20", C.terminal_command("h", str(d))], check=True)
        first = C.host_tmux_name("h", "%0")
        check("AC-114", "mở tab là có phiên trên Host, đang nối, ở đúng thư mục", wait(lambda: sessions().get(first) == ("1", str(d))))
        info = subprocess.run([*host, "display-message", "-p", "-t", f"={first}:", "#{mouse} #{history_limit} #{status}"], capture_output=True, text=True).stdout.split()
        check("AC-114", "phiên trên Host bật chuột, lịch sử 20000 dòng, tắt thanh trạng thái", info == ["1", "20000", "off"])
        check("AC-114", "tmux ở Mac thấy chương trình trong pane bật chuột nên chuyển cuộn và chọn chữ vào trong",
              wait(lambda: subprocess.run([*outer, "display-message", "-p", "-t", "=o:", "#{mouse_any_flag}"], capture_output=True, text=True).stdout.strip() == "1"))
        subprocess.run([*host, "send-keys", "-t", f"={first}:", "seq 1 300; cd /", "Enter"])
        time.sleep(0.8)
        stop(outer)
        check("AC-114", "kết nối đứt thì phiên trên Host vẫn chạy, không ai nối", wait(lambda: sessions().get(first, ("",))[0] == "0"))
        history = subprocess.run([*host, "capture-pane", "-p", "-S", "-", "-t", f"={first}:"], capture_output=True, text=True).stdout
        check("AC-114", "chữ ra nhanh vẫn đủ trong lịch sử trên Host", all(f"\n{i}\n" in history for i in (1, 150, 300)))

        subprocess.run([*outer, "new-session", "-d", "-s", "o", "-x", "100", "-y", "20", C.terminal_command("h")], check=True)
        check("AC-114", "Reconnect (cùng pane) nối lại đúng phiên, giữ thư mục shell đã cd", wait(lambda: sessions().get(first) == ("1", "/")) and len(sessions()) == 1)
        subprocess.run([*outer, "new-window", "-t", "=o:", C.terminal_command("h")], check=True)
        second = C.host_tmux_name("h", "%1")
        check("AC-114", "tab thứ hai có phiên riêng, không giành phiên đang có người nối", wait(lambda: sessions().get(second, ("",))[0] == "1") and sessions()[first][0] == "1")
        stop(outer)
        wait(lambda: all(v[0] == "0" for v in sessions().values()))
        listed = sh(C.script_host_tmux_list("h")).stdout.decode().split()
        check("AC-114", "liệt kê đúng các phiên không ai nối của Mac và Host này", sorted(listed) == sorted([first, second]))

        other = f"jig-00000000-{C.session_name('h')}-0"  # Mac khác dùng chung tài khoản trên Host
        other_host = C.host_tmux_name("h2", "%0")
        for name in (other, other_host):
            subprocess.run([*host, "new-session", "-d", "-s", name, "sleep 60"], check=True)
        check("AC-114", "phiên của Mac khác hay Host khác không bị liệt kê", sorted(sh(C.script_host_tmux_list("h")).stdout.decode().split()) == sorted([first, second]))
        subprocess.run([*outer, "new-session", "-d", "-s", "o", "-x", "100", "-y", "20", "sleep 60", ";", "new-window", "sleep 60", ";", "new-window", "sleep 60", ";", "new-window", C.terminal_command("h")], check=True)
        third = C.host_tmux_name("h", "%3")
        check("AC-114", "pane chưa có phiên thì nhận phiên cũ nhất không ai nối, đổi sang tên của nó",
              wait(lambda: sessions().get(third) == ("1", "/")) and first not in sessions() and sessions()[second][0] == "0")
        check("AC-114", "không nhận phiên của Mac khác hay Host khác", other in sessions() and other_host in sessions())

        cwd = sh(C.script_host_tmux_cwd([third, "khong-co"])).stdout.decode().splitlines()
        check("AC-114", "đọc thư mục của shell trong phiên trên Host, phiên không có thì -", cwd == ["D/", "-"])
        r = sh(C.script_host_tmux_copy(third))
        check("AC-114", "Cmd+C khi chưa chọn gì thì mã 4", r.returncode == 4)
        subprocess.run([*host, "set-buffer", "-b", f"jig-{second}-0", "của tab khác"])
        subprocess.run([*host, "set-buffer", "-b", f"jig-{third}-0", "chữ vừa chọn\nhai"])
        r = sh(C.script_host_tmux_copy(third))
        check("AC-114", "Cmd+C lấy đúng bộ đệm của phiên này, giữ dấu và xuống dòng", r.returncode == 0 and r.stdout.decode() == "chữ vừa chọn\nhai")
        subprocess.run([*host, "set-buffer", "-b", "buffer7", "chương trình tự chép"])
        check("AC-114", "chương trình không giữ chuột thì không lấy bộ đệm nó tự đặt (chương trình nền không chen được vào Cmd+C)", sh(C.script_host_tmux_copy(third)).stdout.decode() == "chữ vừa chọn\nhai")
        subprocess.run([*host, "send-keys", "-t", f"={third}:", "printf '\\033[?1002h'; cat", "Enter"])
        wait(lambda: subprocess.run([*host, "display-message", "-p", "-t", f"={third}:", "#{mouse_any_flag}"], capture_output=True, text=True).stdout.strip() == "1")
        check("AC-114", "chương trình giữ chuột (Claude Code, vim): lấy chữ nó vừa tự chép, không lấy chữ chọn từ trước", sh(C.script_host_tmux_copy(third)).stdout.decode() == "chương trình tự chép")
        subprocess.run([*host, "delete-buffer", "-b", "buffer7"])
        check("AC-114", "chương trình giữ chuột mà chưa chép gì thì nói rõ, không chép chữ cũ", sh(C.script_host_tmux_copy(third)).stdout == C.COPY_MOUSE)
        subprocess.run([*host, "send-keys", "-t", f"={third}:", "C-c"]); subprocess.run([*host, "send-keys", "-t", f"={third}:", "printf '\\033[?1002l'", "Enter"])
        wait(lambda: subprocess.run([*host, "display-message", "-p", "-t", f"={third}:", "#{mouse_any_flag}"], capture_output=True, text=True).stdout.strip() == "0")
        check("AC-114", "đích tmux nằm trong nháy: zsh trên Host hiểu =tên là tìm lệnh", "-t '=" in C.script_host_tmux_copy(third))
        orig_seconds = C.SSH_COPY_SECONDS
        C.SSH_COPY_SECONDS = -1
        check("AC-114", "chọn từ lâu thì không chép", sh(C.script_host_tmux_copy(third)).returncode == 4)
        C.SSH_COPY_SECONDS = orig_seconds

        sh(C.script_host_tmux_kill([second]))
        check("AC-114", "đóng tab chỉ tắt phiên của tab đó", second not in sessions() and third in sessions())
        sh(C.script_host_tmux_kill(None, "h"))
        check("AC-114", "End on Host tắt mọi phiên của Mac và Host này, chừa Mac khác và Host khác", set(sessions()) == {other, other_host})
        check("AC-114", "tắt trên Host không có tmux vẫn thành công", subprocess.run(["/bin/sh", "-c", C.script_host_tmux_kill(None, "h")], env={"PATH": "/nonexistent"}, capture_output=True).returncode == 0)
        stop(outer)

        # FR-90, FR-114: tab khác vừa tạo phiên trên Host mà chưa kịp nối (đọc tên, tab Claude chờ shell) cũng là phiên không ai nối. Tab mở ngay sau
        # không được nhận nó: nhận là hai tab chung một phiên (gõ ở cửa sổ phụ hiện cả ở cửa sổ chính) hoặc tab kia rơi về shell thường.
        fresh = C.host_tmux_prefix("h") + "98"
        subprocess.run([*host, "new-session", "-d", "-s", fresh, "sleep 60"], check=True)
        check("AC-114", "phiên chưa từng có người nối không nằm trong danh sách để nhận lại, End on Host vẫn thấy",
              fresh not in sh(C.script_host_tmux_list("h")).stdout.decode().split() and fresh in sh(C.script_host_tmux_list("h", "")).stdout.decode().split())
        subprocess.run([*outer, "new-session", "-d", "-s", "o", "-x", "100", "-y", "20", C.terminal_command("h")], check=True)
        mine = C.host_tmux_name("h", subprocess.run([*outer, "display-message", "-p", "-t", "=o:", "#{pane_id}"], capture_output=True, text=True).stdout.strip())
        check("AC-114", "tab mới không nhận phiên tab khác vừa tạo mà chưa nối, tạo phiên riêng",
              wait(lambda: sessions().get(mine, ("",))[0] == "1") and sessions().get(fresh, ("",))[0] == "0", str(sessions()))
        stop(outer)
        sh(C.script_host_tmux_kill(None, "h"))
        shared = []
        for gap in (0.01, 0.03, 0.05, 0.03, 0.03):  # đo trên Mac: bản lỗi hỏng 9/10 lần ở 30 ms
            subprocess.run([*outer, "new-session", "-d", "-s", "o", "-x", "100", "-y", "20", C.terminal_command("h")], check=True)
            time.sleep(gap)
            subprocess.run([*outer, "new-window", "-t", "=o:", C.terminal_command("h")], check=True)
            names = [C.host_tmux_name("h", p) for p in subprocess.run([*outer, "list-panes", "-s", "-t", "=o", "-F", "#{pane_id}"], capture_output=True, text=True).stdout.split()]
            if not wait(lambda: len(names) == 2 and all(sessions().get(n, ("",))[0] == "1" for n in names), 4):
                shared.append(f"{gap}: {sessions()}")
            stop(outer)
            sh(C.script_host_tmux_kill(None, "h"))
            wait(lambda: not any(n in sessions() for n in names), 2)
        check("AC-114", "hai tab mở cách nhau 10–50 ms: mỗi tab một phiên riêng trên Host, cả hai đang nối", not shared, "; ".join(shared))

        bin_dir = Path(work) / "bin"  # Host không có tmux: PATH chỉ có sh và các lệnh cơ bản
        bin_dir.mkdir()
        for x in ("sh", "awk", "sort", "head", "cut"):
            if shutil.which(x):
                (bin_dir / x).symlink_to(shutil.which(x))
        login = bin_dir / "dang-nhap"  # shell giả: in thư mục và tham số nó nhận
        login.write_text('#!' + str(bin_dir / "sh") + '\necho "$PWD $*"\n')
        login.chmod(0o755)
        r = subprocess.run([str(bin_dir / "sh"), "-c", C.script_host_tmux("h", "/"), "jig", "5"], env={"PATH": str(bin_dir), "SHELL": str(login), "HOME": work},
                           capture_output=True, text=True, timeout=10, cwd=work)
        shell_mark = "\x1b]2;" + C.HOST_MARK + "shell\x07"
        check("AC-114", "Host không có tmux thì là login shell thường ở thư mục được hỏi", r.stdout.replace(shell_mark, "").strip() == "/ -l" and C.host_tmux_name("h", "%5") not in sessions())
        check("AC-117", "Host không có tmux: lệnh Host báo mốc shell trước khi vào shell, không in gì người đọc thấy", r.stdout.startswith(shell_mark) and "\x1b" not in r.stdout[len(shell_mark):])
        # AC-117: shell đổi tiêu đề ngay sau mốc thì tmux ở Mac mất mốc, nên lệnh Host chờ giữa hai việc. sleep giả in ra điều nó được gọi.
        sleeps = Path(work) / "sleep-gia"
        sleeps.mkdir()
        fake_sleep = sleeps / "sleep"

        def asleep(body: str) -> str:
            fake_sleep.write_text(f"#!{bin_dir / 'sh'}\necho \"NGU $1\"\n{body}\n")
            fake_sleep.chmod(0o755)
            return subprocess.run([str(bin_dir / "sh"), "-c", C.script_host_tmux("h", "/"), "jig", "5"], env={"PATH": f"{sleeps}:{bin_dir}", "SHELL": str(login), "HOME": work},
                                  capture_output=True, text=True, timeout=10, cwd=work).stdout
        check("AC-117", "Host không có tmux: báo mốc, chờ 0,2 giây, rồi mới vào shell", asleep("exit 0") == shell_mark + "NGU 0.2\n/ -l\n")
        check("AC-117", "sleep trên Host không nhận số lẻ thì chờ 1 giây", asleep("[ \"$1\" = 1 ]") == shell_mark + "NGU 0.2\nNGU 1\n/ -l\n")
        mac_command = C.terminal_command("h", "/khong-dung")
        C.host_command_file("h", "/khong-dung").unlink()
        r = subprocess.run(["/bin/sh", "-c", mac_command[mac_command.index(str(fake)):]], env={"PATH": os.environ["PATH"], "SHELL": str(login), "TMUX_PANE": "%6", "HOME": work},
                           capture_output=True, text=True, timeout=10, cwd=work)
        check("AC-114", "mất tệp lệnh thì tab vẫn mở login shell thường, không thoát ngay", r.stdout.strip() == f"{work} -l" and C.host_tmux_name("h", "%6") not in sessions())

        # FR-63: mốc từ lệnh Host tới tmux ở Mac thật, qua móc pane-title-changed; cầu đọc ở ssh_tmux.
        sh(C.script_host_tmux_kill(None, "h"))
        orig_sock, orig_tmux = C.SSH_SOCK, C.TMUX
        C.SSH_SOCK, C.TMUX = "jg-mac", tmux
        mark_of = lambda pane: subprocess.run([*outer, "display-message", "-p", "-t", pane, "#{@jig_host}"], capture_output=True, text=True).stdout.strip()
        try:
            subprocess.run([*outer, "new-session", "-d", "-s", "o", "-x", "100", "-y", "20", C.terminal_command("h"), ";", *C.HOST_MARK_HOOK], check=True)
            pane = C.ssh_tmux()["o"][0]["pane"]
            check("AC-117", "Host có tmux: pane ở Mac nhận mốc tmux, cầu đọc ra host=tmux", wait(lambda: mark_of(pane) == C.HOST_MARK + "tmux") and C.ssh_tmux()["o"][0]["host"] == "tmux")
            fake_sleep.write_text(f"#!/bin/sh\necho \"$1\" >> {shlex.quote(str(sleeps / 'da-goi'))}\n")
            # Host không có gitlab-login: Host có thì lệnh chờ 0,2 giây sau mốc hạn token jig:gh- (AC-643), mốc đó chỉ có ở Host có gitlab-login
            C.GITLAB_LOGIN_COMMAND = str(Path(work) / "khong-co" / "gitlab-login")
            no_gl = C.terminal_command('h')
            C.GITLAB_LOGIN_COMMAND = str(fake_gl)
            subprocess.run([*outer, "new-window", "-t", "=o:", f"exec env PATH={shlex.quote(str(sleeps))}:$PATH /bin/sh -c {shlex.quote(no_gl)}"], check=True)
            other_pane = [x for x in C.ssh_tmux()["o"] if x["pane"] != pane][0]["pane"]
            check("AC-117", "Host có tmux (không gitlab-login): nối vào không chờ giây nào", wait(lambda: mark_of(other_pane) == C.HOST_MARK + "tmux" and sessions().get(C.host_tmux_name("h", other_pane), ("",))[0] == "1") and not (sleeps / "da-goi").exists())
            subprocess.run([*outer, "kill-pane", "-t", other_pane], check=True)
            sh(C.script_host_tmux_kill([C.host_tmux_name("h", other_pane)]))
            subprocess.run([*host, "send-keys", "-t", f"={C.host_tmux_name('h', pane)}:", "printf '\\033]2;user@host: ~\\007'; sleep 8", "Enter"])  # chương trình còn chạy: shell có tự đặt tiêu đề (oh-my-zsh) cũng chỉ đặt lại sau khi nó xong
            changed = wait(lambda: subprocess.run([*host, "display-message", "-p", "-t", f"={C.host_tmux_name('h', pane)}:", "#{pane_title}"], capture_output=True, text=True).stdout.strip() == "user@host: ~")
            check("AC-117", "chương trình trong tmux trên Host đổi tiêu đề thì mốc vẫn giữ", changed and mark_of(pane) == C.HOST_MARK + "tmux")
            subprocess.run([*outer, "set", "-p", "-t", pane, "@jig_host", C.HOST_MARK + "shell"])
            subprocess.run([*outer, "respawn-pane", "-k", "-t", pane, C.terminal_command("h")], check=True)
            check("AC-117", "Reconnect cùng pane: lệnh Host báo lại tmux dù chữ mốc trùng lần trước, mốc mới thay mốc cũ", wait(lambda: mark_of(pane) == C.HOST_MARK + "tmux"))
            # FR-114: tên tab nằm ở phiên trên Host (@jig_ten). Ngắt rồi mở lại bằng pane mới: pane nhận lại phiên cũ, mốc mang tên về, cầu đặt lại tên ở Mac.
            from man.ssh.cau import mac_tmux as MT
            sh(C.script_host_tmux_name(C.host_tmux_name("h", pane), "claude · srv-proj"))
            stop(outer)
            wait(lambda: all(v[0] == "0" for v in sessions().values()))
            subprocess.run([*outer, "new-session", "-d", "-s", "o", "-x", "100", "-y", "20", "sleep 60", ";", *C.HOST_MARK_HOOK], check=True)
            subprocess.run([*outer, "new-window", "-t", "=o:", C.terminal_command("h")], check=True)
            moi = [t for t in C.ssh_tmux()["o"] if t["pane"] != "%0"][0]
            check("FR-114", "mở lại bằng pane mới: nhận lại phiên trên Host, mốc mang tên tab về (hex, không dấu cách)",
                  wait(lambda: MT.host_tab_name(mark_of(moi["pane"])) == "claude · srv-proj") and " " not in mark_of(moi["pane"]), mark_of(moi["pane"]))
            tabs = [t for t in MT.ssh_tmux()["o"] if t["pane"] == moi["pane"]]
            MT.host_names_sent.clear()
            orig_rr = MT.remote_run.ssh_remote
            gui = []
            MT.remote_run.ssh_remote = lambda h, c, **k: gui.append((h, c)) or (b"", None)
            try:
                MT.sync_tab_names("h", tabs)
                ten_mac = subprocess.run([*outer, "display-message", "-p", "-t", moi["id"], "#{@jig_ten}"], capture_output=True, text=True).stdout.strip()
                check("FR-114", "cầu đặt lại tên ở Mac từ tên Host báo về, không gửi gì lên Host", tabs[0]["ten"] == "claude · srv-proj" and ten_mac == "claude · srv-proj" and gui == [], f"{tabs} {ten_mac} {gui}")
                tabs[0]["ten"] = "logs"
                MT.sync_tab_names("h", tabs); time.sleep(0.3); MT.sync_tab_names("h", tabs); time.sleep(0.3)
                check("FR-114", "đổi tên ở Mac thì ghi lên Host đúng một lần", gui == [("h", C.script_host_tmux_name(C.host_tmux_name("h", moi["pane"]), "logs"))], str(gui))
            finally:
                MT.remote_run.ssh_remote = orig_rr
            sh(C.script_host_tmux_name(C.host_tmux_name("h", moi["pane"]), "logs"))
            got = subprocess.run([*host, "show-options", "-qv", "-t", "=" + C.host_tmux_name("h", moi["pane"]) + ":", "@jig_ten"], capture_output=True, text=True).stdout.strip()
            check("FR-114", "lệnh ghi tên chạy được trên tmux thật của Host", got == "logs", got)
            check("FR-114", "lệnh ghi tên không có gạch chéo ngược, đích tmux trong nháy đơn (zsh)", "\\" not in C.script_host_tmux_name("jig-a-1", "claude · x y") and "-t '=jig-a-1:'" in C.script_host_tmux_name("jig-a-1", "x"))
            stop(outer)
            sh(C.script_host_tmux_kill(None, "h"))
            for x in ("rm", "cat", "sleep", "printf"):  # Host không có tmux, đi qua đúng lệnh của tab
                if shutil.which(x) and not (bin_dir / x).exists():
                    (bin_dir / x).symlink_to(shutil.which(x))
            title_shell = bin_dir / "shell-doi-tieu-de"  # login shell của Host đổi tiêu đề như bash của Ubuntu
            title_shell.write_text("#!" + str(bin_dir / "sh") + "\nprintf '\\033]2;user@host: ~\\007'; exec sleep 30\n")
            title_shell.chmod(0o755)
            subprocess.run([*outer, "new-session", "-d", "-s", "o", "-x", "100", "-y", "20", f"exec env PATH={shlex.quote(str(bin_dir))} SHELL={shlex.quote(str(title_shell))} /bin/sh -c {shlex.quote(C.terminal_command('h'))}", ";", *C.HOST_MARK_HOOK], check=True)
            pane = C.ssh_tmux()["o"][0]["pane"]
            check("AC-117", "Host không có tmux: pane ở Mac nhận mốc shell, giữ cả khi shell đổi tiêu đề, cầu đọc ra host=shell",
                  wait(lambda: subprocess.run([*outer, "display-message", "-p", "-t", pane, "#{pane_title}"], capture_output=True, text=True).stdout.strip() == "user@host: ~")
                  and mark_of(pane) == C.HOST_MARK + "shell" and C.ssh_tmux()["o"][0]["host"] == "shell")
        finally:
            stop(outer)
            C.SSH_SOCK, C.TMUX = orig_sock, orig_tmux

        # Đóng tab qua đúng đường của cầu: tmux ở Mac thật, tmux trên Host thật. Tắt phiên trên Host làm ssh trong tab thoát và tmux tự đóng cửa sổ
        # trước kill-window; 1.9.2 báo "tmux could not do this" dù tab đã đóng.
        sh(C.script_host_tmux_kill(None, "h"))
        orig_sock, orig_tmux = C.SSH_SOCK, C.TMUX
        C.SSH_SOCK, C.TMUX = "jg-mac", tmux
        C.ssh_sessions["h"] = {"phien": "o", "ma": "m-dong"}
        try:
            subprocess.run([*outer, "new-session", "-d", "-s", "o", "-x", "100", "-y", "20", C.terminal_command("h")], check=True)
            subprocess.run([*outer, "new-window", "-t", "=o:", C.terminal_command("h")], check=True)
            wait(lambda: len([v for n, v in sessions().items() if n.startswith(C.host_tmux_prefix("h")) and v[0] == "1"]) == 2)
            closing = C.ssh_tmux()["o"][1]
            k = C.ssh_tabs("h", "dong", closing["id"])
            left = C.ssh_tmux().get("o", [])
            check("AC-114", "đóng tab báo xong, không báo tmux could not do this khi cửa sổ đã tự đóng", k == {"ok": True})
            check("AC-114", "đóng tab: cửa sổ ở Mac mất, phiên trên Host của tab đó mất, tab kia còn nguyên",
                  [t["id"] for t in left] == [C.ssh_tmux()["o"][0]["id"]] and C.host_tmux_name("h", closing["pane"]) not in sessions() and C.host_tmux_name("h", left[0]["pane"]) in sessions())
            check("AC-114", "tab không còn thì vẫn báo lỗi như cũ", "loi" in C.ssh_tabs("h", "dong", closing["id"]))
        finally:
            C.SSH_SOCK, C.TMUX = orig_sock, orig_tmux
            C.ssh_sessions.pop("h", None)
    finally:
        stop(outer)
        stop(host)

# Cầu: End on Host, đóng tab, nhận phiên khi mở lại, Cmd+C và thư mục đi qua tmux trên Host
orig = {n: getattr(C, n) for n in ("ssh_remote", "ssh_close", "ssh_tmux", "pid_master", "ssh_tabs", "log_event")}
try:
    sent = []
    reply = {"loi": ""}
    C.ssh_remote = lambda h, s, stdin_data=b"", limit=25: (sent.append(s) or (None, reply["loi"])) if reply["loi"] else (sent.append(s) or (reply.get("body", b""), ""))
    closed = []
    C.ssh_close = lambda h, code="", reason="ngắt": closed.append(h) or {"ok": True}
    C.log_event = lambda *a: None
    C.ssh_sessions["h"] = {"phien": "web-h", "ma": "m1"}
    reply["loi"] = "Could not connect to the Host."
    k = C.ssh_end_on_host("h")
    check("AC-114", "End on Host: Host không trả lời thì báo và không ngắt", "loi" in k and "did not disconnect" in k["loi"] and not closed)
    reply["loi"] = ""
    sent.clear()
    # AC-647 (Authority duyệt): trước lệnh tắt, End on Host gửi một lệnh thu hồi token GitLab (không có token thì Host không in gì, phản hồi không có trường gitlab)
    check("AC-114", "End on Host: tắt phiên trên Host rồi mới ngắt", C.ssh_end_on_host("h") == {"ok": True} and closed == ["h"]
          and sent == [C.script_host_gitlab_logout("h"), C.script_host_tmux_kill(None, "h")])
    check("AC-114", "End on Host khi Phiên đã tắt thì báo", "loi" in C.ssh_end_on_host("khong-co"))

    items = [{"id": "@0", "dang": True, "pane": "%0"}, {"id": "@1", "dang": False, "pane": "%4"}]
    C.ssh_tmux = lambda: {"web-h": items}
    orig_run = C.subprocess.run
    C.subprocess.run = lambda *a, **k: subprocess.CompletedProcess(a[0], 0)
    sent.clear()
    k = C.ssh_tabs("h", "dong", "@1")
    C.subprocess.run = orig_run
    check("AC-114", "đóng tab thì tắt phiên trên Host của đúng tab đó", k == {"ok": True} and sent == [C.script_host_tmux_kill([C.host_tmux_name("h", "%4")])])
    # D-10 (AC-298 Detach giữ tmux): tách một tab đóng cửa sổ tmux ở Mac, không gửi lệnh tắt nào tới Host; tab cuối không tách bằng đường này
    ran_tmux = []
    C.subprocess.run = lambda *a, **k: ran_tmux.append(a[0]) or subprocess.CompletedProcess(a[0], 0)
    sent.clear()
    k = C.ssh_tabs("h", "tach", "@1")
    C.subprocess.run = orig_run
    check("AC-298", "Detach một tab: kill-window ở Mac, phiên trên Host chạy tiếp", k == {"ok": True} and not sent and any("kill-window" in c and "=web-h:@1" in c for c in ran_tmux))
    C.ssh_tmux = lambda: {"web-h": items[:1]}
    check("AC-298", "Detach tab cuối qua /ssh/tab bị từ chối (trang dùng /ssh/tat, giữ tmux)", "loi" in C.ssh_tabs("h", "tach", "@0"))
    C.ssh_tmux = lambda: {"web-h": items}

    sent.clear()
    reply["body"] = b"D/srv/app\n"
    check("AC-114", "Theo terminal đọc thư mục từ tmux trên Host", C.ssh_cwd("h") == {"duong": "/srv/app"} and sent[0] == C.script_host_tmux_cwd([C.host_tmux_name("h", "%0")]))
    reply["body"] = "chữ trên Host".encode()
    orig_run = C.subprocess.run
    copied = []
    C.subprocess.run = lambda *a, **k: (copied.append(k.get("input")) or subprocess.CompletedProcess(a[0], 0)) if a[0] == [C.PBCOPY] else subprocess.CompletedProcess(a[0], 0, stdout="" if k.get("text") else b"")
    k = C.ssh_copy_terminal("h")
    C.subprocess.run = orig_run
    check("AC-114", "Cmd+C chép chữ chọn trong tmux trên Host khi ở Mac không có", k.get("ok") and copied == ["chữ trên Host".encode()])

    C.pid_master = lambda h: 1
    lists = [b"a\nb\n", b"b\n", b""]
    C.ssh_remote = lambda h, s, stdin_data=b"", limit=25: (lists.pop(0) if lists else b"", "")
    tabs = []
    C.ssh_tabs = lambda h, op, *a: tabs.append(op) or {"ok": True}
    C.HOST_ADOPT_GAP = 0
    C.host_tmux_adopt("h", "m1")
    check("AC-114", "mở lại Host thì mỗi phiên còn chạy trên Host thành một tab", tabs == ["moi", "moi"])
    tabs.clear()
    C.host_tmux_adopt("h", "ma-khac")
    check("AC-114", "Phiên đã được mở lại lần khác thì không mở thêm tab", not tabs)
finally:
    for n, v in orig.items():
        setattr(C, n, v)
    C.ssh_sessions.pop("h", None)

# FR-63: trạng thái Phiên tính từ mốc, dấu đứt và lượt tự nối lại; không hỏi Host
orig = {n: getattr(C, n) for n in ("pid_master", "HOST_KEEP", "ssh_tmux", "ssh_machine", "change_old_session")}
try:
    C.pid_master = lambda h: 0
    tab = lambda m, dut=False: {"id": "@0", "dang": True, "dut": dut, "ten": "", "host": m}
    st = lambda tabs, dut=False, tu_noi=False: C.session_state("h", {"tabs": tabs, "dut": dut, "tu_noi": tu_noi})
    check("AC-117", "mọi tab báo tmux: Connected, giữ chạy trên Host", st([tab("tmux"), tab("tmux")]) == {"ket_noi": "xong", "giu_tren_host": True, "lan_noi": 0, "toi_da_noi": 8})
    check("AC-117", "một tab rơi về shell thường: Stops when disconnected", st([tab("tmux"), tab("shell")])["giu_tren_host"] is False)
    check("AC-117", "tab chưa báo mốc thì không tính, chưa tab nào báo và master chưa có: Connecting, chưa biết giữ chạy",
          st([tab("tmux"), tab("")])["giu_tren_host"] is True and st([tab("")]) == {"ket_noi": "dang", "giu_tren_host": None, "lan_noi": 0, "toi_da_noi": 8})
    C.pid_master = lambda h: 4242
    check("AC-117", "tab của bản trước không có mốc mà master sống: Connected, chưa biết giữ chạy", st([tab("")])["ket_noi"] == "xong" and st([tab("")])["giu_tren_host"] is None)
    C.ssh_auto_reconnect["h"] = {"lan": 3, "sau": 0.0, "luc": 0.0, "dung": False}
    check("AC-117", "đứt và đang tự nối lại: Reconnecting, lần thứ mấy trên 8", st([tab("tmux", True)], True, True) | {} == {"ket_noi": "lai", "giu_tren_host": True, "lan_noi": 3, "toi_da_noi": 8})
    check("AC-117", "đứt và đã thôi tự nối lại: Disconnected", st([tab("tmux", True)], True, False)["ket_noi"] == "dut")
    C.ssh_auto_reconnect.pop("h", None)
    C.HOST_KEEP = False
    check("AC-117", "tắt giữ chạy (CAU_SSH_GIU=0): luôn Stops when disconnected", st([tab("")])["giu_tren_host"] is False)
    C.HOST_KEEP = True
    C.ssh_machine = lambda: [{"ten": "h"}]
    C.change_old_session = lambda m, c: None
    C.ssh_tmux = lambda: {"web-h": [{"id": "@0", "dang": True, "pane": "%0", "host": "tmux", "ten": ""}]}
    C.ssh_sessions["h"] = {"phien": "web-h", "cong": 8303, "ma": "m", "het": time.time() + 3600, "han": 14400, "thay": True, "luc": time.time(), "p": None}
    v = C.ssh_view()["phien"]["h"]
    check("AC-117", "/ssh/trang-thai trả trạng thái Phiên và mốc của từng tab cho trang", v["ket_noi"] == "xong" and v["giu_tren_host"] is True and v["toi_da_noi"] == 8 and v["tabs"][0]["host"] == "tmux")
finally:
    for n, val in orig.items():
        setattr(C, n, val)
    C.ssh_sessions.pop("h", None)
    C.ssh_auto_reconnect.pop("h", None)

# AC-119: Open Claude here. Lệnh Host gõ claude vào phiên tmux mới; rơi về shell thường thì cầu gõ vào pane ở Mac. claude giả chỉ có trong PATH sau khi shell đọc ~/.profile.
check("AC-119", "lệnh claude là chữ cố định, tên tab có chữ claude đứng đầu kèm tên thư mục, tối đa 40 ký tự",
      C.CLAUDE_COMMAND == "claude" and C.claude_tab_name("/srv/thư mục 'a'/") == "claude · thư mục 'a'" and C.claude_tab_name("/") == C.claude_tab_name("") == "claude"
      and len(C.claude_tab_name("/" + "x" * 80)) == C.TAB_NAME_MAX and C.claude_tab_name("/" + "x" * 80).startswith("claude · "))
odd_dir = "/srv/thư mục 'a\" $(x) `y`"
claude_script = C.script_host_tmux("h", odd_dir, True)
check("AC-119", "lệnh Host cho tab Claude: gõ claude bằng send-keys -l rồi Enter vào phiên mới trước khi nối, không nhận phiên cũ, vẫn báo mốc như tab thường",
      'send-keys -t "=$n:" -l claude; j send-keys -t "=$n:" Enter;' in claude_script and claude_script.index("send-keys") < claude_script.index('j attach -t "=$n"')
      and "rename-session" not in claude_script and "rename-session" in C.script_host_tmux("h", odd_dir)
      and claude_script.count('m "tmux${x:+:$x}";') == 1 and claude_script.count("m shell;") == 3 and "\\" not in claude_script)
check("AC-119", "thư mục lạ được quote một lần, lệnh của tab vẫn ngắn, tệp lệnh khác tab thường; tab thường không đổi",
      shlex.quote(odd_dir) in claude_script and len(C.terminal_command("h", long_dir, True)) < C.TTYD_COMMAND_MAX
      and C.host_command_file("h", "/srv", True) != C.host_command_file("h", "/srv") and C.script_host_tmux("h", "/srv", False) == C.script_host_tmux("h", "/srv"))
C.HOST_KEEP = False
check("AC-119", "CAU_SSH_GIU=0: lệnh của tab Claude là đúng lệnh tab thường, claude do cầu gõ ở Mac", C.terminal_command("h", odd_dir, True) == C.terminal_command("h", odd_dir))

# AC-182: CAU_CLAUDE_LENH cho cầu thử e2e gõ claude giả thay Claude Code thật; sai khuôn thì vẫn là claude; tên tab vẫn ghi claude
def claude_theo_bien(v):
    ma = ("import sys; sys.path.insert(0, '.'); from man.ssh.cau import host_tmux as h, mac_tmux as m; "
          "print(h.CLAUDE_COMMAND); print(m.claude_tab_name('/srv/a')); print(int(('-l ' + h.CLAUDE_COMMAND + ';') in h.script_host_tmux('h', '/srv/a', True)))")
    r = subprocess.run([sys.executable, "-c", ma], cwd=Path(__file__).resolve().parent.parent, env={**os.environ, "CAU_CLAUDE_LENH": v}, capture_output=True, text=True, timeout=30)
    return r.stdout.split()
check("AC-182", "CAU_CLAUDE_LENH là đường tuyệt đối an toàn thì cầu gõ đúng đường đó (claude giả của e2e), tên tab vẫn claude · thư mục",
      claude_theo_bien("/tmp/jig-e2e-8551/t/gia/claude") == ["/tmp/jig-e2e-8551/t/gia/claude", "claude", "·", "a", "1"])
check("AC-182", "CAU_CLAUDE_LENH rỗng, tương đối hay có ký tự shell thì vẫn là claude",
      all(claude_theo_bien(v)[0] == "claude" for v in ["", "gia/claude", "/tmp/x;rm -rf ~", "/tmp/a b", "/tmp/$(x)"]))
C.HOST_KEEP = True

if tmux:
    host = [tmux, "-L", C.HOST_TMUX_SOCK]
    outer = [tmux, "-L", "jg-mac", "-f", "/dev/null"]
    home = Path(work) / "nha"
    home.mkdir(exist_ok=True)
    cbin = Path(work) / "cbin"
    cbin.mkdir(exist_ok=True)
    fake_claude = cbin / "claude"  # claude giả: ghi thư mục, chờ một dòng như claude chờ người gõ, /exit thì thoát
    fake_claude.write_text('#!/bin/sh\necho "$PWD" >> "$HOME/claude-pwd"; echo CLAUDE-RAN; read x; echo "CLAUDE-EXIT $x"\n')
    fake_claude.chmod(0o755)
    (home / ".profile").write_text(f"PATH={shlex.quote(str(cbin))}:$PATH; export PATH\n")
    env = {**os.environ, "HOME": str(home), "SHELL": "/bin/sh", "TMUX_TMPDIR": work}
    env.pop("TMUX", None)
    d = Path(work) / "thư mục 'claude' \"x\""
    d.mkdir()
    seen = lambda cmd: subprocess.run(cmd, capture_output=True, text=True).stdout
    ran = lambda: (home / "claude-pwd").read_text().splitlines() if (home / "claude-pwd").exists() else []
    orig_sock, orig_tmux = C.SSH_SOCK, C.TMUX
    C.SSH_SOCK, C.TMUX = "jg-mac", tmux
    C.ssh_sessions["h"] = {"phien": "o", "ma": "m-claude"}
    try:
        stop(outer)
        stop(host)
        old = C.host_tmux_prefix("h") + "99"  # phiên cũ không ai nối của Mac này: tab thường sẽ nhận, tab Claude thì không
        subprocess.run([*host, "new-session", "-d", "-s", old, "sleep 120"], env=env, check=True)
        subprocess.run([*outer, "new-session", "-d", "-s", "o", "-x", "120", "-y", "30", "sleep 120", ";", *C.HOST_MARK_HOOK], env=env, check=True)
        check("AC-119", "/ssh/tab lam claude mở tab mới, đặt tên claude kèm tên thư mục", C.ssh_tabs("h", "claude", "", str(d)).get("ok") is True
              and wait(lambda: len(C.ssh_tmux().get("o", [])) == 2) and C.ssh_tmux()["o"][1]["ten"] == C.claude_tab_name(str(d)))
        pane = C.ssh_tmux()["o"][1]["pane"]
        mine = C.host_tmux_name("h", pane)
        check("AC-119", "Host có tmux: phiên mới trên Host ở đúng thư mục, claude chạy ở đó sau khi shell đọc ~/.profile (PATH của shell tương tác)",
              wait(lambda: ran() == [str(d)], 12) and "CLAUDE-RAN" in seen([*host, "capture-pane", "-p", "-t", f"={mine}:"]))
        check("AC-119", "không nhận phiên cũ không ai nối, Mac không gõ thêm lần nữa (mốc tmux)", old in sessions() and sessions()[old][0] == "0"
              and not C.claude_on_shell(pane, 2) and seen([*host, "capture-pane", "-p", "-t", f"={mine}:"]).count("CLAUDE-RAN") == 1)
        subprocess.run([*host, "send-keys", "-t", f"={mine}:", "-l", "/exit"]); subprocess.run([*host, "send-keys", "-t", f"={mine}:", "Enter"])
        subprocess.run([*host, "send-keys", "-t", f"={mine}:", "-l", "echo SHELL-OK $PWD"]); subprocess.run([*host, "send-keys", "-t", f"={mine}:", "Enter"])
        check("AC-119", "thoát claude thì còn shell ở thư mục đó, tab và phiên còn nguyên",
              wait(lambda: f"SHELL-OK {d}" in seen([*host, "capture-pane", "-p", "-t", f"={mine}:"])) and "CLAUDE-EXIT /exit" in seen([*host, "capture-pane", "-p", "-t", f"={mine}:"])
              and sessions().get(mine, ("",))[0] == "1" and len(C.ssh_tmux()["o"]) == 2)
        subprocess.run([*outer, "respawn-pane", "-k", "-t", pane, C.terminal_command("h", str(d))], check=True)
        time.sleep(1.5)
        check("AC-119", "Reconnect cùng pane nối lại đúng phiên đó, không chạy claude lần nữa", sessions().get(mine, ("",))[0] == "1" and ran() == [str(d)])
        stop(outer)
        stop(host)
        (home / "claude-pwd").unlink()

        # Host không có tmux: lệnh Host báo mốc shell, cầu gõ claude vào pane ở Mac khi shell đã in dấu nhắc.
        for x in ("rm", "cat"):
            if shutil.which(x) and not (bin_dir / x).exists():
                (bin_dir / x).symlink_to(shutil.which(x))
        no_tmux = {**env, "PATH": str(bin_dir), "SHELL": str(bin_dir / "sh")}
        subprocess.run([*outer, "new-session", "-d", "-s", "o", "-x", "120", "-y", "30", C.terminal_command("h", str(d), True), ";", *C.HOST_MARK_HOOK], env=no_tmux, check=True)
        pane = C.ssh_tmux()["o"][0]["pane"]
        check("AC-119", "Host không có tmux: cầu chờ mốc shell rồi gõ claude, claude chạy ở đúng thư mục", C.claude_on_shell(pane, 10) and wait(lambda: ran() == [str(d)])
              and C.ssh_tmux()["o"][0]["host"] == "shell")
        subprocess.run([*outer, "send-keys", "-t", pane, "-l", "/exit"]); subprocess.run([*outer, "send-keys", "-t", pane, "Enter"])
        subprocess.run([*outer, "send-keys", "-t", pane, "-l", "echo SHELL-OK"]); subprocess.run([*outer, "send-keys", "-t", pane, "Enter"])
        check("AC-119", "Host không có tmux: thoát claude còn shell", wait(lambda: "SHELL-OK" in seen([*outer, "capture-pane", "-p", "-t", pane]).replace("echo SHELL-OK", "")))
        stop(outer)
        (home / "claude-pwd").unlink()

        C.HOST_KEEP = False  # CAU_SSH_GIU=0: không mốc, cầu gõ khi shell đã in ra màn
        subprocess.run([*outer, "new-session", "-d", "-s", "o", "-x", "120", "-y", "30", C.terminal_command("h", str(d), True)], env=env, check=True)
        pane = C.ssh_tmux()["o"][0]["pane"]
        check("AC-119", "CAU_SSH_GIU=0: cầu gõ claude vào shell thường ở đúng thư mục, PATH từ ~/.profile", C.claude_on_shell(pane, 10) and wait(lambda: ran() == [str(d)]))
        stop(outer)
        check("AC-119", "tab đã đóng thì cầu không gõ gì", C.claude_on_shell(pane, 1) is False)

        # Host dùng zsh (Mac): `=chữ` trần là equals expansion, «zsh: chữ not found». Mọi đích =phiên gửi Host phải nằm trong nháy (lộ ra ở e2e AC-189 trên Mac)
        zsh_ok = [x for x in (C.script_host_tmux_command("jig-a-1"), C.script_host_tmux_cwd(["jig-a-1"]), C.script_host_tmux_kill(["jig-a-1"])) if re.search(r"-t =", x)]
        check("AC-189", "đích =phiên gửi Host luôn trong nháy đơn (zsh không đọc thành tên lệnh)", not zsh_ok, repr(zsh_ok))
        # AC-189 (FR-90): ⌘W, nút đỏ ở cửa sổ phụ đóng tab; trước đó hỏi Host tab có đang chạy lệnh không (tmux trên Host, qua master)
        C.HOST_KEEP = True
        orig_master = C.pid_master
        C.pid_master = lambda h: 42
        C.ssh_sessions["h"] = {"phien": "web-h", "ma": "m", "p": None}
        try:
            n_ranh, n_ban = C.host_tmux_name("h", "%71"), C.host_tmux_name("h", "%72")
            subprocess.run([*host, "-f", "/dev/null", "new-session", "-d", "-s", n_ranh, "/bin/sh"], env=env, check=True)
            subprocess.run([*host, "-f", "/dev/null", "new-session", "-d", "-s", n_ban, "/bin/sh"], env=env, check=True)
            subprocess.run([*host, "send-keys", "-t", "=" + n_ban + ":", "sleep 300", "Enter"], env=env, check=True)  # như người gõ: shell tương tác đưa lệnh ra nhóm tiền cảnh riêng
            cur = lambda n: subprocess.run([*host, "display-message", "-p", "-t", "=" + n + ":", "#{pane_current_command}"], env=env, capture_output=True, text=True).stdout.strip()
            wait(lambda: cur(n_ranh) and cur(n_ban) == "sleep")  # vừa dựng phiên: sh chưa kịp exec sleep
            k = C.tab_running("h", {"pane": "%71"}, False)
            check("AC-189", "shell rảnh trên Host: ranh, không phải tab cuối", k["ok"] and k["cuoi"] is False and k["ranh"] is True and k["lenh"] in C.SHELLS, repr(k))
            k = C.tab_running("h", {"pane": "%72"}, True)
            check("AC-189", "đang chạy sleep: không rảnh, nêu tên lệnh; tab cuối thì cuoi", {x: k[x] for x in ("ok", "cuoi", "ranh", "lenh")} == {"ok": True, "cuoi": True, "ranh": False, "lenh": "sleep"}, repr(k))
            k = C.tab_running("h", {"pane": "%79"}, False)
            check("AC-189", "không có phiên trên Host (Host không có tmux hay tab đã đổi): không biết, không coi là rảnh", k["ranh"] is None)
            C.pid_master = lambda h: 0
            check("AC-189", "không có master: không mở kết nối mới, không biết", C.tab_running("h", {"pane": "%71"}, False)["ranh"] is None)
            C.pid_master = lambda h: 42
            C.HOST_KEEP = False
            check("AC-189", "CAU_SSH_GIU=0 (không tmux trên Host): không biết", C.tab_running("h", {"pane": "%71"}, False)["ranh"] is None)
            C.HOST_KEEP = True
            slow = Path(work) / "ssh-cham"
            slow.write_text('#!/bin/sh\nsleep 5\n')
            slow.chmod(0o755)
            orig_bin, C.SSH_BIN = C.SSH_BIN, str(slow)
            t0 = time.time()
            k = C.tab_running("h", {"pane": "%71"}, False)
            check("AC-189", "Host không trả lời: thôi sau 1,5 s, không biết", k["ranh"] is None and time.time() - t0 < 2.5)
            C.SSH_BIN = orig_bin
        finally:
            C.pid_master = orig_master
    finally:
        C.HOST_KEEP = True
        C.SSH_SOCK, C.TMUX = orig_sock, orig_tmux
        C.ssh_sessions.pop("h", None)
        stop(outer)
        stop(host)

check("AC-649", "gitlab-login giả không bị gọi lần nào: mở tab không đăng nhập (AC-672)", not gl_calls.exists(),
      gl_calls.read_text() if gl_calls.exists() else "")

bridge = bridge_source()  # trang SSH (End on Host…, tren_host:true, báo lỗi): tests/ssh_hanh_vi.test.cjs
check("AC-114", "cầu báo trang có giữ chạy trên Host hay không", '"giu_host": host_tmux.HOST_KEEP' in bridge)
check("AC-114", "chỉ đúng true mới tắt trên Host", 'd.get("tren_host") is True' in bridge)

print(f"ssh_giu: {'HONG ' + ' '.join(sorted(set(broken_set))) if broken_set else 'đủ'}")
sys.exit(1 if broken_set else 0)
