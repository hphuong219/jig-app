"""Tìm tên tệp và tìm chữ trên Host, huỷ được (AC-24, AC-25)."""

from __future__ import annotations

import re
import shlex
import subprocess
import threading

from man.ssh.cau import files, remote_run, sessions


SSH_SEARCH_SECONDS = 30
SSH_NAME_LIMIT = 20000
SSH_RESULT_LIMIT = 500
SSH_SEARCH_EXPIRE = "__FA_HET_TIM__"
ssh_search_running: dict = {}


def script_search(path: str, command: str) -> str:
    """Tìm trên Host mà không để lại tiến trình. Cả nhóm tiến trình dừng khi xong, khi hết giờ, hoặc khi ssh ở Mac bị huỷ (stdin đóng).
    Lệnh chạy nền có stdin là /dev/null, nên phải giữ stdin thật ở fd 3 trước.
    head và cut giữ kết quả trong bộ đệm tới khi thoát, chết theo TERM là mất sạch. `giu` cho chúng bỏ qua TERM: phần tìm chết, chúng nhận EOF rồi xả hết.
    Mốc hết giờ in trong trap, chạy sau khi lệnh tìm đã xong, nên không chen vào giữa một dòng."""
    return (f"cd -- {shlex.quote(path)} || exit 3; giu() {{ trap '' TERM; exec \"$@\"; }}; trap \"printf '\\n{SSH_SEARCH_EXPIRE}\\n'; exit 0\" TERM; exec 3<&0; "
            f"( sleep {SSH_SEARCH_SECONDS}; kill -TERM 0 ) & "
            "( cat <&3 >/dev/null; kill -TERM 0 ) & "
            f"{command}; trap 'exit 0' TERM; kill -TERM 0")


def ssh_cancel_search(host: str) -> dict:
    with sessions.ssh_lock:
        p = ssh_search_running.pop(host, None)
    if p:
        p.huy = True
        p.terminate()
    return {"ok": True}


def parse_search(text: str, kind: str, overflow: int) -> dict:
    line = [x.rstrip("\r") for x in text.split("\n") if x.strip()]
    expire = SSH_SEARCH_EXPIRE in line
    line = [x for x in line if x != SSH_SEARCH_EXPIRE]
    cut = len(line) > overflow
    line = line[:overflow]
    if kind in ("ten", "thu_muc"):
        return {"ds": sorted((x[2:] if x.startswith("./") else x for x in line if x != "."), key=files.natural_path), "cat": cut, "het": expire}
    is_match = (re.match(r"(?:\./)?(.+?):(\d+):(.*)", x) for x in line)
    found = [{"tep": m[1], "dong": int(m[2]), "chu": m[3].strip()[:300]} for m in is_match if m]
    return {"ds": sorted(found, key=lambda x: (files.natural_path(x["tep"]), x["dong"])), "cat": cut, "het": expire}


def ssh_search(host: str, path: str, kind: str, q: str = "") -> dict:
    """Cmd+P và Cmd+Shift+R lấy danh sách tệp hoặc thư mục một lần rồi lọc ở Mac. Cmd+Shift+F tìm chữ. Mỗi Host chỉ một lệnh tìm, không ghi từ khoá ra đâu."""
    if host not in sessions.ssh_sessions:
        return {"loi": "The Session has closed."}
    if not path.startswith("/") or not files.valid_path(path) or kind not in ("ten", "thu_muc", "chu") or (kind == "chu" and not (q and len(q) <= 200 and files.valid_path(q))):
        return {"loi": "Invalid search."}
    overflow = SSH_RESULT_LIMIT if kind == "chu" else SSH_NAME_LIMIT
    # stdbuf: find và grep cũng giữ bộ đệm, chết là mất các dòng đã thấy. Host không có stdbuf thì mất tối đa một bộ đệm.
    command = "b=; command -v stdbuf >/dev/null 2>&1 && b='stdbuf -oL'; " + (rf"nice -n 10 $b find . \( -name .git -o -name node_modules \) -prune -o -type {'f' if kind == 'ten' else 'd'} -print 2>/dev/null" if kind != "chu" else
            f"nice -n 10 $b grep -rnIiF --exclude-dir=.git --exclude-dir=node_modules -e {shlex.quote(q)} . 2>/dev/null | giu cut -c1-400") + f" | giu head -n {overflow + 1}"
    ssh_cancel_search(host)
    try:
        p = subprocess.Popen(remote_run.ssh_commands(host, script_search(path, command)), stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=remote_run.clean_env())
    except OSError as e:
        return {"loi": "Could not run ssh: " + type(e).__name__}
    p.huy = False
    with sessions.ssh_lock:
        ssh_search_running[host] = p
    timer = threading.Timer(SSH_SEARCH_SECONDS + 8, p.kill)  # mạng im lặng: lệnh trên Host tự dừng, phía Mac không được chờ mãi
    timer.daemon = True
    timer.start()
    try:
        out, err = p.stdout.read(), p.stderr.read()
        rc = p.wait()
    finally:
        timer.cancel()
        p.stdin.close()
        p.stdout.close()
        p.stderr.close()
        with sessions.ssh_lock:
            if ssh_search_running.get(host) is p:
                del ssh_search_running[host]
    if p.huy:
        return {"huy": True}
    if rc < 0:
        return {"loi": "The Host did not respond."}
    body, error = remote_run.ssh_read(rc, out, err)
    return {"loi": error} if error else parse_search(body.decode("utf-8", "replace"), kind, overflow)
