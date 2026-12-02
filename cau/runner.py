"""Gọi skill, phân loại lỗi, bộ đệm đọc theo Project (FR-133)."""

from __future__ import annotations

import json
import os
import re
import signal
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

import cai_dat
import du_an

from cau import config, owner


JK = os.environ.get("CAU_JENKINS_PY", str(Path(config.BRIDGE_FILE).resolve().parent / "jenkins_cfm.py"))
memory: dict[str, tuple[float, object]] = {}  # khoá có mã Project ở đầu, xem counter_lock
read_ok: dict[str, str] = {}  # lần đọc được gần nhất của từng nguồn, để màn lỗi nói dữ liệu cũ tới đâu
WRITES = {"answer", "trigger", "autoapprove", "mr-duyet", "mr-gop", "tao-tag"}  # lệnh ghi của jenkins_cfm.py


def run(*params_of: str, limit: int = 300, project: str = "", env: dict | None = None) -> tuple[int, str]:
    """`env`: biến thêm cho riêng tiến trình con này (token đang thử, chưa lưu). Tiến trình con chạy ở Project của phạm vi qua JIG_DU_AN (FR-133). `project` (FR-50): nêu đích danh, Project đang dùng không đổi."""
    if params_of[0] in WRITES:
        owner.need_scope()
    if not (config.SKILLS / "jenkins/scripts/jenkins.py").is_file():
        return 127, config.MISSING_SKILL
    try:
        r = subprocess.run([sys.executable, JK, *params_of], capture_output=True, text=True, timeout=limit, cwd=str(config.ROOT),
                           env=owner.child_env(project, **(env or {})))
    except subprocess.TimeoutExpired:
        return 124, f"Not finished after {limit} s: {' '.join(params_of[:3])}\n"
    return r.returncode, cai_dat.trim_guide(r.stdout + r.stderr, "Jenkins or GitLab token is missing or rejected. Open Setup.")


def kill_group(p: subprocess.Popen) -> None:
    """Giết cả nhóm tiến trình của `live` (con và cháu)."""
    try:
        os.killpg(p.pid, signal.SIGKILL)
    except (ProcessLookupError, PermissionError):
        pass


def live(cmd: list, limit: int, line, started=None, stdin: str = "", **kw) -> tuple[int, str, str]:
    """Chạy tiến trình con trong nhóm riêng, đọc stdout từng dòng: `JIG_TIEN {json}` đưa vào line(dict), dòng khác gom lại. started(p) nhận tiến trình để huỷ được.
    Hết giờ thì giết cả nhóm và trả 124. Trả (rc, stdout, stderr)."""
    with tempfile.TemporaryFile("w+", encoding="utf-8", errors="replace") as err:
        p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=err, text=True, encoding="utf-8", errors="replace", start_new_session=True, **kw)
        late = threading.Event()
        timer = threading.Timer(limit, lambda: (late.set(), kill_group(p)))
        timer.daemon = True
        timer.start()
        out = []
        try:
            if started:
                started(p)
            try:
                p.stdin.write(stdin)
                p.stdin.close()
            except OSError:  # con chết trước khi đọc hết stdin: mã thoát nói lý do
                pass
            for raw in p.stdout:
                if raw.startswith("JIG_TIEN "):
                    try:
                        line(json.loads(raw[9:]))
                    except ValueError:
                        pass
                else:
                    out.append(raw)
            p.wait()
        finally:
            timer.cancel()
            if p.poll() is None:
                kill_group(p)
                p.wait()
            p.stdout.close()
        err.seek(0)
        return 124 if late.is_set() else p.returncode, "".join(out), err.read()


def run_live(*params_of: str, limit: int, line, started=None) -> tuple[int, str, str]:
    """Như run() cho lệnh đọc của jenkins_cfm.py, có tiến độ và huỷ được."""
    if not (config.SKILLS / "jenkins/scripts/jenkins.py").is_file():
        return 127, config.MISSING_SKILL, ""
    return live([sys.executable, JK, *params_of], limit, line, started, cwd=str(config.ROOT), env=owner.child_env())


JIG_ERROR = re.compile(r"^JIG_LOI (\w+) (\d+)\s*$", re.M)  # jenkins_cfm.py in dòng này khi lệnh đọc lỗi
HTTP_NUM = re.compile(r"(?:HTTP|GitLab) (\d{3}|-|0)(?=[\s:]|$)")
NETWORK_DOWN = re.compile(r"URLError|Connection refused|nodename nor servname|Name or service not known|Network is unreachable|No route to host")
BRIDGE_ERROR = {
    "thieu": config.MISSING_SKILL.strip(),
    "het_han": "The {n} token is missing, expired or rejected. Open Setup.",
    "quyen": "{n} refused: your account does not have permission for this. {ai}",  # FR-110: nêu hệ thống từ chối và ai cấp quyền
    "khong_toi": "Cannot reach {n}. Check your VPN or network.",
    "qua_gio": "{n} did not answer in time.",
    "khong_ro": "No answer from {n}, so the result is unknown: it may have gone through. Check it in {n} before trying again.",
    "tu_choi": "{n} refused the request (HTTP {ma}).",
    "loi": "{n} returned an unexpected error.",
    "khong_du_an": du_an.GONE,  # tiến trình con không thấy Project trong JIG_DU_AN: thoát, không chạy ở Project khác
    "sai_cum": "Jig stopped before sending a {n} token to the other cluster's address. Nothing was sent. Check Jenkins URL and Jenkins PROD URL in Setup.",  # FR-122
    "chua_dat": "{n} PROD: Not set. Add its address in Setup › General. Nothing was sent.",  # FR-172: env của cụm prod, ô PROD trống
}
# FR-110: ai cấp được quyền, theo hệ thống từ chối
GRANT = {"Jenkins": "Ask your DevOps to add you as an approver or give your account access to this job.",
         "GitLab": "Ask a Maintainer of the project to give you the right role."}


def classify(rc: int, out: str, source: str = "Jenkins", write: bool = False) -> dict:
    """Lỗi của công cụ thành một kiểu và một câu. Chuỗi thô không lên giao diện (FR-36).
    Lệnh ghi quá giờ là Không rõ kết quả: lệnh có thể đã tới nơi, nên không được báo như chưa làm."""
    m = JIG_ERROR.search(out)
    kind, code = (m.group(1), int(m.group(2))) if m and m.group(1) in BRIDGE_ERROR else ("", 0)
    if not kind:
        h = HTTP_NUM.search(out)
        number = h.group(1) if h else ""
        if rc == 127 and out == config.MISSING_SKILL:
            kind = "thieu"
        elif rc == 124:
            kind = "qua_gio"
        elif "token is missing or rejected" in out or number == "401":
            kind, code = "het_han", 401
        elif number == "403":
            kind, code = "quyen", 403
        elif number in ("-", "0") or NETWORK_DOWN.search(out):
            kind = "qua_gio" if re.search(r"timed out|TimeoutError", out) else "khong_toi"
        elif number.isdigit():
            kind, code = "tu_choi", int(number)
        else:
            kind = "loi"
    if write and kind == "qua_gio":
        kind = "khong_ro"
    return {"kieu": kind, "loi": BRIDGE_ERROR[kind].format(n=source, ma=code, ai=GRANT.get(source, "Ask your DevOps to grant access."))}


def counter_lock(lock: str) -> str:
    return f"{du_an.code()}|{lock}"


def memo(lock: str, seconds: int, func, new: bool = False):
    """Đệm ngắn theo Project: tải lại trang không phải gọi Jenkins/AWS mỗi lần (FR-34). Lỗi không đệm, để lần mở sau đọc lại ngay.
    Đọc xong mà Project đã bị xoá hay đổi repo thì bỏ kết quả. Yêu cầu không nêu Project thì Project đang dùng đổi giữa chừng cũng bỏ."""
    k, at = counter_lock(lock), du_an.state()
    hit = memory.get(k)
    if not new and hit and hit[0] > time.time():
        return hit[1]
    value = func()
    with du_an.guard:  # xoá đệm của Project (after_project_switch) không chen vào giữa lúc kiểm và lúc ghi
        if at.outdated() or at.moved():
            return {"loi": "The project changed while Jig was reading. Refresh to see the current project.", "doi_du_an": True}
        if isinstance(value, dict) and value.get("loi"):
            memory.pop(k, None)  # Refresh vừa lỗi: bản cũ còn hạn không được trả lại như đang đúng ở lượt đọc sau (FR-34, FR-135)
            return {**value, "doc_luc": read_ok.get(k, "")}
        memory[k] = (time.time() + seconds, value)
        read_ok[k] = time.strftime("%H:%M:%S")
    return value


@owner.on_change
def drop_memory(code: str) -> None:
    for d in (memory, read_ok):
        for k in [k for k in list(d) if k.startswith(code + "|")]:
            d.pop(k, None)


def delete_buffer(lock: str, every: bool = False) -> None:
    """`every`: việc của cả Mac (đăng nhập Argo) bỏ đệm đó ở mọi Project."""
    for k in [k for k in list(memory) if k.endswith("|" + lock)] if every else [counter_lock(lock)]:
        memory.pop(k, None)


def after_project_switch(code: str = "") -> None:
    """Project `code` (mặc định: của phạm vi) vừa đổi repo, bị xoá hay vừa tạo lại: kế hoạch, bộ đệm, bảng quét, profile đã chứng minh của nó không còn đúng.
    Của Project khác không bị đụng (FR-133). Chuyển sang Project khác thì không xoá gì. Lệnh đọc đang chạy của nó không ghi đệm nữa (touch)."""
    code = code or du_an.code()
    with du_an.guard:
        du_an.touch(code)
        owner.forget(code)
