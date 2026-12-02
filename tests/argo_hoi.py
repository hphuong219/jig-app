#!/usr/bin/env python3
"""argo_hoi.py — FR-165 Ask Claude trong ngăn Why? phần cầu: POST /argo/hoi dựng câu hỏi ở cầu từ Why? và log (đã che), chạy claude trong phiên tmux riêng,
mở Terminal gắn vào phiên, chờ ô nhập rồi dán câu hỏi bằng bracketed paste (không Enter); không dán được thì chép clipboard.
man/argo/cau/argo_hoi.py, man/argo/cau/argo.py, man/argo/cau/argo_log.py và argo_token.py chạy thật với skill argo thật của repo và Argo giả qua HTTP trên 127.0.0.1.

    python3 tests/argo_hoi.py

Không mở Terminal thật, không gọi Argo thật, không Keychain thật: osascript và claude là tệp giả trong thư mục tạm, clipboard bắt trong tiến trình.
tmux thật trên một socket riêng của test (CAU_HOI_SOCK), tắt server lúc xong; claude giả bật bracketed paste và ghi đúng từng byte nhận được.
"""
import base64
import json
import os
import shlex
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-hoi-"))
GHI = T / "ghi"  # chỉ osascript giả ghi vào đây; ngoài thư mục này cầu không được tạo tệp nào
APP: dict = {}
LOGS: dict = {}
GOI: list = []


def iso(giay_truoc: float) -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() - giay_truoc))


class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def tra(self, code, body):
        b = (body if isinstance(body, str) else json.dumps(body)).encode()
        self.send_response(code)
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        GOI.append(self.path)
        u = urllib.parse.urlparse(self.path)
        q = {k: v[0] for k, v in urllib.parse.parse_qs(u.query).items()}
        if u.path == "/api/v1/applications":
            return self.tra(200, {"items": list(APP.values())})
        if u.path.startswith("/api/v1/account/can-i/"):
            return self.tra(200, {"value": "yes"})
        n = u.path.removeprefix("/api/v1/applications/").split("/")
        if n[0] not in APP:
            return self.tra(404, {"message": "not found"})
        tail = n[1] if len(n) > 1 else ""
        if tail == "resource-tree":
            return self.tra(200, {"nodes": [{"kind": "Pod", "version": "v1", "name": "order-svc-7f9c", "namespace": "sit", "uid": "u1",
                                             "health": {"status": "Degraded", "message": "CrashLoopBackOff token=abc123secret"}},
                                            {"kind": "Deployment", "group": "apps", "version": "v1", "name": "order-svc", "namespace": "sit", "health": {"status": "Progressing", "message": "exceeded its progress deadline"}}]})
        if tail == "events":
            return self.tra(200, {"items": [{"type": "Warning", "reason": "BackOff", "message": "Back-off restarting failed container", "count": 7, "lastTimestamp": iso(60),
                                             "involvedObject": {"kind": "Pod", "name": "order-svc-7f9c"}}]})
        if tail == "resource":
            return self.tra(200, {"manifest": json.dumps({"metadata": {"name": q.get("resourceName")}, "spec": {"containers": [{"name": "app"}]}, "status": {"containerStatuses": [{"restartCount": 3}]}})})
        if tail == "logs":
            rows = LOGS.get((q.get("container"), q.get("previous") == "true"), [])[-int(q.get("tailLines") or 10 ** 9):]
            return self.tra(200, "".join(json.dumps({"result": {"content": x}}) + "\n" for x in rows))
        return self.tra(200, APP[n[0]])


sv = ThreadingHTTPServer(("127.0.0.1", 0), H)
threading.Thread(target=sv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{sv.server_port}"

shutil.copytree(G / "bo-skill/argo", T / "goc/.skills/argo")
(T / "goc/devops.env").write_text(f"ARGO_NONPROD_URL={URL}\nARGO_PROD_URL={URL}/khong-duoc-goi\n")
(T / "bin").mkdir()
GHI.mkdir()
(T / "bin/security").write_text("#!/bin/sh\nexit 44\n")
(T / "bin/osascript").write_text(f"#!/bin/sh\nfor a in \"$@\"; do printf '%s\\n' \"$a\"; done > {GHI}/osascript.$$\nexit 0\n")
(T / "bin/osascript-hong").write_text("#!/bin/sh\nexit 1\n")
# claude giả: bật bracketed paste, hiện dấu ô nhập của e2e, rồi ghi nguyên byte nhận được (tty raw) vào GHI; Jig bấm Enter thì sẽ thấy \r sau \e[201~
(T / "bin/claude").write_text(f"#!/bin/sh\nstty raw -echo\nprintf '\\033[?2004hJIG-CLAUDE-GIA\\r\\n'\nexec cat > {GHI}/claude.$$\n")
(T / "bin/claude-cham").write_text("#!/bin/sh\nprintf 'Do you trust the files in this folder?\\n'\nexec sleep 60\n")
(T / "bin/claude-tat").write_text("#!/bin/sh\nexit 0\n")
for x in ("security", "osascript", "osascript-hong", "claude", "claude-cham", "claude-tat"):
    (T / "bin" / x).chmod(0o755)
jwt = "x." + base64.urlsafe_b64encode(json.dumps({"exp": time.time() + 3600}).encode()).decode().rstrip("=") + ".y"
(T / "argo.token").write_text(jwt)
for k in ("ARGO_PROD_URL", "ARGO_URL", "ARGO_PROD_TOKEN", "ARGO_NONPROD_TOKEN", "HTTPS_PROXY", "HTTP_PROXY", "https_proxy", "http_proxy"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_AWS_PY=str(T / "khong-co.py"),
                  CAU_ARGO_TOKEN=str(T / "argo.token"), ARGO_NONPROD_URL=URL, JIG_SECURITY_BIN=str(T / "bin/security"), CAU_VAI_MAC_DINH="dev", CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"),
                  CAU_OSASCRIPT=str(T / "bin/osascript"), CAU_CLAUDE=str(T / "bin/claude"), CAU_HOI_SOCK=f"jig-test-hoi-{os.getpid()}", PATH=str(T / "bin") + ":" + os.environ["PATH"], NO_PROXY="127.0.0.1")

import du_an  # noqa: E402
from cau import routes  # noqa: E402
from man.argo.cau import argo, argo_hoi
from man.ssh.cau import ask  # noqa: E402

CLIP: list = []
CLIP_OK = [True]
argo_hoi.to_clipboard = lambda text: (CLIP.append(text), CLIP_OK[0])[1]
QS: list = []  # câu hỏi cầu đưa cho bước dán, để soát nội dung
_dan = argo_hoi.type_question
argo_hoi.type_question = lambda name, q, wait: (QS.append(q), _dan(name, q, wait))[1]
argo_hoi.WAIT = 5
TM = lambda *a: subprocess.run([argo_hoi.config.TMUX, "-L", argo_hoi.ASK_SOCK, *a], capture_output=True, text=True, timeout=5)
sai = 0
A1 = "sit-cfm-order-svc"


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:700] if not ok else ""))
    sai += not ok


def tep() -> dict:
    """Mọi tệp trong HOME tạm (trừ chỗ của osascript giả) và kích thước, để biết cầu có ghi gì xuống đĩa không."""
    return {str(x): x.stat().st_size for x in T.rglob("*") if x.is_file() and GHI not in x.parents and x.name not in ("nk.log", "tt.jsonl") and "__pycache__" not in x.parts}


def terminal() -> list:
    return [x.read_text().splitlines() for x in sorted(GHI.glob("osascript.*"), key=lambda x: x.stat().st_mtime_ns)]


def nhan(cho=5.0) -> bytes:
    """Byte claude giả nhận được ở lần mở mới nhất, chờ tới khi đủ dấu kết thúc paste."""
    end = time.time() + cho
    while time.time() < end:
        f = sorted(GHI.glob("claude.*"), key=lambda x: x.stat().st_mtime_ns)
        b = f[-1].read_bytes() if f else b""
        if b"\x1b[201~" in b:
            time.sleep(0.3)
            return f[-1].read_bytes()
        time.sleep(0.1)
    return b""


def phien() -> list:
    r = TM("list-sessions", "-F", "#{session_name}")
    return r.stdout.split() if r.returncode == 0 else []


BI_MAT = ("hunter2", "abc123secret", "glpat-ABCDEFGHIJKLMNOPQRST", "AKIAABCDEFGHIJKLMNOP", "eyJhbGciOiJIUzI1NiJ9.payload.sig", "s3cr3t-value")
try:
    du_an.apply({**du_an.current(), "envs": ["SIT", "UAT", "PROD"], "repos": {"order-svc": {**next(iter(du_an.CFM["repos"].values())), "nhom": "boundaries"}}})
    du_an.pin()
    APP[A1] = {"metadata": {"name": A1}, "spec": {"project": "p", "source": {"path": "k8s"}},
               "status": {"sync": {"status": "Synced", "revision": "c" * 40}, "health": {"status": "Degraded", "message": "Deployment has no ready pod; password=hunter2"},
                          "summary": {"images": ["r/order-svc:abcdef01"]},
                          "operationState": {"phase": "Failed", "message": "one or more objects failed", "startedAt": iso(600), "finishedAt": iso(590), "operation": {"initiatedBy": {"username": "lan"}},
                                             "syncResult": {"resources": [{"kind": "Job", "name": "migrate", "status": "SyncFailed", "message": "DB_PASSWORD=s3cr3t-value failed"}]}}}}
    APP["sit-cfm-khac-svc"] = {**APP[A1], "metadata": {"name": "sit-cfm-khac-svc"}}
    LOGS[("app", False)] = [f"log {i}" for i in range(1, 121)] + ["connect failed glpat-ABCDEFGHIJKLMNOPQRST", "Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig"]
    LOGS[("app", True)] = ["panic: missing DB_URL", "AWS AKIAABCDEFGHIJKLMNOP"]

    truoc = tep()
    k = argo_hoi.ask(A1, "order-svc-7f9c", "app", False)
    q = QS[-1] if QS else ""
    b = nhan()
    check("FR-165", "Ask Claude: Claude mở trong Terminal, câu hỏi đã dán vào ô nhập, không chép clipboard; trả số dòng và câu cho người dùng",
          k.get("ok") is True and k.get("dan") is True and k.get("mo") is True and k.get("chep") is False and not CLIP and k.get("dong") == q.count("\n") + 1
          and k.get("cau") == f"Claude Code is open in Terminal with your question ({k['dong']} lines) typed in. Read it, then press Return to send.", k)
    check("FR-165", "dán bằng bracketed paste đúng nguyên văn câu hỏi, Jig không bấm Enter (không có byte nào sau dấu kết thúc paste)",
          b == b"\x1b[200~" + q.replace("\n", "\r").encode() + b"\x1b[201~", b[-80:])
    check("FR-165", "câu mở đầu tiếng Anh nêu env và health", q.startswith("This Argo CD app on SIT is Degraded. Here is what Jig read. What is wrong and how do I fix it?"), q[:200])
    check("FR-165", "câu hỏi có app, Last sync, Unhealthy resources, Warnings, 50 dòng log cuối của đúng pod và container",
          f"App: {A1} (env SIT, health Degraded, sync Synced" in q and "Last sync:" in q and "Phase Failed" in q and "by lan" in q and "- Job migrate failed:" in q
          and "Unhealthy resources:" in q and "- Pod order-svc-7f9c (sit) Degraded" in q and "- Deployment order-svc (sit) Progressing: exceeded its progress deadline" in q
          and "Warnings in the last hour:" in q and "BackOff Pod/order-svc-7f9c (x7): Back-off restarting failed container" in q
          and "Last 50 log lines of pod order-svc-7f9c, container app:" in q and "log 72" not in q.split("log lines")[1] and "log 73" in q and "log 120" in q, q)
    check("AC-252", "câu hỏi đã che ở cầu: health, op, resource, log (password=, token=, glpat-, Bearer); chữ [hidden by Jig] như log, che hai lần không nhân đôi",
          not [s for s in BI_MAT if s in q] and "[hidden by Jig]" in q and "by Jig] by Jig]" not in q and "[hidden] " not in q, [s for s in BI_MAT if s in q])
    t = terminal()
    ten = (re.search(r"attach -t '=(hoi-\d+)' ", " ".join(t[0])) or [None, ""])[1] if t else ""
    lenh = f"exec '{argo_hoi.config.TMUX}' -L '{argo_hoi.ASK_SOCK}' attach -t '={ten}' ';' set-option -t '={ten}:' destroy-unattached on"
    check("FR-165", "osascript: Terminal, cửa sổ mới gắn vào đúng phiên tmux của câu hỏi, Terminal đóng thì phiên tự huỷ; không chữ nào của câu hỏi",
          len(t) == 1 and ten and t[0][:4] == ["-e", 'tell application "Terminal"', "-e", "activate"] and t[0][5] == f'do script "{lenh}"' and t[0][-1] == "end tell"
          and "Argo" not in " ".join(t[0]), t)
    v = TM("display-message", "-p", "-t", f"={ten}:", "#{pane_current_path}|#{pane_start_command}|#{status}|#{mouse}|#{history_limit}")
    mong = f"{argo_hoi.ASK_DIR.resolve()}|\"'{T / 'bin/claude'}'\"|off|1|50000"  # tmux in lệnh đầu trong nháy kép; thư mục đã giải symlink (/var là /private/var trên Mac)
    check("FR-165", "claude chạy ở thư mục cố định của Ask Claude (không ở ~, câu tin cậy thư mục chỉ hỏi lần đầu), không thanh trạng thái, cuộn bằng chuột",
          v.stdout.strip() == mong and argo_hoi.ASK_DIR == T / ".config/fa-cau/ask-claude", v.stdout)
    check("FR-165", "không ghi câu hỏi xuống đĩa: không tệp mới, không tệp đổi trong HOME tạm; bộ đệm tmux đã xoá sau khi dán",
          tep() == truoc and not [x for x in T.rglob("*") if x.is_file() and GHI not in x.parents and "log 120" in x.read_text(errors="ignore")]
          and not TM("list-buffers").stdout.strip(), sorted(set(tep()) ^ set(truoc)))
    check("FR-165", "lệnh của Terminal không có chữ nào bắt đầu bằng «=» để trần (zsh đọc «=tên» thành đường của lệnh «tên»); tên lạ có nháy đơn vẫn an toàn",
          not re.search(r"(^|\s)=", lenh) and argo_hoi.sh("a'b") == "'a'\"'\"'b'" and not re.search(r"(^|\s)=", argo_hoi.attach_command("hoi-1")), lenh)
    # Chạy đúng lệnh đó như Terminal chạy: một shell (zsh nếu có, như Terminal trên Mac) trong pty của `script`; client gắn vào phiên, đóng client thì phiên tự huỷ
    vo = shutil.which("zsh") or "/bin/sh"
    pty = ["script", "-q", "/dev/null", vo, "-c", lenh] if sys.platform == "darwin" else ["script", "-q", "-c", f"{vo} -c {shlex.quote(lenh)}", "/dev/null"]
    gan = subprocess.Popen(pty, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env={**os.environ, "TERM": "xterm-256color"})  # Terminal.app đặt TERM này
    cl = ""
    for _ in range(50):
        cl = TM("list-clients", "-F", "#{client_session}").stdout.strip()
        if cl:
            break
        time.sleep(0.1)
    hu = TM("show-options", "-v", "-t", f"={ten}:", "destroy-unattached").stdout.strip()
    gan.kill()
    gan.wait(5)
    for _ in range(50):
        if ten not in phien():
            break
        time.sleep(0.1)
    check("FR-165", f"lệnh của Terminal chạy được trong {Path(vo).name}: gắn vào đúng phiên, bật destroy-unattached; đóng cửa sổ thì phiên và claude tắt theo",
          cl == ten and hu == "on" and ten not in phien(), [vo, cl, hu, phien()])
    nk = (T / "nk.log").read_text()
    check("FR-165", "Activity: một dòng ARGO-CLAUDE env app số dòng, không nội dung", nk.count("ARGO-CLAUDE") == 1 and f"ARGO-CLAUDE SIT {A1} {k['dong']} lines" in nk and "log 120" not in nk
          and "Degraded" not in nk and "argo-claude" not in ((T / "tt.jsonl").read_text() if (T / "tt.jsonl").exists() else ""), nk)

    k = argo_hoi.ask(A1, "order-svc-7f9c", "app", True)
    check("FR-165", "Previous run: log của lần chạy trước, ghi rõ trong câu hỏi", k.get("dan") and "container app, previous run:" in QS[-1] and "panic: missing DB_URL" in QS[-1]
          and "AKIA" not in QS[-1] and b"panic: missing DB_URL" in nhan(), QS[-1][-300:])
    k = argo_hoi.ask(A1)
    check("FR-165", "không chọn pod: câu hỏi không có phần log, không đọc log", k.get("ok") and k.get("dan") and "log lines" not in QS[-1], QS[-1][-200:])

    argo_hoi.WAIT = 1
    os.environ["CAU_CLAUDE"] = str(T / "bin/claude-cham")
    k = argo_hoi.ask(A1)
    check("FR-165", "Claude chưa hiện ô nhập (đang hỏi tin cậy thư mục) sau WAIT giây: không dán mù, Terminal vẫn mở, câu hỏi vào clipboard và nói rõ",
          k.get("ok") and k["dan"] is False and k["mo"] is True and k["chep"] is True and CLIP[-1] == QS[-1]
          and k["cau"] == f"Claude Code is open in Terminal but did not show its prompt within 1 s, so Jig did not type into it. Your question ({k['dong']} lines) is on the clipboard: press ⌘V in Claude, then Return.", k)
    os.environ["CAU_CLAUDE"] = str(T / "bin/claude-tat")
    k = argo_hoi.ask(A1)
    check("FR-165", "Claude tắt trước khi kịp dán: câu hỏi vào clipboard và nói rõ", k.get("ok") and k["dan"] is False and k["chep"] is True
          and k["cau"] == f"Claude Code closed before Jig could type into it. Your question ({k['dong']} lines) is on the clipboard.", k)
    argo_hoi.WAIT = 5
    os.environ["CAU_CLAUDE"] = str(T / "bin/claude")
    argo_hoi.OSASCRIPT, s0 = str(T / "bin/osascript-hong"), set(phien())
    k = argo_hoi.ask(A1)
    argo_hoi.OSASCRIPT = str(T / "bin/osascript")
    check("FR-165", "Terminal không mở được: tắt phiên tmux vừa dựng, câu hỏi vào clipboard và nói rõ", k.get("ok") and k["mo"] is False and k["dan"] is False and k["chep"] is True
          and set(phien()) <= s0 and k["cau"] == f"Jig could not open Terminal. Your question ({k['dong']} lines) is on the clipboard: open Claude Code and press ⌘V.", [k, set(phien()) - s0])
    goc_tmux, argo_hoi.config.TMUX = argo_hoi.config.TMUX, ""
    n = len(terminal())
    k = argo_hoi.ask(A1)
    argo_hoi.config.TMUX = goc_tmux
    t = terminal()
    check("FR-165", "không có tmux: mở claude thẳng trong Terminal, câu hỏi vào clipboard như trước", k.get("ok") and k["mo"] is True and k["chep"] is True and len(t) == n + 1
          and t[-1][5] == f'do script "\'{T / "bin/claude"}\'"' and k["cau"] == f"Claude Code is opening in Terminal. Your question ({k['dong']} lines) is on the clipboard: press ⌘V, then Return.", [k, t[-1:]])

    os.environ["CAU_CLAUDE"] = str(T / "bin/khong-co-claude")
    n = len(terminal())
    k = argo_hoi.ask(A1)
    check("FR-165", "không có claude: không mở Terminal, vẫn chép clipboard và nói rõ", k.get("ok") and k["chep"] is True and k["mo"] is False and "not installed" in k["cau"] and len(terminal()) == n, k)
    CLIP_OK[0] = False
    k = argo_hoi.ask(A1)
    CLIP_OK[0] = True
    os.environ["CAU_CLAUDE"] = str(T / "bin/claude")
    check("FR-165", "không có claude và chép clipboard hỏng: báo lỗi, không mở Terminal", k == {"loi": "chep", "cau": argo_hoi.TEXT["chep"]} and len(terminal()) == n, k)

    m, mq = len(CLIP), len(QS)
    goc = argo.find_app
    argo.find_app = lambda a: ("order-svc", "PROD")
    p = argo_hoi.ask("prod-cfm-order-svc")
    argo.find_app = goc
    lo = [argo_hoi.ask("sit-cfm-khac-svc"), argo_hoi.ask(A1, "order-svc-khong-co", "app"), argo_hoi.ask(A1, "order-svc-7f9c", "sidecar")]
    check("FR-165", "env cụm PROD chưa có địa chỉ Argo PROD (FR-199: Not set), app ngoài Project, pod hay container không thuộc app: từ chối, không chép, không mở Terminal",
          p.get("loi") == "chua-dat" and [x.get("loi") for x in lo] == ["khong-app", "khong-pod", "khong-pod"] and len(CLIP) == m and len(QS) == mq and len(terminal()) == n, [p, lo])
    check("FR-165", "/argo/hoi là đường ghi gắn Project (không có trong bảng của cả Mac)", "/argo/hoi" in routes.PROJECT_POST and "/argo/hoi" not in routes.MAC_POST)
    check("FR-165", "không chặn theo vai (FR-173: cầu không còn vai)", not (G / "cau/role.py").exists())
finally:
    sv.shutdown()
    TM("kill-server")
    Path(os.environ.get("TMUX_TMPDIR", "/tmp"), f"tmux-{os.getuid()}", argo_hoi.ASK_SOCK).unlink(missing_ok=True)
    shutil.rmtree(T, ignore_errors=True)
print("argo_hoi:", "hỏng %d" % sai if sai else "đúng")
sys.exit(1 if sai else 0)
