#!/usr/bin/env python3
"""ssh_bien_app.py — AC-747 (tech-debt R-6): tiến trình SSH phía Mac do cầu sinh không mang biến của app.

Biến của app: PYTHONPYCACHEPREFIX, JIG_SO (main.swift đặt), DEVOPS_TOOL_HOME và JIG_SKILLS khi cầu tự đặt (jig_cfg, người dùng không đặt).
Kiểm qua hành vi thật, không đọc mã: tmux thật với socket riêng trong TMUX_TMPDIR tạm, ssh giả (config.SSH_BIN) ghi env của chính nó ra tệp,
ttyd giả (terminal.TTYD) ghi env rồi chạy lệnh tmux của nó trong một PTY như ttyd thật khi trang nối vào.

    python3 man/ssh/tests/ssh_bien_app.py

Mỗi ca chạy trong một tiến trình con riêng (jig_cfg đọc DEVOPS_TOOL_HOME lúc import): HOME, TMUX_TMPDIR, thư mục điều khiển đều tạm.
  pty   : server chưa có → start_session; env toàn cục server, pane ssh, tab thứ hai (ssh_tabs moi), PTY khung xem (pty.spawn), ssh ngầm
          (remote_run.ssh_remote, finder.ssh_search, files.ssh_fetch_serve, files.ssh_upload).
  ttyd  : CAU_TERM=ttyd → start_ttyd; env của ttyd, env toàn cục server, pane.
  nguoi : người dùng tự đặt DEVOPS_TOOL_HOME, JIG_SKILLS → giữ ở server, pane, ssh ngầm; vẫn bỏ PYTHONPYCACHEPREFIX, JIG_SO.
  cu    : server dựng từ bản cũ (env bẩn của Jig 2.4.4) → start_session rồi start_ttyd gỡ biến của Jig khỏi env toàn cục, pane mới sạch.
  giu   : server cũ có giá trị lạ (PYTHONPYCACHEPREFIX=/khac/x, DEVOPS_TOOL_HOME khác của cầu) → giữ nguyên.
Tầng: check (≈ vài giây, cần tmux trên máy).
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

G = Path(__file__).resolve().parents[3]
AC = "AC-747"
APP4 = ("PYTHONPYCACHEPREFIX", "JIG_SO", "DEVOPS_TOOL_HOME", "JIG_SKILLS")


def line(name: str, ok: bool, more=None) -> bool:
    print(("ok   " if ok else "HONG ") + f"{AC} {name}" + ("" if ok or more is None else "  " + json.dumps(more, ensure_ascii=False, default=str)[:600]))
    return ok


# ---------------------------------------------------------------- tiến trình con: một ca

def child(case: str) -> int:
    sys.path.insert(0, str(G))
    W = Path(os.environ["J747_W"])
    out = W / "out"
    out.mkdir()
    from cau import config  # noqa: E402
    from man.ssh.cau import files, finder, mac_tmux, machines, pty, remote_run, sessions, terminal  # noqa: E402

    tmux_bin = shutil.which("tmux") or config.TMUX
    config.TMUX = tmux_bin
    config.SSH_SOCK = "b747"
    fake_ssh = W / "ssh"
    fake_ssh.write_text("#!/bin/sh\n[ \"$1\" = -O ] && exit 0\n"
                        "case \"$*\" in *ControlMaster=auto*) k=pane;; *) k=nen;; esac\n"
                        f"env > {out}/$k.$$.tmp && mv {out}/$k.$$.tmp {out}/$k.$$.env\n"
                        "[ $k = pane ] && exec sleep 300\n"
                        f"printf '\\n%s\\n' '{config.SSH_HOOK}'\nexit 0\n")
    fake_ssh.chmod(0o755)
    config.SSH_BIN = str(fake_ssh)
    fake_ttyd = W / "ttyd"
    fake_ttyd.write_text(f"#!{sys.executable}\n" + r'''
import os, pty, socket, sys
a = sys.argv[1:]
open(os.environ.get("J747_W", "") + "/out/ttyd.env", "w").write("".join(f"{k}={v}\n" for k, v in os.environ.items()))
port = int(a[a.index("-p") + 1])
cmd = a[a.index(TMUX):]
s = socket.socket(); s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1); s.bind(("127.0.0.1", port)); s.listen(8)
pid, fd = pty.fork()
if pid == 0:
    os.environ["TERM"] = "xterm-256color"  # ttyd đặt cho tiến trình con
    os.execvp(cmd[0], cmd)
os.set_blocking(fd, False)
import select
while True:
    r, _, _ = select.select([s, fd], [], [], 1)
    if s in r:
        s.accept()[0].close()
    if fd in r:
        try:
            if not os.read(fd, 65536):
                break
        except BlockingIOError:
            pass
        except OSError:
            break
'''.replace("TMUX", repr(tmux_bin)))
    fake_ttyd.chmod(0o755)
    terminal.TTYD = str(fake_ttyd)

    broken = []
    me = {k: os.environ.get(k) for k in APP4}  # giá trị cầu đang có (jig_cfg đã đặt DEVOPS_TOOL_HOME/JIG_SKILLS lúc import)

    def check(name, ok, more=None):
        if not line(f"[{case}] {name}", ok, more):
            broken.append(name)

    def tm(*a, env=None):
        return subprocess.run([tmux_bin, "-L", config.SSH_SOCK, *a], capture_output=True, text=True, timeout=10, env=env)

    def genv() -> dict:
        r = tm("show-environment", "-g")
        return {k: v for k, eq, v in (x.partition("=") for x in r.stdout.splitlines()) if eq}

    def read_env(f: Path) -> dict:
        return {k: v for k, eq, v in (x.partition("=") for x in f.read_text(errors="replace").splitlines()) if eq}

    def wait(test, seconds=8.0):
        end = time.time() + seconds
        while time.time() < end:
            v = test()
            if v:
                return v
            time.sleep(0.05)
        return None

    def new_pane_env(seen: set) -> dict | None:
        f = wait(lambda: sorted(set(out.glob("pane.*.env")) - seen))
        if not f:
            return None
        seen.update(f)
        return read_env(f[-1])

    def nen(call) -> dict | None:
        for f in out.glob("nen.*.env"):
            f.unlink()
        call()
        f = sorted(out.glob("nen.*.env"))
        return read_env(f[-1]) if f else None

    def app_in(env: dict | None, names=APP4) -> list:
        return sorted(k for k in names if env is not None and k in env)

    must_have = ("PATH", "LANG", "SSH_AUTH_SOCK")

    def kept(env: dict | None) -> list:
        return [k for k in must_have if not env or env.get(k) != os.environ.get(k)]

    def dirty_server(env: dict) -> None:
        tm("-f", "/dev/null", "new-session", "-d", "-s", "cu", "-x", "80", "-y", "20", "sleep 600", env=env)

    host, host2 = "h747", "h747b"
    seen: set = set()
    try:
        if case in ("pty", "nguoi"):
            check("cầu có đủ biến của app trước khi mở tab (ca dựng đúng)", all(me[k] for k in (APP4 if case == "pty" else APP4[:3])), me)
            check("tmux socket riêng chưa có server", tm("has-session").returncode != 0)
            p = pty.start_session(host, "ma", int(time.time()) + 3600, 3600)
            check("start_session dựng server và phiên", isinstance(p, pty.Session), tm("list-sessions").stderr)
            g = genv()
            sessions.ssh_sessions[host] = {"p": p, "cong": 0, "ma": "ma", "phien": machines.session_name(host), "het": time.time() + 3600, "han": 3600, "thay": True, "luc": time.time()}
            pe = new_pane_env(seen)
            if case == "pty":
                check("F1 env toàn cục server không có PYTHONPYCACHEPREFIX, JIG_SO, DEVOPS_TOOL_HOME, JIG_SKILLS", g and not app_in(g), app_in(g))
                check("F4 env toàn cục server còn PATH, LANG, SSH_AUTH_SOCK; TERM=xterm-256color", g and not kept(g) and g.get("TERM") == "xterm-256color", {k: g.get(k) for k in (*must_have, "TERM")})
                check("F3 pane ssh không mang biến của app", pe is not None and not app_in(pe), app_in(pe) if pe else "không thấy pane ssh")
                check("F4 pane ssh còn PATH, LANG, SSH_AUTH_SOCK", pe is not None and not kept(pe), kept(pe))
                r = mac_tmux.ssh_tabs(host, "moi")
                pe2 = new_pane_env(seen)
                check("F3 tab thứ hai (new-window) không mang biến của app", r.get("ok") and pe2 is not None and not app_in(pe2), [r, app_in(pe2) if pe2 else None])
                os.environ["TMUX"] = "/khac/tmux,1,0"
                try:
                    pid, fd = pty.spawn(["/usr/bin/env"], 80, 24)
                finally:
                    del os.environ["TMUX"]
                buf = b""
                while True:
                    try:
                        k = os.read(fd, 65536)
                    except OSError:
                        break
                    if not k:
                        break
                    buf += k
                os.waitpid(pid, 0)
                os.close(fd)
                ve = {k: v for k, eq, v in (x.partition("=") for x in buf.decode(errors="replace").splitlines()) if eq}
                check("PTY khung xem (pty.spawn): không biến của app, bỏ TMUX, TERM=xterm-256color, còn PATH",
                      ve and not app_in(ve) and "TMUX" not in ve and ve.get("TERM") == "xterm-256color" and not kept(ve), {"app": app_in(ve), "TERM": ve.get("TERM"), "TMUX": ve.get("TMUX")})
                for ten, call in (("remote_run.ssh_remote", lambda: remote_run.ssh_remote(host, "true")),
                                  ("finder.ssh_search", lambda: finder.ssh_search(host, "/tmp", "ten")),
                                  ("files.ssh_fetch_serve (tải về)", lambda: fetch(files, host)),
                                  ("files.ssh_upload (tải lên)", lambda: upload(files, host))):
                    e = nen(call)
                    check(f"ssh ngầm {ten}: không biến của app, còn PATH, LANG, SSH_AUTH_SOCK", e is not None and not app_in(e) and not kept(e), app_in(e) if e else "ssh không chạy")
            else:
                user = ("DEVOPS_TOOL_HOME", "JIG_SKILLS")
                check("F5 server giữ DEVOPS_TOOL_HOME, JIG_SKILLS người dùng tự đặt; bỏ PYTHONPYCACHEPREFIX, JIG_SO",
                      g and all(g.get(k) == me[k] for k in user) and not app_in(g, APP4[:2]), {k: g.get(k) for k in APP4})
                check("F5 pane ssh giữ DEVOPS_TOOL_HOME, JIG_SKILLS người dùng; bỏ PYTHONPYCACHEPREFIX, JIG_SO",
                      pe is not None and all(pe.get(k) == me[k] for k in user) and not app_in(pe, APP4[:2]), {k: (pe or {}).get(k) for k in APP4})
                e = nen(lambda: remote_run.ssh_remote(host, "true"))
                check("F5 ssh ngầm giữ DEVOPS_TOOL_HOME người dùng; bỏ PYTHONPYCACHEPREFIX, JIG_SO",
                      e is not None and e.get("DEVOPS_TOOL_HOME") == me["DEVOPS_TOOL_HOME"] and not app_in(e, APP4[:2]), {k: (e or {}).get(k) for k in APP4})
        elif case == "ttyd":
            check("CAU_TERM=ttyd có hiệu lực", config.TERM_MODE == "ttyd")
            port = free_port()
            p = terminal.start_ttyd(port, "ma", host, int(time.time()) + 3600, 3600)
            check("start_ttyd chạy (ttyd giả nghe cổng)", p is not None)
            te = wait(lambda: (out / "ttyd.env").exists() and read_env(out / "ttyd.env"))
            check("F2 ttyd không mang biến của app, còn PATH, LANG, SSH_AUTH_SOCK", te and not app_in(te) and not kept(te), app_in(te) if te else "không có ttyd.env")
            pe = new_pane_env(seen)
            g = genv()
            check("F2 env toàn cục server (ttyd dựng) không có biến của app", g and not app_in(g), app_in(g))
            check("F2 pane ssh không mang biến của app", pe is not None and not app_in(pe), app_in(pe) if pe else "không thấy pane ssh")
            if p:
                p.kill()
        elif case == "cu":
            old_pyc = str(Path(me["PYTHONPYCACHEPREFIX"]).parent / "2.4.4")
            dirty = {**os.environ, "PYTHONPYCACHEPREFIX": old_pyc, "JIG_SO": "2.4.4", "J747_NGUOI": "giu"}
            dirty_server(dirty)
            g0 = genv()
            check("server cũ dựng với env bẩn (ca dựng đúng)", g0.get("PYTHONPYCACHEPREFIX") == old_pyc and g0.get("JIG_SO") == "2.4.4" and g0.get("DEVOPS_TOOL_HOME") == me["DEVOPS_TOOL_HOME"], {k: g0.get(k) for k in APP4})
            p = pty.start_session(host, "ma", int(time.time()) + 3600, 3600)
            g = genv()
            pe = new_pane_env(seen)
            check("F7 start_session trên server cũ: gỡ PYTHONPYCACHEPREFIX (bản cũ), JIG_SO, DEVOPS_TOOL_HOME, JIG_SKILLS của Jig", isinstance(p, pty.Session) and g and not app_in(g), app_in(g))
            check("F7 biến khác của server cũ giữ nguyên (J747_NGUOI, PATH)", g.get("J747_NGUOI") == "giu" and g.get("PATH") == os.environ["PATH"], {"J747_NGUOI": g.get("J747_NGUOI")})
            check("F7 pane mới trên server cũ không có biến của app", pe is not None and not app_in(pe), app_in(pe) if pe else "không thấy pane ssh")
            tm("set-environment", "-g", "PYTHONPYCACHEPREFIX", old_pyc, ";", "set-environment", "-g", "JIG_SO", "2.4.4")
            port = free_port()
            q = terminal.start_ttyd(port, "ma", host2, int(time.time()) + 3600, 3600)
            pe2 = new_pane_env(seen)
            g2 = genv()
            check("F7 start_ttyd trên server cũ: gỡ biến của Jig, pane mới sạch", q is not None and not app_in(g2) and pe2 is not None and not app_in(pe2), [app_in(g2), app_in(pe2) if pe2 else None])
            if q:
                q.kill()
        elif case == "giu":
            dirty = {**os.environ, "PYTHONPYCACHEPREFIX": "/khac/x", "DEVOPS_TOOL_HOME": "/khac/y"}
            dirty.pop("JIG_SO")
            dirty.pop("JIG_SKILLS", None)
            dirty_server(dirty)
            p = pty.start_session(host, "ma", int(time.time()) + 3600, 3600)
            g = genv()
            check("server cũ có PYTHONPYCACHEPREFIX=/khac/x, DEVOPS_TOOL_HOME=/khac/y (không phải của Jig): giữ nguyên",
                  isinstance(p, pty.Session) and g.get("PYTHONPYCACHEPREFIX") == "/khac/x" and g.get("DEVOPS_TOOL_HOME") == "/khac/y", {k: g.get(k) for k in APP4})
    finally:
        tm("kill-server")
    return 1 if broken else 0


def free_port() -> int:
    import socket
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class FakeHandler:
    """Đồ giả của bộ xử lý HTTP cho files.ssh_fetch_serve / ssh_upload."""

    def __init__(self, headers=None, body=b""):
        import io
        self.headers, self.rfile, self.wfile, self.sent = headers or {}, io.BytesIO(body), io.BytesIO(), None

    def _json(self, obj, code=200):
        self.sent = (code, obj)

    def send_response(self, code):
        self.sent = (code, None)

    def send_header(self, *a):
        pass

    def end_headers(self):
        pass


def fetch(files, host):
    files.ssh_fetch["c747"] = {"host": host, "duong": "/tmp/a.txt", "ten": "a.txt", "thu_muc": False, "co": 0, "het": time.time() + 60}
    files.ssh_fetch_serve(FakeHandler(), "c747")


def upload(files, host):
    files.ssh_upload(FakeHandler({"Content-Length": "3", "X-Fa-Host": host, "X-Fa-Duong": "/tmp/a747.txt", "X-Fa-De": "1"}, b"abc"))


# ---------------------------------------------------------------- tiến trình cha

def main() -> int:
    if not shutil.which("tmux"):
        print(f"HONG {AC} không có tmux trên máy này")
        return 1
    T = Path(tempfile.mkdtemp(prefix="j747-")).resolve()
    sai = 0
    try:
        base = {k: v for k, v in os.environ.items() if k not in (*APP4, "TMUX", "TMUX_PANE", "JIG_DU_AN", "CAU_TERM")}
        for case in ("pty", "ttyd", "nguoi", "cu", "giu"):
            W = T / case
            (W / "home").mkdir(parents=True)
            env = {**base, "HOME": str(W / "home"), "J747_W": str(W), "TMUX_TMPDIR": str(W), "LANG": "en_US.UTF-8", "SSH_AUTH_SOCK": str(W / "agent.sock"),
                   "PYTHONPYCACHEPREFIX": str(W / "c/Jig/pyc/2.4.5"), "JIG_SO": "2.4.5", "CAU_TERM": "ttyd" if case == "ttyd" else "pty",
                   "CAU_SSH_DK": str(W / "dk"), "CAU_MA_TEP": str(W / "ma.json"), "CAU_KHOA_APP_TEP": str(W / "khoa-app"), "CAU_NHAT_KY": str(W / "nk.log"),
                   "CAU_THAO_TAC": str(W / "tt.jsonl"), "CAU_TO_CHUC_TEP": str(W / "to-chuc.json")}
            if case == "nguoi":
                (W / "y").mkdir()
                env.update(DEVOPS_TOOL_HOME=str(W / "y"), JIG_SKILLS=str(W / "s"))
            try:
                r = subprocess.run([sys.executable, __file__, "con", case], env=env, capture_output=True, text=True, timeout=120, cwd=str(G))
                sys.stdout.write(r.stdout)
                if r.returncode:
                    sai += 1
                    if "HONG" not in r.stdout:
                        line(f"[{case}] tiến trình con lỗi", False, r.stderr[-1500:])
            except subprocess.TimeoutExpired:
                sai += 1
                line(f"[{case}] quá 120 s", False)
            finally:
                subprocess.run(["tmux", "-L", "b747", "kill-server"], env={**base, "TMUX_TMPDIR": str(W)}, capture_output=True)
    finally:
        shutil.rmtree(T, True)
    print(("HONG " if sai else "ok   ") + f"{AC} tổng: {sai} ca hỏng")
    return 1 if sai else 0


if __name__ == "__main__":
    sys.exit(child(sys.argv[2]) if sys.argv[1:2] == ["con"] else main())
