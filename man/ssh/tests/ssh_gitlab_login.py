#!/usr/bin/env python3
"""FR-301 (PRD ssh-gitlab-login 2026-12-15): tự login GitLab khi mở tab SSH. Mỗi AC một nhóm ca; đối số là mã AC cần chạy (không có thì chạy hết).

AC-641 (D-G4): công tắc theo Host «Sign in to GitLab when a terminal opens», mặc định BẬT với mọi env.
- Lưu ở $CAU_SSH_DK/gitlab-login.json (config.SSH_CONTROL_DIR), chỉ chứa {host: false} cho Host đã tắt; bật lại thì xoá khoá.
- Không đọc, không ghi nhãn env (add_host.host_env, env_tags không được gọi), không Setup.
- jig-fork có CAU_SSH_DK riêng nên tệp riêng: tắt ở Jig không tắt ở fork.
- Route POST /ssh/gitlab-login {host, bat}; Host đã tắt đọc ở GET /ssh/them-host (gitlab_tat).
Không cần Host hay tmux thật, không chạy gitlab-login.

AC-642 (D-G1..G3, D-G8, C-G1..C-G3): tab mới tự login hoặc mượn token còn ≥ 10 phút của phiên anh em cùng prefix.
- Chạy lệnh Host thật (script_host_tmux) bằng /bin/sh, với tmux thật (server riêng trong TMUX_TMPDIR tạm, qua lớp ghi argv) và gitlab-login giả
  (CAU_GITLAB_LOGIN_LENH, bám nguon/gitlab-login-mo-ta.md: stdout chỉ export, thông báo/link/mã ở stderr, đếm lần gọi, `status` thoát 1 khi chưa có token).
- Không bao giờ gọi gitlab-login thật: CAU_GITLAB_LOGIN_LENH đặt trước khi nạp host_tmux, và lệnh Host bỏ đăng nhập khi có CLAUDECODE.

    python3 man/ssh/tests/ssh_gitlab_login.py AC-641
    python3 man/ssh/tests/ssh_gitlab_login.py AC-642
"""
import json
import os
import re
import shlex
import shutil
import signal
import stat
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
TMP = Path(os.path.realpath(tempfile.mkdtemp(prefix="jgl")))
os.environ["CAU_SSH_DK"] = str(TMP / "dk")
os.environ["CAU_SSH_CONFIG"] = str(TMP / "ssh" / "config")
os.environ["CAU_NHAT_KY"] = str(TMP / "nk.log")
os.environ["CAU_THAO_TAC"] = str(TMP / "tt.jsonl")
GL = TMP / "bin" / "gitlab-login-gia"  # AC-642: C-G1, đặt trước khi nạp host_tmux (hằng đọc lúc nạp)
os.environ["CAU_GITLAB_LOGIN_LENH"] = str(GL)
(TMP / "ssh").mkdir()
# Host mang nhãn env theo cả hai đường: dòng `# jig env=` và đoán theo tên
(TMP / "ssh" / "config").write_text("# jig env=PROD\nHost prod-app-01\n  HostName 10.0.0.1\n# jig env=DEV\nHost dev-app-01\n  HostName 10.0.0.2\n"
                                    "Host uat-app-01\n  HostName 10.0.0.3\nHost plain\n  HostName 10.0.0.4\n")
from cau import config  # noqa: E402
from man.ssh.cau import ROUTES, add_host, host_tmux, terminal, workspace  # noqa: E402

WANT = set(sys.argv[1:])
HOSTS = ["prod-app-01", "dev-app-01", "uat-app-01", "plain"]
broken_set = []


def check(code: str, name: str, correct: bool, detail=None) -> None:
    print(("ok   " if correct else "HONG ") + f"{code} {name}" + ("" if correct or detail is None else f"  {detail!r}"))
    if not correct:
        broken_set.append(code)


class FakeHandler:
    def __init__(self):
        self.reply = None

    def _json(self, d):
        self.reply = d


def route(method: str, path: str, body) -> dict:
    h = FakeHandler()
    ROUTES[(method, path)](h, body)
    return h.reply


def file_data():
    f = workspace.GITLAB_LOGIN_FILE
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else None


def ac641() -> None:
    C = "AC-641"
    check(C, "tệp nằm đúng $CAU_SSH_DK/gitlab-login.json (config.SSH_CONTROL_DIR)",
          workspace.GITLAB_LOGIN_FILE == config.SSH_CONTROL_DIR / "gitlab-login.json" == TMP / "dk" / "gitlab-login.json", str(workspace.GITLAB_LOGIN_FILE))

    # Không đọc nhãn env: mọi đường của công tắc chạy khi host_env, env_tags nổ
    real = add_host.host_env, add_host.env_tags
    envs = {h: add_host.host_env(h) for h in HOSTS}

    def boom(*a, **k):
        raise AssertionError("công tắc GitLab không được đọc nhãn env")
    add_host.host_env = add_host.env_tags = boom
    try:
        check(C, "mặc định BẬT cho mọi Host, kể cả Host mang nhãn PROD, DEV; đọc không tạo tệp",
              all(workspace.gitlab_login_on(h) for h in HOSTS) and workspace.gitlab_login_off() == [] and file_data() is None, envs)
        r = route("POST", "/ssh/gitlab-login", {"host": "prod-app-01", "bat": False})
        check(C, "tắt Host PROD: tệp chỉ {prod-app-01: false}, chỉ Host đó tắt, phản hồi kèm danh sách tắt",
              r == {"ok": True, "tat": ["prod-app-01"]} and file_data() == {"prod-app-01": False}
              and not workspace.gitlab_login_on("prod-app-01") and all(workspace.gitlab_login_on(h) for h in HOSTS[1:]), [r, file_data()])
        mode = stat.S_IMODE(workspace.GITLAB_LOGIN_FILE.stat().st_mode)
        check(C, "tệp quyền 600, không có tệp tạm sót lại", mode == 0o600 and not workspace.GITLAB_LOGIN_FILE.with_suffix(".tmp").exists(), oct(mode))
        route("POST", "/ssh/gitlab-login", {"host": "dev-app-01", "bat": False})
        route("POST", "/ssh/gitlab-login", {"host": "dev-app-01", "bat": False})
        check(C, "tắt hai lần vẫn một khoá; tệp không bao giờ có true", file_data() == {"prod-app-01": False, "dev-app-01": False}, file_data())
        r = route("POST", "/ssh/gitlab-login", {"host": "prod-app-01", "bat": True})
        check(C, "bật lại thì xoá khoá (không ghi true)", r == {"ok": True, "tat": ["dev-app-01"]} and file_data() == {"dev-app-01": False}
              and workspace.gitlab_login_on("prod-app-01"), [r, file_data()])
        route("POST", "/ssh/gitlab-login", {"host": "dev-app-01", "bat": True})
        check(C, "bật lại Host cuối: tệp rỗng {}", file_data() == {}, file_data())
        before = file_data()
        bad = [route("POST", "/ssh/gitlab-login", b) for b in ({"host": "khong-co", "bat": False}, {"host": "", "bat": False},
                                                                {"host": "plain", "bat": "false"}, {"host": "plain", "bat": 0}, {"host": "plain"})]
        check(C, "Host ngoài ~/.ssh/config, thiếu host, bat không phải bool: từ chối, tệp không đổi", all(x.get("loi") and not x.get("ok") for x in bad) and file_data() == before, bad)
    finally:
        add_host.host_env, add_host.env_tags = real
    info = route("GET", "/ssh/them-host", {})  # trang Add host vẫn đọc env như cũ; phần gitlab_tat thì không
    check(C, "GET /ssh/them-host đọc được danh sách tắt (gitlab_tat) cho trang", info.get("gitlab_tat") == [], info.get("gitlab_tat"))
    route("POST", "/ssh/gitlab-login", {"host": "uat-app-01", "bat": False})
    info = route("GET", "/ssh/them-host", {})
    check(C, "GET /ssh/them-host sau khi tắt: gitlab_tat == [uat-app-01], các khoá cũ (env_host) giữ nguyên",
          info.get("gitlab_tat") == ["uat-app-01"] and "env_host" in info and "bastion" in info, info.get("gitlab_tat"))
    log = (TMP / "nk.log").read_text(encoding="utf-8") if (TMP / "nk.log").exists() else ""
    check(C, "nhật ký cầu ghi SSH-GITLAB-CONG-TAC <host> bat|tat", "SSH-GITLAB-CONG-TAC uat-app-01 tat" in log and "SSH-GITLAB-CONG-TAC prod-app-01 bat" in log, log[-300:])

    # Tệp hỏng hay sửa tay sai khuôn: không sập, coi là BẬT; chỉ false (đúng kiểu) mới là tắt
    for text in ("{not json", "[1,2]", '{"plain": true, "uat-app-01": 0, "dev-app-01": "false", "../x": false, "prod-app-01": false}'):
        workspace.GITLAB_LOGIN_FILE.write_text(text, encoding="utf-8")
        on = {h: workspace.gitlab_login_on(h) for h in HOSTS}
        want = {h: h != "prod-app-01" or not text.startswith('{"plain"') for h in HOSTS}
        check(C, f"tệp sửa tay {text[:24]!r}: chỉ khoá false đúng tên Host mới tắt, còn lại BẬT", on == want, on)
    r = route("POST", "/ssh/gitlab-login", {"host": "plain", "bat": False})
    check(C, "ghi sau khi tệp bị sửa tay: dọn khoá rác, chỉ còn {host: false}", file_data() == {"prod-app-01": False, "plain": False}, file_data())

    # jig-fork: CAU_SSH_DK riêng (build-app.sh) nên tệp riêng. Tắt ở Jig, fork vẫn BẬT; fork tắt Host khác, Jig không thấy
    fork = TMP / "fork-dk"
    code = ("import sys, json; from man.ssh.cau import workspace as w; print(json.dumps([str(w.GITLAB_LOGIN_FILE), w.gitlab_login_on('plain'), "
            "w.gitlab_login_on('prod-app-01'), w.ssh_gitlab_login_set('dev-app-01', False)]))")
    env = {**os.environ, "CAU_SSH_DK": str(fork), "CAU_NHAT_KY": str(TMP / "fork.log"), "PYTHONPATH": str(ROOT)}
    p = subprocess.run([sys.executable, "-c", code], env=env, capture_output=True, text=True, cwd=ROOT, timeout=60)
    try:
        out = json.loads(p.stdout.strip().splitlines()[-1])
    except (ValueError, IndexError):
        out = [p.stdout, p.stderr[-400:]]
    check(C, "jig-fork (CAU_SSH_DK khác): tệp riêng, Host Jig đã tắt vẫn BẬT ở fork; fork tắt dev-app-01 không chạm tệp Jig",
          out[:3] == [str(fork / "gitlab-login.json"), True, True] and json.loads((fork / "gitlab-login.json").read_text()) == {"dev-app-01": False}
          and workspace.gitlab_login_on("dev-app-01") and file_data() == {"prod-app-01": False, "plain": False}, out)

    # Không Setup, không nhãn env trong mã của công tắc
    src = (ROOT / "man/ssh/cau/workspace.py").read_text(encoding="utf-8")
    part = src[src.index("def gitlab_login_off"):src.index("def ssh_gitlab_login_set")]
    part += src[src.index("def ssh_gitlab_login_set"):]
    check(C, "mã công tắc không gọi env/Setup/Keychain (host_env, env_tags, setup, keychain)",
          not any(w in part for w in ("host_env", "env_tags", "setup", "keychain", "du_an")))


# gitlab-login giả, bám nguon/gitlab-login-mo-ta.md. Chế độ đọc từ tệp gl-mode: ok (mặc định), fail (Deny, thoát 1), slow (chờ 30 giây, để thử Ctrl+C).
# Token giả mang số lần gọi (glt-FAKE-<n>-zz) để biết tab nào có token nào. gl-argv ghi argv mỗi lần gọi.
FAKE_GL = r"""#!/bin/sh
PATH=/usr/bin:/bin
D=__D__
printf '%s\n' "$*" >> "$D/gl-argv"
case "$1" in
login)
  [ -t 1 ] && { echo "chạy trong eval để biến vào terminal này" >&2; exit 2; }
  [ -n "$CLAUDECODE" ] && { echo "Claude không tự đăng nhập GitLab được" >&2; exit 2; }
  n=$(( $(cat "$D/gl-n" 2>/dev/null || echo 0) + 1 )); echo "$n" > "$D/gl-n"
  echo "Mở link trên máy của bạn: https://gitlab.devops.systematicfunctions.com/oauth/device" >&2
  echo "Mã: WXYZ-1234 — chỉ nhập mã do CHÍNH terminal này vừa in ra" >&2
  case "$(cat "$D/gl-mode" 2>/dev/null)" in
  fail) echo "✗ đã bấm Deny" >&2; exit 1;;
  slow) sleep 30; exit 1;;
  esac
  ex=$(( $(date +%s) + 7200 ))
  printf 'export GITLAB_LOGIN_TOKEN=glt-FAKE-%s-zz GITLAB_LOGIN_EXPIRES=%s GITLAB_LOGIN_SLOT=0\n' "$n" "$ex"
  printf "export GIT_CONFIG_KEY_0=credential.https://gitlab.devops.systematicfunctions.com.helper GIT_CONFIG_VALUE_0=''\n"
  printf "export GIT_CONFIG_KEY_1=credential.https://gitlab.devops.systematicfunctions.com.helper GIT_CONFIG_VALUE_1='!f(){ test \"\$1\" = get || exit 0; echo username=oauth2; echo \"password=\$GITLAB_LOGIN_TOKEN\"; }; f'\n"
  echo "export GIT_CONFIG_COUNT=2"
  echo "✓ đã đăng nhập" >&2;;
status)
  [ -n "$GITLAB_LOGIN_TOKEN" ] || { echo "chưa đăng nhập" >&2; exit 1; }
  [ "$GITLAB_LOGIN_EXPIRES" -gt "$(date +%s)" ] || { echo "hết hạn" >&2; exit 1; }
  t=${GITLAB_LOGIN_TOKEN#glt-FAKE-}; echo "còn hạn, lần login số ${t%-zz}, git ${GIT_CONFIG_COUNT:-0} ô";;
logout) echo "unset GITLAB_LOGIN_TOKEN GITLAB_LOGIN_EXPIRES GITLAB_LOGIN_SLOT";;
esac
"""


def esc_mark(prefix: str, s: str) -> str:
    return "\x1b]2;" + prefix + s + "\x07"


def gl_calls() -> list:
    f = TMP / "gl-argv"
    return f.read_text(encoding="utf-8").splitlines() if f.exists() else []


def wait(fn, seconds: float = 8.0) -> bool:
    end = time.time() + seconds
    while time.time() < end:
        if fn():
            return True
        time.sleep(0.1)
    return bool(fn())


def ac642() -> None:
    C = "AC-642"
    H = "plain"  # Host có trong ~/.ssh/config thử: công tắc (AC-641) chỉ nhận Host thật
    (TMP / "bin").mkdir(exist_ok=True)
    GL.write_text(FAKE_GL.replace("__D__", shlex.quote(str(TMP))), encoding="utf-8")
    GL.chmod(0o755)
    (TMP / "gl-mode").write_text("ok", encoding="utf-8")
    p = host_tmux.host_tmux_prefix(H)
    if not workspace.gitlab_login_on(H):  # AC-641 để Host này tắt
        workspace.ssh_gitlab_login_set(H, True)

    # 1. Lệnh tĩnh: công tắc, tab Claude, không -g, không argv mang biến, không gạch chéo ngược (fish)
    on, off = host_tmux.script_host_tmux(H, "/srv"), host_tmux.script_host_tmux(H, "/srv", gitlab=False)
    check(C, "C-G1: CAU_GITLAB_LOGIN_LENH (đường tuyệt đối) thay tên lệnh; sai khuôn thì vẫn là gitlab-login",
          host_tmux.GITLAB_LOGIN_COMMAND == str(GL) and f"command -v {shlex.quote(str(GL))}" in on
          and subprocess.run([sys.executable, "-c", "from man.ssh.cau import host_tmux as h; print(h.GITLAB_LOGIN_COMMAND)"], cwd=ROOT, capture_output=True, text=True,
                             env={**os.environ, "CAU_GITLAB_LOGIN_LENH": "gia; rm -rf /", "PYTHONPATH": str(ROOT)}).stdout.strip() == "gitlab-login")
    check(C, "công tắc BẬT (mặc định): lệnh Host có pha GitLab; gitlab=False: không có chữ gitlab, mốc gl, update-environment, respawn nào",
          "jig:gl-" in on and "update-environment" in on and not any(w in off for w in ("gitlab", "GITLAB", "jig:gl-", "update-environment", "respawn")))
    workspace.ssh_gitlab_login_set(H, False)
    tat = host_tmux.script_host_tmux(H, "/srv")
    tat_cmd = terminal.host_command_text(H, "/srv")
    workspace.ssh_gitlab_login_set(H, True)
    check(C, "công tắc tắt (workspace.gitlab_login_on): lệnh Host (cả lệnh terminal) đúng bằng lệnh gitlab=False, không gọi gì",
          tat == off and "gitlab" not in tat_cmd and terminal.host_command_text(H, "/srv") != tat_cmd)
    claude = host_tmux.script_host_tmux(H, "/srv", True)
    check(C, "tab Claude chưa đi pha GitLab (để AC-644): lệnh như khi tắt công tắc", claude == host_tmux.script_host_tmux(H, "/srv", True, gitlab=False))
    check(C, "không -g cho biến: không set-environment, không -g update-environment, không new-session -e; không gạch chéo ngược",
          "set-environment" not in on and not re.search(r"set(-option)?\s+-g\w*\s+update-environment", on) and "new-session -e" not in on
          and " -e " not in on.split("new-session", 1)[1][:40] and "\\" not in on)
    check(C, "mượn đúng ngưỡng 10 phút, chỉ phiên cùng prefix của Mac này + Host này", host_tmux.GITLAB_BORROW_SECONDS == 600
          and f"w=$((d + 600))" in on and f"awk -v p={shlex.quote(p)} 'index($0, p) == 1'" in on)

    # 2. Không tmux trên Host: chạy thẳng bằng sh. Login shell giả in thư mục, tham số, và CÓ hay KHÔNG biến (không in giá trị)
    plain = TMP / "plain"
    plain.mkdir()
    for x in ("sh", "awk", "sort", "head", "cut", "sleep", "date"):
        if shutil.which(x):
            (plain / x).symlink_to(shutil.which(x))
    login_sh = plain / "dang-nhap"
    login_sh.write_text("#!/bin/sh\necho \"$PWD $* TOK=${GITLAB_LOGIN_TOKEN:+co} EXP=${GITLAB_LOGIN_EXPIRES:+co} GIT=${GIT_CONFIG_COUNT:-}\"\n")
    login_sh.chmod(0o755)
    base_env = {"PATH": str(plain), "SHELL": str(login_sh), "HOME": str(TMP)}
    sm = esc_mark(host_tmux.HOST_MARK, "shell")

    def direct(mode: str, script: str = on, env=None, shell_bin: str = "/bin/sh"):
        (TMP / "gl-mode").write_text(mode, encoding="utf-8")
        return subprocess.run([shell_bin, "-c", script, "jig", "5"], env=env or base_env, capture_output=True, text=True, timeout=20, cwd=str(TMP))
    n0 = len(gl_calls())
    r = direct("ok")
    check(C, "Host không tmux: mốc gl-bat-dau, login (stdout là ống, link + mã ở stderr), gl-xong, mốc shell; shell mang token và GIT_CONFIG_*",
          r.stdout == esc_mark("jig:gl-", "bat-dau") + esc_mark("jig:gl-", "xong") + sm + "/srv -l TOK=co EXP=co GIT=2\n"
          and "WXYZ-1234" in r.stderr and "gitlab.devops.systematicfunctions.com/oauth/device" in r.stderr and gl_calls()[n0:] == ["login"], [r.stdout, r.stderr[-200:]])
    hint = host_tmux.GITLAB_LOGIN_HINT
    r = direct("fail")
    check(C, "login hỏng (Deny, thoát 1): mốc gl-loi, một dòng nhắc lệnh login tay, vẫn vào shell, không token",
          r.stdout == esc_mark("jig:gl-", "bat-dau") + esc_mark("jig:gl-", "loi") + hint + "\n" + sm + "/srv -l TOK= EXP= GIT=\n" and r.returncode == 0, r.stdout)
    check(C, "dòng nhắc đúng lệnh login tay", hint.endswith('eval "$(gitlab-login login)"'))
    r = direct("ok", env={**base_env, "CLAUDECODE": "1"})
    n1 = len(gl_calls())
    r2 = direct("ok", host_tmux.script_host_tmux(H, "/srv", gitlab=False))
    check(C, "có CLAUDECODE (test chạy trong phiên Claude): không gọi login, im như tắt công tắc", r.stdout == r2.stdout == sm + "/srv -l TOK= EXP= GIT=\n"
          and gl_calls()[n0:] == ["login", "login"] and n1 == len(gl_calls()), [r.stdout, gl_calls()])
    real_cmd = host_tmux.GITLAB_LOGIN_COMMAND
    host_tmux.GITLAB_LOGIN_COMMAND = str(TMP / "khong-co" / "gitlab-login")
    none = host_tmux.script_host_tmux(H, "/srv")
    host_tmux.GITLAB_LOGIN_COMMAND = real_cmd
    t0 = time.time()
    r = direct("ok", none)
    check(C, "Host không có lệnh gitlab-login: im lặng (không mốc gl, không dòng nhắc, không chờ), như hôm nay",
          r.stdout == sm + "/srv -l TOK= EXP= GIT=\n" and r.stderr == "" and time.time() - t0 < 3, [r.stdout, r.stderr])

    # Ctrl+C trong lúc chờ Authorize: chỉ gitlab-login dừng, tab không đóng (vào shell kèm dòng nhắc). Thử /bin/sh và bash (sh của macOS)
    for shell_bin in ["/bin/sh"] + ([shutil.which("bash")] if shutil.which("bash") else []):
        (TMP / "gl-mode").write_text("slow", encoding="utf-8")
        before = len(gl_calls())
        pr = subprocess.Popen([shell_bin, "-c", on, "jig", "5"], env=base_env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, cwd=str(TMP), start_new_session=True)
        started = wait(lambda: len(gl_calls()) > before and (TMP / "gl-n").exists(), 8)
        time.sleep(0.3)
        os.killpg(pr.pid, signal.SIGINT)
        try:
            out, err = pr.communicate(timeout=10)
        except subprocess.TimeoutExpired:
            pr.kill()
            out, err = pr.communicate()
        check(C, f"Ctrl+C khi chờ ({os.path.basename(shell_bin)}): vẫn vào shell, có dòng nhắc, không token, thoát 0",
              started and out == esc_mark("jig:gl-", "bat-dau") + esc_mark("jig:gl-", "loi") + hint + "\n" + sm + "/srv -l TOK= EXP= GIT=\n" and pr.returncode == 0, [out, err[-200:], pr.returncode])

    # 3. tmux thật trên «Host»: server riêng trong TMUX_TMPDIR tạm. Lớp tmux trên PATH ghi argv rồi chạy tmux thật
    real_tmux = shutil.which("tmux")
    if not real_tmux:
        check(C, "máy chạy test có tmux (ca tmux thật)", False)
        return
    tbin = TMP / "tbin"
    tbin.mkdir()
    (tbin / "tmux").write_text(f"#!/bin/sh\nprintf '%s\\n' \"$*\" >> {shlex.quote(str(TMP / 'tmux-argv'))}\nexec {shlex.quote(real_tmux)} \"$@\"\n")
    (tbin / "tmux").chmod(0o755)
    home = TMP / "home"
    (home / "a").mkdir(parents=True)
    env = {"PATH": f"{tbin}:{TMP / 'bin'}:/usr/local/bin:/usr/bin:/bin", "HOME": str(home), "SHELL": "/bin/sh", "TMUX_TMPDIR": str(TMP), "LANG": "C.UTF-8"}
    outer = [real_tmux, "-L", "ngoai", "-f", "/dev/null"]
    inner = [real_tmux, "-L", host_tmux.HOST_TMUX_SOCK]

    def tx(argv, **kw):
        return subprocess.run(argv, env=env, capture_output=True, text=True, timeout=10, **kw)

    def sessions() -> dict:
        out = tx([*inner, "list-sessions", "-F", "#{session_name} #{session_attached}"]).stdout
        return dict(line.split(" ", 1) for line in out.splitlines() if " " in line)

    def open_tab(num: int, script: str) -> str:
        f = TMP / f"lenh-{num}"
        f.write_text(script, encoding="utf-8")
        tx([*outer, "new-window", "-t", "=o:", f"exec /bin/sh -c \"$(cat {shlex.quote(str(f))})\" jig {num}"], check=True)
        name = host_tmux.host_tmux_name(H, f"%{num}")
        wait(lambda: sessions().get(name) == "1", 15)
        return name

    def in_pane(name: str, line: str) -> str:
        tag = f"KQ{time.time_ns() % 100000}"
        tx([*inner, "send-keys", "-t", f"={name}:", "-l", f"{line}; echo {tag}=$?"])
        tx([*inner, "send-keys", "-t", f"={name}:", "Enter"])
        got = []
        wait(lambda: got.append(tx([*inner, "capture-pane", "-p", "-J", "-S", "-50", "-t", f"={name}:"]).stdout) or re.search(tag + r"=\d", got[-1]), 8)
        return got[-1] if got else ""

    def status_of(name: str):
        out = in_pane(name, f"{shlex.quote(str(GL))} status")
        m = re.search(r"KQ\d+=(\d)", out)
        k = re.search(r"lần login số (\d+), git (\d) ô", out)
        return (m.group(1) if m else None, k.group(1) if k else None, k.group(2) if k else None)

    def set_exp(name: str, seconds: int) -> None:  # chỉnh hạn trong env của phiên (chỗ tab sau đọc để mượn); token giả nên lên argv của test cũng được
        tx([*inner, "set-environment", "-t", f"={name}", "GITLAB_LOGIN_EXPIRES", str(int(time.time()) + seconds)])

    (TMP / "gl-mode").write_text("ok", encoding="utf-8")
    try:
        tx([*outer, "new-session", "-d", "-s", "o", "-x", "120", "-y", "30", "sleep 600"], check=True)
        start = len(gl_calls())
        script_a = host_tmux.script_host_tmux(H, str(home / "a"))
        t1 = open_tab(11, script_a)
        st1 = status_of(t1)
        check(C, "tab 1: gọi login đúng 1 lần, phiên mới attach, shell trong phiên có token (status thoát 0) và GIT_CONFIG_COUNT=2",
              gl_calls()[start:] == ["login", "status"] and st1[0] == "0" and st1[2] == "2", [gl_calls()[start:], st1])
        cwd = tx([*inner, "display-message", "-p", "-t", f"={t1}:", "#{pane_current_path}"]).stdout.strip()
        check(C, "shell dựng lại (respawn-pane) vẫn ở thư mục được hỏi", os.path.realpath(cwd) == os.path.realpath(home / "a"), cwd)
        n_tok = st1[1]
        t2 = open_tab(12, script_a)
        t3 = open_tab(13, script_a)
        st2, st3 = status_of(t2), status_of(t3)
        logins = [c for c in gl_calls()[start:] if c == "login"]
        check(C, "3 tab liên tiếp: gitlab-login giả chỉ được gọi login 1 lần; tab 2, tab 3 status thoát 0 với đúng token của tab 1",
              len(logins) == 1 and st2[0] == st3[0] == "0" and st2[1] == st3[1] == n_tok and st2[2] == "2", [logins, st2, st3])
        g = tx([*inner, "show-environment", "-g"]).stdout
        gopt = tx([*inner, "show-options", "-g", "update-environment"]).stdout
        sopt = tx([*inner, "show-options", "-t", f"={t2}:", "update-environment"]).stdout
        check(C, "server -L jig: môi trường chung (-g) không có GITLAB_*/GIT_CONFIG_*, update-environment chung (-g) không đổi; phiên tab có danh sách C-G3 riêng",
              "GITLAB" not in g and "GIT_CONFIG" not in g and "GITLAB" not in gopt and "GITLAB_LOGIN_TOKEN" in sopt and "GIT_CONFIG_VALUE_1" in sopt
              and "SSH_AUTH_SOCK" in sopt, [g[-200:], gopt, sopt])
        # Phiên của Mac khác (prefix khác) có token xa hạn: không bao giờ được mượn
        tx([*inner, "new-session", "-d", "-s", "jig-ffffffff-plain-9"], check=True)
        tx([*inner, "set-environment", "-t", "=jig-ffffffff-plain-9", "GITLAB_LOGIN_TOKEN", "glt-FAKE-99-zz"])
        tx([*inner, "set-environment", "-t", "=jig-ffffffff-plain-9", "GITLAB_LOGIN_EXPIRES", str(int(time.time()) + 7000)])
        # Ngưỡng: mọi phiên anh em còn 9 phút → tab 4 phải login mới (không mượn), và không mượn phiên Mac khác
        for x in (t1, t2, t3):
            set_exp(x, 540)
        t4 = open_tab(14, script_a)
        st4 = status_of(t4)
        logins = [c for c in gl_calls()[start:] if c == "login"]
        check(C, "phiên anh em còn 9 phút: không mượn, tab 4 login mới (lần 2); không lấy token của phiên Mac khác (prefix khác)",
              len(logins) == 2 and st4[0] == "0" and st4[1] not in (n_tok, "99"), [logins, st4])
        # 11 phút: tab 5 mượn (hạn xa nhất trước), không login
        for x in (t1, t2, t3, t4):
            set_exp(x, 660)
        set_exp(t4, 5000)
        t5 = open_tab(15, script_a)
        st5 = status_of(t5)
        logins = [c for c in gl_calls()[start:] if c == "login"]
        check(C, "phiên anh em còn 11 phút: tab 5 mượn (không login), lấy phiên hạn xa nhất (tab 4)", len(logins) == 2 and st5[0] == "0" and st5[1] == st4[1], [logins, st5])
        # Nối lại đúng phiên (Reconnect cùng pane): không login, không dựng lại shell, env của phiên giữ nguyên
        pid_before = tx([*inner, "display-message", "-p", "-t", f"={t2}:", "#{pane_pid}"]).stdout.strip()
        tx([*inner, "detach-client", "-s", f"={t2}"])
        wait(lambda: sessions().get(t2) == "0", 5)
        env_before = tx([*inner, "show-environment", "-t", f"={t2}", "GITLAB_LOGIN_TOKEN"]).stdout
        open_tab(12, script_a)
        pid_after = tx([*inner, "display-message", "-p", "-t", f"={t2}:", "#{pane_pid}"]).stdout.strip()
        env_after = tx([*inner, "show-environment", "-t", f"={t2}", "GITLAB_LOGIN_TOKEN"]).stdout
        logins = [c for c in gl_calls()[start:] if c == "login"]
        check(C, "nối lại phiên cũ: không login, shell cũ giữ nguyên (không respawn), attach không gỡ biến khỏi phiên",
              len(logins) == 2 and pid_before == pid_after != "" and env_before == env_after and "glt-FAKE-" in env_after, [logins, pid_before, pid_after, env_after[:14]])
        # Login hỏng ở tab mới (không anh em còn hạn): vẫn vào phiên, không token, không dựng lại shell
        for x in (t1, t2, t3, t4, t5):
            set_exp(x, 60)
        (TMP / "gl-mode").write_text("fail", encoding="utf-8")
        t6 = open_tab(16, script_a)
        st6 = status_of(t6)
        check(C, "login hỏng (Deny): tab vẫn vào phiên tmux, shell không token (status thoát 1)", sessions().get(t6) == "1" and st6[0] == "1", st6)
        (TMP / "gl-mode").write_text("ok", encoding="utf-8")
        # Công tắc tắt: tab mới không gọi gì
        workspace.ssh_gitlab_login_set(H, False)
        before = len(gl_calls())
        t7 = open_tab(17, host_tmux.script_host_tmux(H, str(home / "a")))
        workspace.ssh_gitlab_login_set(H, True)
        check(C, "tắt công tắc: tab mới không gọi gitlab-login", sessions().get(t7) == "1" and len(gl_calls()) == before, gl_calls()[before:])
        # Không token nào lên argv: mọi lệnh tmux (qua lớp ghi argv) và gitlab-login giả
        targv = (TMP / "tmux-argv").read_text(encoding="utf-8")
        tok_in_argv = [line for line in targv.splitlines() + gl_calls() if "glt-FAKE-" in line and "jig-ffffffff" not in line and "set-environment" not in line]
        jl = [line.removeprefix(f"-u -L {host_tmux.HOST_TMUX_SOCK} -f /dev/null ") for line in targv.splitlines()]
        bad_upd = [line for line in jl if "update-environment" in line and not (line.startswith("show-options -gv update-environment") or line.startswith("set-option -t =" + p))]
        check(C, "token không lên argv của tmux hay gitlab-login; update-environment chỉ đặt -t <phiên>, không set-environment",
              not tok_in_argv and not bad_upd and "set-environment" not in targv and "respawn-pane -k" in targv, [tok_in_argv[:2], bad_upd[:2]])
    finally:
        tx([*outer, "kill-server"])
        tx([*inner, "kill-server"])


GROUPS = {"AC-641": ac641, "AC-642": ac642}
try:
    for k, fn in GROUPS.items():
        if not WANT or k in WANT:
            fn()
    unknown = WANT - set(GROUPS)
    if unknown:
        print("HONG không có nhóm ca cho " + ", ".join(sorted(unknown)))
        broken_set.append("?")
finally:
    shutil.rmtree(TMP, ignore_errors=True)
print(f"{'HONG' if broken_set else 'ok'}: {len(broken_set)} ca hỏng")
sys.exit(1 if broken_set else 0)
