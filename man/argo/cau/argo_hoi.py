"""FR-165 Ask Claude trong ngăn Why? của Argo. Jig không có phiên terminal cục bộ như SSH, nên cầu chạy `claude` trong một phiên tmux riêng
(socket ASK_SOCK, không lẫn tab SSH của fa-cau), mở Terminal.app một cửa sổ mới gắn vào phiên đó, chờ Claude hiện ô nhập rồi dán câu hỏi
bằng bracketed paste như Ask Claude của SSH (cau/ssh/ask.py). Jig không bấm Enter: người dùng đọc câu hỏi rồi tự gửi.
Claude chạy ở một thư mục cố định (ASK_DIR) để câu hỏi tin cậy thư mục chỉ hiện lần đầu, không phải ở ~ (Claude Code hỏi lại mỗi lần).
Chưa thấy ô nhập sau WAIT giây, không mở được Terminal, không có tmux hay claude: chép câu hỏi vào clipboard và nói rõ.
Câu hỏi dựng ở cầu từ Why? (argo.why) và log mà cầu tự đọc, không tin chữ của trang; mọi chữ đã qua bộ che của cầu.
Không ghi câu hỏi xuống đĩa (bộ đệm tmux nằm trong bộ nhớ, dán xong thì xoá), Activity chỉ có env, app và số dòng. Không chặn theo vai."""

from __future__ import annotations

import os
import subprocess
import time
from pathlib import Path

import do_may

from cau import activity, config

from man.argo.cau import argo, argo_log
LOG_LINES = 50
OSASCRIPT = os.environ.get("CAU_OSASCRIPT", "/usr/bin/osascript")
ASK_SOCK = os.environ.get("CAU_HOI_SOCK", "fa-cau-hoi")
ASK_DIR = Path(os.environ.get("CAU_HOI_THU_MUC", "~/.config/fa-cau/ask-claude")).expanduser()
tmux_path = lambda: os.environ.get("CAU_HOI_TMUX") or config.TMUX  # e2e tắt tmux của SSH (CAU_TMUX=false) nhưng vẫn cần tmux cho Ask Claude
WAIT = 60  # lần đầu Claude hỏi tin cậy thư mục: người dùng cần thời gian trả lời trước khi Jig dán
TEXT = {"chep": "Jig could not copy the question to the clipboard, so it did not open Claude Code."}


PBCOPY = os.environ.get("CAU_PBCOPY", "/usr/bin/pbcopy")  # như copy_paste.PBCOPY của SSH; màn Argo không gọi mã của màn SSH (FR-215)


def to_clipboard(text: str) -> bool:
    try:
        return subprocess.run([PBCOPY], input=text.encode(), capture_output=True, timeout=5).returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return False


def claude_path() -> str:
    """Đường của `claude` như do_may tìm công cụ: CAU_CLAUDE, PATH của cầu, thư mục quen (có ~/.local/bin, ~/.claude/local), rồi PATH của login shell."""
    own = os.environ.get("CAU_CLAUDE", "")
    if own:
        return own if do_may.runs(own) else ""
    home = Path.home()
    dirs = [*os.environ.get("PATH", "").split(":"), *do_may.usual_dirs(), str(home / ".claude/local")]
    for d in [*dirs, *do_may.shell_path()]:
        p = os.path.join(d, "claude") if d else ""
        if do_may.runs(p):
            return p
    return ""


def tm(*a: str, data: bytes | None = None) -> subprocess.CompletedProcess:
    return subprocess.run([tmux_path(), "-L", ASK_SOCK, *a], input=data, capture_output=True, timeout=5)


def start_claude(path: str) -> str:
    """Phiên tmux tách rời chạy claude ở ASK_DIR. Trả tên phiên, rỗng nếu không dựng được. Không có tệp cấu hình của người dùng (-f /dev/null):
    không thanh trạng thái, cuộn bằng chuột như tab Claude của Jig."""
    if not tmux_path():
        return ""
    name = f"hoi-{int(time.time() * 1000)}"
    try:
        ASK_DIR.mkdir(parents=True, exist_ok=True)
        # tuỳ chọn chung của socket riêng này, đặt trước new-session: history-limit chỉ áp cho pane dựng sau nó
        r = subprocess.run([tmux_path(), "-f", "/dev/null", "-L", ASK_SOCK, "set-option", "-g", "history-limit", "50000", ";", "set-option", "-g", "status", "off",
                            ";", "set-option", "-g", "mouse", "on", ";", "new-session", "-d", "-s", name, "-x", "160", "-y", "45", "-c", str(ASK_DIR), path],
                           capture_output=True, timeout=5)
    except (OSError, subprocess.SubprocessError):
        return ""
    return name if r.returncode == 0 else ""


def stop_claude(name: str) -> None:
    try:
        tm("kill-session", "-t", f"={name}")
    except (OSError, subprocess.SubprocessError):
        pass


def sh(x: str) -> str:
    """Luôn đặt trong nháy đơn: shlex.quote để trần chữ «=hoi-…», mà zsh (shell của Terminal và default-shell của tmux trên Mac) đọc «=tên» thành đường của lệnh «tên»."""
    return "'" + x.replace("'", "'\"'\"'") + "'"


def attach_command(name: str) -> str:
    """Lệnh cho Terminal: gắn vào phiên; Terminal đóng thì phiên tự huỷ (destroy-unattached), claude không chạy mồ côi.
    set-option -t nhận đích pane, nên tên phiên phải có «:» ở cuối («=hoi-1» trần là «no such session»)."""
    return f"exec {sh(tmux_path())} -L {sh(ASK_SOCK)} attach -t {sh('=' + name)} ';' set-option -t {sh('=' + name + ':')} destroy-unattached on"


def type_question(name: str, q: str, wait: float) -> str:
    """Chờ ô nhập của Claude (ask.READY) rồi dán câu hỏi bằng bracketed paste, không Enter. Trả "" khi dán xong, hoặc mã lỗi: "dong" (phiên tắt),
    "cho" (hết giờ chờ ô nhập), "dan" (tmux không dán được)."""
    from cau.claude import READY
    end = time.time() + wait
    try:
        while True:
            v = tm("capture-pane", "-p", "-t", f"={name}:")
            if v.returncode:
                return "dong"
            if READY.search(v.stdout.decode("utf-8", "replace")):
                break
            if time.time() >= end:
                return "cho"
            time.sleep(0.3)
        time.sleep(0.4)  # ô nhập vừa vẽ xong: cho Claude bật bracketed paste trước khi dán
        buf = f"jig-{name}"
        a = tm("load-buffer", "-b", buf, "-", data=q.encode())
        b = a if a.returncode else tm("paste-buffer", "-p", "-d", "-b", buf, "-t", f"={name}:")
    except (OSError, subprocess.SubprocessError):
        return "dan"
    return "dan" if b.returncode else ""


def open_terminal(command: str) -> bool:
    """Terminal.app, một cửa sổ mới chạy đúng lệnh này. Lệnh chỉ có đường tmux, claude và tên phiên đã quote, không có chữ của người dùng hay của Argo."""
    script = command.replace("\\", "\\\\").replace('"', '\\"')
    try:
        r = subprocess.run([OSASCRIPT, "-e", 'tell application "Terminal"', "-e", "activate", "-e", f'do script "{script}"', "-e", "end tell"],
                           capture_output=True, timeout=15)
    except (OSError, subprocess.SubprocessError):
        return False
    return r.returncode == 0


def section(title: str, rows: list) -> list:
    return [title, *rows, ""] if rows else []


def compose(w: dict, log: list, where: str) -> str:
    """Câu hỏi bằng tiếng Anh từ những gì Jig đọc được. Mọi chữ đến từ Why? và log đã che ở cầu."""
    op = w.get("op") or {}
    head = [f"This Argo CD app on {w['env']} is {w.get('health') or 'in an unknown state'}. Here is what Jig read. What is wrong and how do I fix it?", "",
            f"App: {w['ten']} (env {w['env']}, health {w.get('health') or '-'}, sync {w.get('sync') or '-'}, revision {(w.get('ban') or '-')[:12]})"]
    if w.get("chu"):
        head.append(f"Health message: {w['chu']}")
    sync = [f"Phase {op.get('pha') or '-'}, started {op.get('bat_dau') or '-'}, finished {op.get('xong') or '-'}" + (f", by {op['ai']}" if op.get("ai") else "")
            + (f": {op['chu']}" if op.get("chu") else "")] if op.get("pha") or op.get("chu") else []
    sync += [f"- {x['kind']} {x['ten']} failed: {x['chu']}" for x in op.get("hong") or []]
    bad = [f"- {x['kind']} {x['ten']}" + (f" ({x['ns']})" if x.get("ns") else "") + f" {x['health']}" + (f": {x['chu']}" if x.get("chu") else "") for x in w.get("hong") or []]
    warn = [f"- {x['luc']} {x['ly_do']} {x['kind']}/{x['ten']}" + (f" (x{x['so']})" if int(x.get("so") or 1) > 1 else "") + f": {x['chu']}" for x in w.get("canh") or []]
    return "\n".join([*head, "", *section("Last sync:", sync), *section("Unhealthy resources:", bad), *section("Warnings in the last hour:", warn),
                      *section(f"Last {len(log)} log lines of {where}:", log)]).strip()


def ask(app: str, pod: str = "", container: str = "", previous: bool = False) -> dict:
    """POST /argo/hoi: dựng câu hỏi, chép clipboard, mở Claude Code trong Terminal. App ngoài bảng: từ chối như Why?, trừ app vừa tìm thấy (AC-552, chỉ đọc)."""
    from cau.claude import question
    env, refuse, _ = argo.read_target_doc(app)
    if refuse:
        return refuse
    w = argo.why(app, doc=True)
    if w.get("loi"):
        return w
    log, where = [], ""
    if pod or container:
        t, refuse = argo_log.target(app, pod, container, doc=True)
        if refuse:
            return refuse
        for kind, x in argo_log.lines(t, previous, LOG_LINES):
            if kind == "het":
                break
            log.append(argo_log.shown(x)[0][:500])  # câu hỏi có trần 32 000 ký tự (ask.question): dòng log dài không được chiếm hết
        where = f"pod {pod}, container {container}" + (", previous run" if previous else "")
    q = question(compose(w, log, where))
    n = q.count("\n") + 1
    path = claude_path()
    name = start_claude(sh(path)) if path else ""
    opened = bool(name) and open_terminal(attach_command(name))
    if name and not opened:
        stop_claude(name)
    typed = type_question(name, q, WAIT) if opened else "khong"
    if path and not tmux_path():  # không có tmux (Setup chưa tìm thấy): mở claude thẳng trong Terminal, câu hỏi ở clipboard như trước
        opened, typed = open_terminal(sh(path)), "tmux"
    copied = False
    if typed:
        copied = to_clipboard(q)
        if not copied and not opened:
            return {"loi": "chep", "cau": TEXT["chep"]}
    activity.log_event("ARGO-CLAUDE", f"{env} {app} {n} lines")  # chỉ số dòng, không nội dung
    clip = f"Your question ({n} lines) is on the clipboard" if copied else f"Copying your question ({n} lines) also failed"
    if not typed:
        text = f"Claude Code is open in Terminal with your question ({n} lines) typed in. Read it, then press Return to send."
    elif typed == "tmux" and opened:
        text = f"Claude Code is opening in Terminal. {clip}: press ⌘V, then Return."
    elif typed == "cho":
        text = f"Claude Code is open in Terminal but did not show its prompt within {WAIT} s, so Jig did not type into it. {clip}: press ⌘V in Claude, then Return."
    elif typed in ("dong", "dan"):
        text = ("Claude Code closed before Jig could type into it. " if typed == "dong" else "Jig could not type into Claude Code. ") + f"{clip}."
    elif path:
        text = f"Jig could not open Terminal. {clip}: open Claude Code and press ⌘V."
    else:
        text = f"Claude Code is not installed on this Mac, so Jig did not open Terminal. {clip}."
    return {"ok": True, "dong": n, "dan": not typed, "chep": copied, "mo": opened, "cau": text}
