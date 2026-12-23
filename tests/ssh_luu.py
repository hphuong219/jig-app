#!/usr/bin/env python3
"""Kịch bản lưu chạy thật bằng sh trong thư mục tạm, không cần host. Mỗi kiểm in một dòng theo mã đơn vị."""
import ast
import atexit
import base64
import json
import os
import re
import shlex
import shutil
import socket
import stat
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path
import co_lap  # noqa: F401  nhật ký, ~/.config, socket tmux ở chỗ tạm; trước khi nạp cầu
from nguon_cau import bridge_files, bridge_source  # mã cầu: vỏ devops_cau.py + gói cau/ + cau/trang/ (ADR-2)

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ["CAU_TERM"] = "ttyd"  # FR-89: pty là mặc định; tệp này đo đường ttyd (start_ttyd giả, cổng 8303–8308). Đường pty đo ở tests/pty_cau.py
os.environ["CAU_SSH_DK"] = tempfile.mkdtemp(prefix="jdk")  # không ghi ~/.config/fa-cau/ssh thật; socket cần đường ngắn
atexit.register(shutil.rmtree, os.environ["CAU_SSH_DK"], True)
import devops_cau as C  # noqa: E402
C.HOST_KEEP = False  # tệp này kiểm tab là shell thường (Host không có tmux). Phiên tmux trên Host (AC-114) kiểm ở tests/ssh_giu.py

broken_set = []


def check(code: str, name: str, correct: bool) -> None:
    print(("ok   " if correct else "HONG ") + f"{code} {name}")
    if not correct:
        broken_set.append(code)


def wait(test, seconds=15.0) -> bool:
    """Chờ tới khi điều kiện đúng, có hạn. Không chờ cố định: máy tải nặng thì lâu hơn, máy rảnh thì không phí giây nào."""
    end = time.time() + seconds
    while time.time() < end:
        if test():
            return True
        time.sleep(0.05)
    return bool(test())


def run(file: Path, stdin_data: bytes, version="", extra_item="", overwrite=False, create=False, env=None):
    r = subprocess.run(["sh", "-c", C.script_save(str(file), version, extra_item, len(stdin_data), overwrite, create)], input=stdin_data, capture_output=True, env=env, timeout=20)
    return r.returncode, r.stdout.decode().strip(), r.stderr.decode()


def ck(b: bytes) -> str:
    return subprocess.run(["cksum"], input=b, capture_output=True).stdout.decode().strip()


with tempfile.TemporaryDirectory() as d:
    d = Path(d)
    f = d / "a.conf"

    for sample in (b"", b"a", b"xin chao\n", bytes(range(256)) * 300):
        check("AC-9", f"cksum_posix khớp cksum, {len(sample)} byte", C.cksum_posix(sample) == ck(sample))

    f.write_bytes(b"cu\n")
    rc, found, _ = run(f, b"moi\n", ck(b"cu\n"))
    check("AC-9", "lưu bình thường đổi tệp và trả bản mới", rc == 0 and f.read_bytes() == b"moi\n" and found == ck(b"moi\n"))

    rc, found, _ = run(f, b"moi\n", ck(b"cu\n"))
    check("AC-9", "trên host đã trùng bản gửi thì coi như đã lưu dù ban cũ", rc == 0 and found == ck(b"moi\n"))

    rc, _, err = run(f, b"khac\n", ck(b"cu\n"))
    check("AC-9", "bản lạ vẫn báo xung đột, không ghi", rc == 4 and C.SSH_WAIT in err and f.read_bytes() == b"moi\n")

    rc, _, _ = run(f, b"khac\n", ck(b"cu\n"), ck(b"moi\n"))
    check("AC-9", "bản mình vừa gửi không tính là xung đột khi sửa tiếp", rc == 0 and f.read_bytes() == b"khac\n")

    call = []
    orig_remote = C.ssh_remote
    try:
        def no_reply(host, command, stdin_data=b""):
            call.append(command)
            r = subprocess.run(["sh", "-c", command], input=stdin_data, capture_output=True)
            if len(call) == 1:
                return None, "Lost connection to the Host. Check the network and try again."
            return (None, r.stderr.decode()) if r.returncode else (r.stdout, "")
        C.ssh_remote = no_reply
        C.log_event = lambda *a: None
        f.write_bytes(b"goc\n")
        b0 = ck(b"goc\n")
        attempt1 = C.ssh_save("h", str(f), "ban1\n", b0, False, False)
        attempt2 = C.ssh_save("h", str(f), "ban2\n", b0, False, False)
        check("AC-9", "ghi xong mà mất phản hồi, lưu tiếp không kẹt xung đột", "loi" in attempt1 and attempt2.get("ok") and f.read_bytes() == b"ban2\n")
        check("AC-9", "lưu xong thì quên bản đã gửi", ("h", str(f)) not in C.ssh_just_sent)
    finally:
        C.ssh_remote = orig_remote

    g = d / "mat.conf"
    rc, _, err = run(g, b"chu\n", ck(b"cu\n"))
    check("AC-10", "tệp bị xoá có mã riêng, không báo thiếu quyền", rc == 5 and C.SSH_LOST in err and "permission" not in err)
    rc, found, _ = run(g, b"chu\n", "", create=True)
    check("AC-10", "tạo lại tệp bằng chữ đang sửa", rc == 0 and g.read_bytes() == b"chu\n" and found == ck(b"chu\n"))
    rc, _, err = run(g, b"khac\n", "", create=True)
    check("AC-10", "tệp đã có lại thì tạo lại không ghi đè", rc == 4 and g.read_bytes() == b"chu\n")
    rc, _, err = run(d / "khong" / "co.conf", b"x\n", "", create=True)
    check("AC-10", "thư mục mất thì báo dễ hiểu", rc == 3 and "folder" in err)

    ro = d / "ro.conf"
    ro.write_bytes(b"cu\n")
    ro.chmod(0o444)
    rc, _, err = run(ro, b"moi\n", ck(b"cu\n"))
    check("AC-10", "không có quyền vẫn báo thiếu quyền", (rc == 3 and "permission" in err) or os.geteuid() == 0)

    bin_dir = d / "bin"
    bin_dir.mkdir()
    fake = bin_dir / "cat"
    fake.write_text('#!/bin/sh\n[ -n "$1" ] && { kill -HUP $PPID; kill -TERM $PPID; sleep 0.2; }\nexec /bin/cat "$@"\n')
    fake.chmod(fake.stat().st_mode | stat.S_IEXEC)
    h = d / "dut.conf"
    h.write_bytes(b"cu\n")
    env = dict(os.environ, PATH=f"{bin_dir}:{os.environ['PATH']}")
    rc, _, _ = run(h, b"noi-dung-moi\n" * 500, ck(b"cu\n"), env=env)
    check("AC-18", "tín hiệu đứt ssh giữa lúc chép không làm cụt tệp", h.read_bytes() == b"noi-dung-moi\n" * 500)

for raw, found in (("client_loop: send disconnect: Broken pipe", "Lost connection"), ("Connection to 127.0.0.1 closed by remote host.", "Lost connection"),
                ("ssh: connect to host x port 22: Connection refused", "Could not connect"), ("/bin/sh: line 0: cd: /x: No such file or directory", "This path"),
                ("ssh: connect to host x: Operation timed out", "Could not connect"), ("zzz unknown", "reported an error")):
    bridge = C.readable_error(raw)
    check("AC-17", f"lỗi thô thành câu dễ đọc: {raw[:30]}", found in bridge and ("client_loop" not in bridge and "/bin/sh" not in bridge))
check("AC-17", "câu của cầu giữ nguyên, bỏ mốc đầu câu", C.readable_error(C.SSH_BRIDGE + "Not a regular file.") == "Not a regular file.")

check("AC-17", "mốc nội bộ không bị đổi thành câu chung", C.readable_error(C.SSH_WAIT) == C.SSH_WAIT and C.readable_error(C.SSH_LOST) == C.SSH_LOST)
check("AC-19", "ControlPath theo tên Host, không theo đích", C.SSH_CTL.endswith("/%n") and "%C" not in C.terminal_command("h"))
check("AC-11", "terminal phát hiện mạng im lặng và ghi dấu đứt", "ServerAliveInterval=5" in C.terminal_command("h") and str(C.broken_mark("h")) in C.terminal_command("h"))
check("AC-11", "mạng im lặng ngắn không cắt ssh, quá khoảng 2 phút mới cắt", "ServerAliveCountMax=24" in C.terminal_command("h"))
check("AC-27", "mỗi tab một dấu đứt theo pane", '"$TMUX_PANE"' in C.terminal_command("h") and C.broken_mark("h", "%3").name == C.broken_mark("h").name + "%3")
check("AC-27", "master không nằm dưới tab nào", f"ControlPersist={C.SSH_MASTER_KEEP}" in C.terminal_command("h") and "ControlPersist=no" not in C.terminal_command("h"))

orig_tmux, orig_run_fn = C.ssh_tmux, C.subprocess.run
try:
    items = [{"id": f"@{i}", "dang": i == 0, "pane": f"%{i}"} for i in range(C.SSH_MAX_TABS)]
    C.ssh_tmux = lambda: {"web-h": items}
    C.ssh_sessions["h"] = {"phien": "web-h"}
    call = []
    C.subprocess.run = lambda *a, **k: call.append(a[0]) or subprocess.CompletedProcess(a[0], 0)
    check("AC-27", "đủ 6 tab thì báo A Host can have 6 terminals at most, không mở thêm", C.ssh_tabs("h", "moi").get("loi") == "A Host can have 6 terminals at most. Close one first." and not call)
    items.pop()
    check("AC-27", "chưa đủ thì mở thêm", C.ssh_tabs("h", "moi") == {"ok": True} and "new-window" in call[-1])
    call.clear()
    name = "/srv/a b'$(touch x)#{pane_id}"
    check("AC-77", "tab mới tại thư mục đi qua tmux", C.ssh_tabs("h", "moi", "", name) == {"ok": True} and "new-window" in call[-1])
    with tempfile.TemporaryDirectory() as tm:
        fake = Path(tm) / "ssh"
        fake.write_text('#!/bin/sh\nfor a in "$@"; do printf "%s\\n" "$a"; done > "$0.ra"\n')
        fake.chmod(0o755)
        orig_bin, C.SSH_BIN = C.SSH_BIN, str(fake)
        command = C.terminal_command("h", name)
        subprocess.Popen(["/bin/sh", "-c", command[command.index(str(fake)):]], cwd=tm, env={**os.environ, "TMUX_PANE": "%9"}, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL).wait(10)  # subprocess.run đang bị thay trong khối này
        C.SSH_BIN = orig_bin
        found = (Path(tm) / "ssh.ra").read_text().splitlines()
        check("AC-77", "tên thư mục lạ đến ssh nguyên vẹn, không chạy ở Mac", found[-3:-1] == ["-t", "h"] and shlex.split(found[-1].split(" ||")[0]) == ["cd", name] and found[-1].endswith("exec $SHELL -l") and not (Path(tm) / "x").exists())
    check("AC-77", "không có thư mục thì lệnh như cũ", " -t " not in C.terminal_command("h"))
    call.clear()
    check("AC-77", "đường sai không tới tmux", "loi" in C.ssh_tabs("h", "moi", "", "tuong-doi") and "loi" in C.ssh_tabs("h", "moi", "", "/a\nb") and not call)
    check("AC-78", "kết quả tìm thư mục bỏ dấu chấm gốc", C.parse_search(".\n./a\n./a/b\n", "thu_muc", 10)["ds"] == ["a", "a/b"])
    check("AC-27", "tab lạ không tới tmux", "loi" in C.ssh_tabs("h", "dong", "@99") and "loi" in C.ssh_tabs("h", "chon", "; kill-server") and not call)
    del items[1:]
    check("AC-27", "tab cuối không đóng bằng đường này", "loi" in C.ssh_tabs("h", "dong", "@0") and not call)
finally:
    C.ssh_tmux, C.subprocess.run = orig_tmux, orig_run_fn
    C.ssh_sessions.pop("h", None)

t = C.parse_search("./a/b.txt\n./c d.conf\n", "ten", 10)
check("AC-24", "danh sách tên bỏ ./ đầu", t["ds"] == ["a/b.txt", "c d.conf"] and not t["cat"] and not t["het"])
t = C.parse_search("./a\n./b\n./c\n", "ten", 2)
check("AC-24", "quá trần thì báo bị cắt", t["ds"] == ["a", "b"] and t["cat"])
t = C.parse_search(f"./a\n{C.SSH_SEARCH_EXPIRE}\n", "ten", 2)
check("AC-24", "hết giờ thì báo, giữ phần đã có", t["ds"] == ["a"] and t["het"])
t = C.parse_search("./a/b.txt:12:  dòng có: hai chấm\r\n./c:3:x\n", "chu", 10)
check("AC-25", "kết quả tìm chữ có tệp và dòng", t["ds"] == [{"tep": "a/b.txt", "dong": 12, "chu": "dòng có: hai chấm"}, {"tep": "c", "dong": 3, "chu": "x"}])

C.ssh_sessions["h"] = {"phien": "web-h"}
check("AC-25", "từ khoá có xuống dòng bị từ chối", "loi" in C.ssh_search("h", "/x", "chu", "a\nb"))
check("AC-25", "thư mục phải là đường tuyệt đối", "loi" in C.ssh_search("h", "x", "chu", "a"))
check("AC-24", "kiểu lạ bị từ chối", "loi" in C.ssh_search("h", "/x", "khac"))
C.ssh_sessions.pop("h", None)

with tempfile.TemporaryDirectory() as d:
    for name in ("a.txt", "b.txt"):
        (Path(d) / name).write_text("x\n")
    def search(command, stdin_data=None, seconds=None):
        kb = C.script_search(d, command)
        if seconds:
            kb = kb.replace(f"sleep {C.SSH_SEARCH_SECONDS}", f"sleep {seconds}")
        p = subprocess.Popen(["setsid", "sh", "-c", kb] if shutil.which("setsid") else ["python3", "-c", "import os,sys;os.setsid();os.execvp('sh',['sh','-c',sys.argv[1]])", kb], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        return p
    p = search("ls")
    out = p.stdout.read().decode()
    p.stdin.close()
    check("AC-25", "xong thì kết thúc ngay, không chờ hết giờ", p.wait(5) == 0 and "a.txt" in out and C.SSH_SEARCH_EXPIRE not in out)
    p = search("sleep 20; echo KHONG-TOI", seconds=1)
    out = p.stdout.read().decode()
    p.stdin.close()
    check("AC-25", "quá giờ thì tự dừng và báo", C.SSH_SEARCH_EXPIRE in out and "KHONG-TOI" not in out)
    p = search("sleep 20; echo KHONG-TOI")
    time.sleep(0.3)
    p.stdin.close()
    start = time.time()
    out = p.stdout.read().decode()
    check("AC-25", "đóng stdin là huỷ, không để lại tiến trình", time.time() - start < 3 and "KHONG-TOI" not in out)

# AC-31 cuộn tab đang chọn vào tầm nhìn: test hành vi → tests/ssh_hanh_vi.test.cjs

WHY = re.compile(r"[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]", re.I)
for name in ("PAGE", "PAGE_SSH", "PAGE_MIDNIGHT"):  # AC-392: PAGE_SM (trang Secrets 1.22) gỡ; PAGE_MIDNIGHT là trang màn Secrets Midnight (sm.html + sm.css)
    # chú thích không hiện cho người dùng: // sau khoảng trắng, ; { } > ) , (mã ES module của màn Midnight) và /* */ nhiều dòng (CSS của màn nhúng vào trang); https:// không bị coi là chú thích
    text = re.sub(r"(?m)(?:^|(?<=[\s;{}>),]))//.*$|/\*[\s\S]*?\*/", "", getattr(C, name))
    check("AC-32", f"{name} không còn chữ tiếng Việt", not WHY.search(text))
ROOT = Path(__file__).resolve().parent.parent
text = re.sub(r"(?m)^\s*//.*$|(?<=[;{}])\s*//.*$|/\*.*?\*/|<!--.*?-->", "", (ROOT / "shell.html").read_text(encoding="utf-8"), flags=re.S)
check("AC-32", "shell.html không còn chữ tiếng Việt", not WHY.search(text))
swift = [c for d in (ROOT / "app" / "main.swift").read_text(encoding="utf-8").split("\n") for c in re.findall(r'"(?:[^"\\]|\\.)*"', d) if WHY.search(c)]
check("AC-32", "main.swift không còn chuỗi tiếng Việt", not swift)
# Chuỗi tiếng Việt còn lại trong Python chỉ được là lý do ghi nhật ký, người dùng không thấy. Mẫu trang dài đã kiểm ở trên.
LOG_FILE = {"ngắt", "đã thoát", "hết hạn", " ghi đè bản đã đổi", " ghi đè"}
# Mẫu dò output tiếng Việt của skill để phân loại lỗi (FR-36). Chỉ dùng để so, không bao giờ hiện lên giao diện.
LOG_FILE |= {"KHÔNG tồn tại trên GitLab", "không thấy job|không thấy / trùng tên", "không có input"}
missed = []
for name in (*(str(f.relative_to(ROOT)) for f in bridge_files() if f.suffix == ".py"), "devops_xuat.py", "jenkins_cfm.py", "doi_chieu_env.py", "kiem_env.py", "argo_sso.py", "argo_token.py"):
    tree = ast.parse((ROOT / name).read_text(encoding="utf-8"))
    docs = {id(n.body[0].value) for n in ast.walk(tree) if isinstance(n, (ast.Module, ast.ClassDef, ast.FunctionDef)) and n.body and isinstance(n.body[0], ast.Expr)}
    missed += [f"{name}:{n.lineno}" for n in ast.walk(tree) if isinstance(n, ast.Constant) and isinstance(n.value, str) and id(n) not in docs
            and len(n.value) < 2000 and WHY.search(n.value) and n.value not in LOG_FILE]
check("AC-32", f"thông báo của phần Python không còn chữ tiếng Việt {missed[:3]}", not missed)

kb = C.script_cwd(2, 3)
check("AC-28", "đọc thư mục không gõ gì vào terminal, không ghi gì lên Host", "/proc/$f/cwd" in kb and ">" not in kb.replace(">&2", "").replace("2>/dev/null", "") and "send-keys" not in kb)

C.ssh_sessions["h"] = {"phien": "web-h", "ma": "m", "han": 3600, "het": 0}
for wrong in (0, 25, "8", True, -1):
    check("AC-29", f"mốc sai bị từ chối: {wrong!r}", "loi" in C.ssh_extend("h", wrong))
orig_timer = C.shutdown_timer
C.shutdown_timer = lambda h, expire, limit: True
check("AC-29", "đổi mốc áp dụng cho Phiên này", C.ssh_extend("h", 8) == {"ok": True} and C.ssh_sessions["h"]["han"] == 8 * 3600 and C.SSH_TIMEOUT == 4 * 3600)
check("AC-29", "thêm giờ sau đó dùng mốc của Phiên", C.ssh_extend("h") == {"ok": True} and abs(C.ssh_sessions["h"]["het"] - time.time() - 8 * 3600) < 5)
C.shutdown_timer = lambda h, expire, limit: False
before = dict(C.ssh_sessions["h"])
check("AC-29", "tmux chưa có Phiên thì báo, không giả vờ đã đổi mốc", "loi" in C.ssh_extend("h", 2) and C.ssh_sessions["h"] == before)
C.shutdown_timer = orig_timer
C.ssh_sessions.pop("h", None)

with tempfile.TemporaryDirectory() as d:
    (Path(d) / "con").mkdir()
    (Path(d) / "con" / "t.conf").write_text("x\n")
    orig_remote = C.ssh_remote
    def remote(host, command, stdin_data=b""):
        r = subprocess.run(["sh", "-c", command.replace("cd; ", f"cd {shlex.quote(d)}; ", 1)], capture_output=True)
        return (None, r.stderr.decode()) if r.returncode else (r.stdout, "")
    C.ssh_remote = remote
    r = C.ssh_dir("h", "con/t.conf")
    check("AC-30", "dán đường dẫn tệp trả về tệp và thư mục chứa", r.get("tep", "").endswith("/con/t.conf") and r.get("thu_muc", "").endswith("/con"))
    r = C.ssh_dir("h", "con")
    check("AC-30", "dán đường dẫn thư mục vẫn liệt kê", [x["ten"] for x in r.get("ds", [])] == ["t.conf"])
    C.ssh_remote = orig_remote

with tempfile.TemporaryDirectory() as d:
    page = C.PAGE_SSH.replace("__CHUNG__", C.JS_SHARED)
    for i, js in enumerate(re.findall(r"<script>(.*?)</script>", page, re.S)):
        file = Path(d) / f"s{i}.js"
        file.write_text(js, encoding="utf-8")
        r = subprocess.run(["node", "--check", str(file)], capture_output=True, text=True)
        check("AC-6", f"script {i} của trang SSH phân tích được", r.returncode == 0)
    # AC-392: trang Secrets 1.22 gỡ. Trang Midnight chỉ có <script>__CHUNG__</script> thường; mã của màn là <script type="module"> (sm.js) nên kiểm riêng bên dưới
    mods = re.findall(r'<script type="module">(.*?)</script>', C.PAGE_MIDNIGHT, re.S)
    for i, js in enumerate(mods):
        file = Path(d) / f"Secrets-module{i}.mjs"
        file.write_text(js, encoding="utf-8")
        r = subprocess.run(["node", "--check", str(file)], capture_output=True, text=True)
        check("AC-6", f"module {i} của trang Secrets (sm.js) phân tích được", r.returncode == 0)
    check("AC-6", "trang Secrets có đúng một module của màn, mang mã sm.js", len(mods) == 1 and "JIG.screen('secret'" in mods[0])
    for name, sample in (("Jenkins", C.PAGE), ("Secrets", C.PAGE_MIDNIGHT), ("API", C.PAGE_API.read_text(encoding="utf-8"))):
        page = sample.replace("__CHUNG__", C.JS_SHARED).replace("__ENV__", '["SIT","UAT"]').replace("__REPO__", '["a"]')
        for i, js in enumerate(re.findall(r"<script>(.*?)</script>", page, re.S)):
            file = Path(d) / f"{name}{i}.js"
            file.write_text(js, encoding="utf-8")
            r = subprocess.run(["node", "--check", str(file)], capture_output=True, text=True)
            check("AC-6", f"script {i} của trang {name} phân tích được", r.returncode == 0)

check("AC-33", "tmux lăn một dòng mỗi nhịp, cả hai bảng phím", [C.SSH_SCROLL[i + 3:i + 5] + C.SSH_SCROLL[i + 8:i + 10] for i in range(0, 40, 10)] == [
    ["copy-mode", "WheelUpPane", "1", "scroll-up"], ["copy-mode", "WheelDownPane", "1", "scroll-down"], ["copy-mode-vi", "WheelUpPane", "1", "scroll-up"], ["copy-mode-vi", "WheelDownPane", "1", "scroll-down"]])
for name, text in (("trang của cầu", C.CSS), ("Khung", (ROOT / "shell.html").read_text(encoding="utf-8").replace("/*__UI__*/", C.UI))):
    check("AC-33", f"{name}: thanh cuộn mảnh, chỉ hiện khi rê chuột", "::-webkit-scrollbar{width:9px" in text and ":hover::-webkit-scrollbar-thumb" in text)
check("AC-33", "dải tab tệp không có thanh cuộn", ".tabs::-webkit-scrollbar" in C.CSS and "display:none" in C.CSS)

# AC-34 sandbox rỗng: test hành vi → tests/ssh_hanh_vi.test.cjs
# AC-34 .html, .htm có Preview: test hành vi → tests/ssh_hanh_vi.test.cjs
csp = bridge_source()
check("AC-34", "CSP của trang không cho tải ảnh, kiểu, script từ ngoài", "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline' 'self'; connect-src 'self'; img-src data:;" in csp)

# AC-35 JS tắt mặc định, allow-scripts khi bật: test hành vi → tests/ssh_hanh_vi.test.cjs
# AC-35 sandbox không mở quyền khác ở mọi nhánh: test hành vi → tests/ssh_hanh_vi.test.cjs
# AC-35 CSP riêng của xem trước: test hành vi → tests/ssh_hanh_vi.test.cjs
check("AC-35", "Khung chỉ nhận phím từ nguồn cục bộ, origin null của sandbox bị từ chối", "/^http:\\/\\/(127\\.0\\.0\\.1|localhost)(:\\d+)?$/.test(e.origin)" in (ROOT / "shell.html").read_text(encoding="utf-8"))

orig_remote, read = C.ssh_remote, []
def remote_preview(host, command, stdin_data=b""):
    read.append(command)
    return (b"PNG" if ".png" in command else b"x=1", "")
C.ssh_remote = remote_preview
r = C.ssh_view_preview("h", "/srv/web/a/index.html", ["app.js", "../css/s.css", "/assets/m.mjs", "logo.png", "../../.ssh/id_rsa", ".env", "a.json", "x.py"])
check("AC-36", "đọc JS, CSS, ảnh trỏ từ trang, gồm cả đường lên thư mục cha", set(r["tep"]) == {"app.js", "../css/s.css", "/assets/m.mjs", "logo.png"} and r["tep"]["logo.png"].startswith("data:image/png;base64,"))
check("AC-36", "đường dẫn tính từ thư mục của trang", "/srv/web/css/s.css" in " ".join(read) and "/srv/web/a/assets/m.mjs" in " ".join(read))
check("AC-36", "không đọc tệp khác các đuôi đã cho, nên khoá và cấu hình không lộ", len(read) == 4 and not [x for x in read if "id_rsa" in x or ".env" in x])
read.clear(); C.ssh_view_preview("h", "/a/b.html", [f"{i}.js" for i in range(C.SSH_PREVIEW_COUNT + 5)])
check("AC-36", "số tệp có trần", len(read) == C.SSH_PREVIEW_COUNT)
check("AC-36", "đường dẫn gốc phải tuyệt đối", "loi" in C.ssh_view_preview("h", "a/b.html", ["x.js"]) and "loi" in C.ssh_view_preview("h", "/a/b.html", "x.js"))
read.clear(); r = C.ssh_view_preview("h", "/a/b.html", ["f/i.woff2"], True)
check("AC-36", "font nhúng được, tệp HTML lớn đọc được cả tệp", r["tep"]["f/i.woff2"].startswith("data:font/woff2;base64,") and r["chu"] == "x=1" and "/a/b.html" in read[0])
check("AC-36", "không xin cả tệp thì không đọc tệp HTML", C.ssh_view_preview("h", "/a/b.html", [])["chu"] is None)
read.clear(); r = C.ssh_view_preview("h", "/a/b.html", ["i/a.svg", "i/b.png"])
check("AC-36", "svg nhúng được vào bản xem trước, nhưng trang xem ảnh riêng vẫn không nhận", r["tep"]["i/a.svg"].startswith("data:image/svg+xml;base64,") and "svg" not in C.SSH_IMAGE)
check("AC-36", "đọc song song vẫn trả đúng tệp cho đúng tên", r["tep"]["i/b.png"] == "data:image/png;base64," + base64.b64encode(b"PNG").decode() and r["bo"] == 0)
check("AC-36", "báo số tệp vượt trần", C.ssh_view_preview("h", "/a/b.html", [f"{i}.js" for i in range(C.SSH_PREVIEW_COUNT + 5)])["bo"] == 5)
check("AC-36", "đủ chỗ cho trang có 82 ảnh, chừa phiên cho terminal", C.SSH_PREVIEW_COUNT >= 100 and C.SSH_PREVIEW_STREAM <= 4)
# AC-34 sửa link trong xem trước: test hành vi → tests/ssh_hanh_vi.test.cjs
# AC-35 KHO_XEM bắt link do script tạo: test hành vi chạy chính script đó → tests/ssh_hanh_vi.test.cjs
# AC-36 nhúng ảnh trong chuỗi JS: test hành vi → tests/ssh_hanh_vi.test.cjs
# AC-35 nhắc JS tắt ngay trên trang: test hành vi → tests/ssh_hanh_vi.test.cjs
read.clear(); C.ssh_view_preview("h", "/a/b.html", ["a b;rm -rf.js"])
check("AC-36", "tên tệp lạ không thoát khỏi chuỗi lệnh", shlex.quote("/a/a b;rm -rf.js") in read[0])

# Kịch bản chạy thật bằng sh trên cây tệp giả: mock không nói được gì về symlink.
def remote_real(host, command, stdin_data=b""):
    r = subprocess.run(["sh", "-c", command], capture_output=True, timeout=20)
    return (r.stdout, "") if r.returncode == 0 else (None, "loi")
C.ssh_remote = remote_real
with tempfile.TemporaryDirectory() as g:
    g = os.path.realpath(g); outside, page, shared = f"{g}/ngoai", f"{g}/du an/trang", f"{g}/du an/chung"
    for d in (outside, f"{page}/con", shared, f"{g}/du an/bi-mat"):
        os.makedirs(d)
    write = lambda d, c: open(d, "w", encoding="utf8").write(c)
    write(f"{outside}/id_gia", "KHOA"); write(f"{outside}/that.css", "NGOAI"); write(f"{page}/.env", "ENV"); write(f"{page}/thuong.css", "ok")
    write(f"{page}/chữ việt.css", "viet"); write(f"{page}/-dau.css", "dau"); write(f"{page}/con/c.css", "con"); write(f"{shared}/s.css", "chung"); write(f"{page}/a.html", "<p>"); write(f"{g}/du an/bi-mat/k.css", "BIMAT")
    for target, name in (("../../ngoai/id_gia", "khoa.css"), ("../../ngoai/that.css", "ngoai.css"), (".env", "env.css"), ("thuong.css", "trong.css"), ("../../ngoai", "thumuc"), ("con", "con2"), (f"{outside}/id_gia", "tuyet.css"), ("vong2.css", "vong1.css"), ("vong1.css", "vong2.css"), ("../../ngoai/id_gia", "../chung/tren.css"), ("../bi-mat/k.css", "../chung/tren2.css")):
        os.symlink(target, f"{page}/{name}")
    os.mkfifo(f"{page}/ong.css"); os.mkdir(f"{page}/mu.css")
    r = C.ssh_view_preview("h", f"{page}/a.html", ["thuong.css", "chữ việt.css", "-dau.css", "con/c.css", "../chung/s.css", "trong.css", "con2/c.css", "khoa.css", "ngoai.css", "env.css", "thumuc/that.css", "tuyet.css", "vong1.css", "ong.css", "mu.css", "../chung/tren.css", "../chung/tren2.css"])["tep"]
    check("AC-54", "symlink đuôi .css trỏ ra ngoài cây trang không đọc được", not {"khoa.css", "ngoai.css", "tuyet.css"} & set(r))
    check("AC-54", "thư mục symlink ra ngoài cây không đọc được", "thumuc/that.css" not in r)
    check("AC-54", "symlink trong cây nhưng tệp thật khác đuôi không đọc được", "env.css" not in r)
    check("AC-54", "đi lên bằng .. rồi gặp symlink không đọc được, kể cả symlink trỏ quanh gốc chung", not {"../chung/tren.css", "../chung/tren2.css"} & set(r))
    check("AC-54", "không đọc FIFO, thư mục, vòng symlink, và không treo", not {"ong.css", "mu.css", "vong1.css"} & set(r))
    check("AC-54", "tệp thường, symlink trong cây, tên lạ vẫn nhúng được", r == {"thuong.css": "ok", "chữ việt.css": "viet", "-dau.css": "dau", "con/c.css": "con", "../chung/s.css": "chung", "trong.css": "ok", "con2/c.css": "con"})
    os.symlink(page, f"{g}/hien-tai")
    check("AC-54", "trang mở qua thư mục symlink vẫn nhúng được tệp của nó", C.ssh_view_preview("h", f"{g}/hien-tai/a.html", ["thuong.css"])["tep"] == {"thuong.css": "ok"})
C.ssh_remote = remote_preview
SW = (ROOT / "app/main.swift").read_text(encoding="utf8")
check("AC-55", "khung xem trước không tự chuyển trang được, xét trước mọi nhánh khác", SW.index("if chanXemTruoc(a) { return h(.cancel) }") < SW.index("if a.shouldPerformDownload"))
check("AC-55", "chặn theo khung đang ở about:srcdoc, không theo cổng, nên phủ cả cầu lẫn dải ttyd", 'hasPrefix("about:srcdoc")' in SW and 'a.request.url?.scheme != "about"' in SW)
check("AC-55", "WebRTC bị xoá trước script của trang, ở mọi khung", "source: TAT_WEBRTC, injectionTime: .atDocumentStart, forMainFrameOnly: false" in SW)
check("AC-55", "tắt preconnect và dns-prefetch trước khi tạo WKWebView", SW.index("tatKetNoiTruoc(cfg.preferences)") < SW.index("web = WKWebView(frame") and '"LinkPreconnect", "DNSPrefetchingEnabled"' in SW)
check("AC-59", "Option+click không dời con trỏ bằng phím mũi tên, shell sẽ nhận thành lùi lịch sử", '"altClickMovesCursor=false"' in bridge_source())
check("AC-53", "nghe focus ở world riêng, script của trang không gỡ được", "source: NGHE_FOCUS, injectionTime: .atDocumentStart, forMainFrameOnly: false, in: THE_GIOI_XEM" in SW and "contentWorld: THE_GIOI_XEM" in SW)
check("AC-53", "cú bấm thật và lúc cửa sổ quay lại được báo cho trang SSH", "addLocalMonitorForEvents(matching: [.leftMouseDown, .rightMouseDown, .otherMouseDown])" in SW and "func windowDidBecomeKey" in SW)
# AC-53 giành phím thì tắt Run JS, trả phím: test hành vi → tests/ssh_hanh_vi.test.cjs
check("AC-53", "phím Jig trong xem trước sandbox rỗng: menu Go của app bắt Cmd+P, Cmd+Shift+P, chỉ chuyển tên phím đã lọc cho khung chính", "m.addItem(menuPhim(self, #selector(App.phimMenu(_:))))" in SW and '("Go to File…", "p", [.command], "cmd+p")' in SW and '("Show All Commands…", "P", [.command, .shift], "cmd+shift+p")' in SW and '"^[a-z0-9+ ]+$"' in SW)
check("AC-53", "giờ lấy ngay lúc nhận focus, trang lớn chặn luồng chính không làm tắt nhầm Run JS", "postMessage(Date.now())" in SW)
check("AC-53", "từ lúc nghe trang giành tới lúc jigGianh xong, phím được giữ rồi gửi lại đúng thứ tự (D-ac53-tab-an), harness đi cùng đường", 'baoGianh(web, gio, giuPhim) { NSApp.sendEvent($0) }' in SW and "addLocalMonitorForEvents(matching: [.keyDown, .keyUp]) { [weak self] e in self?.giuPhim.nhan(e) == true ? nil : e }" in SW and "w.evaluateJavaScript(baoGianh(gio)) { _, _ in g.tha() }" in SW and SW.index("final class GiuPhim") < SW.index("// MARK: het-xem-truoc") and "!giu.nhan(e) { win.sendEvent(e) }" in (ROOT / "tests/wk_lai.swift").read_text(encoding="utf8"))
C.ssh_remote = orig_remote

name = ["a.b", "a-b", "a_b", "a.b.c", "a-b.c", "a.b-c", "x-a", "x.a", "webx-61", "61", "a"]
check("AC-52", "tên chỉ khác chấm và gạch không trùng phiên", len({C.session_name(h) for h in name}) == len(name))
check("AC-52", "tên phiên không có ký tự tmux tự đổi", not [h for h in name if set(C.session_name(h)) & set(".:")])
check("AC-52", "Host không có chấm giữ tên phiên cũ để Phiên đang chạy nối lại được", all(C.session_name(h) == C.old_name(h) for h in name if "." not in h))
check("AC-52", "dấu đứt giữ khuôn cũ vì pane đang chạy đã ghi cứng đường này", C.broken_mark("a.b", "%3").name == "dut-web-a-b%3" and str(C.broken_mark("a.b")) in C.terminal_command("a.b"))


def run_swap(machine, current, open_command=None, rc=0):
    """Chạy doi_phien_cu với tmux giả, lệnh mở phiên có khuôn thật của `#{pane_start_command}`."""
    call = []

    def fake(a, **k):
        call.append(a)
        return subprocess.CompletedProcess(a, rc if "list-panes" in a else 0, open_command or "", "")
    C.subprocess.run = fake
    try:
        C.change_old_session([{"ten": h} for h in machine], current)
    finally:
        C.subprocess.run = orig_run_fn
    return [x for x in call if "rename-session" in x], call


def opened_by(h):
    return f'"rm -f /d/dut-web-a-b\\"\\$TMUX_PANE\\"; /usr/bin/ssh -o ControlMaster=auto -o ControlPath=/d/%n {h}; if [ $? = 255 ]; then echo \\"Lost connection to {h}. Click\\"; fi"\n'


current = {"web-a-b": [{"id": "@1"}]}
swap, _ = run_swap(["a.b"], current, opened_by("a.b"))
check("AC-52", "Phiên cũ của a.b được đổi về tên mới, giữ nguyên cửa sổ", len(swap) == 1 and swap[0][-3:] == ["-t", "=web-a-b", C.session_name("a.b")] and current == {C.session_name("a.b"): [{"id": "@1"}]})
current = {"web-a-b": [{"id": "@1"}]}
swap, _ = run_swap(["a.b", "a-b"], current, opened_by("a.b"))
check("AC-52", "có cả a.b và a-b: Phiên cũ mở cho a.b về a.b, a-b không nhận nhầm", len(swap) == 1 and "web-a-b" not in current)
current = {"web-a-b": []}
swap, _ = run_swap(["a.b", "a-b"], current, opened_by("a-b"))
check("AC-52", "có cả a.b và a-b: Phiên cũ mở cho a-b ở lại a-b", not swap and "web-a-b" in current)
current = {"web-a-b": []}
swap, _ = run_swap(["a.b", "a-b"], current, "khong doc duoc\n")
check("AC-52", "không biết chủ thì không đoán", not swap)
current = {"web-a-b": []}
swap, _ = run_swap(["a.b"], current, "", rc=1)
check("AC-52", "tmux không trả lời thì không đổi", not swap)
current = {"web-a-b": [], "web-lnx": [], "webx-6162": [], "khac": []}
swap, call = run_swap(["a-b", "lnx"], current)
check("AC-52", "Host không có chấm không tốn lệnh tmux nào", not call and len(current) == 4)

orig_machine, orig_start = C.ssh_machine, C.start_ttyd
C.ssh_machine = lambda: [{"ten": "a.b"}]
C.ssh_tmux = lambda: {"web-a-b": [{"id": "@1", "dang": True, "pane": "%1"}]}
call, order = [], []
C.subprocess.run = lambda a, **k: call.append(a) or order.append("doi" if "rename-session" in a else "") or subprocess.CompletedProcess(a, 0, opened_by("a.b"), "")
try:
    check("AC-52", "sau cập nhật, Phiên cũ của a.b hiện là còn giữ, chấm vàng trên Danh sách Host", C.ssh_view()["giu"] == ["a.b"] and any("rename-session" in x for x in call))
    C.start_ttyd = lambda *a: order.append("mo")  # None: cầu báo không bật được, đủ để biết thứ tự
    order.clear()
    C.ssh_open("a.b")
    check("AC-52", "đổi tên trước khi tmux tạo phiên, kẻo a-b hay a.b mở ra phiên trống", "doi" in order and "mo" in order and order.index("doi") < order.index("mo"))
finally:
    C.ssh_machine, C.start_ttyd, C.ssh_tmux, C.subprocess.run = orig_machine, orig_start, orig_tmux, orig_run_fn

C.ssh_machine = lambda: [{"ten": "Srv"}, {"ten": "srv"}, {"ten": "khac"}]
C.start_ttyd = lambda *a: order.append("mo")
C.subprocess.run = lambda a, **k: subprocess.CompletedProcess(a, 0, "", "")
try:
    C.ssh_tmux = lambda: {"web-Srv": [{"id": "@1", "dang": True, "pane": "%1"}]}
    order.clear()
    r = C.ssh_open("srv")
    check("AC-52", "Srv đang chạy trong tmux thì không mở srv, kẻo đi nhờ nhầm kết nối sang máy khác", "letter case" in r.get("loi", "") and "Srv" in r["loi"] and not order)
    C.ssh_tmux = lambda: {}
    C.ssh_sessions["Srv"] = {"p": None}
    order.clear()
    check("AC-52", "Srv đang mở trong cầu cũng vậy", "letter case" in C.ssh_open("srv").get("loi", "") and not order)
    del C.ssh_sessions["Srv"]
    C.ssh_open("srv")
    check("AC-52", "Srv đã tắt thì mở srv được", "mo" in order)
    order.clear()
    C.ssh_tmux = lambda: {"web-khac": [{"id": "@1", "dang": True, "pane": "%1"}]}
    C.ssh_open("srv")
    check("AC-52", "Host khác tên đang mở không cản", "mo" in order)
finally:
    C.ssh_machine, C.start_ttyd, C.ssh_tmux, C.subprocess.run = orig_machine, orig_start, orig_tmux, orig_run_fn
    C.ssh_sessions.pop("Srv", None)

call = []
C.subprocess.run = lambda a, **k: call.append(a) or subprocess.CompletedProcess(a, 0)
C.ssh_sessions["a.b"] = {"phien": C.session_name("a.b")}
try:
    r = C.ssh_type("a.b", "é; x\r")
    check("AC-51", "chữ giữ lại gửi theo byte, tới đúng phiên, không qua shell", r == {"ok": True} and "send-keys" in call[-1] and call[-1][call[-1].index("-t") + 1] == f"={C.session_name('a.b')}:")
    check("AC-51", "byte của chữ có dấu và Enter đủ", call[-1][call[-1].index("-H") + 1:] == ["c3", "a9", "3b", "20", "78", "0d"])
    call.clear()
    check("AC-51", "Phiên đã đóng thì không gửi", "loi" in C.ssh_type("khac", "x") and not call)
    check("AC-51", "chữ rỗng hoặc quá trần thì không gửi", "loi" in C.ssh_type("a.b", "") and "loi" in C.ssh_type("a.b", "x" * (C.SSH_TYPE_LIMIT + 1)) and not call)
finally:
    C.subprocess.run = orig_run_fn
    C.ssh_sessions.pop("a.b", None)

orig_ctl, orig_tmux = C.SSH_CONTROL_DIR, C.ssh_tmux
with tempfile.TemporaryDirectory() as d:
    C.SSH_CONTROL_DIR = Path(d)
    (C.SSH_CONTROL_DIR / "dut-web-a-b%3").touch()
    (C.SSH_CONTROL_DIR / "dut-web-a-b%4").touch()
    C.ssh_tmux = lambda: {"web-a-b": [{"id": "@9", "dang": True, "pane": "%4"}]}  # a-b còn sống, đang đứt ở pane %4
    C.subprocess.run = lambda a, **k: subprocess.CompletedProcess(a, 0)
    p = type("P", (), {"terminate": lambda s: None, "wait": lambda s, t: 0})()
    C.ssh_sessions["a.b"] = {"ma": "m", "hen": threading.Timer(999, lambda: None), "p": p, "phien": C.session_name("a.b")}
    try:
        C.ssh_close("a.b")
        check("AC-52", "ngắt a.b không xoá dấu đứt của a-b, dấu của a.b thì xoá", (C.SSH_CONTROL_DIR / "dut-web-a-b%4").exists() and not (C.SSH_CONTROL_DIR / "dut-web-a-b%3").exists())
    finally:
        C.SSH_CONTROL_DIR, C.ssh_tmux, C.subprocess.run = orig_ctl, orig_tmux, orig_run_fn
        C.ssh_sessions.pop("a.b", None)

with tempfile.TemporaryDirectory() as d:
    orig_popen, orig_ctl, write = C.subprocess.Popen, C.SSH_CONTROL_DIR, []
    class P:
        def poll(self):
            return None
    C.SSH_CONTROL_DIR = Path(d)
    C.subprocess.Popen = lambda a, **k: write.append(a) or P()
    orig_conn, orig_run = C.socket.create_connection, C.subprocess.run
    C.socket.create_connection = lambda *a: type("S", (), {"close": lambda s: None})()
    C.subprocess.run = lambda a, **k: subprocess.CompletedProcess(a, 1, "", "")  # AC-747: start_ttyd hỏi env toàn cục của server tmux (show-environment -g); không có server
    C.start_ttyd(1, "ma", "h", 100, 50)
    C.subprocess.Popen, C.SSH_CONTROL_DIR, C.socket.create_connection, C.subprocess.run = orig_popen, orig_ctl, orig_conn, orig_run
    command = write[0]
    i = command.index("prefix")
    check("AC-21", "Ctrl+B không phải tiền tố của tmux, áp dụng mỗi lần nối vào", command[i - 2:i + 2] == [";", "set", "prefix", "None"])
    check("AC-21", "đặt theo Phiên, không đụng option toàn server", "-g" not in command[i - 2:i + 2])
    check("AC-49", "bộ hẹn gắn ở cuối chuỗi nối vào, im lặng để không hiện lên pane", command[-3:-1] == ["run-shell", "-b"] and command[-1].endswith(">/dev/null 2>&1 || :") and " mo 100 50 " in command[-1])

root = (C.ssh_machine, C.start_ttyd, C.session_hook, C.log_event, C.SSH_PORTS)
write = []
C.ssh_machine, C.log_event, C.SSH_PORTS = (lambda: [{"ten": "h"}]), (lambda *a: None), [1]
C.start_ttyd = lambda port, code, host, expire, limit: write.append((expire, limit)) or type("P", (), {"poll": lambda s: None})()
C.session_hook = lambda h: (1234, 900)
check("AC-49", "cầu khởi động lại giữ mốc đang có trong tmux", C.ssh_open("h") == {"ok": True} and write[-1] == (1234, 900) and C.ssh_sessions["h"]["het"] == 1234 and C.ssh_sessions["h"]["han"] == 900)
C.ssh_sessions.pop("h", None)
C.session_hook = lambda h: None
C.ssh_open("h")
check("AC-49", "Phiên mới và Phiên của bản cũ tính mốc từ bây giờ", abs(write[-1][0] - time.time() - C.SSH_TIMEOUT) < 5 and write[-1][1] == C.SSH_TIMEOUT)
C.ssh_sessions.pop("h", None)
C.ssh_machine, C.start_ttyd, C.session_hook, C.log_event, C.SSH_PORTS = root

# Tab 1 nối lại nên shell của nó mới hơn tab 2. Số thứ tự gửi lên Host phải theo lúc mở.
with tempfile.TemporaryDirectory() as d:
    orig_tmux, orig_remote, orig_ctl, write = C.ssh_tmux, C.ssh_remote, C.SSH_CONTROL_DIR, []
    C.SSH_CONTROL_DIR = Path(d)
    C.ssh_sessions["h"] = {"phien": "web-h"}
    C.ssh_tmux = lambda: {"web-h": [{"id": "@0", "dang": True, "pane": "%0"}, {"id": "@1", "dang": False, "pane": "%1"}]}
    C.ssh_remote = lambda h, command, stdin_data=b"": (write.append(command), (b"/thu\n", ""))[1]
    def has_hook(pane, seconds):
        C.open_hook("h", pane).touch()
        os.utime(C.open_hook("h", pane), (seconds, seconds))
    has_hook("%0", 2000), has_hook("%1", 1000)
    check("AC-48", "tab vừa nối lại là shell mới nhất trên Host", C.ssh_cwd("h") == {"duong": "/thu"} and write[-1] == C.script_cwd(2, 2))
    has_hook("%0", 1000), has_hook("%1", 2000)
    C.ssh_cwd("h")
    check("AC-48", "chưa nối lại thì giữ thứ tự mở", write[-1] == C.script_cwd(1, 2))
    C.open_hook("h", "%0").unlink()
    C.ssh_cwd("h")
    check("AC-48", "tab của bản cũ chưa có dấu thì coi là cũ nhất", write[-1] == C.script_cwd(1, 2))
    check("AC-48", "lệnh terminal ghi lúc mở theo pane", str(C.open_hook("h")) in C.terminal_command("h"))
    C.broken_mark("h", "%1").touch()
    C.ssh_cwd("h")
    check("AC-48", "tab đứt không tính vào số shell", write[-1] == C.script_cwd(1, 1))
    C.ssh_tmux, C.ssh_remote, C.SSH_CONTROL_DIR = orig_tmux, orig_remote, orig_ctl
    C.ssh_sessions.pop("h", None)

# Bộ hẹn thật trong tmux server thật: socket và thư mục riêng, không có cầu, không có trang.
if not shutil.which("tmux"):
    print("bo qua AC-49: máy này không có tmux")
else:
    with tempfile.TemporaryDirectory(prefix="k") as d:
        root = (C.TMUX, C.SSH_SOCK, C.SSH_CONTROL_DIR, C.SSH_BIN)
        os.environ["TMUX_TMPDIR"] = d
        C.TMUX, C.SSH_SOCK, C.SSH_CONTROL_DIR, C.SSH_BIN = shutil.which("tmux"), "jig-hen-thu", Path(d), "/bin/true"
        t = lambda *a: subprocess.run([C.TMUX, "-L", C.SSH_SOCK, *a], capture_output=True, text=True, timeout=20)
        session_alive = lambda s: t("has-session", "-t", "=" + s).returncode == 0
        now_fn = lambda: int(time.time())
        # Mốc tính bằng giây nguyên: Phiên `limit` giây có thể chỉ sống limit - 1 giây (bộ hẹn đọc giờ sau khi giây vừa nhảy). Nên dấu của nó đặt trước khi hẹn,
        # mốc đủ xa cho các phép kiểm lúc Phiên còn sống, và mọi chỗ chờ là chờ điều kiện.
        def open_(host, limit, mark=None):
            C.timer_file(host).write_text(C.script_timer(host, "ma-thu"), encoding="utf-8")
            t("new-session", "-d", "-s", C.session_name(host), "sleep 60")
            if mark:
                mark(t("list-panes", "-s", "-t", "=" + C.session_name(host), "-F", "#{pane_id}").stdout.strip())
            expire = now_fn() + limit
            t("run-shell", "-b", C.timer_command(host, "mo", expire, limit))
            wait(lambda: C.session_hook(host) is not None)
            return expire

        def at_expire(host, expire):
            """Tới mốc: Phiên tắt, không sớm hơn mốc, và bộ hẹn chạy tới lệnh cuối (xoá tệp của nó) trong 6 giây sau mốc."""
            gone = wait(lambda: not session_alive(C.session_name(host)), expire + 6 - time.time())
            early = time.time() < expire
            return gone and not early and wait(lambda: not C.timer_file(host).exists(), 6)

        def past(expire):
            """Chờ tới khi đồng hồ của chính tmux server đã qua mốc cũ 2 giây và chạy được một lệnh: lần hẹn cũ, hẹn trước nó, đã chạy xong."""
            ref = Path(d) / "qua-moc"
            ref.unlink(missing_ok=True)
            t("run-shell", "-b", "-d", str(max(1, expire - now_fn() + 2)), f"touch {shlex.quote(str(ref))}")
            return wait(ref.exists, 30)
        try:
            marks = {}

            def touch_marks(pane):
                marks["a"], marks["other"] = (Path(d) / (C.broken_mark("a").name + x) for x in (pane, "%999"))
                marks["pane"] = pane
                marks["a"].touch(), marks["other"].touch()
            expire_a = open_("a", 5, touch_marks)
            open_("b", 600)
            check("AC-49", "mốc nằm trong tmux", C.session_hook("a") is not None and C.session_hook("a")[1] == 5)
            check("AC-49", "Phiên chưa có thì không có mốc", C.session_hook("khong-co") is None)
            pid = t("display-message", "-p", "#{pid}").stdout.strip()

            def only_panes():  # con của tmux server, và bộ hẹn chạy rời (không là con của server)
                child_list = subprocess.run(["pgrep", "-P", pid], capture_output=True, text=True).stdout.split()
                child = subprocess.run(["ps", "-o", "args=", "-p", ",".join(child_list)], capture_output=True, text=True).stdout
                loose = subprocess.run(["pgrep", "-f", re.escape(str(C.timer_file("b")))], capture_output=True, text=True).stdout
                return child.count("\n") == 2 and child.count("sleep 60") == 2 and not loose
            check("AC-49", "lúc chờ không có tiến trình nào ngoài lệnh trong pane", wait(only_panes, 3))
            keep = C.session_hook("b")
            t("run-shell", C.timer_command("b", "mo", now_fn() + 5, 5))  # không -b: tmux trả lời khi bộ hẹn đã chạy xong
            check("AC-49", "nối lại Phiên đã có mốc thì giữ mốc", keep is not None and C.session_hook("b") == keep)
            done = at_expire("a", expire_a)
            check("AC-49", "tới mốc thì Phiên tắt, không cần cầu, Phiên khác còn nguyên", not session_alive("web-a") and session_alive("web-b") and time.time() >= expire_a)
            check("AC-52", "tới mốc chỉ xoá dấu đứt của pane trong Phiên này, a.b không xoá dấu của a-b", marks["pane"].startswith("%") and not marks["a"].exists() and marks["other"].exists())
            check("AC-49", "tắt xong không để lại tệp hẹn", done and not C.timer_file("a").exists())
            check("AC-49", "bộ hẹn không hiện gì lên pane đang dùng", t("display-message", "-p", "-t", "=web-b:", "#{pane_in_mode}").stdout.strip() == "0")

            tick, C.SSH_TIMER_TICK = C.SSH_TIMER_TICK, 1
            expire_e = open_("e", 4)
            C.SSH_TIMER_TICK = tick
            mid_child = session_alive("web-e")
            check("AC-49", "mốc dài hơn một nhịp: hẹn tiếp từng đoạn rồi tắt đúng mốc", mid_child and at_expire("e", expire_e) and not session_alive("web-e"))

            expire_c = open_("c", 4)
            check("AC-49", "gia hạn đổi mốc trong tmux", C.shutdown_timer("c", now_fn() + 600, 600) and C.session_hook("c")[1] == 600)
            check("AC-49", "lần hẹn cũ tự bỏ sau khi gia hạn", past(expire_c) and session_alive("web-c"))
            expire_c = now_fn() + 1
            check("AC-49", "rút ngắn mốc thì tắt theo mốc mới", C.shutdown_timer("c", expire_c, 1) and at_expire("c", expire_c) and not session_alive("web-c"))

            expire_d = open_("d", 4)
            C.timer_file("d").unlink()
            t("kill-session", "-t", "=web-d")
            open_("d", 600)
            check("AC-49", "Phiên mới cùng Host không bị lần hẹn của Phiên đã ngắt tắt nhầm", past(expire_d) and session_alive("web-d"))
            check("AC-49", "lần hẹn mất tệp không hiện gì lên pane", t("display-message", "-p", "-t", "=web-b:", "#{pane_in_mode}").stdout.strip() == "0")
            check("AC-49", "Phiên chưa có thì hen_tat báo sai", not C.shutdown_timer("khong-co", now_fn() + 9, 9))
        finally:
            t("kill-server")
            os.environ["TMUX_TMPDIR"] = co_lap.TMUX_DIR
            C.TMUX, C.SSH_SOCK, C.SSH_CONTROL_DIR, C.SSH_BIN = root

with tempfile.TemporaryDirectory() as d:
    root = (C.TMUX, C.SSH_CONTROL_DIR)
    fake = Path(d) / "tmux-gia"
    fake.write_text(f'#!/bin/sh\ncase "$*" in *show-options*) cat {d}/het;; *) echo "$*" >> {d}/ghi;; esac\n')
    fake.chmod(0o755)
    C.TMUX, C.SSH_CONTROL_DIR = str(fake), Path(d)
    C.timer_file("h").write_text(C.script_timer("h", "m"), encoding="utf-8")
    def once(remaining):
        expire = int(time.time()) + remaining
        (Path(d) / "het").write_text(str(expire))
        (Path(d) / "ghi").write_text("")
        subprocess.run(["sh", str(C.timer_file("h")), "hen", str(expire)], timeout=10)
        return re.findall(r"run-shell -b -d (\d+)", (Path(d) / "ghi").read_text())
    long, short = once(4 * 3600), once(40)
    C.TMUX, C.SSH_CONTROL_DIR = root
    check("AC-49", "mốc xa: chỉ hẹn một đoạn ngắn rồi so lại với giờ thật, Mac ngủ dậy không trễ cả quãng đã ngủ", long == [str(C.SSH_TIMER_TICK)])
    check("AC-49", "mốc gần: hẹn đúng phần còn lại", len(short) == 1 and 37 <= int(short[0]) <= 40)

# Tìm hết giờ: pipeline thật với head và cut đang giữ bộ đệm.
with tempfile.TemporaryDirectory() as d:
    kb = C.script_search(d, "{ printf './a\\n./b\\n'; exec sleep 20; } | giu cut -c1-400 | giu head -n 9").replace(f"sleep {C.SSH_SEARCH_SECONDS}", "sleep 1")
    p = subprocess.Popen(["python3", "-c", "import os,sys;os.setsid();os.execvp('sh',['sh','-c',sys.argv[1]])", kb], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    out = p.stdout.read().decode()
    p.stdin.close()
    r = C.parse_search(out, "ten", 8)
    check("AC-24", "hết giờ giữ phần head và cut đang giữ trong bộ đệm", r["ds"] == ["a", "b"] and r["het"])
    check("AC-24", "mốc hết giờ đứng sau kết quả, không chen vào giữa dòng", out.rstrip().endswith(C.SSH_SEARCH_EXPIRE))
    check("AC-25", "hết giờ vẫn thoát thành công, không để lại tiến trình", p.wait(5) == 0)
check("AC-24", "lệnh tìm tên và tìm chữ đều dùng giu", " | giu head" in bridge_source() and " | giu cut" in bridge_source())

# AC-11 nhịp 2 s / 30 s: test hành vi trên trang đầy đủ → tests/ssh_hanh_vi.test.cjs
# AC-12 khung khác biệt trên trình soạn: test hành vi + luật CSS → tests/ssh_hanh_vi.test.cjs
# AC-31 đổi bề ngang giữ tab trong tầm nhìn: test hành vi → tests/ssh_hanh_vi.test.cjs
# AC-33 thanh cuộn xem Markdown: test hành vi của moCss() → tests/ssh_hanh_vi.test.cjs

only = sys.argv[1:]  # receipt của từng đơn vị chỉ đỏ theo đơn vị đó
# AC-81: tunnel đi nhờ master, chỉ nghe loopback, kiểm đầu vào trước khi tới ssh
call_port, orig_run_fn = [], subprocess.run
def run_cong(command, *a, **k):
    call_port.append(command)
    if "check" in command:
        return subprocess.CompletedProcess(command, 0, "", "Master running (pid=42)\r\n")
    return subprocess.CompletedProcess(command, 0, "", "")
C.subprocess.run = run_cong
C.ssh_sessions["hc"] = {"phien": "web-hc"}
C.ssh_ports.clear()
k = C.ssh_port_open("hc", "L", 18080, 8080, "")
check("AC-81", "local forward đi qua master, nghe 127.0.0.1 trên Mac", bool(k.get("ok")) and call_port[-1][-5:] == ["-O", "forward", "-L", "127.0.0.1:18080:localhost:8080", "hc"])
check("AC-81", "lệnh ssh dùng đúng ControlPath của Phiên", C.SSH_CTL in call_port[-1] and call_port[-1][-1] == "hc")
k = C.ssh_port_open("hc", "R", 3000, 13000, "db.local")
check("AC-81", "remote forward nghe 127.0.0.1 trên Host, đích phía Mac", k.get("ok") and call_port[-1][-3:] == ["-R", "127.0.0.1:13000:db.local:3000", "hc"])
n = len(call_port)
wrong = [C.ssh_port_open("hc", "L", 18080, 1), C.ssh_port_open("hc", "L", 80, 80), C.ssh_port_open("hc", "R", 3000, 22), C.ssh_port_open("hc", "L", C.PORT, 1),
       C.ssh_port_open("hc", "L", "abc", 1), C.ssh_port_open("hc", "L", 18081, 1, "-oProxyCommand=x"), C.ssh_port_open("hc", "L", 18081, 1, "a b"), C.ssh_port_open("hc", "X", 18081, 1),
       C.ssh_port_open("khong-mo", "L", 18082, 1), C.ssh_port_open("hc", "R", 1, 13000)]
check("AC-81", "trùng, cổng dưới 1024, cổng của Jig, chữ, đích lạ, Host chưa mở đều bị chặn trước khi tới ssh", all("loi" in x for x in wrong) and len(call_port) == n)
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0)); sock.listen(); version = sock.getsockname()[1]
    check("AC-81", "cổng Mac đang bận thì báo rõ, không gọi ssh", "in use" in C.ssh_port_open("hc", "L", version, 1).get("loi", "") and len(call_port) == n)
check("AC-81", "trạng thái Phiên có số tunnel", C.ssh_ports["hc"] and len(C.port_list("hc")) == 2 and "pid" not in C.port_list("hc")[0])
C.ssh_ports["hc"][0]["pid"] = 7
check("AC-81", "master mới sau khi rớt mạng: tunnel cũ báo đã đóng", [t["dut"] for t in C.ssh_port_view("hc", True)["cong"]] == [True, False])
code = C.ssh_ports["hc"][0]["id"]
check("AC-81", "mở lại theo master mới", C.ssh_port_again("hc", code).get("ok") and not C.ssh_ports["hc"][0]["dut"] and call_port[-1][-3] == "-L")
code = C.ssh_ports["hc"][1]["id"]
check("AC-81", "đóng dùng -O cancel đúng spec", C.ssh_port_close("hc", code).get("ok") and call_port[-1][-4:] == ["cancel", "-R", "127.0.0.1:13000:db.local:3000", "hc"])
call_port.clear()
C.close_all_ports("hc")
check("AC-81", "Phiên tắt thì huỷ hết tunnel", "hc" not in C.ssh_ports and any("cancel" in x for x in call_port))
C.subprocess.run = orig_run_fn
del C.ssh_sessions["hc"]



# AC-83: Reconnect mở lại đúng thư mục của từng tab
orig_remote, orig_tmux, orig_pid, orig_save, orig_run_fn = C.ssh_remote, C.ssh_tmux, C.pid_master, C.save_cwd_memory, subprocess.run
call_remote, call_tmux = [], []
C.ssh_sessions["hw"] = {"phien": "web-hw"}
C.ssh_tmux = lambda: {"web-hw": [{"id": "@1", "dang": True, "pane": "%1"}, {"id": "@2", "dang": False, "pane": "%2"}]}
C.save_cwd_memory = lambda: None
C.ssh_cwd_memory.clear()
C.pid_master = lambda h: 0
C.ssh_remote = lambda h, l, **k: call_remote.append(l) or (b"D/srv/a\nD/srv/b\n", "")
check("AC-83", "không có master thì không chạy lệnh nào, không mở kết nối mới", C.write_cwd("hw") is False and not call_remote)
C.pid_master = lambda h: 42
check("AC-83", "một lệnh cho mọi tab, ghi theo pane", C.write_cwd("hw") and len(call_remote) == 1 and C.ssh_cwd_memory["hw"] == {"%1": "/srv/a", "%2": "/srv/b"})
C.ssh_remote = lambda h, l, **k: (b"D/srv/c\n-\n", "")
check("AC-83", "tab không đọc được thì giữ thư mục đã ghi", C.write_cwd("hw") and C.ssh_cwd_memory["hw"] == {"%1": "/srv/c", "%2": "/srv/b"})
C.ssh_remote = lambda h, l, **k: (b"D/x\n", "")
check("AC-83", "lệch số dòng thì bỏ cả lượt", C.write_cwd("hw") is False and C.ssh_cwd_memory["hw"]["%1"] == "/srv/c")
check("AC-83", "kịch bản đọc đủ số shell, không gõ gì vào terminal", "--ppid $PPID" in C.script_cwd_off(2) and '= 2 ]' in C.script_cwd_off(2) and "send-keys" not in C.script_cwd_off(2))
for d in C.broken_mark("hw", "%1"), C.broken_mark("hw", "%2"):
    d.parent.mkdir(parents=True, exist_ok=True); d.touch()
C.ssh_cwd_memory["hw"] = {"%1": "/srv/c"}
subprocess.run = lambda command, *a, **k: call_tmux.append(command) or subprocess.CompletedProcess(command, 1 if "check" in command else 0)
C.SSH_OPEN_GAP = 0
k = C.ssh_reconnect("hw", "/cay")
command = [x[-1] for x in call_tmux if "respawn-pane" in x]
subprocess.run = orig_run_fn
check("AC-83", "Reconnect: tab đã ghi mở ở thư mục của nó, tab chưa ghi mở ở thư mục của cây", k.get("ok") and len(command) == 2 and "cd /srv/c ||" in command[0] and "cd /cay ||" in command[1])
call_tmux.clear(); subprocess.run = lambda command, *a, **k: call_tmux.append(command) or subprocess.CompletedProcess(command, 1 if "check" in command else 0)
C.ssh_cwd_memory.clear(); C.ssh_reconnect("hw", "tuong-doi")
subprocess.run = orig_run_fn
check("AC-83", "không có gì đã ghi và cây sai thì mở ở home như trước", all(" -t " not in x[-1] for x in call_tmux if "respawn-pane" in x))
for d in C.broken_mark("hw", "%1"), C.broken_mark("hw", "%2"):
    d.unlink()
C.ssh_remote, C.ssh_tmux, C.pid_master, C.save_cwd_memory = orig_remote, orig_tmux, orig_pid, orig_save
del C.ssh_sessions["hw"]

# AC-85: Cmd+C chép vùng tmux vừa chọn, tmux thật với socket thử
if shutil.which("tmux"):
    with tempfile.TemporaryDirectory() as tm:
        orig_tmux_bin, orig_sock, orig_pb = C.TMUX, C.SSH_SOCK, C.PBCOPY
        C.TMUX, C.SSH_SOCK = shutil.which("tmux"), "jig-thu-chep-" + str(os.getpid())
        found = Path(tm) / "clip"
        out_env = Path(tm) / "clip-env"
        fake_pbcopy = Path(tm) / "pbcopy"; fake_pbcopy.write_text("#!/bin/sh\nprintf %s \"$LC_CTYPE\" > " + shlex.quote(str(out_env)) + "\ncat > " + shlex.quote(str(found)) + "\n"); fake_pbcopy.chmod(0o755); C.PBCOPY = str(fake_pbcopy)
        env_map = {**os.environ, "TMUX_TMPDIR": tm}; os.environ["TMUX_TMPDIR"] = tm
        subprocess.Popen([C.TMUX, "-L", C.SSH_SOCK, "new-session", "-d", "-s", "web-hc2", "sleep 30", ";", "new-window", "-d", "-t", "=web-hc2:", "sleep 30"], env=env_map).wait(5)
        ids = subprocess.run([C.TMUX, "-L", C.SSH_SOCK, "list-windows", "-t", "=web-hc2", "-F", "#{window_id}"], env=env_map, capture_output=True, text=True).stdout.split()
        C.ssh_sessions["hc2"] = {"phien": "web-hc2"}
        check("AC-85", "chưa chọn gì thì báo, không đụng clipboard", "Select text" in C.ssh_copy_terminal("hc2").get("loi", "") and not found.exists())
        bd = lambda name, text: subprocess.Popen([C.TMUX, "-L", C.SSH_SOCK, "set-buffer", "-b", name, text], env=env_map).wait(5)
        bd(f"jig-web-hc2-{ids[0]}-0", "cũ"); time.sleep(1.1); bd(f"jig-web-hc2-{ids[0]}-1", "dòng mới\nhai")
        k = C.ssh_copy_terminal("hc2")
        check("AC-85", "chép đúng vùng vừa chọn, giữ dấu và xuống dòng", k.get("ok") and found.read_text() == "dòng mới\nhai" and k["so"] == 12)
        check("AC-85", "pbcopy chạy với LC_CTYPE=UTF-8: cầu không có LANG thì chữ có dấu thành MacRoman", out_env.read_text() == "UTF-8")
        time.sleep(1.1); bd("jig-web-khac-0", "chữ của Host khác"); subprocess.Popen([C.TMUX, "-L", C.SSH_SOCK, "set-buffer", "không tên Jig"], env=env_map).wait(5)
        k = C.ssh_copy_terminal("hc2")
        check("AC-85", "Host khác vừa chọn chữ, hay bộ đệm không phải của Jig, thì Cmd+C vẫn chép chữ của Host này", k.get("ok") and found.read_text() == "dòng mới\nhai")
        time.sleep(1.1); bd(f"jig-web-hc2-{ids[1]}-0", "chữ của tab hai")
        check("AC-85", "tab khác cùng Host vừa chọn chữ: Cmd+C ở tab này vẫn chép chữ của tab này; kèm @id thì chép của tab đó (cửa sổ phụ)",
              C.ssh_copy_terminal("hc2").get("ok") and found.read_text() == "dòng mới\nhai" and C.ssh_copy_terminal("hc2", ids[1]).get("ok") and found.read_text() == "chữ của tab hai")
        check("AC-85", "@id không phải tab của Phiên thì báo, không chép", "no longer exists" in C.ssh_copy_terminal("hc2", "@999").get("loi", ""))
        check("AC-85", "nhả chuột thì cắt chữ theo kiểu vi (kiểu emacs bỏ ký tự cuối), rồi trả mode-keys; bảng phím vẫn emacs; bấm đúp không cắt ở . / - _ : ? & =",
              sum("set -w mode-keys vi ; send-keys -X copy-pipe-and-cancel" in x and x.endswith("set -wu mode-keys") for x in C.SSH_COPY_BINDINGS) == 2 and "mode-keys emacs" in " ".join(C.SSH_TYPE_BACK)
              and not set("./-_:?&=#%@~+") & set(C.SSH_COPY_BINDINGS[-1]) and C.SSH_COPY_BINDINGS[-1][-1] != ";")
        in_string = " ".join(C.SSH_COPY_BINDINGS)
        check("AC-85", "kéo, bấm đúp, bấm ba lần ở emacs, vi và ngoài copy-mode đều đặt bộ đệm theo phiên; lệnh ghép nằm trong một tham số",
             in_string.count("copy-pipe-and-cancel") == 8 and all(f"'{C.SSH_COPY_NAME}'" in x for x in C.SSH_COPY_BINDINGS if "run-shell" in x)
             and C.SSH_COPY_NAME == C.SSH_COPY_PREFIX.replace("#{session_name}", "#{?session_grouped,#{session_group},#{session_name}}")
             and sum(x == ";" for x in C.SSH_COPY_BINDINGS) == 9 and "*config.SSH_COPY_BINDINGS" in (bridge_source()))
        C.SSH_COPY_SECONDS = -1
        check("AC-85", "chọn từ lâu thì không lặng lẽ chép", "loi" in C.ssh_copy_terminal("hc2"))
        C.SSH_COPY_SECONDS = 120
        check("AC-85", "Phiên đã tắt thì báo", "loi" in C.ssh_copy_terminal("khong-co"))
        subprocess.Popen([C.TMUX, "-L", C.SSH_SOCK, "kill-server"], env=env_map, stderr=subprocess.DEVNULL).wait(5)
        del C.ssh_sessions["hc2"]; os.environ["TMUX_TMPDIR"] = co_lap.TMUX_DIR
        C.TMUX, C.SSH_SOCK, C.PBCOPY = orig_tmux_bin, orig_sock, orig_pb

# AC-93, AC-94, AC-95: không gian lần trước, tunnel lưu sẵn, lệnh lưu sẵn. Mọi tệp nằm trong thư mục tạm.
with tempfile.TemporaryDirectory() as tmp_dir:
    tmp_dir = Path(tmp_dir)
    orig_ws = (C.SSH_CONTROL_DIR, C.WORKSPACE_FILE, C.PORTS_FILE, C.SAVED_COMMANDS_FILE, C.ssh_tmux, C.ssh_machine, C.ssh_open, C.ws_valid, C.pid_master, C.ssh_port_open, C.ssh_port_again, C.ssh_type, C.log_event, subprocess.run)
    C.SSH_CONTROL_DIR, C.WORKSPACE_FILE, C.PORTS_FILE, C.SAVED_COMMANDS_FILE = tmp_dir, tmp_dir / "kg.json", tmp_dir / "cl.json", tmp_dir / "ll.json"
    log = []
    C.log_event = lambda *a: log.append(" ".join(map(str, a)))
    C.ssh_machine = lambda: [{"ten": "hk"}, {"ten": "hm"}]
    tm_list = {"web-hk": [{"id": "@1", "dang": True, "pane": "%1", "ten": ""}, {"id": "@2", "dang": False, "pane": "%2", "ten": "build log"}]}
    C.ssh_tmux = lambda: dict(tm_list)
    C.ssh_sessions["hk"] = {"phien": "web-hk", "ma": "m1"}
    C.ssh_cwd_memory["hk"] = {"%1": "/srv/a", "%2": "/srv/b"}
    C.ssh_ports["hk"] = [{"id": "x1", "kieu": "L", "mac": 15432, "xa": 5432, "dich": "localhost", "dut": False, "pid": 1}]
    C.ssh_ws_page("hk", ["/srv/a/x.py", "tuong/doi", "/srv/b/y.md"], "/srv/a")
    ws = C.ws_read()["hk"]
    check("AC-93", "ảnh không gian: thư mục từng tab theo thứ tự, tệp đang mở, thư mục cây, tunnel đang mở", ws["tabs"] == ["/srv/a", "/srv/b"] and ws["tep"] == ["/srv/a/x.py", "/srv/b/y.md"]
         and ws["cay"] == "/srv/a" and ws["cong"] == [{"kieu": "L", "mac": 15432, "xa": 5432, "dich": "localhost"}])
    check("AC-109", "ảnh không gian giữ tên từng tab theo thứ tự, tab chưa đặt tên là rỗng", ws["ten"] == ["", "build log"])
    check("AC-93", "tệp không gian là 600 và chỉ có đường dẫn", stat.S_IMODE(C.WORKSPACE_FILE.stat().st_mode) == 0o600 and "tuong/doi" not in C.WORKSPACE_FILE.read_text())
    tm_list.clear()
    C.ws_write_host("hk")
    check("AC-93", "Phiên vừa hết hạn, tmux không còn tab: giữ danh sách tab cũ", C.ws_read()["hk"]["tabs"] == ["/srv/a", "/srv/b"])
    check("AC-93", "Host đang mở không hiện trong hộp mở lại", C.ws_view()["host"] == [])
    del C.ssh_sessions["hk"]
    x = C.ws_view()["host"]
    check("AC-93", "Host chưa mở thì hiện, đếm đúng tab, tệp, tunnel, biết tmux còn hay không", len(x) == 1 and x[0]["host"] == "hk" and (x[0]["so_tab"], x[0]["so_tep"], x[0]["so_cong"], x[0]["con"]) == (2, 2, 1, False))
    open_list, correct_list = [], []
    C.ssh_open = lambda h, d="": open_list.append((h, d)) or ({"loi": "This Host is not in ~/.ssh/config."} if h == "hm" else {"ok": True})
    C.ws_valid = lambda h, add, port, name=None: correct_list.append((h, add, port, name))
    k = C.ssh_restore(["hk", "la", "hk"])
    time.sleep(0.2)
    check("AC-93", "tmux đã mất: tab đầu mở ở thư mục của nó, các tab sau dựng lại đúng thư mục, tunnel đi kèm", k["ok"] and open_list == [("hk", "/srv/a")] and correct_list == [("hk", ["/srv/b"], ws["cong"], ["", "build log"])]
         and k["mo"]["hk"] == {"tep": ["/srv/a/x.py", "/srv/b/y.md"], "cay": "/srv/a"})
    open_list.clear(); correct_list.clear(); tm_list["web-hk"] = [{"id": "@1", "dang": True, "pane": "%1"}]
    C.ssh_restore(["hk"]); time.sleep(0.2)
    check("AC-93", "tmux còn sống: vào lại đúng các tab cũ, không dựng thêm tab", open_list == [("hk", "")] and correct_list == [("hk", [], ws["cong"], [])])
    C.ws_valid = orig_ws[7]
    call = []
    subprocess.run = lambda command, *a, **kw: call.append(command) or subprocess.CompletedProcess(command, 0, "@5\n" if "new-window" in command else "", "")
    C.ssh_sessions["hk"] = {"phien": "web-hk", "ma": "m1"}
    C.SSH_OPEN_GAP = 0
    C.ws_valid("hk", ["/srv/b"], [], ["", "build log"])
    subprocess.run = orig_ws[13]
    check("AC-109", "mở lại không gian: tab dựng lại mang lại tên cũ, tab chưa đặt tên giữ tên mặc định", any(l[-6:] == ["set-option", "-w", "-t", "@5", "@jig_ten", "build log"] for l in call) and not any("@1" in l and "set-option" in l for l in call))
    check("AC-93", "dựng tab sau khi tmux có Phiên: mở ở đúng thư mục rồi chọn lại tab đầu", any("new-window" in l and "cd /srv/b ||" in l[-1] for l in call) and any("select-window" in l and "=web-hk:@1" in l for l in call))  # đích kèm phiên gốc: @1 trần để tmux chọn nhầm phiên xem (lỗi 1.14.0)
    C.ws_drop(["hk"])
    del C.ssh_sessions["hk"]
    check("AC-93", "người dùng tự ngắt thì không hỏi mở lại", "hk" not in C.ws_read() and C.ws_view()["host"] == [])
    source = bridge_source()
    check("AC-93", "chỉ Phiên hết hạn mới được giữ để mở lại; app thoát chụp ảnh trước khi đóng tunnel", 'if reason == "hết hạn":\n        workspace.ws_write_host(host)' in source and "ws_drop([host])" in source and source.index("workspace.ws_write_host(x)") < source.index("ports.close_all_ports(x)")  # FR-215: việc lúc thoát của màn SSH ở man/ssh/cau (SHUTDOWN)
          and (ROOT / "cau/main.py").read_text().index("for stop in routes.SHUTDOWN") < (ROOT / "cau/main.py").read_text().index("os._exit(0)"))
    # AC-93 trang hỏi trước khi mở lại: test hành vi trên trang đầy đủ → tests/ssh_hanh_vi.test.cjs

    # AC-94: tunnel lưu sẵn
    C.ssh_sessions["hk"] = {"phien": "web-hk", "ma": "m1"}
    C.ssh_ports["hk"] = [{"id": "x1", "kieu": "L", "mac": 15432, "xa": 5432, "dich": "localhost", "dut": False, "pid": 1}]
    k = C.ssh_port_save("hk", "x1", True)
    check("AC-94", "lưu tunnel đang mở: đánh dấu đã lưu, tệp 600", k.get("ok") and k["cong"][0]["luu"] and k["luu"] == [] and C.saved_ports("hk") == [{"kieu": "L", "mac": 15432, "xa": 5432, "dich": "localhost"}]
         and stat.S_IMODE(C.PORTS_FILE.stat().st_mode) == 0o600)
    C.ssh_ports["hk"] = []
    check("AC-94", "đã đóng vẫn hiện trong danh sách đã lưu", C.port_reply("hk")["luu"] == [{"kieu": "L", "mac": 15432, "xa": 5432, "dich": "localhost"}])
    d = json.loads(C.PORTS_FILE.read_text())
    d["hk"] += [{"kieu": "X", "mac": 1, "xa": 1}, {"kieu": "L", "mac": 99999, "xa": 1}, {"kieu": "L", "mac": 15000, "xa": 1, "dich": "-oProxyCommand=x"}, {"kieu": "R", "mac": 3000, "xa": 13000, "dich": "db.local"}]
    C.PORTS_FILE.write_text(json.dumps(d))
    check("AC-94", "tệp bị sửa tay: dòng sai bị bỏ, dòng đúng giữ", [C.port_lock(c) for c in C.saved_ports("hk")] == ["L:15432:5432:localhost", "R:3000:13000:db.local"])
    open_, again = [], []
    C.pid_master = lambda h: 42
    C.ssh_port_open = lambda h, kind, mac, remote, target="": open_.append((h, kind, mac, remote, target)) or ({"loi": "Port 15432 on this Mac is in use."} if mac == 15432 else {"ok": True})
    C.ssh_ports["hk"] = [{"id": "x9", "kieu": "R", "mac": 3000, "xa": 13000, "dich": "db.local", "dut": True, "pid": 1}]
    C.ssh_port_again = lambda h, code: again.append(code) or {"ok": True}
    C.open_port_for("hk", [{"kieu": "L", "mac": 18080, "xa": 8080, "dich": "localhost"}, {"kieu": "L", "mac": 15432, "xa": 5432, "dich": "localhost"}])
    check("AC-94", "kết nối xong thì mở tunnel đã lưu và tunnel lần trước, mỗi cái một lần, cái đã đứt thì mở lại", open_ == [("hk", "L", 15432, 5432, "localhost"), ("hk", "L", 18080, 8080, "localhost")] and again == ["x9"])
    check("AC-94", "không mở được thì báo lý do trong bảng Ports", "Could not reopen" in C.ssh_port_report["hk"] and "15432" in C.ssh_port_report["hk"] and C.port_reply("hk")["bao"] == C.ssh_port_report["hk"])
    C.ssh_port_open, C.ssh_port_again = orig_ws[9], orig_ws[10]
    k = C.ssh_port_save("hk", "", False, "L:15432:5432:localhost")
    check("AC-94", "bỏ lưu theo khoá, Host lạ bị chặn", k.get("ok") and [C.port_lock(c) for c in C.saved_ports("hk")] == ["R:3000:13000:db.local"] and "loi" in C.ssh_port_save("la", "", True, "R:3000:13000:db.local"))
    check("AC-94", "mở Phiên và Reconnect tự mở tunnel đã lưu (ô tick của bảng Ports: tests/ssh_hanh_vi.test.cjs)", source.count("threading.Thread(target=workspace.open_port_for, args=(host, [])") == 2)
    C.ssh_ports.pop("hk", None); C.ssh_port_report.pop("hk", None)

    # AC-95: lệnh lưu sẵn
    send_typed = []
    C.ssh_type = lambda h, text: send_typed.append((h, text)) or {"ok": True}
    k = C.ssh_command_add("hk", " Logs ", "tail -f /var/log/app.log | grep -i error")
    wrong = [C.ssh_command_add("hk", "x", "echo a\necho b"), C.ssh_command_add("hk", "x", "a\rb"), C.ssh_command_add("hk", "", "ls"), C.ssh_command_add("hk", "x", "a" * 2001), C.ssh_command_add("la", "x", "ls"), C.ssh_command_add("hk", "x\x1b", "ls")]
    check("AC-95", "lưu lệnh một dòng; xuống dòng, ký tự điều khiển, rỗng, quá dài, Host lạ đều bị chặn", k.get("ok") and k["lenh"][0]["ten"] == "Logs" and all("loi" in s for s in wrong) and len(C.saved_commands("hk")) == 1)
    check("AC-95", "tệp lệnh là 600", stat.S_IMODE(C.SAVED_COMMANDS_FILE.stat().st_mode) == 0o600)
    code = k["lenh"][0]["id"]
    log.clear()
    r = C.ssh_command_type("hk", code)
    check("AC-95", "Insert gõ đúng lệnh, không kèm Enter", r.get("ok") and send_typed == [("hk", "tail -f /var/log/app.log | grep -i error")])
    check("AC-95", "nhật ký không ghi nội dung lệnh", log and not any("tail" in x for x in log))
    for i in range(C.COMMAND_MAX - 1):
        C.ssh_command_add("hk", f"l{i}", "ls")
    check("AC-95", "quá giới hạn thì từ chối", "loi" in C.ssh_command_add("hk", "thua", "ls") and len(C.saved_commands("hk")) == C.COMMAND_MAX)
    check("AC-95", "xoá lệnh", code not in [x["id"] for x in C.ssh_command_delete("hk", code)["lenh"]] and "loi" in C.ssh_command_type("hk", code))
    shell_ = (Path(C.__file__).parent / "shell.html").read_text(encoding="utf-8")
    check("AC-95", "Bảng lệnh có Insert Saved Command và Manage Saved Commands (bảng Saved commands: tests/ssh_hanh_vi.test.cjs)", "['Insert Saved Command'" in shell_ and "['Manage Saved Commands'" in shell_ and "moBang('luu')" in shell_)
    C.ssh_sessions.pop("hk", None); C.ssh_cwd_memory.pop("hk", None)
    (C.SSH_CONTROL_DIR, C.WORKSPACE_FILE, C.PORTS_FILE, C.SAVED_COMMANDS_FILE, C.ssh_tmux, C.ssh_machine, C.ssh_open, C.ws_valid, C.pid_master, C.ssh_port_open, C.ssh_port_again, C.ssh_type, C.log_event, subprocess.run) = orig_ws

if not only or "AC-96" in only:
    # AC-96: bảng Ports thấy cổng đang nghe trên Host và forward bằng một lần bấm
    SS = """State  Recv-Q Send-Q Local Address:Port  Peer Address:Port Process
LISTEN 0      511        127.0.0.1:3000       0.0.0.0:*     users:(("node",pid=41,fd=20))
LISTEN 0      128          0.0.0.0:22         0.0.0.0:*
LISTEN 0      244        127.0.0.1:5432       0.0.0.0:*
LISTEN 0      244            [::1]:5432          [::]:*
LISTEN 0      511                *:8080             *:*     users:(("java",pid=7,fd=9))
LISTEN 0      10          10.1.2.3:9000       0.0.0.0:*
LISTEN 0      10   [fe80::1%eth0]:7000          [::]:*
LISTEN 0      10      127.0.0.53%lo:53         0.0.0.0:*
ESTAB  0      0          127.0.0.1:3000     127.0.0.1:5555
"""
    BSD = """Active Internet connections (including servers)
Proto Recv-Q Send-Q  Local Address          Foreign Address        (state)
tcp4       0      0  127.0.0.1.6379         *.*                    LISTEN
tcp46      0      0  *.4000                 *.*                    LISTEN
tcp4       0      0  127.0.0.1.6379         127.0.0.1.50000        ESTABLISHED
"""
    LNX = "tcp        0      0 0.0.0.0:8443            0.0.0.0:*               LISTEN\n"
    items = C.parse_listen(SS)
    check("AC-96", "đọc ss: bỏ cổng 22, bỏ dòng không LISTEN, gộp IPv4 và IPv6 cùng cổng, giữ tên tiến trình",
         [(x["xa"], x["dich"], x["ten"]) for x in items] == [(53, "localhost", ""), (3000, "localhost", "node"), (5432, "localhost", ""), (8080, "localhost", "java"), (9000, "10.1.2.3", "")])
    check("AC-96", "đọc netstat của BSD và Linux", [(x["xa"], x["dich"]) for x in C.parse_listen(BSD)] == [(4000, "localhost"), (6379, "localhost")] and [x["xa"] for x in C.parse_listen(LNX)] == [8443])
    check("AC-96", "chữ lạ không làm hỏng", C.parse_listen("LISTEN\nLISTEN a b c\nLISTEN 0 0 x:99999 y\n" + "\x00" * 10) == [])
    with socket.socket() as busy:
        busy.bind(("127.0.0.1", 0)); P = busy.getsockname()[1]
        g = C.free_mac_port(P)
        check("AC-96", "cổng trên Mac đang bận thì gợi ý cổng trống gần nhất", g > P and g != C.PORT)
        check("AC-96", "cổng dưới 1024 dời lên 8000 trở lên", C.free_mac_port(80) >= 8080)
        orig_remote2, orig_session = C.ssh_remote, dict(C.ssh_sessions)
        C.ssh_sessions.clear(); C.ssh_sessions["hn"] = {"phien": "web-hn"}
        C.ssh_ports["hn"] = [{"id": "a", "kieu": "L", "mac": 13000, "xa": 3000, "dich": "localhost", "dut": False, "pid": 1},
                            {"id": "b", "kieu": "R", "mac": 4500, "xa": 8080, "dich": "localhost", "dut": False, "pid": 1}]
        send_command = []
        C.ssh_remote = lambda h, command, stdin_data=b"", limit=25: send_command.append((h, command)) or (SS.replace("5432", str(P)).encode(), "")
        k = C.ssh_port_listening("hn")
        n = {x["xa"]: x for x in k["nghe"]}
        check("AC-96", "cổng đã forward hiện là đã có kèm cổng Mac, cổng do remote forward mở thì không hiện",
             n[3000]["da"] and n[3000]["mac"] == 13000 and 8080 not in n)
        check("AC-96", "cổng chưa forward có gợi ý cổng Mac trống, không trùng nhau", not n[P]["da"] and n[P]["mac"] > P and len({x["mac"] for x in k["nghe"] if not x["da"]}) == len([x for x in k["nghe"] if not x["da"]]))
        check("AC-96", "chỉ chạy một lệnh đọc trên Host, không có gì ghi", len(send_command) == 1 and send_command[0][1] == C.LISTEN_CMD and not re.search(r"\b(kill|rm|>|tee)\b", C.LISTEN_CMD.replace("2>/dev/null", "")))
        C.ssh_remote = lambda h, command, stdin_data=b"", limit=25: (None, "Lost connection to the Host.")
        check("AC-96", "Host không trả lời thì báo lỗi, danh sách rỗng", C.ssh_port_listening("hn") == {"loi": "Lost connection to the Host.", "nghe": []})
        check("AC-96", "chưa mở Phiên thì không chạy lệnh", "loi" in C.ssh_port_listening("khong-co"))
        k = C.ssh_port_open("hn", "L", P, 80)
        check("AC-96", "Forward vào cổng Mac đang bận thì trả cổng trống gợi ý và nói ra", k.get("goi_y", 0) > P and str(k["goi_y"]) in k["loi"])
        C.ssh_ports.pop("hn", None); C.ssh_sessions.clear(); C.ssh_sessions.update(orig_session); C.ssh_remote = orig_remote2
    check("AC-96", "cầu có tuyến /ssh/cong/nghe (trang: tests/ssh_hanh_vi.test.cjs)",
         '"/ssh/cong/nghe"' in bridge_source())


# AC-113: IP của Mac đổi (Wi-Fi chuyển AP sang mạng con khác) thì tắt master chết và tự nối lại khi mạng có đường
with tempfile.TemporaryDirectory() as tm:
    root = {k: getattr(C, k) for k in ("IFCONFIG", "LSOF", "SSH_BIN", "pid_master", "ssh_reconnect", "has_route", "ssh_tmux", "log_event")}
    orig_kill, orig_session = os.kill, dict(C.ssh_sessions)
    log = []
    C.log_event = lambda *p: log.append(p)

    def fake(name, text):
        f = Path(tm) / name
        f.write_text("#!/bin/sh\ncat " + shlex.quote(str(f) + ".ra") + "\n"); f.chmod(0o755)
        Path(str(f) + ".ra").write_text(text)
        return str(f)

    IFC = ("lo0: flags=8049<UP,LOOPBACK,RUNNING,MULTICAST> mtu 16384\n\tinet 127.0.0.1 netmask 0xff000000\n\tinet6 ::1 prefixlen 128\n\tinet6 fe80::1%lo0 prefixlen 64 scopeid 0x1\n"
           "en0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500\n\tether 3e:61:9d:36:a9:0d\n\tinet6 fe80::14d2:1b2f:6a1c:9e%en0 prefixlen 64 secured scopeid 0xe\n\tinet {ip} netmask 0xffffff00 broadcast 10.100.1.255\n"
           "utun6: flags=8051<UP,POINTOPOINT,RUNNING,MULTICAST> mtu 1280\n\tinet 100.64.100.103 --> 100.64.100.103 netmask 0xffffffff\n")
    C.IFCONFIG = fake("ifconfig", IFC.format(ip="10.100.1.68"))
    machine = C.machine_addrs()
    check("AC-113", "đọc địa chỉ theo từng giao diện, bỏ phần %scope", machine["en0"] == {"10.100.1.68", "fe80::14d2:1b2f:6a1c:9e"} and "127.0.0.1" in machine["lo0"] and "100.64.100.103" in machine["utun6"])
    C.IFCONFIG = str(Path(tm) / "khong-co")
    check("AC-113", "không hỏi được ifconfig thì trả None, không coi là mất hết địa chỉ", C.machine_addrs() is None)
    C.LSOF = fake("lsof", "p97626\nf3\nn10.100.1.68:55325->198.51.100.197:22302\nf9\nn127.0.0.1:5173->127.0.0.1:61000\n")
    C.ssh_master_addr.clear()
    source = C.master_addr(97626, machine)
    check("AC-113", "lsof cho địa chỉ nguồn của master gắn với giao diện, kết nối forward qua loopback cũng ghi", source == {("en0", "10.100.1.68"), ("lo0", "127.0.0.1")})
    Path(C.LSOF + ".ra").write_text("")
    check("AC-113", "mỗi master chỉ hỏi lsof một lần", C.master_addr(97626, machine) == source)
    check("AC-113", "IPv6 trong ngoặc vuông đọc đúng, địa chỉ không thuộc giao diện nào thì bỏ",
         fake("lsof", "n[fe80::1]:22->[fe80::2]:22\nn10.9.9.9:1->1.1.1.1:22\n") and C.master_addr(1, machine) == {("lo0", "fe80::1")})
    new_machine = {**machine, "en0": frozenset({"192.168.1.11", "fe80::14d2:1b2f:6a1c:9e"})}
    check("AC-113", "còn địa chỉ cũ thì không coi là mất", not C.lost_addr(source, machine))
    check("AC-113", "giao diện đã có IP mới cùng họ thì master chết", C.lost_addr(source, new_machine))
    check("AC-113", "giao diện chưa có địa chỉ nào (mạng đang rớt, IP cũ có thể quay lại) thì chờ", not C.lost_addr(source, {**machine, "en0": frozenset({"fe80::14d2:1b2f:6a1c:9e"})}))
    check("AC-113", "chỉ có địa chỉ tự gán 169.254 thì chưa phải mạng mới", not C.lost_addr(source, {**machine, "en0": frozenset({"169.254.3.4"})}))
    check("AC-113", "Host qua tailscale (utun giữ IP) thì không bao giờ bị tắt", not C.lost_addr(frozenset({("utun6", "100.64.100.103")}), new_machine))

    kill = []
    os.kill = lambda pid, sig: kill.append((pid, sig))
    C.pid_master = lambda h: 97626
    C.ssh_sessions.clear(); C.ssh_sessions["hm"] = {"phien": "web-hm"}
    C.ssh_master_addr[97626] = source; C.ssh_addr_suspect.clear()
    C.kill_master_lost_addr(new_machine)
    check("AC-113", "thấy mất ở một nhịp thì chưa tắt", not kill)
    C.kill_master_lost_addr(machine)
    C.kill_master_lost_addr(new_machine)
    check("AC-113", "địa chỉ quay lại giữa hai nhịp thì đếm lại", not kill)
    C.kill_master_lost_addr(new_machine)
    check("AC-113", "hai nhịp liền nhau thì gửi SIGTERM cho đúng master và ghi nhật ký", kill == [(97626, C.signal.SIGTERM)] and any(p[0] == "SSH-DOI-MANG" and p[1] == "hm" for p in log))
    C.pid_master = lambda h: 0; kill.clear()
    C.kill_master_lost_addr(new_machine); C.kill_master_lost_addr(new_machine)
    check("AC-113", "không có master thì không tắt gì", not kill)
    os.kill = orig_kill

    C.SSH_BIN = fake("ssh", "user aeh\nhostname bastion.example\nport 22302\nproxycommand none\n")
    C.ssh_dest.clear()
    check("AC-113", "đích của Host lấy từ ssh -G", C.ssh_target("hm") == ("bastion.example", 22302))
    Path(C.SSH_BIN + ".ra").write_text("hostname 10.0.0.1\nport 22\nproxyjump bastion\n"); C.ssh_dest.clear()
    check("AC-113", "Host đi qua ProxyJump thì không biết đích, cứ thử", C.ssh_target("hm") is None and C.has_route("hm"))
    C.ssh_dest["hm"] = (time.time(), ("127.0.0.1", 22))
    check("AC-113", "có đường thì co_duong đúng, không mở kết nối TCP tới Host", C.has_route("hm") and "SOCK_DGRAM" in ast.get_source_segment((ROOT / "man/ssh/cau/network.py").read_text(encoding="utf-8"), next(n for n in ast.parse((ROOT / "man/ssh/cau/network.py").read_text(encoding="utf-8")).body if getattr(n, "name", "") == "has_route")))
    C.ssh_dest["hm"] = (time.time(), ("khong-co-may-nay.invalid", 22))
    check("AC-113", "tên không phân giải được thì chưa có đường", not C.has_route("hm"))

    call = []
    C.ssh_reconnect = lambda h, tree="", auto=False: call.append((h, tree, auto)) or {"ok": True}
    path = [False]
    C.has_route = lambda h: path[0]
    C.ssh_ws["hm"] = {"cay": "/srv/cay"}
    C.ssh_auto_reconnect.clear()
    current = {"web-hm": [{"id": "@1", "dang": True, "pane": "%1"}, {"id": "@2", "dang": False, "pane": "%2"}]}
    C.broken_mark("hm", "%2").parent.mkdir(parents=True, exist_ok=True)
    C.auto_reconnect("hm", 1000.0, current)
    check("AC-113", "không có tab đứt thì không làm gì", not call)
    C.broken_mark("hm", "%2").touch()
    C.auto_reconnect("hm", 1000.0, current)
    check("AC-113", "đứt mà chưa có mạng thì chờ, không tính lần thử", not call and C.ssh_auto_reconnect["hm"]["lan"] == 0)
    path[0] = True
    C.auto_reconnect("hm", 1003.0, current)
    check("AC-113", "có mạng thì tự nối lại, mở ở thư mục của cây khi tab chưa ghi thư mục", call == [("hm", "/srv/cay", True)] and C.ssh_auto_reconnect["hm"]["lan"] == 1)
    C.auto_reconnect("hm", 1003.0 + C.SSH_AUTO_RECONNECT_WAITS[0] - 0.5, current)
    check("AC-113", "lần thử sau phải chờ đủ khoảng giãn", len(call) == 1)
    t = 1003.0
    for i in range(len(C.SSH_AUTO_RECONNECT_WAITS) + 2):
        t += 61
        C.auto_reconnect("hm", t, current)
    check("AC-113", "hết số lần thử thì thôi và ghi nhật ký", len(call) == len(C.SSH_AUTO_RECONNECT_WAITS) and C.ssh_auto_reconnect["hm"]["dung"] and any(p[0] == "SSH-TU-NOI-THOI" for p in log))
    C.ssh_tmux = lambda: current
    orig_machine = C.ssh_machine
    C.ssh_machine = lambda: [{"ten": "hm"}]
    C.ssh_sessions["hm"].update({"p": subprocess.Popen(["sleep", "5"]), "cong": 1, "ma": "m", "het": time.time() + 99, "han": 99, "thay": True, "luc": time.time()})
    view = C.ssh_view()["phien"]["hm"]
    check("AC-113", "đã thôi thì trang báo disconnected, còn tự nối thì báo đang nối", view["dut"] and not view["tu_noi"])
    C.ssh_auto_reconnect["hm"]["dung"] = False
    check("AC-113", "đang tự nối lại thì trang biết", C.ssh_view()["phien"]["hm"]["tu_noi"])
    C.ssh_sessions["hm"]["p"].kill(); C.ssh_machine = orig_machine
    C.ssh_reconnect = root["ssh_reconnect"]
    C.ssh_auto_reconnect["hm"] = {"lan": 8, "sau": 0.0, "luc": 0.0, "dung": True}
    orig_tab = C.reconnect_tabs
    C.reconnect_tabs = lambda h, tree, words: {"ok": True}
    C.ssh_reconnect("hm", "/x")
    check("AC-113", "người bấm Reconnect thì việc tự nối lại đếm lại từ đầu", "hm" not in C.ssh_auto_reconnect)
    overlap, running = [], [0]
    def slow(h, tree, words):
        running[0] += 1; overlap.append(running[0]); time.sleep(0.2); running[0] -= 1; return {"ok": True}
    C.reconnect_tabs = slow
    ts = [threading.Thread(target=C.ssh_reconnect, args=("hm", "", i % 2 == 0)) for i in range(3)]
    [x.start() for x in ts]; [x.join() for x in ts]
    check("AC-113", "tự nối và người bấm không chạy chồng nhau", max(overlap) == 1 and len(overlap) == 3)
    C.reconnect_tabs = orig_tab
    C.broken_mark("hm", "%2").unlink()
    C.ssh_auto_reconnect["hm"] = {"lan": 3, "sau": 0.0, "luc": 1000.0, "dung": False}
    C.auto_reconnect("hm", 1000.0 + C.SSH_AUTO_RECONNECT_STABLE, current)
    check("AC-113", "nối lại giữ được một phút thì đếm lại từ đầu", "hm" not in C.ssh_auto_reconnect)
    for k, v in root.items():
        setattr(C, k, v)
    C.ssh_sessions.clear(); C.ssh_sessions.update(orig_session); C.ssh_ws.pop("hm", None); C.ssh_dest.clear(); C.ssh_master_addr.clear(); C.ssh_addr_suspect.clear()
lt = C.terminal_command("h")
check("AC-113", "terminal có hạn bắt tay để mỗi lần tự nối lại không treo 75 giây", f"ConnectTimeout={C.SSH_CONNECT_TIMEOUT}" in lt and "ServerAliveCountMax=24" in lt)
check("AC-113", "câu báo trong terminal nói Jig tự nối lại, vẫn còn Reconnect và Enter để đóng", "Jig reconnects when the network is back" in lt and "Reconnect" in lt and "Press Enter to close" in lt)
bridge_text = bridge_source()
check("AC-113", "cầu bật nhịp mạng lúc khởi động", "threading.Thread(target=network.network_tick, daemon=True).start()" in bridge_text)
# FR-62 sửa 25/11: trạng thái đang nối lại là chấm vàng ở hàng Host của cột bên (hành vi: tests/chon_host.test.cjs)
check("AC-113", "hàng Host ở cột bên hiện trạng thái đang nối lại (tests/chon_host.test.cjs)",
      "const CHAM = { ok: 'mo', vua: 'vua', nang: 'dut' }" in (shell := (Path(C.__file__).parent / "shell.html").read_text(encoding="utf-8")) and ".cham.vua{background:var(--vua)}" in shell)


sys.exit(1 if [m for m in broken_set if not only or m in only] else 0)
