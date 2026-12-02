"""FR-107, FR-111: Ask Claude about a failure. Trang (Jenkins) dựng câu hỏi từ đúng thứ đang hiện trên màn: job, số build, stage, dòng log.
Cầu mở một tab Claude ở thư mục Explorer của Host đang chọn (cùng đường AC-119, AC-182), chờ Claude hiện ô nhập rồi dán câu hỏi
bằng bracketed paste. Jig không bao giờ bấm Enter: người dùng đọc câu hỏi rồi tự gửi. Chưa thấy ô nhập của Claude sau WAIT giây
(hỏi tin cậy thư mục, chưa đăng nhập, Host chậm) thì không dán mù vào màn đó: chép câu hỏi vào clipboard và nói rõ."""

from __future__ import annotations

import subprocess
import time

from cau import activity, config
from cau.claude import LINE_MAX, READY, SECRET, TEXT_MAX, question, scrub  # noqa: F401  dùng chung với Argo (FR-215)
from man.ssh.cau import copy_paste, mac_tmux, sessions

WAIT = 30


def tm(*a: str, data: bytes | None = None) -> subprocess.CompletedProcess:
    return subprocess.run([config.TMUX, "-L", config.SSH_SOCK, *a], input=data, capture_output=True, timeout=5)


def to_clipboard(text: str) -> bool:
    try:
        return subprocess.run([copy_paste.PBCOPY], input=text.encode(), capture_output=True, timeout=5).returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return False


def ask_claude(host: str, text: str, directory: str = "", wait: float | None = None) -> dict:
    with sessions.ssh_lock:
        if host not in sessions.ssh_sessions:
            return {"loi": "Open the Host first."}
    q = question(text)
    if not q:
        return {"loi": "There is no question to ask."}
    r = mac_tmux.ssh_tabs(host, "claude", directory=directory)  # cùng kiểm đường, số tab tối đa như nút Claude
    if r.get("loi") or not r.get("pane"):
        return {"loi": r.get("loi") or "tmux could not do this."}
    pane, end = r["pane"], time.time() + (WAIT if wait is None else wait)
    try:
        while time.time() < end:
            v = tm("capture-pane", "-p", "-t", pane)
            if v.returncode:
                return {"loi": "The Claude tab closed before it was ready."}
            if READY.search(v.stdout.decode("utf-8", "replace")):
                break
            time.sleep(0.3)
        else:
            ok = to_clipboard(q)
            return {"loi": f"Claude did not show its prompt within {int(WAIT if wait is None else wait)} s, so Jig did not type into it. "
                    + ("Your question is on the clipboard: press Cmd+V in the Claude tab." if ok else "Copying the question also failed."), "chep": ok}
        time.sleep(0.4)  # ô nhập vừa vẽ xong: cho Claude bật bracketed paste trước khi dán
        a = tm("load-buffer", "-b", "jig-hoi", "-", data=q.encode())
        b = a if a.returncode else tm("paste-buffer", "-p", "-d", "-b", "jig-hoi", "-t", pane)
    except (OSError, subprocess.TimeoutExpired):
        return {"loi": "tmux did not respond."}
    if b.returncode:
        ok = to_clipboard(q)
        return {"loi": "Could not type into the Claude tab. " + ("Your question is on the clipboard." if ok else ""), "chep": ok}
    activity.log_event("SSH-CLAUDE", f"{host} {q.count(chr(10)) + 1} lines")  # chỉ số dòng, không ghi nội dung
    return {"ok": True, "dong": q.count("\n") + 1}
