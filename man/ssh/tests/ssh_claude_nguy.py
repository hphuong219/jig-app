#!/usr/bin/env python3
"""AC-639 (FR-300, D-122) phần cầu: POST /ssh/tab lam:'claude-nguy' mở tab Claude chạy hằng `claude --dangerously-skip-permissions`.

- Lệnh là hằng ghép sau CLAUDE_COMMAND, không bao giờ ghép thư mục hay tên tab; ở Host có tmux đi thành MỘT đối số của send-keys -l
  (tmux nối `-l a b` liền không dấu cách: tách hai là Host gõ claude--dangerously-skip-permissions). Đo bằng cách chạy thật lệnh Host
  dưới /bin/sh với tmux giả ghi argv.
- Không tmux (claude_on_shell) cũng gửi một đối số. Tên tab «claude ⚠ · <dir>», vẫn bắt đầu bằng claude, tối đa 40 ký tự.
- Cùng kiểm Phiên, đường, số tab như lam:'claude'. Ghi nhật ký cầu SSH-CLAUDE-NGUY khi tạo tab được; lam:'claude' và Ask Claude không mang cờ.
Không cần Host hay tmux thật.

    python3 man/ssh/tests/ssh_claude_nguy.py
"""
import os
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
TMP = Path(os.path.realpath(tempfile.mkdtemp(prefix="jcn")))
os.environ["CAU_SSH_DK"] = str(TMP / "dk")
os.environ["CAU_SSH_CONFIG"] = str(TMP / "ssh" / "config")
os.environ["CAU_NHAT_KY"] = str(TMP / "nk.log")
os.environ["CAU_THAO_TAC"] = str(TMP / "tt.jsonl")
os.environ.pop("CAU_CLAUDE_LENH", None)
# AC-644: lệnh Host của tab Claude khi công tắc GitLab bật chỉ gõ claude sau khi có token. Biến này lọt từ shell (vd sau e2e_gitlab_login.sh) thì
# lệnh Host tìm thấy một gitlab-login và hai phép chạy thật của AC-639 đỏ: tệp tự đặt lệnh đăng nhập ở từng phép (GITLAB_LOGIN_COMMAND), không đọc môi trường.
os.environ.pop("CAU_GITLAB_LOGIN_LENH", None)
from cau import config  # noqa: E402
from man.ssh.cau import ROUTES, ask, host_tmux, mac_tmux, sessions, terminal  # noqa: E402

SKIP = "--dangerously-skip-permissions"
broken_set = []


def check(code: str, name: str, correct: bool) -> None:
    print(("ok   " if correct else "HONG ") + f"{code} {name}")
    if not correct:
        broken_set.append(code)


def log_lines() -> list[str]:
    f = Path(os.environ["CAU_NHAT_KY"])
    return f.read_text(encoding="utf-8").splitlines() if f.exists() else []


def run_host_script(script: str, claudecode: bool = False) -> list[list[str]]:
    """Chạy lệnh Host bằng /bin/sh như ssh chạy trên Host, tmux giả ghi argv mỗi lần gọi (một đối số một dòng, lần gọi cách nhau bằng ---)."""
    fb = TMP / "fb"
    fb.mkdir(exist_ok=True)
    rec = TMP / "argv.log"
    rec.write_text("")
    (fb / "tmux").write_text(
        "#!/bin/sh\n"
        f'for a in "$@"; do printf "%s\\n" "$a" >> {shlex.quote(str(rec))}; done; echo --- >> {shlex.quote(str(rec))}\n'
        'case " $* " in *" has-session "*) exit 1;; *" capture-pane "*) echo "$ ";; esac; exit 0\n')
    (fb / "tmux").chmod(0o755)
    home = TMP / "nha"
    home.mkdir(exist_ok=True)
    env = {"PATH": f"{fb}:/usr/bin:/bin", "HOME": str(home), "SHELL": "/bin/sh", **({"CLAUDECODE": "1"} if claudecode else {})}
    subprocess.run(["/bin/sh", "-c", script, "jig", "7"], env=env, stdin=subprocess.DEVNULL, capture_output=True, timeout=30)
    calls, cur = [], []
    for line in rec.read_text().splitlines():
        if line == "---":
            calls.append(cur)
            cur = []
        else:
            cur.append(line)
    return calls


def nguy_in(command: str) -> bool:
    """Lệnh của tab mang CLAUDE_SKIP: ngay trong lệnh, hoặc trong tệp lệnh Host mà lệnh trỏ tới (AC-644: có pha GitLab thì lệnh Host dài, đi qua tệp)."""
    f = terminal.host_command_file("srv", "/srv/app", "nguy")
    return SKIP in command or (str(f) in command and SKIP in f.read_text(encoding="utf-8"))


def sent_keys(calls: list[list[str]]) -> list[list[str]]:
    return [c[5:] for c in calls if c[5:6] == ["send-keys"]]  # j(): "$t" -u -L jig -f /dev/null <lệnh> (bind ... send-keys -X của o() không tính)


odd_dir = "/srv/thư mục 'a\" $(x) `y` --dangerously"
try:
    # 1. Hằng
    check("AC-639", "hằng CLAUDE_SKIP là CLAUDE_COMMAND + cờ; claude_command: chỉ 'nguy' mang cờ",
          host_tmux.CLAUDE_SKIP == "claude " + SKIP and host_tmux.claude_command("nguy") == host_tmux.CLAUDE_SKIP
          and host_tmux.claude_command(True) == host_tmux.claude_command("claude") == "claude")

    # 2. Lệnh Host có tmux: một đối số của send-keys -l, thư mục không lọt vào lệnh
    nguy = host_tmux.script_host_tmux("h", odd_dir, "nguy")
    thuong = host_tmux.script_host_tmux("h", odd_dir, True)
    check("AC-639", "lệnh Host nguy gõ `-l 'claude --dangerously-skip-permissions';` đúng một lần; tab Claude thường không có cờ",
          nguy.count(f"-l 'claude {SKIP}'; j send-keys -t \"=$n:\" Enter;") == 1 and SKIP not in thuong.replace(shlex.quote(odd_dir), "")
          and nguy == thuong.replace("-l claude;", f"-l 'claude {SKIP}';"))
    pane_t = "=jig-" + host_tmux.mac_id() + "-" + host_tmux.machines.session_name("h") + "-7:"
    want_nguy = [["send-keys", "-t", pane_t, "-l", "claude " + SKIP], ["send-keys", "-t", pane_t, "Enter"]]
    gl_fail = TMP / "gl-hong"  # gitlab-login giả: đăng nhập hỏng (thoát 1), không bao giờ gọi lệnh thật
    gl_fail.write_text("#!/bin/sh\nexit 1\n")
    gl_fail.chmod(0o755)
    orig_gl = host_tmux.GITLAB_LOGIN_COMMAND
    try:
        # Công tắc GitLab TẮT: lệnh như trước AC-642. BẬT mà Host không có gitlab-login, hay có CLAUDECODE: ngoại lệ AC-644 Authority duyệt, vẫn gõ ngay.
        for label, gl, login, cc in (("công tắc GitLab tắt", False, orig_gl, False), ("công tắc bật, Host không có gitlab-login", True, "/khong-co/gitlab-login", False),
                                     ("công tắc bật, có CLAUDECODE", True, str(gl_fail), True)):
            host_tmux.GITLAB_LOGIN_COMMAND = login
            calls = run_host_script(host_tmux.script_host_tmux("h", odd_dir, "nguy", gitlab=gl), cc)
            check("AC-639", f"chạy lệnh Host thật bằng /bin/sh ({label}): send-keys -l nhận MỘT đối số `claude --dangerously-skip-permissions` rồi Enter, trước attach",
                  sent_keys(calls) == want_nguy and any("attach" in c for c in calls))
            keys_thuong = sent_keys(run_host_script(host_tmux.script_host_tmux("h", odd_dir, True, gitlab=gl), cc))
            check("AC-639", f"tab Claude thường (lam:'claude') vẫn gõ đúng `claude`, không cờ ({label})", [k[-1] for k in keys_thuong] == ["claude", "Enter"])
        # AC-644: Host có gitlab-login, đăng nhập hỏng: không gõ claude ở cả hai kiểu tab (phần đăng nhập thành công đo ở ssh_gitlab_login.py với tmux thật)
        host_tmux.GITLAB_LOGIN_COMMAND = str(gl_fail)
        hong = [run_host_script(host_tmux.script_host_tmux("h", odd_dir, k, gitlab=True)) for k in ("nguy", True)]
        check("AC-644", "công tắc bật, gitlab-login có mà đăng nhập hỏng: tab Skip Permissions và tab Claude thường đều không gõ gì, vẫn vào phiên",
              all(sent_keys(c) == [] and any("attach" in x for x in c) for c in hong))
    finally:
        host_tmux.GITLAB_LOGIN_COMMAND = orig_gl
    check("AC-639", "tệp lệnh Host của tab nguy khác tab claude thường (tên theo hash nội dung)",
          terminal.host_command_file("h", "/srv", "nguy") != terminal.host_command_file("h", "/srv", True))
    keep = host_tmux.HOST_KEEP
    host_tmux.HOST_KEEP = False
    check("AC-639", "CAU_SSH_GIU=0: lệnh tab nguy là đúng lệnh tab thường (cầu gõ claude ở Mac)",
          terminal.terminal_command("h", odd_dir, "nguy") == terminal.terminal_command("h", odd_dir))
    host_tmux.HOST_KEEP = keep

    # 3. Tên tab
    n = mac_tmux.claude_tab_name("/srv/app/", True)
    dai = mac_tmux.claude_tab_name("/" + "x" * 80, True)
    check("AC-639", "tên tab «claude ⚠ · <dir>», không thư mục thì «claude ⚠», vẫn khớp /^claude\\b/, tối đa 40 ký tự; tab thường không ⚠",
          n == "claude ⚠ · app" and mac_tmux.claude_tab_name("/", True) == "claude ⚠" and re.match(r"claude\b", dai) and len(dai) == mac_tmux.TAB_NAME_MAX
          and dai.startswith("claude ⚠ · ") and mac_tmux.claude_tab_name("/srv/app") == "claude · app")

    # 4. Không tmux: claude_on_shell gửi một đối số
    real_run = subprocess.run
    seen = []

    def fake_run(argv, **kw):
        seen.append(argv)
        out = "%9 \n" if "display-message" in argv else "$ \n" if "capture-pane" in argv else ""
        return subprocess.CompletedProcess(argv, 0, out, "")

    host_tmux.HOST_KEEP = False
    mac_tmux.subprocess.run = fake_run
    try:
        ok = mac_tmux.claude_on_shell("%9", 2, host_tmux.claude_command("nguy"))
        ok_thuong = mac_tmux.claude_on_shell("%9", 2)
    finally:
        mac_tmux.subprocess.run = real_run
        host_tmux.HOST_KEEP = keep
    sk = [a[a.index("send-keys"):] for a in seen if "send-keys" in a]
    check("AC-639", "không tmux: cầu gõ vào pane ở Mac MỘT đối số `claude --dangerously-skip-permissions`; mặc định vẫn `claude`",
          ok and ok_thuong and sk == [["send-keys", "-t", "%9", "-l", "claude " + SKIP], ["send-keys", "-t", "%9", "Enter"],
                                      ["send-keys", "-t", "%9", "-l", "claude"], ["send-keys", "-t", "%9", "Enter"]])

    # 5. POST /ssh/tab lam:'claude-nguy': kiểm như claude, tạo tab, đặt tên, ghi nhật ký
    tmux_calls, shell_typed = [], []

    def fake_tmux(argv, **kw):
        tmux_calls.append(argv)
        return subprocess.CompletedProcess(argv, 0, "@5 %5\n" if "new-window" in argv else "", "")

    orig = {"ssh_tmux": mac_tmux.ssh_tmux, "claude_on_shell": mac_tmux.claude_on_shell}
    mac_tmux.claude_on_shell = lambda pane, wait=None, command=None, **kw: shell_typed.append((pane, command))
    items = [{"id": "@0", "dang": True, "pane": "%0", "host": "tmux", "ten": ""}]
    mac_tmux.ssh_tmux = lambda: {"web-srv": list(items)}
    mac_tmux.subprocess.run = fake_tmux
    route = ROUTES[("POST", "/ssh/tab")]

    class H:
        def _json(self, v):
            return v

    try:
        r = route(H(), {"host": "srv", "lam": "claude-nguy", "thu_muc": "/srv/app"})
        check("AC-639", "chưa có Phiên: lam:'claude-nguy' trả loi, không mở tab, không ghi nhật ký",
              r == {"loi": "The Session has closed."} and not tmux_calls and not log_lines())
        with sessions.ssh_lock:
            sessions.ssh_sessions["srv"] = {"phien": "web-srv", "cong": 1, "ma": "m", "het": 0, "han": 0, "thay": True, "luc": 0, "p": None}
        bad = [route(H(), {"host": "srv", "lam": "claude-nguy", "thu_muc": d}) for d in ("../x", "srv/app")]
        check("AC-639", "đường sai (tương đối, ..) thì loi, không mở tab", all("loi" in b for b in bad) and not tmux_calls and not log_lines())
        items[:] = [{"id": f"@{i}", "dang": False, "pane": f"%{i}", "host": "tmux", "ten": ""} for i in range(config.SSH_MAX_TABS)]
        r = route(H(), {"host": "srv", "lam": "claude-nguy", "thu_muc": "/srv/app"})
        check("AC-639", "đủ số tab tối đa thì loi như lam:'claude'", "at most" in r.get("loi", "") and not tmux_calls)
        items[:] = [{"id": "@0", "dang": True, "pane": "%0", "host": "tmux", "ten": ""}]

        r = route(H(), {"host": "srv", "lam": "claude-nguy", "thu_muc": "/srv/app"})
        nw = [a for a in tmux_calls if "new-window" in a]
        name = [a for a in tmux_calls if "set-option" in a]
        check("AC-639", "lam:'claude-nguy' mở tab: new-window chạy lệnh Host có CLAUDE_SKIP, tên tab «claude ⚠ · app», trả pane",
              r == {"ok": True, "pane": "%5"} and len(nw) == 1 and nw[0][-1] == terminal.terminal_command("srv", "/srv/app", "nguy")
              and nguy_in(nw[0][-1]) and name and name[-1][-1] == "claude ⚠ · app" and shell_typed == [("%5", "claude " + SKIP)])
        lines = log_lines()
        check("AC-639", "nhật ký cầu có đúng một dòng SSH-CLAUDE-NGUY srv /srv/app",
              len(lines) == 1 and lines[0].endswith(" SSH-CLAUDE-NGUY srv /srv/app"))

        tmux_calls.clear()
        shell_typed.clear()
        r = route(H(), {"host": "srv", "lam": "claude", "thu_muc": "/srv/app"})
        nw = [a for a in tmux_calls if "new-window" in a]
        check("AC-639", "lam:'claude' giữ `claude`: lệnh tab không có cờ, tên «claude · app», không ghi thêm dòng nguy",
              r.get("ok") is True and SKIP not in nw[0][-1] and SKIP not in terminal.host_command_text("srv", "/srv/app", True) and [a for a in tmux_calls if "set-option" in a][-1][-1] == "claude · app"
              and shell_typed == [("%5", "claude")] and len(log_lines()) == 1)

        r = route(H(), {"host": "srv", "lam": "claude-x", "thu_muc": "/srv/app"})
        check("AC-639", "lam lạ (claude-x) không mở tab", "ok" not in r and len([a for a in tmux_calls if "new-window" in a]) == 1)

        asked = []
        orig_tabs = ask.mac_tmux.ssh_tabs
        ask.mac_tmux.ssh_tabs = lambda host, op, *a, **kw: asked.append(op) or {"loi": "x"}
        try:
            ask.ask_claude("srv", "Why?", "/srv/app", wait=0.1)
        finally:
            ask.mac_tmux.ssh_tabs = orig_tabs
        check("AC-639", "Ask Claude (FR-107) vẫn mở tab bằng lam 'claude', không bao giờ 'claude-nguy'", asked == ["claude"])
    finally:
        mac_tmux.subprocess.run = real_run
        mac_tmux.ssh_tmux = orig["ssh_tmux"]
        mac_tmux.claude_on_shell = orig["claude_on_shell"]
        with sessions.ssh_lock:
            sessions.ssh_sessions.pop("srv", None)

    # 6. CAU_CLAUDE_LENH (AC-182): claude giả của e2e cũng nhận cờ, vẫn một đối số
    ma = ("import sys; sys.path.insert(0, '.'); from man.ssh.cau import host_tmux as h; "
          "print(h.CLAUDE_SKIP); print(h.script_host_tmux('h', '/srv/a', 'nguy'))")
    r = subprocess.run([sys.executable, "-c", ma], cwd=ROOT, env={**os.environ, "CAU_CLAUDE_LENH": "/tmp/jig-e2e/t/gia/claude"}, capture_output=True, text=True, timeout=30)
    out = r.stdout.splitlines()
    check("AC-639", "CAU_CLAUDE_LENH: CLAUDE_SKIP là `<đường giả> --dangerously-skip-permissions`, lệnh Host quote thành một đối số",
          out[:1] == ["/tmp/jig-e2e/t/gia/claude " + SKIP] and f"-l '/tmp/jig-e2e/t/gia/claude {SKIP}';" in "\n".join(out[1:]))
finally:
    shutil.rmtree(TMP, ignore_errors=True)

print(f"{'HONG' if broken_set else 'XONG'}: {len(broken_set)} phép hỏng")
sys.exit(1 if broken_set else 0)
