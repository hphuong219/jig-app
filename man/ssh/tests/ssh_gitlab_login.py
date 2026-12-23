#!/usr/bin/env python3
"""FR-301 (PRD ssh-gitlab-login 2026-12-15): đăng nhập GitLab ở tab SSH. Mỗi AC một nhóm ca; đối số là mã AC cần chạy (không có thì chạy hết).

AC-672 (vòng 2: D-G13, D-G15..G17): mở tab (thường, Claude, Skip Permissions, Host không tmux) KHÔNG BAO GIỜ gọi `gitlab-login login`; chỉ mượn im lặng
token còn ≥ 10 phút của phiên anh em. Pha đăng nhập chỉ ở lệnh của nút (script_host_tmux/terminal_command login=True, AC-673): các nhóm 642/645/646/647/
648/674 dùng lệnh đó khi cần token từ đăng nhập.

AC-641: công tắc theo Host đã bỏ (D-G16). Nhóm AC-641 kiểm điều ngược lại: không route POST /ssh/gitlab-login, không gitlab_tat, không menu, tệp cũ bị bỏ qua.

AC-642 (D-G1..G3, D-G8, C-G1..C-G3): tab mới mượn token còn ≥ 10 phút của phiên anh em cùng prefix; lệnh của nút mượn hoặc đăng nhập.
- Chạy lệnh Host thật (script_host_tmux) bằng /bin/sh, với tmux thật (server riêng trong TMUX_TMPDIR tạm, qua lớp ghi argv) và gitlab-login giả
  (CAU_GITLAB_LOGIN_LENH, bám nguon/gitlab-login-mo-ta.md: stdout chỉ export, thông báo/link/mã ở stderr, đếm lần gọi, `status` thoát 1 khi chưa có token).
- Không bao giờ gọi gitlab-login thật: CAU_GITLAB_LOGIN_LENH đặt trước khi nạp host_tmux, và lệnh Host bỏ đăng nhập khi có CLAUDECODE.

    python3 man/ssh/tests/ssh_gitlab_login.py AC-641
    python3 man/ssh/tests/ssh_gitlab_login.py AC-642
    python3 man/ssh/tests/ssh_gitlab_login.py AC-643
    python3 man/ssh/tests/ssh_gitlab_login.py AC-644
    python3 man/ssh/tests/ssh_gitlab_login.py AC-645
    python3 man/ssh/tests/ssh_gitlab_login.py AC-647
    python3 man/ssh/tests/ssh_gitlab_login.py AC-648
    python3 man/ssh/tests/ssh_gitlab_login.py AC-646
    python3 man/ssh/tests/ssh_gitlab_login.py AC-674
    python3 man/ssh/tests/ssh_gitlab_login.py AC-672

AC-644 sửa theo AC-672 (D-G17): tab Claude (cả Skip Permissions, cả Host không tmux) gõ claude ngay như AC-639; có token mượn thì gõ sau respawn, mang token.
- claude giả ghi giờ, đối số và TÊN biến GITLAB_LOGIN_* nó thấy.
- tmux thật ở «Host» (gõ sau respawn) và ở «Mac» (Host không tmux: claude_on_shell gõ khi có dấu nhắc).

AC-673 (D-G14, gộp AC-643; đối số AC-643 chạy nhóm này): phiên nhận lại báo hạn token (mốc jig:gh-<GITLAB_LOGIN_EXPIRES> → tab.gh); không token thì trang hiện
nút «Sign in to GitLab», hết hạn thì «GitLab sign-in expired» + «Sign in again»; Host không có gitlab-login thì không mốc, không nút.
- tmux thật ở «Mac» (móc) và «Host» (-L jig), ssh giả; phiên Host tạo sẵn: hết hạn, còn hạn, không token, đang chạy claude giả (python đọc stdin).
- Bấm (POST /ssh/tab lam=gitlab-lai): hỏi Host như FR-90 (remote_run giả chạy tại chỗ); shell rảnh thì chạy lại lệnh tab với pha đăng nhập (mượn hay login ở sh
  ngoài, mốc gl-ma tới Mac, token vào env phiên, respawn); bận thì không làm gì. Sau đó tab mới mượn token đó, End on Host thu hồi nó.

AC-645 (D-G5, D-G8, C-G2, C-G4): nút «Open GitLab sign-in» kèm user_code.
- Lệnh Host thật bằng sh thật (dash, bash) và awk thật (gawk, mawk): stderr của gitlab-login giả in lại nguyên; dòng link + mã cho mốc jig:gl-ma.
- tmux thật ở «Mac» với ssh giả: móc HOST_MARK_HOOK chỉ nhận mốc gl trong pha đăng nhập (lệnh tab mở pha, mốc host đóng pha).
- POST /ssh/gitlab-mo với open giả (CAU_GITLAB_MO): cầu kiểm lại origin.

AC-647: End on Host (và ✕ tab cuối, cùng POST /ssh/tat tren_host) thu hồi mỗi token khác nhau còn hạn của các phiên Mac này TRƯỚC khi tắt;
✕ tab không cuối, Detach/Disconnect (Host có tmux), hết giờ: không. Host không tmux: tab chết (HUP hay thoát shell) thì logout token của tab.
- tmux thật ở «Mac» và «Host» (-L jig), remote_run giả chạy tại chỗ (hay im lặng); gitlab-login giả ghi «<số token> s=<số phiên Host lúc logout>».

AC-648: đổi Project/Workspace không đổi tên phiên, không login lại; jig-fork (CAU_SSH_DK riêng, build-app.sh) login riêng, không mượn token của Jig.
- Tiến trình con đổi Workspace/Project thật (cau.workspaces, cau.project) trong DEVOPS_TOOL_HOME tạm, in lệnh Host sau mỗi bước; tiến trình con thứ hai là fork.
- tmux thật ở «Host» (-L jig chung cho Jig và fork): Reconnect sau đổi Workspace nối đúng phiên cũ; fork cùng số pane không nhận phiên Jig, login lần nữa.

AC-646 (C-G1, C-G5): token không ra khỏi Host. Cả luồng 642..647 qua route thật (tab mới, tab Claude, nút Sign in again, Open GitLab sign-in, /ssh/trang-thai,
End on Host, Host không tmux) với tmux thật ở «Mac» và «Host», rồi quét token giả: argv (lớp ghi argv hai phía, ps lấy mẫu), show-environment -g của -L jig,
phiên prefix khác (Mac khác, người khác), tệp dưới $CAU_SSH_DK (cả lenh-<hash>), nhật ký cầu, jig-thao-tac.jsonl, /ssh/trang-thai, màn của pane; keychain.py không gọi.
AC-714: keychain có đệm (AC-502) nên gián điệp phủ MỌI hàm định nghĩa trong keychain.py (kể cả _…), forget() trước ca và sau ca; kiểm có info/forget;
kiểm tĩnh quét cả nguon/ssh. Chạy: `... AC-714` (bí danh của nhóm AC-646).

AC-674 (D-G18): «Open GitLab sign-in» mở link có sẵn mã: dòng verification_uri_complete (ngay trước dòng mã) khi cùng origin và có đúng một user_code bằng mã;
không có hay lệch thì <uri>?user_code=<mã>. Lệnh Host thật × sh × awk; cầu → open giả; trang (glLink/glNut) qua node --test.
"""
import inspect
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
sys.path.append(str(ROOT / "tests"))
import co_lap  # noqa: F401  nhật ký, ~/.config, socket tmux ở chỗ tạm; trước khi nạp cầu
TMP = Path(os.path.realpath(tempfile.mkdtemp(prefix="jgl")))
SRV = str(TMP / "srv")  # thư mục làm việc của tab trên «Host»: phải có thật ở máy chạy test (Mac không có /srv), không thì cd hỏng
os.makedirs(SRV)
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
from man.ssh.cau import ROUTES, add_host, host_tmux, mac_tmux, machines, terminal, workspace  # noqa: E402

def clean_env(*drop: str) -> dict:
    """AC-644: env cho MỌI tiến trình con của tệp này (tmux «Mac»/«Host», sh, python con). Gỡ biến phiên ngoài (GITLAB_LOGIN_*, GIT_CONFIG_*, CLAUDECODE,
    TMUX, TMUX_PANE) cùng các tên trong drop; giữ PATH, HOME, TMUX_TMPDIR và CAU_* tệp đã đặt. Đọc os.environ lúc gọi (các nhóm đổi TMUX_TMPDIR giữa chừng)."""
    bo = {"CLAUDECODE", "TMUX", "TMUX_PANE", *drop}
    return {k: v for k, v in os.environ.items() if k not in bo and not k.startswith(("GITLAB_LOGIN_", "GIT_CONFIG_"))}


WANT = {"AC-673" if w == "AC-643" else "AC-646" if w == "AC-714" else w for w in sys.argv[1:]}  # AC-643 gộp vào AC-673; AC-714 chạy nhóm AC-646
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


def ac641(C: str = "AC-641") -> None:
    """AC-641 đã bỏ theo D-G16 (AC-672): không còn công tắc theo Host. Nhóm này giữ mã AC-641 để receipt cũ kiểm đúng điều ngược lại: công tắc đã gỡ."""
    check(C, "không còn route POST /ssh/gitlab-login; GET /ssh/them-host vẫn còn", ("POST", "/ssh/gitlab-login") not in ROUTES and ("GET", "/ssh/them-host") in ROUTES)
    info = route("GET", "/ssh/them-host", {})
    check(C, "GET /ssh/them-host không còn khoá gitlab_tat; các khoá cũ (env_host, bastion) giữ nguyên",
          "gitlab_tat" not in info and "env_host" in info and "bastion" in info, sorted(info))
    check(C, "workspace không còn gitlab_login_on/off, ssh_gitlab_login_set, GITLAB_LOGIN_FILE",
          not any(hasattr(workspace, n) for n in ("gitlab_login_on", "gitlab_login_off", "ssh_gitlab_login_set", "GITLAB_LOGIN_FILE")))
    page = (ROOT / "man/ssh/trang/sh.js").read_text(encoding="utf-8")
    check(C, "trang không còn mục «Sign in to GitLab when a terminal opens», không gọi /ssh/gitlab-login, không đọc gitlab_tat, không menu Host",
          not any(w in page for w in ("Sign in to GitLab when a terminal opens", "/ssh/gitlab-login", "gitlab_tat", "hostMenu", "gitlabItem")))
    # Tệp gitlab-login.json cũ ({host: false}) bị bỏ qua: lệnh Host của Host đó giống hệt khi không có tệp
    before = {h: host_tmux.script_host_tmux(h, SRV) for h in HOSTS}
    old = config.SSH_CONTROL_DIR / "gitlab-login.json"
    old.parent.mkdir(parents=True, exist_ok=True)
    old.write_text(json.dumps({h: False for h in HOSTS}), encoding="utf-8")
    try:
        after = {h: host_tmux.script_host_tmux(h, SRV) for h in HOSTS}
        check(C, "tệp gitlab-login.json cũ ({host: false}) bị bỏ qua: lệnh Host không đổi, vẫn có pha mượn token", before == after
              and all(shlex.quote(str(GL)) in x for x in after.values()))
    finally:
        old.unlink(missing_ok=True)


# gitlab-login giả, bám nguon/gitlab-login-mo-ta.md (stdout chỉ export; link, mã, lời nhắc ở stderr đúng các dòng của /usr/local/bin/gitlab-login §5.3).
# Chế độ đọc từ tệp gl-mode: ok (mặc định), fail (Deny, thoát 1), slow (chờ 30 giây, để thử Ctrl+C), cham (chờ gl-cho giây rồi ok, AC-645).
# gl-uri, gl-code: verification_uri và user_code in ra; gl-fmt: khac (dòng khác khuôn), khong-phut (thiếu dòng thời hạn) (AC-645).
# AC-674: gl-uric là dòng verification_uri_complete (mặc định <uri>?user_code=<mã>, «none» là không in); gl-chen là chữ chen giữa dòng đó và dòng mã.
# Token giả mang số lần gọi (glt-FAKE-<n>-zz) để biết tab nào có token nào. gl-argv ghi argv mỗi lần gọi.
# AC-647: logout ghi «<n> s=<số phiên tmux -L jig lúc đó>» vào gl-thoat (GL_TMUX là tmux thật của «Host»); gl-thoat-mode=loi in dòng «(HTTP 500)» như khi GitLab từ chối.
FAKE_GL = r"""#!/bin/sh
PATH=/usr/bin:/bin
D=__D__
printf '%s\n' "$*" >> "$D/gl-argv"
case "$1" in
login)
  [ -t 1 ] && { echo "chạy trong eval để biến vào terminal này" >&2; exit 2; }
  [ -n "$CLAUDECODE" ] && { echo "Claude không tự đăng nhập GitLab được" >&2; exit 2; }
  n=$(( $(cat "$D/gl-n" 2>/dev/null || echo 0) + 1 )); echo "$n" > "$D/gl-n"
  u=$(cat "$D/gl-uri" 2>/dev/null || echo https://gitlab.devops.systematicfunctions.com/oauth/device); c=$(cat "$D/gl-code" 2>/dev/null || echo WXYZ-1234)
  case "$(cat "$D/gl-fmt" 2>/dev/null)" in
  khac) echo "Open $u and enter $c" >&2;;
  khong-phut) echo "  hoặc mở $u và nhập mã:  $c" >&2;;
  *) echo "→ Đăng nhập GitLab: mở link dưới đây trên máy của BẠN, kiểm mã khớp rồi bấm Authorize:" >&2
     k=$(cat "$D/gl-uric" 2>/dev/null || echo "$u?user_code=$c"); [ "$k" = none ] || echo "    $k" >&2
     [ -f "$D/gl-chen" ] && cat "$D/gl-chen" >&2
     echo "  hoặc mở $u và nhập mã:  $c" >&2
     echo "  Chỉ nhập mã do CHÍNH terminal này vừa in ra. Không bấm link/mã người khác gửi qua chat." >&2
     echo "  (chờ tối đa 15 phút; Ctrl-C để huỷ)" >&2;;
  esac
  case "$(cat "$D/gl-mode" 2>/dev/null)" in
  fail) echo "✗ đăng nhập GitLab không thành: access_denied" >&2; exit 1;;
  slow) sleep 30; exit 1;;
  cham) sleep "$(cat "$D/gl-cho" 2>/dev/null || echo 2)";;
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
logout)
  [ -t 1 ] && { echo "chạy trong eval" >&2; exit 2; }
  t=${GITLAB_LOGIN_TOKEN#glt-FAKE-}; s=
  [ -n "$GL_TMUX" ] && s=$("$GL_TMUX" -L jig list-sessions -F x 2>/dev/null | wc -l | tr -d ' ')
  echo "${t%-zz} s=$s" >> "$D/gl-thoat"
  [ "$(cat "$D/gl-thoat-mode" 2>/dev/null)" = loi ] && echo "· thu hồi lỗi (HTTP 500) — token vẫn tự hết hạn" >&2
  echo "unset GITLAB_LOGIN_TOKEN GITLAB_LOGIN_EXPIRES GITLAB_LOGIN_SLOT";;
esac
"""


def comsub_naive(script: str) -> list:
    """Thân các $(…) như bash 3.2 (sh của macOS) cắt: đếm ngoặc tròn, chỉ bỏ qua nháy và gạch chéo ngược. Bash 3.2 không biết `)` của mẫu case
    trong $(…) không phải ngoặc đóng: `$(… case $v in a) …;; esac …)` bị cắt ở `a)` và cả lệnh lỗi cú pháp (dash, bash 5 thì không). Viết `(a)`."""
    out, i, n = [], 0, len(script)

    def skip_quotes(j: int, k: int) -> int:  # j ở nháy mở, trả chỉ số sau nháy đóng
        c = script[j]
        j += 1
        while j < n and script[j] != c:
            j += 2 if c == '"' and script[j] == "\\" else 1
        return j + 1

    def end_of(j: int) -> int:  # j ngay sau "$(", trả chỉ số của ")" đóng theo cách bash 3.2
        depth = 0
        while j < n:
            c = script[j]
            if c in "'\"":
                j = skip_quotes(j, n)
                continue
            if c == "\\":
                j += 2
                continue
            if c == "(":
                depth += 1
            elif c == ")":
                if depth == 0:
                    return j
                depth -= 1
            j += 1
        return n

    in_dq = False
    while i < n:
        c = script[i]
        if c == "\\":
            i += 2
            continue
        if c == "'" and not in_dq:
            i = skip_quotes(i, n)
            continue
        if c == '"':
            in_dq = not in_dq
        elif script.startswith("$(", i):
            j = end_of(i + 2)
            if not script.startswith("$((", i):
                body = script[i + 2:j]
                out.append(body)
                out.extend(comsub_naive(body))
            i = j + 1
            continue
        i += 1
    return out


def bash32_comsub_ok(script: str) -> list:
    """Các $(…) mà bash 3.2 sẽ cắt sai: thân cắt ngây thơ không qua được `sh -n`. Rỗng là khả chuyển."""
    return [b[:120] for b in comsub_naive(script) if subprocess.run(["/bin/sh", "-n", "-c", b], capture_output=True, env=clean_env()).returncode]


def esc_mark(prefix: str, s: str) -> str:
    return "\x1b]2;" + prefix + s + "\x07"


GL_URI, GL_CODE = "https://gitlab.devops.systematicfunctions.com/oauth/device", "WXYZ-1234"  # mặc định của gitlab-login giả
GL_LINK = GL_URI + "?user_code=" + GL_CODE  # AC-674: link có mã mà mốc gl-ma mang (giả in đúng dòng này làm verification_uri_complete)


def gl_ma(uri: str = GL_LINK, code: str = GL_CODE, seconds: int = 900) -> str:
    """AC-645: các mốc jig:gl-ma mà lệnh Host phải phát khi gitlab-login giả in link + mã (15 phút → 900 giây). uri là link có mã (AC-674)."""
    m = lambda n: esc_mark("jig:gl-", f"ma:{uri.encode().hex()}:{code.encode().hex()}:{n}")
    return m(300) + ("" if seconds == 300 else m(seconds))  # phát ngay ở dòng mã với 300 giây, rồi phát lại khi đọc được dòng «chờ tối đa N phút»


def gl_calls() -> list:
    f = TMP / "gl-argv"
    return f.read_text(encoding="utf-8").splitlines() if f.exists() else []


def gl_asks(start: int = 0) -> list:
    """Các lần gọi trừ logout: từ AC-647 tab Host không tmux có token tự logout (chạy nền) khi login shell thoát, có thể ghi sau khi lệnh Host đã xong."""
    return [c for c in gl_calls()[start:] if c != "logout"]


def gl_out() -> list:
    f = TMP / "gl-thoat"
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
    H = "plain"
    (TMP / "bin").mkdir(exist_ok=True)
    GL.write_text(FAKE_GL.replace("__D__", shlex.quote(str(TMP))), encoding="utf-8")
    GL.chmod(0o755)
    (TMP / "gl-mode").write_text("ok", encoding="utf-8")
    p = host_tmux.host_tmux_prefix(H)

    # 1. Lệnh tĩnh: mở tab chỉ mượn (AC-672), lệnh của nút (login=True) mượn rồi đăng nhập; không -g, không argv mang biến, không gạch chéo ngược (fish)
    on, log = host_tmux.script_host_tmux(H, SRV), host_tmux.script_host_tmux(H, SRV, login=True)
    check(C, "C-G1: CAU_GITLAB_LOGIN_LENH (đường tuyệt đối) thay tên lệnh; sai khuôn thì vẫn là gitlab-login",
          host_tmux.GITLAB_LOGIN_COMMAND == str(GL) and f"command -v {shlex.quote(str(GL))}" in on
          and subprocess.run([sys.executable, "-c", "from man.ssh.cau import host_tmux as h; print(h.GITLAB_LOGIN_COMMAND)"], cwd=ROOT, capture_output=True, text=True,
                             env={**clean_env(), "CAU_GITLAB_LOGIN_LENH": "gia; rm -rf /", "PYTHONPATH": str(ROOT)}).stdout.strip() == "gitlab-login")
    check(C, "lệnh mở tab có pha mượn (b, update-environment) mà không gọi k; lệnh của nút: b || k, và k trước mốc shell ở nhánh không tmux",
          "jig:gl-" in on and "update-environment" in on and "else b; fi;" in on and "b || k" not in on and "then k; m shell" not in on
          and "else b || k; fi;" in log and 'if [ -z "$t" ]; then k; m shell' in log)
    claude = host_tmux.script_host_tmux(H, SRV, True)
    check(C, "tab Claude cũng có pha mượn, không đăng nhập", "update-environment" in claude and "b || k" not in claude and "then k;" not in claude)
    check(C, "không -g cho biến: không set-environment, không -g update-environment, không new-session -e; không gạch chéo ngược",
          "set-environment" not in on and not re.search(r"set(-option)?\s+-g\w*\s+update-environment", on) and "new-session -e" not in on
          and " -e " not in on.split("new-session", 1)[1][:40] and "\\" not in on)
    every = {f"claude={k!r} login={g}": host_tmux.script_host_tmux(H, SRV, k, login=g) for k in (False, True, "nguy") for g in (True, False)}
    every["logout"] = shlex.split(host_tmux.script_host_gitlab_logout(H))[-1]
    cut = {k: v for k, v in ((k, bash32_comsub_ok(s)) for k, s in every.items()) if v}
    check(C, "lệnh Host khả chuyển sang bash 3.2 (sh của macOS): không $(…) nào bash 3.2 cắt sai (case trong $(…) viết mẫu `(a)`); cả lệnh qua sh -n",
          not cut and all(subprocess.run(["/bin/sh", "-n", "-c", s], capture_output=True, env=clean_env()).returncode == 0 for s in every.values())
          and bash32_comsub_ok('s=$(case $v in a) echo;; esac)') and not bash32_comsub_ok('s=$(case $v in (a) echo;; esac)'), cut)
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

    def direct(mode: str, script: str = log, env=None, shell_bin: str = "/bin/sh"):
        (TMP / "gl-mode").write_text(mode, encoding="utf-8")
        return subprocess.run([shell_bin, "-c", script, "jig", "5"], env=env or base_env, capture_output=True, text=True, timeout=20, cwd=str(TMP))
    n0 = len(gl_calls())
    r = direct("ok", on)
    check(C, "AC-672 Host không tmux, mở tab: vào shell ngay, không mốc gl, không gọi gitlab-login, không token",
          r.stdout == sm + SRV + " -l TOK= EXP= GIT=\n" and r.stderr == "" and gl_calls()[n0:] == [], [r.stdout, r.stderr[-200:], gl_calls()[n0:]])
    r = direct("ok")
    check(C, "Host không tmux, lệnh của nút: mốc gl-bat-dau, login (stdout là ống, link + mã ở stderr), gl-xong, mốc shell; shell mang token và GIT_CONFIG_*",
          r.stdout == esc_mark("jig:gl-", "bat-dau") + gl_ma() + esc_mark("jig:gl-", "xong") + sm + SRV + " -l TOK=co EXP=co GIT=2\n"
          and "WXYZ-1234" in r.stderr and "gitlab.devops.systematicfunctions.com/oauth/device" in r.stderr and gl_asks(n0) == ["login"], [r.stdout, r.stderr[-200:]])
    hint = host_tmux.GITLAB_LOGIN_HINT
    r = direct("fail")
    check(C, "login hỏng (Deny, thoát 1): mốc gl-loi, một dòng nhắc bấm lại nút, vẫn vào shell, không token",
          r.stdout == esc_mark("jig:gl-", "bat-dau") + gl_ma() + esc_mark("jig:gl-", "loi") + hint + "\n" + sm + SRV + " -l TOK= EXP= GIT=\n" and r.returncode == 0, r.stdout)
    check(C, "dòng nhắc chỉ tới nút Sign in to GitLab (AC-673), không bảo gõ lệnh login tay", "Sign in to GitLab" in hint and "gitlab-login" not in hint)
    r = direct("ok", env={**base_env, "CLAUDECODE": "1"})
    n1 = len(gl_asks())
    r2 = direct("ok", on)
    check(C, "có CLAUDECODE (test chạy trong phiên Claude): lệnh của nút không gọi login, im như mở tab", r.stdout == r2.stdout == sm + SRV + " -l TOK= EXP= GIT=\n"
          and gl_asks(n0) == ["login", "login"] and n1 == len(gl_asks()), [r.stdout, gl_calls()])
    real_cmd = host_tmux.GITLAB_LOGIN_COMMAND
    host_tmux.GITLAB_LOGIN_COMMAND = str(TMP / "khong-co" / "gitlab-login")
    none = host_tmux.script_host_tmux(H, SRV, login=True)
    host_tmux.GITLAB_LOGIN_COMMAND = real_cmd
    t0 = time.time()
    r = direct("ok", none)
    check(C, "Host không có lệnh gitlab-login: im lặng (không mốc gl, không dòng nhắc, không chờ), như hôm nay",
          r.stdout == sm + SRV + " -l TOK= EXP= GIT=\n" and r.stderr == "" and time.time() - t0 < 3, [r.stdout, r.stderr])

    # Ctrl+C trong lúc chờ Authorize: chỉ gitlab-login dừng, tab không đóng (vào shell kèm dòng nhắc). Thử /bin/sh và bash (sh của macOS)
    for shell_bin in ["/bin/sh"] + ([shutil.which("bash")] if shutil.which("bash") else []):
        (TMP / "gl-mode").write_text("slow", encoding="utf-8")
        before = len(gl_calls())
        pr = subprocess.Popen([shell_bin, "-c", log, "jig", "5"], env=base_env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, cwd=str(TMP), start_new_session=True)
        started = wait(lambda: len(gl_calls()) > before and (TMP / "gl-n").exists(), 8)
        time.sleep(0.3)
        os.killpg(pr.pid, signal.SIGINT)
        try:
            out, err = pr.communicate(timeout=10)
        except subprocess.TimeoutExpired:
            pr.kill()
            out, err = pr.communicate()
        check(C, f"Ctrl+C khi chờ ({os.path.basename(shell_bin)}): vẫn vào shell, có dòng nhắc, không token, thoát 0",
              started and re.sub("\x1b]2;jig:gl-ma:[0-9a-f:]*\x07", "", out) == esc_mark("jig:gl-", "bat-dau") + esc_mark("jig:gl-", "loi") + hint + "\n" + sm + SRV + " -l TOK= EXP= GIT=\n" and pr.returncode == 0, [out, err[-200:], pr.returncode])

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
        script_a = host_tmux.script_host_tmux(H, str(home / "a"))  # mở tab (AC-672: chỉ mượn)
        login_a = host_tmux.script_host_tmux(H, str(home / "a"), login=True)  # lệnh của nút (AC-673)
        t0 = open_tab(10, script_a)
        st0 = status_of(t0)
        check(C, "AC-672 tab mở khi chưa phiên nào có token: vào phiên ngay, không gọi login, shell không token (status thoát 1)",
              sessions().get(t0) == "1" and gl_asks(start) == ["status"] and st0[0] == "1", [gl_calls()[start:], st0])
        start = len(gl_calls())
        t1 = open_tab(11, login_a)
        st1 = status_of(t1)
        check(C, "tab 1 (lệnh của nút): gọi login đúng 1 lần, phiên mới attach, shell trong phiên có token (status thoát 0) và GIT_CONFIG_COUNT=2",
              gl_asks(start) == ["login", "status"] and st1[0] == "0" and st1[2] == "2", [gl_calls()[start:], st1])
        cwd = tx([*inner, "display-message", "-p", "-t", f"={t1}:", "#{pane_current_path}"]).stdout.strip()
        check(C, "shell dựng lại (respawn-pane) vẫn ở thư mục được hỏi", os.path.realpath(cwd) == os.path.realpath(home / "a"), cwd)
        n_tok = st1[1]
        t2 = open_tab(12, script_a)
        t3 = open_tab(13, script_a)
        st2, st3 = status_of(t2), status_of(t3)
        logins = [c for c in gl_calls()[start:] if c == "login"]
        check(C, "mở thêm 2 tab: gitlab-login giả chỉ được gọi login 1 lần (của nút); tab 2, tab 3 mượn im lặng, status thoát 0 với đúng token của tab 1",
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
        # Ngưỡng: mọi phiên anh em còn 9 phút → tab mở không mượn, không login (AC-672); lệnh của nút login mới
        for x in (t1, t2, t3):
            set_exp(x, 540)
        t8 = open_tab(18, script_a)
        st8 = status_of(t8)
        logins = [c for c in gl_calls()[start:] if c == "login"]
        check(C, "phiên anh em còn 9 phút: tab mở không mượn, không login (status thoát 1), không lấy token của phiên Mac khác",
              len(logins) == 1 and st8[0] == "1", [logins, st8])
        t4 = open_tab(14, login_a)
        st4 = status_of(t4)
        logins = [c for c in gl_calls()[start:] if c == "login"]
        check(C, "phiên anh em còn 9 phút: lệnh của nút login mới (lần 2), không lấy token của phiên Mac khác (prefix khác)",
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
        # Login hỏng bằng nút (không anh em còn hạn): vẫn vào phiên, không token, không dựng lại shell
        for x in (t1, t2, t3, t4, t5):
            set_exp(x, 60)
        (TMP / "gl-mode").write_text("fail", encoding="utf-8")
        t6 = open_tab(16, login_a)
        st6 = status_of(t6)
        check(C, "login hỏng (Deny): tab vẫn vào phiên tmux, shell không token (status thoát 1)", sessions().get(t6) == "1" and st6[0] == "1", st6)
        (TMP / "gl-mode").write_text("ok", encoding="utf-8")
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


def ac645() -> None:
    C = "AC-645"
    H = "plain"
    (TMP / "bin").mkdir(exist_ok=True)
    GL.write_text(FAKE_GL.replace("__D__", shlex.quote(str(TMP))), encoding="utf-8")
    GL.chmod(0o755)
    for f in ("gl-fmt", "gl-uri", "gl-code", "gl-cho"):
        (TMP / f).unlink(missing_ok=True)
    (TMP / "gl-mode").write_text("ok", encoding="utf-8")
    script = host_tmux.script_host_tmux(H, SRV, login=True)  # AC-672: pha đăng nhập chỉ có ở lệnh của nút (login=True)
    sm = esc_mark(host_tmux.HOST_MARK, "shell")
    bd, xong, loi = esc_mark("jig:gl-", "bat-dau"), esc_mark("jig:gl-", "xong"), esc_mark("jig:gl-", "loi")
    hint = host_tmux.GITLAB_LOGIN_HINT
    check(C, "lệnh Host không có gạch chéo ngược (fish), không ghi stderr ra tệp", "\\" not in script and "tee" not in script and "> /tmp" not in script and ">/tmp" not in script)
    err_ok = ("→ Đăng nhập GitLab: mở link dưới đây trên máy của BẠN, kiểm mã khớp rồi bấm Authorize:\n"
              f"    {GL_URI}?user_code={GL_CODE}\n  hoặc mở {GL_URI} và nhập mã:  {GL_CODE}\n"
              "  Chỉ nhập mã do CHÍNH terminal này vừa in ra. Không bấm link/mã người khác gửi qua chat.\n  (chờ tối đa 15 phút; Ctrl-C để huỷ)\n✓ đã đăng nhập\n")

    # 1. Lọc stderr bằng sh thật (dash, bash), awk thật (gawk, mawk: mawk đọc ống theo khối nên lọc phải đọc từng dòng bằng read)
    login_sh = TMP / "dang-nhap-645"
    login_sh.write_text("#!/bin/sh\necho \"$PWD $* TOK=${GITLAB_LOGIN_TOKEN:+co}\"\n")
    login_sh.chmod(0o755)
    combos = []
    for awk in ("gawk", "mawk", "awk"):
        if not shutil.which(awk):
            continue
        d = TMP / f"plain-{awk}"
        d.mkdir(exist_ok=True)
        for x in ("sh", "sort", "head", "cut", "sleep", "date"):
            if shutil.which(x) and not (d / x).exists():
                (d / x).symlink_to(shutil.which(x))
        if not (d / "awk").exists():
            (d / "awk").symlink_to(shutil.which(awk))
        for sh in ["/bin/sh"] + ([shutil.which("bash")] if shutil.which("bash") else []):
            combos.append((awk, sh, d))

    def run(sh, d, mode="ok", fmt=None, uri=None, code=None):
        (TMP / "gl-mode").write_text(mode, encoding="utf-8")
        for name, v in (("gl-fmt", fmt), ("gl-uri", uri), ("gl-code", code)):
            if v is None:
                (TMP / name).unlink(missing_ok=True)
            else:
                (TMP / name).write_text(v + "\n", encoding="utf-8")
        env = {"PATH": str(d), "SHELL": str(login_sh), "HOME": str(TMP), "LANG": "C.UTF-8"}
        return subprocess.run([sh, "-c", script, "jig", "5"], env=env, capture_output=True, text=True, timeout=20, cwd=str(TMP))

    shell_line = SRV + " -l TOK=co\n"
    for awk, sh, d in combos:
        tag = f"({os.path.basename(sh)}, {awk})"
        r = run(sh, d)
        check(C, f"{tag} stderr của gitlab-login in lại NGUYÊN ra terminal; mốc gl-ma (hex uri, hex user_code, 300 giây rồi 15 phút = 900 giây) giữa gl-bat-dau và gl-xong",
              r.stdout == bd + gl_ma() + xong + sm + shell_line and r.stderr == err_ok, [r.stdout, r.stderr[-300:]])
    awk, sh, d = combos[0]
    r = run(sh, d, fmt="khong-phut")
    check(C, "thiếu dòng «chờ tối đa N phút»: vẫn có mốc ngay ở dòng mã, thời hạn 300 giây (mặc định của gitlab-login)", r.stdout == bd + gl_ma(seconds=300) + xong + sm + shell_line, r.stdout)
    r = run(sh, d, fmt="khac")
    check(C, "stderr khác khuôn: không mốc gl-ma (không nút), link + mã vẫn hiện nguyên trong terminal, login vẫn chạy tiếp",
          r.stdout == bd + xong + sm + shell_line and f"Open {GL_URI} and enter {GL_CODE}\n" in r.stderr, [r.stdout, r.stderr])
    for name, uri, code in (("mã có ký tự lạ", GL_URI, "WX;YZ"), ("mã dài quá 32", GL_URI, "A" * 33), ("hai link trên dòng mã", GL_URI + " https://evil.io/x", GL_CODE),
                            ("link không phải http(s)", "javascript://gitlab.devops.systematicfunctions.com/x", GL_CODE)):
        r = run(sh, d, uri=uri, code=code)
        check(C, f"{name}: không mốc gl-ma, chữ vẫn hiện nguyên", "jig:gl-ma" not in r.stdout and code in r.stderr and r.stdout.endswith(shell_line), [r.stdout, r.stderr[-200:]])
    r = run(sh, d, mode="fail")
    check(C, "login hỏng: mã thoát của gitlab-login (không phải của bộ lọc) quyết định: gl-loi, không token",
          r.stdout == bd + gl_ma() + loi + hint + "\n" + sm + SRV + " -l TOK=\n", r.stdout)
    # Mốc phải tới terminal LÚC gitlab-login còn chờ Authorize (nút dùng được), không phải sau khi nó thoát
    (TMP / "gl-cho").write_text("3", encoding="utf-8")
    (TMP / "gl-mode").write_text("cham", encoding="utf-8")
    for name in ("gl-fmt", "gl-uri", "gl-code"):
        (TMP / name).unlink(missing_ok=True)
    t0 = time.time()
    pr = subprocess.Popen([sh, "-c", script, "jig", "5"], env={"PATH": str(d), "SHELL": str(login_sh), "HOME": str(TMP)}, stdout=subprocess.PIPE,
                          stderr=subprocess.DEVNULL, cwd=str(TMP))
    got = b""
    os.set_blocking(pr.stdout.fileno(), False)
    while time.time() - t0 < 6 and gl_ma().encode() not in got:
        try:
            got += pr.stdout.read() or b""
        except (BlockingIOError, TypeError):
            pass
        time.sleep(0.05)
    seen_at = time.time() - t0
    alive = pr.poll() is None
    pr.communicate(timeout=15)
    check(C, "mốc gl-ma tới terminal khi gitlab-login còn đang chờ (trước khi nó thoát)", gl_ma().encode() in got and alive and seen_at < 2.5, [seen_at, alive, got[:120]])
    (TMP / "gl-mode").write_text("ok", encoding="utf-8")

    # 2. Cầu đọc mốc (mac_tmux.gitlab_mark): khuôn, hạn tính từ lúc cầu thấy lần đầu, giữ nguyên giữa các nhịp
    gm = mac_tmux.gitlab_mark
    mark = "jig:gl-" + f"ma:{GL_URI.encode().hex()}:{GL_CODE.encode().hex()}:900"
    mac_tmux.gitlab_seen.clear()
    now = int(time.time())
    a = gm("%7", mark)
    time.sleep(1.1)
    b = gm("%7", mark)
    check(C, "gl-ma → {pha: ma, uri, ma, het = lúc thấy đầu + 900}; nhịp sau giữ nguyên het", a == b == {"pha": "ma", "uri": GL_URI, "ma": GL_CODE, "het": a.get("het")}
          and now <= a["het"] - 900 <= now + 1, [a, b])
    c = gm("%7", mark.replace(":900", ":600"))
    check(C, "mốc gl-ma mới (đăng nhập lại) thì tính hạn lại", c.get("het", 0) - 600 >= now + 1, c)
    cases = {"jig:gl-bat-dau": {"pha": "bat-dau"}, "jig:gl-xong": {"pha": "xong"}, "jig:gl-loi": {"pha": "loi"}, "-": {}, "": {}, "jig:host-shell": {},
             "jig:gl-ma:zz:41:300": {"pha": "bat-dau"}, "jig:gl-ma:" + "6a617661736372697074".rjust(10, "0") + ":41:300": {"pha": "bat-dau"},
             "jig:gl-ma:" + GL_URI.encode().hex() + ":" + "WX;YZ".encode().hex() + ":300": {"pha": "bat-dau"},
             "jig:gl-ma:" + GL_URI.encode().hex() + ":" + GL_CODE.encode().hex() + ":0": {"pha": "bat-dau"},
             "jig:gl-ma:" + GL_URI.encode().hex() + ":" + GL_CODE.encode().hex() + ":99999": {"pha": "bat-dau"}}
    got = {k: gm("%8", k) for k in cases}
    check(C, "mốc hỏng khuôn (hex lẻ, mã lạ, thời hạn 0 hay quá 1 giờ, link không http): không có uri/mã", got == cases, got)

    # 3. tmux thật ở «Mac»: lệnh của tab (terminal.terminal_command) mở pha, móc HOST_MARK_HOOK chỉ nhận mốc gl trong pha. ssh giả chạy lệnh Host ngay tại chỗ
    # (Host không tmux); login shell giả in mốc gl SAU mốc shell (printf OSC 2 trong tab không tmux): không được nhận.
    real_tmux = shutil.which("tmux")
    if not real_tmux:
        check(C, "máy chạy test có tmux (ca tmux thật)", False)
        return
    awk, sh, d = combos[0]
    check(C, "lệnh Host trong ca tmux chỉ gọi gitlab-login giả", host_tmux.GITLAB_LOGIN_COMMAND == str(GL))
    late = TMP / "dang-nhap-muon"
    late.write_text("#!/bin/sh\nprintf '\\033]2;jig:gl-bat-dau\\007'; sleep 0.4; printf '\\033]2;" + mark[:-4] + ":300" + "\\007'; sleep 0.4; echo LATE-DONE; exec sleep 60\n")
    late.chmod(0o755)
    fake_ssh = TMP / "ssh-gia"
    fake_ssh.write_text("#!/bin/sh\nwhile [ \"$1\" != -t ]; do shift; done; shift 2\n"
                        f"PATH={shlex.quote(str(d))}; SHELL={shlex.quote(str(late))}; HOME={shlex.quote(str(TMP))}; export PATH SHELL HOME\n"
                        "cd /\nexec /bin/sh -c \"$*\"\n")
    fake_ssh.chmod(0o755)
    saved = config.SSH_BIN, config.TMUX, os.environ.get("TMUX_TMPDIR")
    config.SSH_BIN, config.TMUX = str(fake_ssh), real_tmux
    os.environ["TMUX_TMPDIR"] = str(TMP)
    config.SSH_CONTROL_DIR.mkdir(parents=True, exist_ok=True)
    base = machines.session_name(H)
    T = [real_tmux, "-L", config.SSH_SOCK, "-f", "/dev/null"]

    def tx(*a):
        # Server tmux không mang CLAUDECODE của phiên chạy test: lệnh Host chỉ gọi được gitlab-login GIẢ (GITLAB_LOGIN_COMMAND là đường tuyệt đối tới GL)
        return subprocess.run([*T, *a], capture_output=True, text=True, timeout=10, env={**clean_env(), "SHELL": "/bin/sh"})

    def tab():
        return next((t for t in (mac_tmux.ssh_tmux() or {}).get(base, []) if t["id"] == wid), None)
    try:
        command = terminal.terminal_command(H, SRV, login=True)
        check(C, "lệnh của tab mở pha (@jig_gl_pha 1) và xoá mốc gl cũ trước khi chạy ssh", "@jig_gl_pha 1" in command and command.index("@jig_gl_pha 1") < command.index(str(fake_ssh))
              and "set -pu" in command)
        (TMP / "gl-mode").write_text("cham", encoding="utf-8")
        (TMP / "gl-cho").write_text("2.5", encoding="utf-8")
        mac_tmux.gitlab_seen.clear()
        tx("new-session", "-d", "-s", base, "-n", "t", "-x", "120", "-y", "40", "sleep 600")
        r = tx(*host_tmux.HOST_MARK_HOOK)
        wid = tx("new-window", "-P", "-F", "#{window_id}", "-t", f"={base}:", "-n", "t", command).stdout.strip()
        seen = []
        wait(lambda: seen.append(tab()) or (seen[-1] or {}).get("gl", {}).get("het", 0) > time.time() + 600, 8)  # mốc 300 giây trước, rồi 900
        g = (seen[-1] or {}).get("gl", {})
        t_now = int(time.time())
        check(C, "trong pha đăng nhập: ảnh tab có gl {pha: ma, uri, ma, het ≈ nay + 900}", r.returncode == 0 and g.get("uri") == GL_LINK and g.get("ma") == GL_CODE
              and t_now + 890 <= g.get("het", 0) <= t_now + 901, [r.stderr, g, seen[-1]])
        cap = []
        wait(lambda: cap.append(tx("capture-pane", "-p", "-t", wid).stdout) or "LATE-DONE" in cap[-1], 12)
        time.sleep(0.5)
        t = tab() or {}
        pha = tx("display-message", "-p", "-t", wid, "#{@jig_gl_pha}|#{@jig_gl}").stdout.strip()
        check(C, "sau mốc shell: gl rỗng; mốc gl-bat-dau + gl-ma in SAU khi vào shell không được nhận (không nút)",
              "LATE-DONE" in cap[-1] and t.get("host") == "shell" and t.get("gl") == {} and pha == "|", [t, pha, cap[-1][-300:]])
        # Mở lại (Reconnect chạy lại lệnh của pane): pha mở lại từ đầu, mốc cũ không sót
        tx("set", "-p", "-t", wid, "@jig_gl", "jig:gl-ma:aa:bb:300")
        (TMP / "gl-mode").write_text("fail", encoding="utf-8")
        tx("respawn-pane", "-k", "-t", wid, command)
        wait(lambda: (tab() or {}).get("host") == "shell" and "LATE-DONE" in tx("capture-pane", "-p", "-t", wid).stdout, 12)
        time.sleep(0.5)
        check(C, "Reconnect: mốc gl cũ bị xoá; login hỏng rồi vào shell: gl rỗng", (tab() or {}).get("gl") == {}, tab())
    finally:
        tx("kill-server")
        config.SSH_BIN, config.TMUX = saved[0], saved[1]
        if saved[2] is None:
            os.environ.pop("TMUX_TMPDIR", None)
        else:
            os.environ["TMUX_TMPDIR"] = saved[2]
        (TMP / "gl-mode").write_text("ok", encoding="utf-8")

    # 4. POST /ssh/gitlab-mo: cầu kiểm lại origin rồi mới gọi /usr/bin/open (giả: CAU_GITLAB_MO ghi argv)
    opener = TMP / "open-gia"
    opener.write_text(f"#!/bin/sh\nprintf '%s\\n' \"$*\" >> {shlex.quote(str(TMP / 'open-argv'))}\nexit $(cat {shlex.quote(str(TMP / 'open-rc'))} 2>/dev/null || echo 0)\n")
    opener.chmod(0o755)
    os.environ["CAU_GITLAB_MO"] = str(opener)

    def opened():
        f = TMP / "open-argv"
        return f.read_text(encoding="utf-8").splitlines() if f.exists() else []
    try:
        bad = ["http://gitlab.devops.systematicfunctions.com/oauth/device", "https://gitlab.devops.systematicfunctions.com.evil.io/oauth/device",
               "https://x@gitlab.devops.systematicfunctions.com/oauth/device", "https://gitlab.devops.systematicfunctions.com:8443/oauth/device",
               "https://gitlab.devops.systematicfunctions.com:443/oauth/device", "https://evil.io/oauth/device", "https://gitlab.devops.systematicfunctions.com",
               "https://gitlab.devops.systematicfunctions.com/a b", "-a /Applications/Calculator.app", "", None, 5, ["https://gitlab.devops.systematicfunctions.com/x"]]
        rs = [route("POST", "/ssh/gitlab-mo", {"url": u}) for u in bad] + [route("POST", "/ssh/gitlab-mo", {})]
        check(C, "POST thẳng tới cầu với host lạ, http, userinfo, cổng, không phải chuỗi: từ chối, /usr/bin/open giả không bị gọi",
              all(x.get("loi") and not x.get("ok") for x in rs) and opened() == [], [rs[:2], opened()])
        r = route("POST", "/ssh/gitlab-mo", {"url": GL_URI})
        check(C, "đúng origin: mở bằng lệnh open (một đối số là URL), trả ok", r == {"ok": True} and opened() == [GL_URI], [r, opened()])
        (TMP / "open-rc").write_text("1", encoding="utf-8")
        r = route("POST", "/ssh/gitlab-mo", {"url": GL_URI + "?x=1"})
        check(C, "open thất bại: báo lỗi cho trang", bool(r.get("loi")) and not r.get("ok"), r)
        log = (TMP / "nk.log").read_text(encoding="utf-8") if (TMP / "nk.log").exists() else ""
        check(C, "nhật ký cầu ghi SSH-GITLAB-MO ok|tu-choi|loi, không ghi URL hay mã", all(f"SSH-GITLAB-MO {w}" in log for w in ("ok", "tu-choi", "loi"))
              and "oauth/device" not in log and GL_CODE not in log, log[-300:])
        src = (ROOT / "man/ssh/cau/workspace.py").read_text(encoding="utf-8")
        check(C, "mặc định mở bằng /usr/bin/open (lối argo_sso.open_chrome)", '"/usr/bin/open"' in src[src.index("def ssh_gitlab_open"):])
    finally:
        os.environ.pop("CAU_GITLAB_MO", None)


def ac644() -> None:
    """AC-644 sửa theo AC-672 (D-G17): tab Claude và Skip Permissions gõ claude ngay như AC-639, không chờ đăng nhập, không «Claude was not started».
    Có token mượn của phiên anh em thì claude mang token (gõ vào shell dựng lại sau respawn-pane)."""
    C = "AC-644"
    H = "plain"
    # Kiểm tĩnh: env của tiến trình con chỉ dựng qua clean_env() (biến GITLAB_LOGIN_* của phiên ngoài làm claude giả thấy token: đỏ giả)
    src = Path(__file__).read_text(encoding="utf-8")
    body = src.split("def clean_env(", 1)[1].split("\n\n\n", 1)
    rest = src.split("def clean_env(", 1)[0] + (body[1] if len(body) > 1 else "")
    leak = [ln.strip()[:100] for ln in rest.splitlines() if ("os.environ" + ".items()") in ln or ("**os" + ".environ") in ln]
    check(C, "env tiến trình con chỉ qua clean_env(): ngoài hàm không còn chỗ chép thẳng os.environ (items/**)", len(body) > 1 and not leak, leak[:3])
    (TMP / "bin").mkdir(exist_ok=True)
    GL.write_text(FAKE_GL.replace("__D__", shlex.quote(str(TMP))), encoding="utf-8")
    GL.chmod(0o755)
    for name in ("gl-fmt", "gl-uri", "gl-code"):
        (TMP / name).unlink(missing_ok=True)
    (TMP / "gl-mode").write_text("ok", encoding="utf-8")
    # claude giả: ghi một dòng (giờ, đối số, TÊN các biến GITLAB_LOGIN_* có trong env, không giá trị) vào claude-log, in JIG-CLAUDE-GIA, rồi chạy tiếp
    clog = TMP / "claude-log"
    fake_claude = TMP / "bin" / "claude-gia"
    fake_claude.write_text("#!/bin/sh\nPATH=/usr/bin:/bin\nv=$(env | awk -F= '/^GITLAB_LOGIN_/ { print $1 }' | sort | tr '\\n' ' ')\n"
                           f"printf '%s args=%s vars=%s\\n' \"$(date +%s)\" \"$*\" \"$v\" >> {shlex.quote(str(clog))}\n"
                           "echo \"JIG-CLAUDE-GIA $* vars=$v\"\nexec sleep 600\n")
    fake_claude.chmod(0o755)
    saved_cmd = host_tmux.CLAUDE_COMMAND, host_tmux.CLAUDE_SKIP
    host_tmux.CLAUDE_COMMAND, host_tmux.CLAUDE_SKIP = str(fake_claude), str(fake_claude) + " --dangerously-skip-permissions"

    def claude_lines():
        return clog.read_text(encoding="utf-8").splitlines() if clog.exists() else []

    try:
        # 1. Lệnh tĩnh
        on = host_tmux.script_host_tmux(H, SRV, True)
        nguy = host_tmux.script_host_tmux(H, SRV, "nguy")
        check(C, "tab Claude: gõ claude ở MỘT chỗ (hàm C, một đối số), gõ ngay khi không có token, W gõ sau respawn khi có; không chờ đăng nhập, không dòng «Claude was not started»",
              on.count(f"-l {shlex.quote(str(fake_claude))};") == 1 and nguy.count("-l " + shlex.quote(host_tmux.CLAUDE_SKIP) + ";") == 1
              and '[ -n "$e" ] || C;' in on and '[ "$c" = 1 ] && [ -n "$e" ] && W;' in on and "b || k" not in on and "Claude was not started" not in on
              and not hasattr(host_tmux, "CLAUDE_NOT_STARTED") and not hasattr(host_tmux, "CLAUDE_GITLAB_MAX") and "\\" not in on and "\\" not in nguy)

        # 2. Host không tmux, chạy thẳng lệnh Host: vào shell ngay, không gọi gitlab-login (claude do cầu gõ ở Mac)
        plain = TMP / "plain-644"
        plain.mkdir(exist_ok=True)
        for x in ("sh", "awk", "sort", "head", "cut", "sleep", "date"):
            if shutil.which(x) and not (plain / x).exists():
                (plain / x).symlink_to(shutil.which(x))
        login_sh = plain / "dang-nhap"
        login_sh.write_text("#!/bin/sh\necho \"SHELL-OK EXP=${GITLAB_LOGIN_EXPIRES:+co}\"\n")
        login_sh.chmod(0o755)
        env0 = {"PATH": str(plain), "SHELL": str(login_sh), "HOME": str(TMP), "LANG": "C.UTF-8"}
        sm = esc_mark(host_tmux.HOST_MARK, "shell")
        n0 = len(gl_calls())
        r = subprocess.run(["/bin/sh", "-c", on, "jig", "5"], env=env0, capture_output=True, text=True, timeout=20, cwd=str(TMP))
        check(C, "không tmux, tab Claude: vào shell ngay (chỉ mốc shell), không gọi gitlab-login", r.stdout == sm + "SHELL-OK EXP=\n" and gl_calls()[n0:] == [],
              [r.stdout[-200:], gl_calls()[n0:]])

        real_tmux = shutil.which("tmux")
        if not real_tmux:
            check(C, "máy chạy test có tmux (ca tmux thật)", False)
            return

        # 3. tmux thật trên «Host» (như AC-642): server riêng trong TMUX_TMPDIR tạm, lớp tmux ghi argv
        tbin = TMP / "tbin-644"
        tbin.mkdir(exist_ok=True)
        targv = TMP / "tmux-argv-644"
        # attach chậm 1 giây: shell đầu của phiên kịp in dấu nhắc trước respawn, nên gõ claude mà không chờ shell dựng lại là gõ vào shell chưa có token
        (tbin / "tmux").write_text(f"#!/bin/sh\nprintf '%s\\n' \"$*\" >> {shlex.quote(str(targv))}\n"
                                   f"case \" $* \" in *\" attach \"*) sleep 1;; esac\nexec {shlex.quote(real_tmux)} \"$@\"\n")
        (tbin / "tmux").chmod(0o755)
        home = TMP / "home-644"
        (home / "a").mkdir(parents=True, exist_ok=True)
        tmpdir = TMP / "t644"
        tmpdir.mkdir(exist_ok=True)
        env = {"PATH": f"{tbin}:{TMP / 'bin'}:/usr/local/bin:/usr/bin:/bin", "HOME": str(home), "SHELL": "/bin/sh", "TMUX_TMPDIR": str(tmpdir), "LANG": "C.UTF-8"}
        outer = [real_tmux, "-L", "ngoai", "-f", "/dev/null"]
        inner = [real_tmux, "-L", host_tmux.HOST_TMUX_SOCK]

        def tx(argv):
            return subprocess.run(argv, env=env, capture_output=True, text=True, timeout=10)

        def sessions() -> dict:
            out = tx([*inner, "list-sessions", "-F", "#{session_name} #{session_attached}"]).stdout
            return dict(line.split(" ", 1) for line in out.splitlines() if " " in line)

        def open_tab(num: int, script: str) -> str:
            f = TMP / f"lenh-644-{num}"
            f.write_text(script, encoding="utf-8")
            tx([*outer, "new-window", "-t", "=o:", f"exec /bin/sh -c \"$(cat {shlex.quote(str(f))})\" jig {num}"])
            return host_tmux.host_tmux_name(H, f"%{num}")

        def screen(name: str) -> str:
            return tx([*inner, "capture-pane", "-p", "-J", "-S", "-50", "-t", f"={name}:"]).stdout

        try:
            tx([*outer, "new-session", "-d", "-s", "o", "-x", "120", "-y", "30", "sleep 600"])
            script_a = host_tmux.script_host_tmux(H, str(home / "a"), True)
            # a. Chưa phiên nào có token: claude gõ ngay, không gọi login, không token
            n0 = len(gl_calls())
            t0 = time.time()
            t1 = open_tab(21, script_a)
            wait(lambda: claude_lines(), 15)
            got = claude_lines()
            check(C, "chưa có token để mượn: tab Claude gõ claude ngay (đúng 1 lần), không gọi gitlab-login, claude không thấy biến GITLAB_LOGIN_*",
                  len(got) == 1 and got[0].endswith("vars=") and int(got[0].split()[0]) <= int(t0) + 12 and gl_calls()[n0:] == [] and wait(lambda: sessions().get(t1) == "1", 10),
                  [got, gl_calls()[n0:]])
            # b. Có phiên anh em đăng nhập bằng nút (lệnh login=True, tab thường): tab Claude mượn token, claude thấy GITLAB_LOGIN_EXPIRES, gõ trong shell dựng lại
            open_tab(22, host_tmux.script_host_tmux(H, str(home / "a"), login=True))
            wait(lambda: "login" in gl_calls()[n0:], 10)
            wait(lambda: sessions().get(host_tmux.host_tmux_name(H, "%22")) == "1", 15)
            clog.unlink(missing_ok=True)
            n1 = len(gl_calls())
            t3 = open_tab(23, script_a)
            wait(lambda: claude_lines(), 15)
            time.sleep(0.5)
            got = claude_lines()
            sc = screen(t3)
            cmd = tx([*inner, "display-message", "-p", "-t", f"={t3}:", "#{pane_current_command}|#{pane_current_path}"]).stdout.strip()
            check(C, "có token mượn: claude chạy đúng 1 lần trong shell dựng lại (respawn), ở thư mục được hỏi, thấy GITLAB_LOGIN_EXPIRES; không login",
                  len(got) == 1 and "GITLAB_LOGIN_EXPIRES" in got[0].split("vars=")[1] and sc.count("JIG-CLAUDE-GIA") == 1 and cmd.startswith("sleep|")
                  and os.path.realpath(cmd.split("|", 1)[1]) == os.path.realpath(home / "a") and "login" not in gl_calls()[n1:], [got, cmd, sc[-300:], gl_calls()[n1:]])
            # c. Skip Permissions (AC-639): cùng đường, cờ đi kèm, mượn token
            clog.unlink(missing_ok=True)
            open_tab(24, host_tmux.script_host_tmux(H, str(home / "a"), "nguy"))
            wait(lambda: claude_lines(), 15)
            got = claude_lines()
            check(C, "Skip Permissions: mượn token (không login), claude giả nhận --dangerously-skip-permissions và thấy GITLAB_LOGIN_EXPIRES",
                  len(got) == 1 and "args=--dangerously-skip-permissions vars=" in got[0] and "GITLAB_LOGIN_EXPIRES" in got[0] and "login" not in gl_calls()[n1:],
                  [got, gl_calls()[n1:]])
            # d. Host không có lệnh gitlab-login: gõ claude như trước
            clog.unlink(missing_ok=True)
            real_cmd = host_tmux.GITLAB_LOGIN_COMMAND
            host_tmux.GITLAB_LOGIN_COMMAND = str(TMP / "khong-co" / "gitlab-login")
            none = host_tmux.script_host_tmux(H, str(home / "a"), True)
            host_tmux.GITLAB_LOGIN_COMMAND = real_cmd
            n3 = len(gl_calls())
            open_tab(25, none)
            wait(lambda: claude_lines(), 15)
            check(C, "Host không có gitlab-login: claude vẫn chạy như trước (không chờ, không gọi gì)", len(claude_lines()) == 1 and len(gl_calls()) == n3, claude_lines())
            # Token không lên argv của tmux
            av = targv.read_text(encoding="utf-8") if targv.exists() else ""
            check(C, "token không lên argv của tmux; không set-environment, không -g update-environment",
                  "glt-FAKE-" not in av and "set-environment" not in av and not re.search(r"set(-option)? -g\w* update-environment", av) and "respawn-pane -k" in av,
                  [x for x in av.splitlines() if "glt-FAKE" in x][:2])
        finally:
            tx([*outer, "kill-server"])
            tx([*inner, "kill-server"])
            (TMP / "gl-mode").write_text("ok", encoding="utf-8")

        # 4. «Mac» tmux thật, Host không tmux (ssh giả chạy lệnh Host tại chỗ, PATH không có tmux): claude_on_shell gõ ở Mac ngay khi có dấu nhắc
        fake_ssh = TMP / "ssh-gia-644"
        sh_login = TMP / "sh-dang-nhap-644"
        sh_login.write_text("#!/bin/sh\nexec /bin/sh -i\n")
        sh_login.chmod(0o755)
        fake_ssh.write_text("#!/bin/sh\nwhile [ \"$1\" != -t ]; do shift; done; shift 2\n"
                            f"PATH={shlex.quote(str(plain))}; SHELL={shlex.quote(str(sh_login))}; HOME={shlex.quote(str(TMP))}; PS1='$ '; export PATH SHELL HOME PS1\n"
                            "cd /\nexec /bin/sh -c \"$*\"\n")
        fake_ssh.chmod(0o755)
        saved = config.SSH_BIN, config.TMUX, os.environ.get("TMUX_TMPDIR")
        config.SSH_BIN, config.TMUX = str(fake_ssh), real_tmux
        os.environ["TMUX_TMPDIR"] = str(tmpdir)
        config.SSH_CONTROL_DIR.mkdir(parents=True, exist_ok=True)
        base = machines.session_name(H)
        T = [real_tmux, "-L", config.SSH_SOCK, "-f", "/dev/null"]

        def mx(*a):
            return subprocess.run([*T, *a], capture_output=True, text=True, timeout=10, env={**clean_env(), "SHELL": "/bin/sh"})
        try:
            mx("new-session", "-d", "-s", base, "-n", "t", "-x", "120", "-y", "40", "sleep 600")
            mx(*host_tmux.HOST_MARK_HOOK)
            clog.unlink(missing_ok=True)
            n4 = len(gl_calls())
            t0 = time.time()
            pane = mx("new-window", "-P", "-F", "#{pane_id}", "-t", f"={base}:", "-n", "t", terminal.terminal_command(H, SRV, True)).stdout.strip()
            ok = mac_tmux.claude_on_shell(pane, 8, str(fake_claude))
            wait(lambda: claude_lines(), 8)
            got = claude_lines()
            check(C, "không tmux trên Host: cầu gõ claude ngay khi shell có dấu nhắc (không chờ đăng nhập), không gọi gitlab-login",
                  ok is True and len(got) == 1 and got[0].endswith("vars=") and time.time() - t0 < 10 and gl_calls()[n4:] == [], [ok, got, gl_calls()[n4:]])
        finally:
            mx("kill-server")
            config.SSH_BIN, config.TMUX = saved[0], saved[1]
            if saved[2] is None:
                os.environ.pop("TMUX_TMPDIR", None)
            else:
                os.environ["TMUX_TMPDIR"] = saved[2]
            (TMP / "gl-mode").write_text("ok", encoding="utf-8")
    finally:
        host_tmux.CLAUDE_COMMAND, host_tmux.CLAUDE_SKIP = saved_cmd


def ac673(C: str = "AC-673") -> None:
    """AC-673 (D-G14, gộp AC-643): nút «Sign in to GitLab» / «Sign in again». Phần trang (nhãn, khi nào hiện) ở ssh_gitlab_login.test.cjs."""
    H = "plain"
    from man.ssh.cau import ports, remote_run, sessions
    (TMP / "bin").mkdir(exist_ok=True)
    GL.write_text(FAKE_GL.replace("__D__", shlex.quote(str(TMP))), encoding="utf-8")
    GL.chmod(0o755)
    for name in ("gl-fmt", "gl-uri", "gl-code", "gl-uric", "gl-chen", "gl-thoat", "gl-thoat-mode"):
        (TMP / name).unlink(missing_ok=True)
    (TMP / "gl-mode").write_text("ok", encoding="utf-8")

    # 1. Tĩnh: không còn đường gõ lệnh login vào shell (AC-643 cũ); lệnh của nút đưa token vào env phiên
    src = (ROOT / "man/ssh/cau/mac_tmux.py").read_text(encoding="utf-8")
    again = src[src.index("def gitlab_again"):src.index("def ssh_tabs")]
    page = (ROOT / "man/ssh/trang/sh.js").read_text(encoding="utf-8")
    check(C, "không còn GITLAB_LOGIN_AGAIN; gitlab_again không send-keys, chạy lại lệnh tab bằng respawn-pane với login=True; trang không nói eval gitlab-login",
          not hasattr(host_tmux, "GITLAB_LOGIN_AGAIN") and "send-keys" not in again and '"respawn-pane", "-k"' in again and "login=True" in again
          and "gitlab-login login" not in page + src and 'eval "$(gitlab-login' not in host_tmux.GITLAB_LOGIN_HINT)
    check(C, "câu khi pane đang chạy chương trình đúng chữ AC", mac_tmux.GITLAB_AGAIN_BUSY == "Claude in this tab keeps the old sign-in. Exit it, sign in, then start it again")
    on, btn = host_tmux.script_host_tmux(H, SRV), host_tmux.script_host_tmux(H, SRV, login=True)
    check(C, "lệnh mở tab: phiên nhận lại chỉ nạp env của nó (không V, không k); lệnh của nút: env phiên hết hạn thì b || k rồi c=1; z (respawn)",
          'y "$n"; else b; fi' in on and "V ||" not in on and 'y "$n"; V || { Y=$e; e=; b || k; if [ -n "$e" ]; then c=1; z; else e=$Y; fi; }; else b || k; fi' in btn)
    check(C, "lệnh của nút: khả chuyển (bash 3.2 cắt $(…) đúng, không gạch chéo ngược), mốc hạn trước mốc tmux, không send-keys vào phiên",
          not bash32_comsub_ok(btn) and "\\" not in btn and 'G; m "tmux' in btn and not re.search(r'send-keys -t "=\$n|send-keys[^;]* -l ', btn), bash32_comsub_ok(btn))
    hook = " ".join(host_tmux.HOST_MARK_HOOK)
    check(C, "móc tmux Mac [3] chép jig:gh-… vào @jig_gh chỉ khi @jig_gl_pha có; lệnh tab xoá @jig_gh cũ trước ssh",
          "pane-title-changed[3]" in hook and "@jig_gh" in hook and "@jig_gl_pha" in hook.split("pane-title-changed[3]", 1)[1]
          and "@jig_gh" in terminal.terminal_command(H, SRV).split(shlex.quote(str(config.SSH_BIN)))[0])
    ge = mac_tmux.gitlab_expires
    got = {k: ge(k) for k in ("jig:gh-0", "jig:gh-1765800000", "jig:gh-", "jig:gh-12a", "jig:gh-1234567890123", "-", "jig:gl-xong", "jig:host-tmux")}
    check(C, "gitlab_expires: jig:gh-<số> → số (0 là không token); khuôn lạ → None (không nút)",
          got == {"jig:gh-0": 0, "jig:gh-1765800000": 1765800000, "jig:gh-": None, "jig:gh-12a": None, "jig:gh-1234567890123": None, "-": None, "jig:gl-xong": None, "jig:host-tmux": None}, got)
    view = src[src.index("def ssh_view"):src.index("def timer_file")]
    check(C, "ảnh trạng thái mang tab.gh khi có mốc", '"gh": t["gh"]' in view)

    # 2. tmux thật ở «Mac» (móc HOST_MARK_HOOK) và ở «Host» (server -L jig), ssh giả chạy lệnh Host tại chỗ. Phiên trên Host tạo sẵn theo tên pane
    # (nhận lại đúng phiên, has-session): hết hạn, còn hạn, không token (hai phiên), đang chạy «claude» giả (chương trình đọc stdin, ghi mọi dòng nhận được),
    # và một tab trên Host không có gitlab-login.
    real_tmux = shutil.which("tmux")
    if not real_tmux:
        check(C, "máy chạy test có tmux (ca tmux thật)", False)
        return
    hbin = TMP / "hbin-673"
    hbin.mkdir(exist_ok=True)
    if not (hbin / "tmux").exists():
        (hbin / "tmux").symlink_to(real_tmux)
    hpath = f"{hbin}:{os.path.dirname(real_tmux)}:/usr/bin:/bin"  # không /usr/local/bin: .203 có gitlab-login thật ở đó
    hhome = TMP / "home-673"
    hhome.mkdir(exist_ok=True)
    tdir = TMP / "t673"
    tdir.mkdir(exist_ok=True)
    fake_ssh = TMP / "ssh-gia-673"
    fake_ssh.write_text("#!/bin/sh\nwhile [ $# -gt 0 ] && [ \"$1\" != -t ]; do shift; done; [ $# -ge 2 ] || exit 0; shift 2\n"
                        f"PATH={shlex.quote(hpath)}; SHELL=/bin/sh; HOME={shlex.quote(str(hhome))}; ENV=; export PATH SHELL HOME ENV\n"
                        "cd /\nexec /bin/sh -c \"$*\"\n")
    fake_ssh.chmod(0o755)
    eaten = TMP / "claude-673-nhan"
    saved = config.SSH_BIN, config.TMUX, os.environ.get("TMUX_TMPDIR"), ports.pid_master, remote_run.ssh_remote, sessions.ssh_sessions.get(H), host_tmux.GITLAB_LOGIN_COMMAND
    config.SSH_BIN, config.TMUX = str(fake_ssh), real_tmux
    os.environ["TMUX_TMPDIR"] = str(tdir)
    config.SSH_CONTROL_DIR.mkdir(parents=True, exist_ok=True)
    base = machines.session_name(H)
    p = host_tmux.host_tmux_prefix(H)
    # Người chạy test có thể đang đăng nhập GitLab thật trong terminal: không để token thật lọt vào tmux hay gitlab-login giả
    clean = clean_env()
    T = [real_tmux, "-L", config.SSH_SOCK, "-f", "/dev/null"]
    HX = [real_tmux, "-u", "-L", host_tmux.HOST_TMUX_SOCK, "-f", "/dev/null"]
    henv = {**clean, "PATH": hpath, "SHELL": "/bin/sh", "HOME": str(hhome), "ENV": "", "GL_TMUX": real_tmux}

    def tx(*a):
        return subprocess.run([*T, *a], capture_output=True, text=True, timeout=10, env={**clean, "SHELL": "/bin/sh"})

    def hx(*a):
        return subprocess.run([*HX, *a], capture_output=True, text=True, timeout=10, env=henv)

    def host_run(host, script, stdin_data=b"", limit=25):  # remote_run.ssh_remote giả: lệnh hỏi Host (FR-90 chay, End on Host) chạy tại chỗ với PATH của «Host»
        r = subprocess.run(["/bin/sh", "-c", script], capture_output=True, timeout=limit, env=henv)
        return r.stdout, ""

    def tab(wid):
        return next((t for t in (mac_tmux.ssh_tmux() or {}).get(base, []) if t["id"] == wid), None)

    def host_screen(name):
        return hx("capture-pane", "-p", "-J", "-S", "-50", "-t", f"={name}:").stdout

    def token_of(name: str) -> str:
        out = hx("show-environment", "-t", f"={name}", "GITLAB_LOGIN_TOKEN").stdout.strip()
        return out.removeprefix("GITLAB_LOGIN_TOKEN=") if out.startswith("GITLAB_LOGIN_TOKEN=") else ""

    def expires_of(name: str) -> int:
        out = hx("show-environment", "-t", f"={name}", "GITLAB_LOGIN_EXPIRES").stdout.strip().removeprefix("GITLAB_LOGIN_EXPIRES=")
        return int(out) if out.isdigit() else 0

    def pane_pid(name: str) -> str:
        return hx("display-message", "-p", "-t", f"={name}:", "#{pane_pid}").stdout.strip()

    def shell_status(name: str) -> str:  # gõ `gitlab-login status` vào shell của phiên (shell rảnh), đọc kết quả
        tag = f"KQ{time.time_ns() % 1000000}"
        hx("send-keys", "-t", f"={name}:", "-l", f"{shlex.quote(str(GL))} status 2>&1; echo {tag}=$?")
        hx("send-keys", "-t", f"={name}:", "Enter")
        scr = []
        wait(lambda: scr.append(host_screen(name)) or re.search(tag + r"=\d", scr[-1]), 8)
        m = re.search(r"(?m)^(.*)\n" + tag + r"=(\d)", scr[-1])
        return (m.group(1).strip() + " =" + m.group(2)) if m else "?" + scr[-1][-200:]

    def press(wid):  # nút Sign in to GitLab / Sign in again: POST /ssh/tab {lam: gitlab-lai}
        return route("POST", "/ssh/tab", {"host": H, "lam": "gitlab-lai", "id": wid})

    def calls_login(start: int) -> int:
        return gl_asks(start).count("login")

    class FakeP:
        def poll(self):
            return None

        def terminate(self):
            pass

        def wait(self, t=None):
            return 0

        def kill(self):
            pass

    now = int(time.time())
    past, future = now - 120, now + 3600
    reader = "import sys\nfor l in sys.stdin:\n    open(sys.argv[1], 'a').write(l)\n"
    try:
        ports.pid_master = lambda h: 4242
        remote_run.ssh_remote = host_run
        sessions.ssh_sessions[H] = {"phien": base}
        tx("new-session", "-d", "-s", base, "-n", "t", "-x", "120", "-y", "40", "sleep 600")
        r = tx(*host_tmux.HOST_MARK_HOOK)
        tabs = {}
        for key, exp, prog in (("het", past, None), ("con", future, None), ("rong", None, None), ("hong", None, None),
                               ("ban", past, [sys.executable, "-c", reader, str(eaten)]), ("khong", None, None)):
            wid, pane = tx("new-window", "-P", "-F", "#{window_id} #{pane_id}", "-t", f"={base}:", "-n", "t", "sleep 600").stdout.split()
            name = host_tmux.host_tmux_name(H, pane)
            hx("new-session", "-d", "-s", name, "-x", "120", "-y", "30", *(prog or []))
            if exp is not None:
                hx("set-environment", "-t", f"={name}", "GITLAB_LOGIN_TOKEN", "glt-FAKE-77-zz")  # token giả: lên argv của test cũng được
                hx("set-environment", "-t", f"={name}", "GITLAB_LOGIN_EXPIRES", str(exp))
            tabs[key] = (wid, pane, name)
        n0 = len(gl_calls())
        for key, (wid, pane, name) in tabs.items():
            host_tmux.GITLAB_LOGIN_COMMAND = "/khong-co/gitlab-login" if key == "khong" else saved[6]  # Host không có gitlab-login
            tx("respawn-pane", "-k", "-t", wid, terminal.terminal_command(H, ""))
        host_tmux.GITLAB_LOGIN_COMMAND = saved[6]
        for key, (wid, pane, name) in tabs.items():
            wait(lambda: (tab(wid) or {}).get("host") == "tmux" and ((tab(wid) or {}).get("gh") is not None or key == "khong"), 15)
        time.sleep(0.5)
        gh = {key: (tab(wid) or {}).get("gh") for key, (wid, pane, name) in tabs.items()}
        check(C, "phiên nhận lại báo hạn token của chính nó: hết hạn → gh quá khứ, còn hạn → tương lai, không token → 0; Host không có gitlab-login → không gh (không nút)",
              r.returncode == 0 and gh == {"het": past, "con": future, "rong": 0, "hong": 0, "ban": past, "khong": None}
              and (tab(tabs["khong"][0]) or {}).get("host") == "tmux", [r.stderr, gh])
        check(C, "còn hạn: không nút (gh > giờ hiện tại); hết hạn/không token: có (gh ≤ giờ hiện tại)",
              gh["con"] is not None and gh["con"] > time.time() and all(gh[k] is not None and gh[k] <= time.time() for k in ("het", "rong", "hong", "ban")), gh)
        time.sleep(1)
        screens = {key: host_screen(name) for key, (wid, pane, name) in tabs.items()}
        check(C, "không bấm thì không đăng nhập: gitlab-login không chạy login, không chữ gitlab-login trong phiên nào, claude giả không nhận dòng nào",
              calls_login(n0) == 0 and not any("gitlab-login" in s for s in screens.values()) and not eaten.exists(), [gl_calls()[n0:], {k: v[-200:] for k, v in screens.items()}])

        # Bấm khi pane đang chạy chương trình: không làm gì, trả câu báo
        wid, pane, name = tabs["ban"]
        pid = pane_pid(name)
        r = press(wid)
        time.sleep(1.5)
        check(C, "bấm khi pane chạy claude giả: trả câu «Claude in this tab keeps the old sign-in…», không chữ nào lọt vào chương trình, không login, không respawn",
              r == {"ok": True, "ban": True, "bao": mac_tmux.GITLAB_AGAIN_BUSY} and not eaten.exists() and calls_login(n0) == 0
              and pane_pid(name) == pid and (tab(wid) or {}).get("gh") == past, [r, eaten.read_text() if eaten.exists() else "", gl_calls()[n0:]])

        # Không hỏi được Host (không master): không làm gì
        wid, pane, name = tabs["het"]
        ports.pid_master = lambda h: 0
        r = press(wid)
        ports.pid_master = lambda h: 4242
        time.sleep(0.5)
        check(C, "không biết pane có rảnh (không master): báo lỗi, không login, tab giữ nguyên (gh còn)", bool(r.get("loi")) and not r.get("ok")
              and calls_login(n0) == 0 and (tab(wid) or {}).get("gh") == past, r)

        # Bấm ở tab hết hạn khi phiên anh em còn token ≥ 10 phút: lệnh của nút mượn (D-G15), không login; token vào env phiên, shell dựng lại mang token
        pid = pane_pid(name)
        r = press(wid)
        # gh tới trước attach (mốc hạn phát trước mốc tmux): chờ cả env phiên và shell mới
        ok = wait(lambda: (tab(wid) or {}).get("gh") == future and expires_of(name) == future and pane_pid(name) not in ("", pid), 15)
        check(C, "bấm ở tab hết hạn, anh em còn hạn: mượn token đó vào env phiên, không login; shell của phiên dựng lại (pid đổi) và có token; gh tương lai",
              r == {"ok": True, "lai": True} and ok and calls_login(n0) == 0 and expires_of(name) == future and pane_pid(name) != pid
              and shell_status(name).endswith("số 77, git 0 ô =0"), [r, tab(wid), gl_calls()[n0:], expires_of(name)])

        # Không còn anh em ≥ 10 phút: hạ hạn của hai phiên có token xuống 5 phút (vẫn còn hạn: tab của chúng không có nút)
        for key in ("het", "con"):
            hx("set-environment", "-t", f"={tabs[key][2]}", "GITLAB_LOGIN_EXPIRES", str(int(time.time()) + 300))

        # Đăng nhập hỏng (Deny): login chạy một lần, phiên giữ nguyên env (không token), nút trở lại (gh 0)
        (TMP / "gl-mode").write_text("fail", encoding="utf-8")
        wid, pane, name = tabs["hong"]
        r = press(wid)
        ok = wait(lambda: calls_login(n0) == 1 and (tab(wid) or {}).get("gh") == 0, 15)
        check(C, "login hỏng: login chạy đúng một lần, phiên không có token, gh 0 (nút hiện lại)", r == {"ok": True, "lai": True} and ok and not token_of(name),
              [r, tab(wid), gl_calls()[n0:]])
        (TMP / "gl-mode").write_text("ok", encoding="utf-8")

        # Đăng nhập thành công: mốc gl-ma tới Mac (nút Open GitLab sign-in có mã), token mới vào env phiên, shell dựng lại mang token
        (TMP / "gl-mode").write_text("cham", encoding="utf-8")
        (TMP / "gl-cho").write_text("2", encoding="utf-8")
        wid, pane, name = tabs["rong"]
        pid = pane_pid(name)
        r = press(wid)
        seen_ma = wait(lambda: (tab(wid) or {}).get("gl", {}).get("pha") == "ma", 10)
        gl_seen = (tab(wid) or {}).get("gl", {})
        done = wait(lambda: ((tab(wid) or {}).get("gh") or 0) > time.time() + 3600 and token_of(name) != "" and pane_pid(name) not in ("", pid), 15)
        n_new = (TMP / "gl-n").read_text().strip()
        tok = token_of(name)
        (TMP / "gl-mode").write_text("ok", encoding="utf-8")
        check(C, "bấm ở tab không token, shell rảnh: login chạy (ở sh ngoài), tab có pha «ma» với link có mã (nút Open GitLab sign-in)",
              r == {"ok": True, "lai": True} and calls_login(n0) == 2 and seen_ma and gl_seen.get("uri") == GL_LINK and gl_seen.get("ma") == GL_CODE, [r, gl_seen, gl_calls()[n0:]])
        check(C, "sau login: token mới trong env phiên, gh = hạn mới, pha đăng nhập đã đóng; shell dựng lại (pid đổi) có token mới",
              done and tok == f"glt-FAKE-{n_new}-zz" and not (tab(wid) or {}).get("gl") and pane_pid(name) != pid
              and shell_status(name).endswith(f"số {n_new}, git 2 ô =0"), [tok[:14], tab(wid), n_new])
        check(C, "claude giả vẫn không nhận dòng nào; tab Host không có gitlab-login vẫn không gh", not eaten.exists() and (tab(tabs["khong"][0]) or {}).get("gh") is None)

        # Tab mới (mở thường, không nút) mượn token vừa đăng nhập (D-G15)
        w5, p5 = tx("new-window", "-P", "-F", "#{window_id} #{pane_id}", "-t", f"={base}:", "-n", "t", "sleep 600").stdout.split()
        n5 = host_tmux.host_tmux_name(H, p5)
        a5 = len(gl_calls())
        tx("respawn-pane", "-k", "-t", w5, terminal.terminal_command(H, ""))
        ok = wait(lambda: token_of(n5) == tok and ((tab(w5) or {}).get("gh") or 0) > time.time(), 15)
        check(C, "tab mới mở thường mượn đúng token vừa đăng nhập bằng nút, không login", ok and calls_login(a5) == 0, [token_of(n5)[:14], tab(w5), gl_calls()[a5:]])

        # End on Host thu hồi token mới (hết nợ AC-667)
        config.SSH_BIN = shutil.which("true") or "/usr/bin/true"  # ssh -O exit của ssh_close: không có ssh thật
        sessions.ssh_sessions[H] = {"p": FakeP(), "cong": 0, "ma": "m", "phien": base, "het": int(time.time()) + 3600, "han": 3600, "thay": False, "luc": time.time()}
        o1 = len(gl_out())
        r = route("POST", "/ssh/tat", {"host": H, "tren_host": True})
        out = gl_out()[o1:]
        check(C, "End on Host: gitlab-login giả nhận logout của token mới (và token cũ còn hạn), trả gitlab=ok",
              r == {"ok": True, "gitlab": "ok"} and any(x.startswith(f"{n_new} s=") for x in out), [r, out])
        log = (TMP / "nk.log").read_text(encoding="utf-8") if (TMP / "nk.log").exists() else ""
        check(C, "nhật ký cầu SSH-GITLAB-LAI ok|ban|loi, không token", all(f"SSH-GITLAB-LAI {H} {w}" in log for w in ("ok", "ban", "loi")) and "glt-FAKE" not in log, log[-300:])
    finally:
        tx("kill-server")
        hx("kill-server")
        config.SSH_BIN, config.TMUX = saved[0], saved[1]
        ports.pid_master, remote_run.ssh_remote = saved[3], saved[4]
        host_tmux.GITLAB_LOGIN_COMMAND = saved[6]
        if saved[5] is None:
            sessions.ssh_sessions.pop(H, None)
        else:
            sessions.ssh_sessions[H] = saved[5]
        if saved[2] is None:
            os.environ.pop("TMUX_TMPDIR", None)
        else:
            os.environ["TMUX_TMPDIR"] = saved[2]
        (TMP / "gl-mode").write_text("ok", encoding="utf-8")


def ac647() -> None:
    C = "AC-647"
    H = "uat-app-01"
    from man.ssh.cau import ports, remote_run, sessions
    (TMP / "bin").mkdir(exist_ok=True)
    GL.write_text(FAKE_GL.replace("__D__", shlex.quote(str(TMP))), encoding="utf-8")
    GL.chmod(0o755)
    for name in ("gl-fmt", "gl-uri", "gl-code", "gl-thoat", "gl-thoat-mode"):
        (TMP / name).unlink(missing_ok=True)
    (TMP / "gl-mode").write_text("ok", encoding="utf-8")
    p = host_tmux.host_tmux_prefix(H)

    # 1. Lệnh tĩnh: thu hồi chỉ trong lệnh riêng của End on Host và ở nhánh Host không tmux; token không trong lệnh
    out = host_tmux.script_host_gitlab_logout(H)
    check(C, "lệnh thu hồi: chạy bằng /bin/sh, chỉ phiên cùng prefix Mac này + Host này, đọc env phiên (show-environment -s), mỗi token một lần, logout không đối số token",
          out.startswith("exec /bin/sh -c ") and shlex.quote(p) in out and "show-environment -s" in out and '"$L" logout </dev/null' in out
          and 'case " $S " in' in out and "glt-" not in out and "set-environment" not in out and "\\" not in out, out[:200])
    on = host_tmux.script_host_tmux(H, SRV, login=True)  # AC-672: token ở tab Host không tmux chỉ có sau đăng nhập bằng nút
    head, _, rest = on.partition('if [ -z "$t" ]; then ')
    alone, _, after = rest.partition("; fi; j() {")
    check(C, "lệnh tab: logout chỉ ở nhánh Host không tmux (sau login shell, chạy nền, bỏ qua HUP); nhánh tmux không có logout",
          '"$L" logout' in alone and 'trap "" HUP' in alone and "trap : HUP" in alone and "logout" not in head and "logout" not in after
          and "\\" not in on, alone[-300:])
    src = (ROOT / "man/ssh/cau/sessions.py").read_text(encoding="utf-8")
    end = src[src.index("def ssh_end_on_host"):src.index("def ssh_close")]
    close = src[src.index("def ssh_close"):]
    check(C, "sessions.py: End on Host thu hồi trước lệnh kill; ssh_close (Detach, Disconnect, hết giờ) không thu hồi",
          "gitlab = host_tmux.host_gitlab_logout(host)" in end and "remote_run.ssh_remote(host, host_tmux.script_host_tmux_kill" in end
          and end.index("gitlab = host_tmux.host_gitlab_logout(host)") < end.index("remote_run.ssh_remote(host, host_tmux.script_host_tmux_kill") and "logout" not in close)

    # 2. Host không tmux: chạy thẳng lệnh tab bằng sh (PATH không có tmux). Login shell giả: thoát ngay, hay ngủ rồi bị HUP (Disconnect, ✕, hết giờ)
    plain = TMP / "plain-647"
    plain.mkdir(exist_ok=True)
    for x in ("sh", "awk", "sort", "head", "cut", "sleep", "date"):
        if shutil.which(x) and not (plain / x).exists():
            (plain / x).symlink_to(shutil.which(x))
    quick = plain / "dang-nhap-xong"
    quick.write_text("#!/bin/sh\necho \"TOK=${GITLAB_LOGIN_TOKEN:+co}\"\n")
    quick.chmod(0o755)
    slow = plain / "dang-nhap-ngu"
    slow.write_text(f"#!/bin/sh\n: > {shlex.quote(str(TMP / 'ngu-647'))}\nexec sleep 30\n")
    slow.chmod(0o755)
    env0 = {"PATH": str(plain), "HOME": str(TMP), "LANG": "C.UTF-8"}
    before = len(gl_out())
    r = subprocess.run(["/bin/sh", "-c", on, "jig", "5"], env={**env0, "SHELL": str(quick)}, capture_output=True, text=True, timeout=20, cwd=str(TMP))
    n = (TMP / "gl-n").read_text().strip() if (TMP / "gl-n").exists() else "?"
    got = wait(lambda: len(gl_out()) > before, 5) and gl_out()[before:]
    check(C, "Host không tmux: login shell thoát → logout đúng token của tab (chạy nền), tab đóng ngay (thoát 0)",
          "TOK=co" in r.stdout and r.returncode == 0 and got == [f"{n} s="], [r.stdout[-120:], got, n])
    before = len(gl_out())
    (TMP / "ngu-647").unlink(missing_ok=True)
    pr = subprocess.Popen(["/bin/sh", "-c", on, "jig", "5"], env={**env0, "SHELL": str(slow)}, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
                          cwd=str(TMP), start_new_session=True)
    ready = wait(lambda: (TMP / "ngu-647").exists(), 10)
    n = (TMP / "gl-n").read_text().strip() if (TMP / "gl-n").exists() else "?"
    time.sleep(0.3)
    no_early = len(gl_out()) == before
    os.killpg(pr.pid, signal.SIGHUP)  # ssh đóng (Disconnect, ✕, hết giờ): pty treo, cả nhóm nhận HUP
    try:
        pr.communicate(timeout=10)
    except subprocess.TimeoutExpired:
        pr.kill()
        pr.communicate()
    got = wait(lambda: len(gl_out()) > before, 5) and gl_out()[before:]
    check(C, "Host không tmux: Disconnect (HUP) → logout đúng token của tab sau khi login shell chết; trước đó không logout",
          ready and no_early and got == [f"{n} s="], [ready, no_early, got, n])
    before = len(gl_out())
    (TMP / "gl-mode").write_text("fail", encoding="utf-8")
    subprocess.run(["/bin/sh", "-c", on, "jig", "5"], env={**env0, "SHELL": str(quick)}, capture_output=True, text=True, timeout=20, cwd=str(TMP))
    (TMP / "gl-mode").write_text("ok", encoding="utf-8")
    time.sleep(1)
    check(C, "Host không tmux, login hỏng (không token): không logout", len(gl_out()) == before, gl_out()[before:])
    before, asks = len(gl_out()), len(gl_asks())
    r = subprocess.run(["/bin/sh", "-c", host_tmux.script_host_tmux(H, SRV), "jig", "5"], env={**env0, "SHELL": str(quick)}, capture_output=True, text=True, timeout=20, cwd=str(TMP))
    time.sleep(1)
    check(C, "Host không tmux, mở tab thường (AC-672: không đăng nhập, không token): không login, không logout", "TOK=\n" in r.stdout and len(gl_out()) == before
          and len(gl_asks()) == asks, [r.stdout[-120:], gl_out()[before:], gl_asks()[asks:]])

    # 3. tmux thật ở «Mac» (hai tab) và «Host» (-L jig), ssh giả chạy lệnh Host tại chỗ. Phiên trên Host: hai tab (cùng token mượn), phiên bỏ dở
    # cùng token, phiên token khác, phiên hết hạn, phiên không token, và phiên của Mac khác (prefix khác) có token.
    real_tmux = shutil.which("tmux")
    if not real_tmux:
        check(C, "máy chạy test có tmux (ca tmux thật)", False)
        return
    hbin = TMP / "hbin-647"
    hbin.mkdir(exist_ok=True)
    for name, target in (("tmux", real_tmux), ("gitlab-login", str(GL))):
        if not (hbin / name).exists():
            (hbin / name).symlink_to(target)
    hpath = f"{hbin}:{os.path.dirname(real_tmux)}:/usr/bin:/bin"  # không /usr/local/bin: .203 có gitlab-login thật ở đó
    hhome = TMP / "home-647"
    hhome.mkdir(exist_ok=True)
    tmpdir = TMP / "t647"
    tmpdir.mkdir(exist_ok=True)
    saved = config.SSH_BIN, config.TMUX, os.environ.get("TMUX_TMPDIR"), ports.pid_master, remote_run.ssh_remote, sessions.ssh_sessions.get(H)
    config.SSH_BIN, config.TMUX = shutil.which("true") or "/usr/bin/true", real_tmux  # ssh -O exit của ssh_close: không có ssh thật
    os.environ["TMUX_TMPDIR"] = str(tmpdir)
    config.SSH_CONTROL_DIR.mkdir(parents=True, exist_ok=True)
    base = machines.session_name(H)
    # Người chạy test có thể đang đăng nhập GitLab thật trong terminal: không để token thật lọt vào tmux hay gitlab-login giả
    clean = clean_env()
    T = [real_tmux, "-L", config.SSH_SOCK, "-f", "/dev/null"]
    HX = [real_tmux, "-u", "-L", host_tmux.HOST_TMUX_SOCK, "-f", "/dev/null"]
    henv = {**clean, "PATH": hpath, "SHELL": "/bin/sh", "HOME": str(hhome), "ENV": "", "GL_TMUX": real_tmux}
    ran = []
    mute = []

    def tx(*a):
        return subprocess.run([*T, *a], capture_output=True, text=True, timeout=10, env={**clean, "SHELL": "/bin/sh"})

    def hx(*a):
        return subprocess.run([*HX, *a], capture_output=True, text=True, timeout=10, env=henv)

    def host_run(host, script, stdin_data=b"", limit=25):  # remote_run.ssh_remote giả: Host không trả lời khi mute, không thì chạy tại chỗ
        ran.append(script)
        if mute:
            return None, "The Host did not respond. If you were saving, check the file before saving again."
        r = subprocess.run(["/bin/sh", "-c", script], capture_output=True, timeout=limit, env=henv)
        return r.stdout, ""

    def host_names() -> set:
        return set(hx("list-sessions", "-F", "#{session_name}").stdout.split())

    class FakeP:
        def poll(self):
            return None

        def terminate(self):
            pass

        def wait(self, t=None):
            return 0

        def kill(self):
            pass

    def session_on():
        sessions.ssh_sessions[H] = {"p": FakeP(), "cong": 0, "ma": "m", "phien": base, "het": int(time.time()) + 3600, "han": 3600, "thay": False, "luc": time.time()}

    def host_session(name, token=None, exp=None):
        hx("new-session", "-d", "-s", name, "-x", "80", "-y", "20")
        if token:
            hx("set-environment", "-t", f"={name}", "GITLAB_LOGIN_TOKEN", token)  # token giả: lên argv của test cũng được
            hx("set-environment", "-t", f"={name}", "GITLAB_LOGIN_EXPIRES", str(exp))

    def log() -> str:
        f = TMP / "nk.log"
        return f.read_text(encoding="utf-8") if f.exists() else ""

    now = int(time.time())
    future, past = now + 3600, now - 120
    other = "jig-ffffffff-" + base + "-5"
    try:
        ports.pid_master = lambda h: 4242
        remote_run.ssh_remote = host_run
        session_on()
        tx("new-session", "-d", "-s", base, "-n", "t", "-x", "120", "-y", "40", "sleep 600")
        tx("new-window", "-t", f"={base}:", "-n", "t", "sleep 600")
        tabs = (mac_tmux.ssh_tmux() or {}).get(base, [])
        n1, n2 = (host_tmux.host_tmux_name(H, t["pane"]) for t in tabs[:2])
        host_session(n1, "glt-FAKE-71-zz", future)
        host_session(n2, "glt-FAKE-71-zz", future)  # tab 2 mượn token của tab 1
        host_session(p + "903", "glt-FAKE-71-zz", future)  # phiên bỏ dở từ lần trước, cùng token
        host_session(p + "900", "glt-FAKE-72-zz", future)
        host_session(p + "901", "glt-FAKE-73-zz", past)
        host_session(p + "902")
        host_session(other, "glt-FAKE-79-zz", future)
        all_names = {n1, n2, p + "900", p + "901", p + "902", p + "903", other}
        check(C, "dựng đủ hai tab ở «Mac» và bảy phiên ở «Host»", len(tabs) == 2 and host_names() == all_names, [tabs, host_names()])
        argv0, out0 = len(gl_calls()), len(gl_out())

        # ✕ một tab không phải tab cuối: chỉ tắt phiên của tab đó, token còn dùng chung nên không logout
        r = route("POST", "/ssh/tab", {"host": H, "lam": "dong", "id": tabs[0]["id"]})
        time.sleep(0.5)
        check(C, "✕ tab không phải tab cuối: không logout, chỉ phiên của tab đó bị tắt",
              r == {"ok": True} and gl_out()[out0:] == [] and "logout" not in gl_calls()[argv0:] and host_names() == all_names - {n1}, [r, gl_out()[out0:], host_names()])

        # Detach tab cuối (POST /ssh/tat không tren_host): ngắt Phiên, phiên Host sống, không logout
        r = route("POST", "/ssh/tat", {"host": H})
        time.sleep(0.5)
        check(C, "Detach tab cuối (Disconnect, Host có tmux): không logout, phiên trên Host còn nguyên",
              r == {"ok": True} and H not in sessions.ssh_sessions and gl_out()[out0:] == [] and host_names() == all_names - {n1}, [r, gl_out()[out0:]])

        # Hết giờ (mac_tmux gọi ssh_close với lý do hết hạn): không logout
        session_on()
        r = sessions.ssh_close(H, "m", "hết hạn")
        time.sleep(0.5)
        check(C, "hết giờ: không logout, phiên trên Host còn nguyên", r == {"ok": True} and gl_out()[out0:] == [] and host_names() == all_names - {n1}, gl_out()[out0:])
        check(C, "không lệnh thu hồi nào được gửi Host trong ba ca trên", not any("logout" in x for x in ran), [x[:80] for x in ran])

        # End on Host khi Host không trả lời: báo lỗi, không ngắt, không báo đã đăng xuất; nhật ký loi
        session_on()
        mute.append(1)
        r = route("POST", "/ssh/tat", {"host": H, "tren_host": True})
        mute.clear()
        check(C, "Host không trả lời: End on Host báo lỗi, KHÔNG gitlab=ok (không «signed out»), không ngắt, không logout; nhật ký SSH-GITLAB-THOAT loi",
              bool(r.get("loi")) and r.get("gitlab") != "ok" and H in sessions.ssh_sessions and gl_out()[out0:] == [] and f"SSH-GITLAB-THOAT {H} loi" in log(), [r, log()[-300:]])

        # End on Host (cũng là ✕ tab cuối: trang gửi cùng POST): mỗi token còn hạn khác nhau logout đúng một lần, TRƯỚC khi tắt phiên; phiên Mac khác không đụng
        ran.clear()
        r = route("POST", "/ssh/tat", {"host": H, "tren_host": True})
        got = gl_out()[out0:]
        live = len(all_names - {n1})
        check(C, "End on Host: logout đúng hai token khác nhau còn hạn (71 chung ba phiên, 72), không token hết hạn, không token của Mac khác; mỗi lần logout mọi phiên còn sống",
              sorted(got) == [f"71 s={live}", f"72 s={live}"], [got, live])
        kill_i = next((i for i, x in enumerate(ran) if "kill-session" in x), -1)
        out_i = next((i for i, x in enumerate(ran) if "logout" in x), -1)
        check(C, "End on Host: lệnh thu hồi gửi Host trước lệnh tắt; sau đó chỉ còn phiên của Mac khác; ngắt Phiên; trả gitlab=ok",
              0 <= out_i < kill_i and host_names() == {other} and H not in sessions.ssh_sessions and r == {"ok": True, "gitlab": "ok"}, [out_i, kill_i, host_names(), r])
        calls = gl_calls()[argv0:]
        check(C, "gitlab-login giả chỉ nhận đối số logout (token không lên argv); lệnh gửi Host không chứa token",
              calls == ["logout", "logout"] and not any("glt-FAKE" in x for x in ran), calls)
        lg = log()
        check(C, "nhật ký SSH-GITLAB-THOAT <host> ok đúng một dòng, không token", lg.count(f"SSH-GITLAB-THOAT {H} ok") == 1 and "glt-FAKE" not in lg, lg[-300:])

        # GitLab từ chối thu hồi (gitlab-login in «HTTP 500», vẫn thoát 0): gitlab=loi, vẫn tắt như trước
        session_on()
        host_session(p + "904", "glt-FAKE-74-zz", future)
        (TMP / "gl-thoat-mode").write_text("loi", encoding="utf-8")
        o1 = len(gl_out())
        r = route("POST", "/ssh/tat", {"host": H, "tren_host": True})
        check(C, "GitLab từ chối thu hồi: trả gitlab=loi (không «signed out»), vẫn tắt phiên; nhật ký loi",
              r == {"ok": True, "gitlab": "loi"} and gl_out()[o1:] == ["74 s=2"] and host_names() == {other} and log().count(f"SSH-GITLAB-THOAT {H} loi") == 2, [r, gl_out()[o1:]])
        (TMP / "gl-thoat-mode").unlink(missing_ok=True)

        # Không token nào còn hạn: không logout, không nhật ký, không trường gitlab
        session_on()
        host_session(p + "905", "glt-FAKE-75-zz", past)
        o1, l1 = len(gl_out()), log().count("SSH-GITLAB-THOAT")
        r = route("POST", "/ssh/tat", {"host": H, "tren_host": True})
        check(C, "không token còn hạn: không logout, không nhật ký thu hồi, phản hồi như cũ", r == {"ok": True} and gl_out()[o1:] == [] and log().count("SSH-GITLAB-THOAT") == l1, r)
    finally:
        tx("kill-server")
        hx("kill-server")
        config.SSH_BIN, config.TMUX = saved[0], saved[1]
        ports.pid_master, remote_run.ssh_remote = saved[3], saved[4]
        if saved[5] is None:
            sessions.ssh_sessions.pop(H, None)
        else:
            sessions.ssh_sessions[H] = saved[5]
        if saved[2] is None:
            os.environ.pop("TMUX_TMPDIR", None)
        else:
            os.environ["TMUX_TMPDIR"] = saved[2]


# AC-648: tiến trình con mang Jig (hay jig-fork) đổi Workspace/Project thật (cau.workspaces, cau.project) trong DEVOPS_TOOL_HOME tạm, rồi in lệnh Host
# của tab. Chạy riêng vì DEVOPS_TOOL_HOME (jig_cfg.ROOT) đọc lúc nạp: tiến trình test này không được ghi vào workspace.json thật của máy.
CHILD_648 = r"""
import json, sys
import du_an
from cau import config, project, workspaces
from man.ssh.cau import host_tmux, terminal
H, D, mode = sys.argv[1], sys.argv[2], sys.argv[3]
def snap():
    return {"prefix": host_tmux.host_tmux_prefix(H), "ten": host_tmux.host_tmux_name(H, "%21"), "lenh": host_tmux.script_host_tmux(H, D),
            "claude": host_tmux.script_host_tmux(H, D, True), "cmd": terminal.host_command_text(H, D), "dn": host_tmux.script_host_tmux(H, D, login=True),
            "da": du_an.selected()["ma"], "ws": workspaces.saved()["ma"]}
out = {"dk": str(config.SSH_CONTROL_DIR)}
if mode == "doi":
    out["s"] = [snap()]
    a = workspaces.store({"ten": "WS A", "mau": 1, "du_an": ["pay"], "cong_cu": ["ssh"]}).get("ma")
    b = workspaces.store({"ten": "WS B", "mau": 2, "du_an": ["pay", "tool"], "cong_cu": ["ssh"]}).get("ma")
    out["ma"] = [a, b]
    out["r"] = []
    for step in (lambda: workspaces.switch(a), lambda: workspaces.switch(b, "tool"), lambda: project.changed("pay"), lambda: workspaces.switch("")):
        out["r"].append(bool(step().get("ok")))
        out["s"].append(snap())
elif mode == "fork":
    out["s"] = [snap()]
    out["ds"] = host_tmux.script_host_tmux_list(H, "")
    out["thoat"] = host_tmux.script_host_gitlab_logout(H)
print(json.dumps(out))
"""


def ac648() -> None:
    C = "AC-648"
    H = "dev-app-01"
    (TMP / "bin").mkdir(exist_ok=True)
    GL.write_text(FAKE_GL.replace("__D__", shlex.quote(str(TMP))), encoding="utf-8")
    GL.chmod(0o755)
    for name in ("gl-fmt", "gl-uri", "gl-code", "gl-thoat", "gl-thoat-mode"):
        (TMP / name).unlink(missing_ok=True)
    (TMP / "gl-mode").write_text("ok", encoding="utf-8")
    p = host_tmux.host_tmux_prefix(H)  # Jig: $CAU_SSH_DK = TMP/dk, may-id ở TMP
    home = TMP / "home-648"
    (home / "a").mkdir(parents=True, exist_ok=True)
    goc = TMP / "goc-648"
    (goc / ".skills/jenkins/scripts").mkdir(parents=True, exist_ok=True)
    (goc / ".skills/jenkins/scripts/jenkins.py").write_text("")
    rp = lambda ma, *ten: {t: {"nhom": "nhom-" + ma, "jenkins": f"{ma}/{{env}}/{t}", "gitlab": f"g/{ma}/{t}"} for t in ten}
    (goc / "du-an.json").write_text(json.dumps({"dang": "pay", "ghi_de": {}, "ds": [
        {"ma": "pay", "ten": "Pay", "sm_tag": "tag-pay", "envs": ["SIT", "UAT"], "gitlab_nhom": "g/pay", "repos": rp("pay", "svc")},
        {"ma": "tool", "ten": "Tool", "sm_tag": "tag-tool", "envs": ["DEV", "UAT"], "gitlab_nhom": "g/tool", "repos": rp("tool", "svc")}]}), encoding="utf-8")
    src = (ROOT / "build-app.sh").read_text(encoding="utf-8")
    fm, dm = re.search(r'F="\$HOME/([^"]+)"', src), re.search(r"CAU_SSH_DK=\$F/(\S+)", src)
    fork_dk = home / fm.group(1) / dm.group(1) if fm and dm else None

    def child(mode: str, dk) -> dict:
        env = clean_env("JIG_DU_AN", "CAU_SSH_DK")
        env.update(HOME=str(home), DEVOPS_TOOL_HOME=str(goc), PYTHONPATH=str(ROOT), CAU_MA_TEP=str(TMP / "cfg-648/ma.json"),
                   CAU_KHOA_APP_TEP=str(TMP / "cfg-648/app.khoa"), JIG_SECURITY_BIN=str(ROOT / "tests/fake_security.py"), JIG_KEYCHAIN=str(TMP / "jig-648.keychain"))
        if dk is not None:
            env["CAU_SSH_DK"] = str(dk)
        r = subprocess.run([sys.executable, "-c", CHILD_648, H, str(home / "a"), mode], cwd=str(ROOT), env=env, capture_output=True, text=True, timeout=60)
        try:
            return json.loads(r.stdout.strip().splitlines()[-1])
        except (IndexError, ValueError):
            return {"loi": r.stderr[-400:]}

    # 1. Đổi Workspace và Project thật: tên phiên, lệnh Host (tab thường, tab Claude, lệnh terminal, lệnh đăng nhập của nút) không đổi
    d = child("doi", TMP / "dk")
    s = d.get("s") or []
    keys = ("prefix", "ten", "lenh", "claude", "cmd", "dn")
    check(C, "Workspace và Project đổi thật (A → B kèm Project tool → Project pay → All projects)",
          d.get("r") == [True] * 4 and len(s) == 5 and s[1]["ws"] == d["ma"][0] and s[2]["ws"] == d["ma"][1] and s[2]["da"] == "tool"
          and s[3]["da"] == "pay" and s[4]["ws"] == "", d.get("r") or d.get("loi"))
    check(C, "đổi Workspace/Project: tên phiên, prefix, lệnh Host (tab thường, tab Claude, lệnh terminal, lệnh đăng nhập) giữ nguyên từng bước",
          len(s) == 5 and all(x[k] == s[0][k] for x in s for k in keys) and s[0]["prefix"] == p,
          [k for k in keys if s and any(x[k] != s[0][k] for x in s)])
    check(C, "prefix chỉ gồm mã Mac và Host (không mã Project/Workspace)",
          re.fullmatch(rf"jig-[0-9a-f]{{8}}-{re.escape(machines.session_name(H))}-", p) is not None
          and not re.search(r"\bdu_an\b|\bworkspaces\b|import[^\n]*\bproject\b", (ROOT / "man/ssh/cau/host_tmux.py").read_text(encoding="utf-8")), p)

    # 2. jig-fork: CAU_SSH_DK riêng (build-app.sh, chỉ đọc) → may-id riêng → prefix khác
    jig_default = child("duong", None).get("dk")
    f = child("fork", fork_dk) if fork_dk else {}
    fs = (f.get("s") or [{}])[0]
    check(C, "build-app.sh: fork có CAU_SSH_DK riêng, may-id nằm ở thư mục khác Jig (~/.config/fa-cau)",
          fork_dk is not None and jig_default == str(home / ".config/fa-cau/ssh") and f.get("dk") == str(fork_dk)
          and Path(jig_default).parent != fork_dk.parent and (fork_dk.parent / "may-id").is_file(), [jig_default, f.get("dk")])
    pf = fs.get("prefix", "")
    check(C, "fork: prefix khác Jig, không phải tiền tố của nhau; lệnh Host, danh sách phiên, lệnh thu hồi của fork chỉ mang prefix fork",
          pf and pf != p and not pf.startswith(p) and not p.startswith(pf) and shlex.quote(pf) in fs.get("lenh", "")
          and shlex.quote(p) not in fs.get("lenh", "") and shlex.quote(pf) in f.get("ds", "") and shlex.quote(pf) in f.get("thoat", "")
          and p not in fs.get("lenh", "") + f.get("ds", "") + f.get("thoat", ""), [p, pf])

    # 3. tmux thật trên «Host» (-L jig dùng chung cho Jig và fork như khi cùng tài khoản Host)
    real_tmux = shutil.which("tmux")
    if not real_tmux:
        check(C, "máy chạy test có tmux (ca tmux thật)", False)
        return
    tbin = TMP / "tbin-648"
    tbin.mkdir(exist_ok=True)
    (tbin / "tmux").write_text(f"#!/bin/sh\nprintf '%s\\n' \"$*\" >> {shlex.quote(str(TMP / 'tmux-argv-648'))}\nexec {shlex.quote(real_tmux)} \"$@\"\n")
    (tbin / "tmux").chmod(0o755)
    env = {"PATH": f"{tbin}:{TMP / 'bin'}:/usr/local/bin:/usr/bin:/bin", "HOME": str(home), "SHELL": "/bin/sh", "TMUX_TMPDIR": str(TMP), "LANG": "C.UTF-8"}
    outer = [real_tmux, "-L", "ngoai-648", "-f", "/dev/null"]
    inner = [real_tmux, "-L", host_tmux.HOST_TMUX_SOCK]

    def tx(argv, **kw):
        return subprocess.run(argv, env=env, capture_output=True, text=True, timeout=10, **kw)

    def sessions() -> dict:
        out = tx([*inner, "list-sessions", "-F", "#{session_name} #{session_attached}"]).stdout
        return dict(line.split(" ", 1) for line in out.splitlines() if " " in line)

    def open_tab(num: int, script: str, prefix: str) -> str:
        f = TMP / f"lenh-648-{prefix[4:12]}-{num}"
        f.write_text(script, encoding="utf-8")
        tx([*outer, "new-window", "-t", "=o:", f"exec /bin/sh -c \"$(cat {shlex.quote(str(f))})\" jig {num}"], check=True)
        name = prefix + str(num)
        wait(lambda: sessions().get(name) == "1", 15)
        return name

    def detach(name: str) -> None:
        tx([*inner, "detach-client", "-s", f"={name}"])
        wait(lambda: sessions().get(name) == "0", 5)

    def token_of(name: str) -> str:
        out = tx([*inner, "show-environment", "-t", f"={name}", "GITLAB_LOGIN_TOKEN"]).stdout.strip()
        return out.removeprefix("GITLAB_LOGIN_TOKEN=") if out.startswith("GITLAB_LOGIN_TOKEN=glt-") else ""

    def pid_of(name: str) -> str:
        return tx([*inner, "display-message", "-p", "-t", f"={name}:", "#{pane_pid}"]).stdout.strip()

    lenh = lambda i: s[i]["lenh"] if len(s) == 5 else host_tmux.script_host_tmux(H, str(home / "a"))
    dn = lambda i: s[i]["dn"] if len(s) == 5 else host_tmux.script_host_tmux(H, str(home / "a"), login=True)  # AC-672: login chỉ ở lệnh của nút
    try:
        tx([*outer, "new-session", "-d", "-s", "o", "-x", "120", "-y", "30", "sleep 600"], check=True)
        start = len(gl_calls())
        # Jig, Workspace A: tab 21 đăng nhập một lần (lệnh có pha đăng nhập, như khi bấm nút AC-673)
        t21 = open_tab(21, dn(1), p)
        time.sleep(1)  # respawn-pane chạy ngay sau attach: đọc pane_pid của shell đã dựng lại
        tok21, pid21 = token_of(t21), pid_of(t21)
        check(C, "Jig tab 21 (Workspace A): login 1 lần, phiên mang token", gl_asks(start) == ["login"] and tok21.startswith("glt-FAKE-"), [gl_calls()[start:], tok21[:10]])
        # Đổi sang Workspace B / Project tool rồi Reconnect cùng pane: cùng phiên, không login, shell cũ giữ nguyên
        detach(t21)
        names_before = sorted(sessions())
        open_tab(21, lenh(2), p)
        check(C, "sau đổi Workspace: list-sessions không có tên mới, Reconnect nối đúng phiên cũ, không login, không dựng lại shell, token giữ nguyên",
              sorted(sessions()) == names_before == [t21] and sessions().get(t21) == "1" and gl_asks(start) == ["login"]
              and pid_of(t21) == pid21 != "" and token_of(t21) == tok21, [sorted(sessions()), names_before, gl_calls()[start:]])
        # Đổi Project trong Workspace B: tab mới mượn token của tab 21 (cùng prefix), không login
        t22 = open_tab(22, lenh(3), p)
        check(C, "sau đổi Project: tab mới cùng prefix, mượn token của tab 21, không login lại",
              sessions().get(t22) == "1" and gl_asks(start) == ["login"] and token_of(t22) == tok21, [sorted(sessions()), gl_calls()[start:]])
        # jig-fork mở Host đó, cùng số pane 21 (fork có tmux Mac riêng nên số pane có thể trùng): phiên Jig 21 đang không ai nối và nhận được
        detach(t21)
        before_fork = len(gl_calls())
        f21 = open_tab(21, fs.get("dn", ""), pf) if pf else ""
        check(C, "fork cùng số pane: phiên riêng tên fork, không nối/nhận/đổi tên phiên Jig (vẫn không ai nối)",
              bool(pf) and sessions().get(f21) == "1" and sessions().get(t21) == "0" and sessions().get(t22) == "1" and len(sessions()) == 3, sorted(sessions()))
        tokf = token_of(f21)
        check(C, "fork login riêng (gitlab-login giả được gọi login thêm 1 lần), không mượn token của Jig dù Jig còn ~2 giờ",
              gl_asks(before_fork) == ["login"] and tokf.startswith("glt-FAKE-") and tokf != tok21 and token_of(t21) == token_of(t22) == tok21,
              [gl_calls()[before_fork:], tokf[:12], tok21[:12]])
        # Danh sách phiên và thu hồi của fork không đọc phiên Jig
        listed = subprocess.run(["/bin/sh", "-c", f.get("ds", "exit 1")], env=env, capture_output=True, text=True, timeout=10).stdout.split()
        out0 = len(gl_out())
        subprocess.run(["/bin/sh", "-c", f.get("thoat", "exit 1")], env=env, capture_output=True, text=True, timeout=30)
        nf = tokf.removeprefix("glt-FAKE-").removesuffix("-zz")
        check(C, "fork liệt kê chỉ phiên fork; thu hồi của fork chỉ logout token fork, phiên Jig còn token",
              listed == [f21] and [x.split(" ")[0] for x in gl_out()[out0:]] == [nf] and token_of(t21) == tok21, [listed, gl_out()[out0:]])
        targv = (TMP / "tmux-argv-648").read_text(encoding="utf-8") if (TMP / "tmux-argv-648").exists() else ""
        check(C, "token không lên argv của tmux hay gitlab-login (Jig và fork)", "glt-FAKE-" not in targv and not any("glt-FAKE-" in c for c in gl_calls()))
    finally:
        tx([*outer, "kill-server"])
        tx([*inner, "kill-server"])


# AC-646 (FR-301, C-G1, C-G5): token GitLab không ra khỏi Host. Chạy cả luồng AC-642..647 qua route thật của cầu, rồi quét mọi chỗ token có thể lọt.
# Token giả (glt-FAKE-<n>-zz) chỉ được nằm ở env của phiên trên Host và shell trong đó. Không được có ở: argv (Mac: lớp ghi argv của tmux Mac, ssh giả,
# lệnh hỏi Host, open giả; Host: lớp ghi argv của tmux và các lệnh nhỏ awk/sort/…, gitlab-login giả, claude giả; cả máy: ps lấy mẫu mỗi 0,1 giây),
# show-environment -g của -L jig, env của phiên có prefix khác (Mac khác mở tab thường, Mac khác login hỏng, người khác), tệp dưới $CAU_SSH_DK (kể cả
# tệp lenh-<hash> của tab Claude), nhật ký cầu, jig-thao-tac.jsonl, /ssh/trang-thai, màn của pane ở Mac và trên Host. keychain.py không được gọi.
FAKE_TOKEN = "glt-FAKE-"


def ac646() -> None:
    C = "AC-646"
    H = "prod-app-01"  # Host mang nhãn PROD: tự login không đọc Setup hay Keychain dù là PROD
    import threading

    import keychain
    from man.ssh.cau import ports, remote_run, sessions
    (TMP / "bin").mkdir(exist_ok=True)
    GL.write_text(FAKE_GL.replace("__D__", shlex.quote(str(TMP))), encoding="utf-8")
    GL.chmod(0o755)
    for name in ("gl-fmt", "gl-uri", "gl-code", "gl-thoat", "gl-thoat-mode"):
        (TMP / name).unlink(missing_ok=True)
    (TMP / "gl-mode").write_text("ok", encoding="utf-8")
    p = host_tmux.host_tmux_prefix(H)

    # 1. Tĩnh: mã cầu SSH không nạp keychain, không gọi security; lệnh Host không nói tới Keychain; trang không đọc biến token
    py = {str(f.relative_to(ROOT)): f.read_text(encoding="utf-8") for d in ("man/ssh/cau", "nguon/ssh") for f in sorted((ROOT / d).glob("*.py"))}  # AC-714: cả nguon/ssh
    kc = [n for n, s in py.items() if re.search(r"^\s*(import|from)\s+keychain\b|\bkeychain\.\w+\(|/usr/bin/security|JIG_SECURITY_BIN", s, re.M)]
    scripts = [host_tmux.script_host_tmux(H, SRV), host_tmux.script_host_tmux(H, SRV, True), host_tmux.script_host_tmux(H, SRV, "nguy"),
               host_tmux.script_host_gitlab_logout(H), terminal.terminal_command(H, SRV), terminal.terminal_command(H, SRV, True, via_file=True)]
    check(C, "man/ssh/cau và nguon/ssh không nạp keychain, không gọi security; lệnh Host và lệnh tab không chứa keychain/security, không set-environment",
          not kc and not any(w in s for s in scripts for w in ("keychain", "security ", "set-environment")), kc)
    page = [str(f.relative_to(ROOT)) for f in (ROOT / "man/ssh/trang").rglob("*") if f.is_file() and f.suffix in (".js", ".html", ".css")
            and re.search(r"GITLAB_LOGIN_TOKEN|glt-", f.read_text(encoding="utf-8", errors="replace"))]
    check(C, "trang SSH không đọc hay hiện biến token (GITLAB_LOGIN_TOKEN, glt-)", not page, page)

    real_tmux = shutil.which("tmux")
    if not real_tmux:
        check(C, "máy chạy test có tmux (ca tmux thật)", False)
        return

    # 2. Lớp ghi argv. Host: tmux và các lệnh nhỏ lệnh Host dùng, đứng trước PATH thật (không /usr/local/bin: .203 có gitlab-login thật ở đó).
    # Mac: tmux của cầu (config.TMUX), ssh giả, open giả (CAU_GITLAB_MO), security giả (JIG_SECURITY_BIN). gitlab-login giả tự ghi argv (gl-argv).
    host_argv, mac_argv = TMP / "host-argv-646", TMP / "mac-argv-646"
    hw, ht, mb = TMP / "hw-646", TMP / "ht-646", TMP / "mb-646"

    def wrap(d: Path, name: str, real: str, log: Path) -> None:
        d.mkdir(exist_ok=True)
        (d / name).write_text(f"#!/bin/sh\nprintf '%s %s\\n' {name} \"$*\" >> {shlex.quote(str(log))}\nexec {shlex.quote(real)} \"$@\"\n", encoding="utf-8")
        (d / name).chmod(0o755)
    sys_path = f"{os.path.dirname(real_tmux)}:/usr/bin:/bin"
    for x in ("awk", "sort", "head", "cut", "sleep", "date", "od", "tr", "grep", "cat", "wc", "sed", "env", "ps"):
        found = shutil.which(x, path=sys_path)
        if found:
            wrap(hw, x, found, host_argv)
    if not (hw / "sh").exists():
        (hw / "sh").symlink_to("/bin/sh")
    wrap(ht, "tmux", real_tmux, host_argv)
    if not (ht / "gitlab-login").exists():
        (ht / "gitlab-login").symlink_to(GL)  # gitlab-login trần theo PATH Host có mặt (lệnh Host vẫn gọi giả qua CAU_GITLAB_LOGIN_LENH)
    wrap(mb, "tmux", real_tmux, mac_argv)
    # Login shell của «Host»: sh tương tác không đọc /etc/profile (profile có thể đưa /usr/local/bin lên trước, gõ trần sẽ gọi gitlab-login thật)
    vao = hw / "vao"
    vao.write_text("#!/bin/sh\nexec /bin/sh\n", encoding="utf-8")
    vao.chmod(0o755)
    hpath = f"{ht}:{hw}:{sys_path}"
    hhome = TMP / "home-646"
    hhome.mkdir(exist_ok=True)
    tdir = TMP / "t646"
    tdir.mkdir(exist_ok=True)
    henv = {"PATH": hpath, "SHELL": str(vao), "HOME": str(hhome), "ENV": "", "TERM": "xterm-256color", "LANG": "C.UTF-8", "TMUX_TMPDIR": str(tdir)}
    # ssh giả: ghi argv, bỏ tới -t, chạy lệnh Host tại chỗ với env sạch như phiên ssh mới (không TMUX của «Mac», không biến của người chạy test)
    fake_ssh = mb / "ssh"
    fake_ssh.write_text("#!/bin/sh\n" + f"printf '%s\\n' \"ssh $*\" >> {shlex.quote(str(mac_argv))}\n"
                        "while [ $# -gt 0 ] && [ \"$1\" != -t ]; do shift; done; [ $# -ge 2 ] || exit 0; shift 2\ncd /\n"
                        "exec /usr/bin/env -i " + " ".join(f"{k}={shlex.quote(v)}" for k, v in henv.items()) + " /bin/sh -c \"$*\"\n", encoding="utf-8")
    fake_ssh.chmod(0o755)
    fake_open = mb / "open"
    fake_open.write_text(f"#!/bin/sh\nprintf '%s\\n' \"open $*\" >> {shlex.quote(str(mac_argv))}\n", encoding="utf-8")
    fake_open.chmod(0o755)
    sec_argv = TMP / "security-argv-646"
    fake_sec = mb / "security"
    fake_sec.write_text(f"#!/bin/sh\nprintf '%s\\n' \"$*\" >> {shlex.quote(str(sec_argv))}\nexit 44\n", encoding="utf-8")
    fake_sec.chmod(0o755)
    # claude giả: ghi đối số và TÊN biến GITLAB_LOGIN_* nó thấy (không giá trị)
    clog = TMP / "claude-646"
    fake_claude = TMP / "bin" / "claude-gia-646"
    fake_claude.write_text("#!/bin/sh\nPATH=/usr/bin:/bin\nv=$(env | awk -F= '/^GITLAB_LOGIN_/ { print $1 }' | sort | tr '\\n' ' ')\n"
                           f"printf 'args=%s vars=%s\\n' \"$*\" \"$v\" >> {shlex.quote(str(clog))}\nexec sleep 600\n", encoding="utf-8")
    fake_claude.chmod(0o755)

    # ps lấy mẫu argv của mọi tiến trình trong suốt luồng: bắt cả lệnh không qua lớp ghi (sh -c, python, …)
    seen_ps, stop = [], threading.Event()

    def sample() -> None:
        while not stop.is_set():
            try:
                out = subprocess.run(["ps", "-A", "-ww", "-o", "args="], capture_output=True, text=True, timeout=5, env=clean_env()).stdout
                seen_ps.extend(line for line in out.splitlines() if FAKE_TOKEN in line)
            except (OSError, subprocess.TimeoutExpired):
                pass
            stop.wait(0.1)
    sampler = threading.Thread(target=sample, daemon=True)

    # keychain.py: gián điệp mọi hàm của keychain (cả _…), forget trước ca (AC-714); vào là ghi lại rồi báo lỗi; security giả cho tiến trình con
    kc_calls = []
    kc_names = sorted(n for n, f in vars(keychain).items() if inspect.isfunction(f) and f.__module__ == keychain.__name__)
    kc_forget = all(callable(getattr(keychain, n, None)) for n in ("info", "forget"))
    check("AC-714", "keychain có info và forget (AC-502)", kc_forget, kc_names)
    kc_saved = {n: getattr(keychain, n) for n in kc_names}

    def kc_spy(name):
        def f(*a, **k):
            kc_calls.append(name)
            raise keychain.KeychainError("AC-646: keychain không được gọi")
        return f

    env_saved = {k: os.environ.get(k) for k in ("TMUX_TMPDIR", "CAU_GITLAB_MO", "JIG_SECURITY_BIN")}
    saved = config.SSH_BIN, config.TMUX, ports.pid_master, remote_run.ssh_remote, sessions.ssh_sessions.get(H), host_tmux.CLAUDE_COMMAND, host_tmux.CLAUDE_SKIP, host_tmux.mac_id
    clean = clean_env()
    T = [real_tmux, "-L", config.SSH_SOCK, "-f", "/dev/null"]
    HX = [real_tmux, "-u", "-L", host_tmux.HOST_TMUX_SOCK, "-f", "/dev/null"]
    base = machines.session_name(H)
    sent = []

    def tx(*a):
        return subprocess.run([*T, *a], capture_output=True, text=True, timeout=10, env={**clean, "SHELL": "/bin/sh", "TMUX_TMPDIR": str(tdir)})

    def hx(*a):
        return subprocess.run([*HX, *a], capture_output=True, text=True, timeout=10, env=henv)

    def host_run(host, script, stdin_data=b"", limit=25):  # remote_run.ssh_remote giả: ghi lệnh như argv của ssh, chạy tại chỗ với env «Host»
        sent.append(script)
        r = subprocess.run(["/bin/sh", "-c", script], capture_output=True, timeout=limit, env=henv)
        return r.stdout, ""

    class FakeP:
        def poll(self):
            return None

        def terminate(self):
            pass

        def wait(self, t=None):
            return 0

        def kill(self):
            pass

    def host_names() -> list:
        return hx("list-sessions", "-F", "#{session_name}").stdout.split()

    def attached(name: str) -> bool:
        return hx("display-message", "-p", "-t", f"={name}:", "#{session_attached}").stdout.strip() not in ("", "0")

    def token_of(name: str) -> str:
        out = hx("show-environment", "-t", f"={name}", "GITLAB_LOGIN_TOKEN").stdout.strip()
        return out.removeprefix("GITLAB_LOGIN_TOKEN=") if out.startswith("GITLAB_LOGIN_TOKEN=") else ""

    def mac_tabs() -> list:
        return (mac_tmux.ssh_tmux() or {}).get(base, [])

    def logins() -> int:
        return gl_asks().count("login")

    def read(f: Path) -> str:
        return f.read_text(encoding="utf-8", errors="replace") if f.exists() else ""

    try:
        sampler.start()
        if kc_forget:
            keychain.forget()  # AC-714: trước khi gài (sau đó forget cũng là gián điệp); đệm ấm thì đường đọc _nho không qua hàm nào
        for n in kc_names:
            setattr(keychain, n, kc_spy(n))
        os.environ.update(TMUX_TMPDIR=str(tdir), CAU_GITLAB_MO=str(fake_open), JIG_SECURITY_BIN=str(fake_sec))
        config.SSH_BIN, config.TMUX = str(fake_ssh), str(mb / "tmux")
        ports.pid_master = lambda h: 4242
        remote_run.ssh_remote = host_run
        host_tmux.CLAUDE_COMMAND, host_tmux.CLAUDE_SKIP = str(fake_claude), str(fake_claude) + " --dangerously-skip-permissions"
        config.SSH_CONTROL_DIR.mkdir(parents=True, exist_ok=True)
        sessions.ssh_sessions[H] = {"p": FakeP(), "cong": 0, "ma": "m", "phien": base, "het": int(time.time()) + 3600, "han": 3600, "thay": False, "luc": time.time()}

        # 3. Mac này: tab 1 (login), tab 2 (POST /ssh/tab moi: mượn), tab Claude (POST /ssh/tab claude: mượn, lệnh Host qua tệp lenh-<hash> khi dài)
        tx("new-session", "-d", "-s", base, "-n", "t", "-x", "120", "-y", "40", "sleep 600")
        tx(*host_tmux.HOST_MARK_HOOK)
        w1, p1 = tx("display-message", "-p", "-t", f"={base}:", "#{window_id} #{pane_id}").stdout.split()
        n0 = logins()
        tx("respawn-pane", "-k", "-t", w1, terminal.terminal_command(H, "", login=True))  # AC-672: tab 1 đăng nhập bằng lệnh của nút
        t1 = host_tmux.host_tmux_name(H, p1)
        ok1 = wait(lambda: token_of(t1).startswith(FAKE_TOKEN) and attached(t1), 20)
        tok = token_of(t1)
        r2 = route("POST", "/ssh/tab", {"host": H, "lam": "moi"})
        wait(lambda: len(mac_tabs()) >= 2, 5)
        tab2 = next((t for t in mac_tabs() if t["id"] != w1), {})
        t2 = host_tmux.host_tmux_name(H, tab2.get("pane", "%0"))
        ok2 = wait(lambda: token_of(t2) == tok and attached(t2), 20)
        r3 = route("POST", "/ssh/tab", {"host": H, "lam": "claude"})
        t3 = host_tmux.host_tmux_name(H, r3.get("pane", "%0"))
        ok3 = wait(lambda: token_of(t3) == tok and attached(t3) and read(clog) != "", 25)
        check(C, "luồng chạy thật: tab 1 login một lần, tab 2 và tab Claude mượn đúng token đó; claude giả chạy, thấy biến token trong env (tên, không giá trị)",
              ok1 and ok2 and ok3 and logins() - n0 == 1 and r2 == {"ok": True} and r3.get("ok") and "GITLAB_LOGIN_TOKEN" in read(clog),
              [ok1, ok2, ok3, gl_calls()[-6:], r2, r3, read(clog)[-200:]])

        # Mac khác dùng chung tài khoản Host: một tab mở thường (không đăng nhập), một tab đăng nhập hỏng (Deny). Thêm một phiên tmux của người khác
        tx("new-session", "-d", "-s", "macb", "-n", "t", "-x", "120", "-y", "40", "sleep 600")
        host_tmux.mac_id = lambda: "eeeeeeee"
        try:
            pb = host_tmux.host_tmux_prefix(H)
            cmd_off = terminal.terminal_command(H, "")
            cmd_on = terminal.terminal_command(H, "", login=True)
        finally:
            host_tmux.mac_id = saved[7]
        other = []
        for cmd, mode in ((cmd_off, "ok"), (cmd_on, "fail")):
            (TMP / "gl-mode").write_text(mode, encoding="utf-8")
            wb, pnb = tx("new-window", "-P", "-F", "#{window_id} #{pane_id}", "-t", "=macb:", "-n", "t", "sleep 600").stdout.split()
            tx("respawn-pane", "-k", "-t", wb, cmd)
            other.append(pb + pnb.lstrip("%"))
            wait(lambda: attached(other[-1]), 20)
        (TMP / "gl-mode").write_text("ok", encoding="utf-8")
        hx("new-session", "-d", "-s", "nguoi-khac-646", "-x", "80", "-y", "20")
        check(C, "Mac khác: tab mở thường và tab login hỏng đều vào phiên prefix của Mac đó", pb != p and all(attached(x) for x in other), [pb, other, host_names()])

        # Nút «Sign in again» (AC-673) ở tab 2 khi token của Mac này đã hết hạn (chỉ đổi số hạn): lệnh tab chạy lại, login ở sh ngoài, token mới vào env phiên tab 2
        for x in (t1, t2, t3):
            hx("set-environment", "-t", f"={x}", "GITLAB_LOGIN_EXPIRES", str(int(time.time()) - 60))
        n1 = logins()
        rl = route("POST", "/ssh/tab", {"host": H, "lam": "gitlab-lai", "id": tab2.get("id", "")})
        ok = wait(lambda: logins() > n1 and token_of(t2).startswith(FAKE_TOKEN) and token_of(t2) != tok and attached(t2), 20)
        tok2 = token_of(t2)
        check(C, "Sign in again: chạy lại lệnh tab 2, gitlab-login giả login một lần, token mới vào env phiên tab 2", rl == {"ok": True, "lai": True} and ok
              and logins() - n1 == 1, [rl, gl_calls()[-3:]])
        time.sleep(1)
        # «Open GitLab sign-in»: open giả nhận link có user_code (không phải token)
        ro = route("POST", "/ssh/gitlab-mo", {"url": GL_URI + "?user_code=" + GL_CODE})
        check(C, "Open GitLab sign-in: open giả nhận đúng link có user_code", ro.get("ok") is True and f"open {GL_URI}?user_code={GL_CODE}" in read(mac_argv), ro)

        # 4. /ssh/trang-thai (thứ trang đọc) và GET /ssh/them-host: có mốc hạn (gh), không token
        wait(lambda: any((t.get("gh") or 0) > time.time() for t in (route("GET", "/ssh/trang-thai", {}).get("phien", {}).get(H) or {}).get("tabs", [])), 10)
        snap = json.dumps(route("GET", "/ssh/trang-thai", {}), ensure_ascii=False)
        info = json.dumps(route("GET", "/ssh/them-host", {}), ensure_ascii=False)
        check(C, "/ssh/trang-thai có tab mang gh (hạn token) mà không có token hay tên biến token; GET /ssh/them-host cũng vậy",
              '"gh": ' in snap and not any(w in s for s in (snap, info) for w in (FAKE_TOKEN, "GITLAB_LOGIN_TOKEN")), snap[:300])

        # 5. tmux «Host» (-L jig): môi trường chung không có biến GitLab; phiên của Mac này có token, phiên prefix khác không có
        g = hx("show-environment", "-g").stdout
        gopt = hx("show-options", "-g", "update-environment").stdout
        names = host_names()
        own = [x for x in names if x.startswith(p)]
        foreign = {x: token_of(x) for x in names if not x.startswith(p)}
        check(C, "show-environment -g của -L jig không có GITLAB_*/GIT_CONFIG_*, update-environment -g không có GITLAB",
              "GITLAB" not in g and "GIT_CONFIG" not in g and FAKE_TOKEN not in g and "GITLAB" not in gopt, [g[-200:], gopt])
        check(C, "phiên prefix khác (Mac mở thường, Mac login hỏng, người khác) không có GITLAB_LOGIN_TOKEN; phiên Mac này có",
              len(foreign) == 3 and not any(foreign.values()) and {t1, t2, t3} <= set(own) and all(token_of(x) == tok for x in (t1, t3)) and token_of(t2) == tok2,
              [{k: v[:12] for k, v in foreign.items()}, own])
        screens = {x: hx("capture-pane", "-p", "-J", "-S", "-200", "-t", f"={x}:").stdout for x in names}
        # 6. tmux «Mac»: môi trường, tuỳ chọn pane (@jig_gl, @jig_gh, …) và màn của từng tab không có token
        mg = tx("show-environment", "-g").stdout + "".join(tx("show-environment", "-t", f"={s}").stdout for s in (base, "macb"))
        panes = tx("list-panes", "-a", "-F", "#{pane_id}").stdout.split()
        mopt = "".join(tx("show-options", "-p", "-t", x).stdout for x in panes)
        mscr = "".join(tx("capture-pane", "-p", "-J", "-S", "-200", "-t", x).stdout for x in panes)
        check(C, "màn của phiên trên Host và của pane ở Mac (thứ trang hiện) không có token", not any(FAKE_TOKEN in s for s in screens.values()) and FAKE_TOKEN not in mscr,
              [k for k, s in screens.items() if FAKE_TOKEN in s])
        check(C, "tmux «Mac»: env chung, env phiên, tuỳ chọn pane không có token", FAKE_TOKEN not in mg + mopt and "@jig_gh" in mopt, mopt[-300:])

        # 7. End on Host: thu hồi (gitlab-login logout nhận token qua env), gl-thoat chỉ có số thứ tự token
        re_ = route("POST", "/ssh/tat", {"host": H, "tren_host": True})
        out = gl_out()
        check(C, "End on Host: thu hồi xong (gitlab=ok); gitlab-login giả chỉ nhận đối số logout",
              re_ == {"ok": True, "gitlab": "ok"} and out and all(re.fullmatch(r"\d+ s=\d*", x) for x in out) and "logout" in gl_calls(), [re_, out])

        # 8. Host không tmux: token chỉ trong sh bọc ngoài và login shell; logout chạy nền khi login shell thoát
        quick = hw / "dang-nhap-646"
        quick.write_text("#!/bin/sh\necho \"TOK=${GITLAB_LOGIN_TOKEN:+co}\"\n", encoding="utf-8")
        quick.chmod(0o755)
        o1 = len(gl_out())
        rp = subprocess.run(["/bin/sh", "-c", host_tmux.script_host_tmux(H, "", login=True), "jig", "7"], capture_output=True, text=True, timeout=30, cwd=str(TMP),
                            env={**henv, "PATH": str(hw), "SHELL": str(quick)})  # PATH không có tmux (/usr/bin có thể có)
        got = wait(lambda: len(gl_out()) > o1, 8)
        check(C, "Host không tmux: shell có token, logout khi thoát; token không ra stdout/stderr của tab", "TOK=co" in rp.stdout and got
              and FAKE_TOKEN not in rp.stdout + rp.stderr, [rp.stdout[-200:], rp.stderr[-200:], gl_out()[o1:]])
        time.sleep(0.5)
    finally:
        stop.set()
        if sampler.is_alive():
            sampler.join(timeout=10)
        tx("kill-server")
        hx("kill-server")
        for n, f in kc_saved.items():
            setattr(keychain, n, f)
        if kc_forget:
            keychain.forget()  # AC-714: không để đệm của ca sang nhóm sau
        for k, v in env_saved.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        config.SSH_BIN, config.TMUX, ports.pid_master, remote_run.ssh_remote = saved[:4]
        host_tmux.CLAUDE_COMMAND, host_tmux.CLAUDE_SKIP, host_tmux.mac_id = saved[5], saved[6], saved[7]
        if saved[4] is None:
            sessions.ssh_sessions.pop(H, None)
        else:
            sessions.ssh_sessions[H] = saved[4]
        (TMP / "gl-mode").write_text("ok", encoding="utf-8")

    # 9. Quét sau cùng
    hargv, margv = read(host_argv), read(mac_argv)
    check(C, "lớp ghi argv thật sự chạy: Host có attach và respawn-pane qua tmux, awk; Mac có ssh, respawn-pane của nút (tmux của cầu)",
          "tmux " in hargv and "attach" in hargv and "respawn-pane" in hargv and "awk " in hargv and "ssh " in margv and "respawn-pane" in margv, [hargv[:200], margv[:200]])
    leak = [x for x in hargv.splitlines() + margv.splitlines() + gl_calls() + read(clog).splitlines() + sent if FAKE_TOKEN in x]
    check(C, "argv không có token: tmux/lệnh nhỏ trên Host, gitlab-login giả, claude giả; tmux của cầu, ssh, open, lệnh hỏi Host ở Mac", not leak, leak[:3])
    check(C, "ps lấy mẫu suốt luồng: không tiến trình nào mang token trong argv", not seen_ps, seen_ps[:3])
    dk = [f for f in config.SSH_CONTROL_DIR.rglob("*") if f.is_file()]
    lenh = [f for f in dk if f.name.startswith("lenh-") and "gitlab" in read(f)]
    bad_files = [str(f.relative_to(config.SSH_CONTROL_DIR)) for f in dk if FAKE_TOKEN.encode() in f.read_bytes()]
    check(C, "tệp dưới $CAU_SSH_DK (kể cả lenh-<hash> có pha GitLab, mốc) không có token", lenh and not bad_files, [bad_files, [f.name for f in dk][:20]])
    nk, tt = read(TMP / "nk.log"), read(TMP / "tt.jsonl")
    check(C, "nhật ký cầu có SSH-GITLAB-LAI/THOAT/MO, cùng jig-thao-tac.jsonl, không token hay tên biến token",
          all(f"SSH-GITLAB-{w}" in nk for w in ("LAI", "THOAT", "MO")) and not any(w in nk + tt for w in (FAKE_TOKEN, "GITLAB_LOGIN_TOKEN")), nk[-300:])
    check(C, "keychain.py không bị gọi; security giả không chạy", not kc_calls and not sec_argv.exists(), [kc_calls, read(sec_argv)[:200]])
    check("AC-714", "gián điệp phủ mọi hàm của keychain, đệm đã forget trước ca", not kc_calls and "info" in kc_names, kc_calls)


def ac672() -> None:
    """AC-672 (D-G13, D-G15..G17): mở tab không bao giờ đăng nhập GitLab. tmux thật ở «Mac» (móc HOST_MARK_HOOK + móc ghi mọi tiêu đề pane) và ở «Host»
    (-L jig), ssh giả chạy lệnh Host tại chỗ, gitlab-login giả đếm lần gọi. Mở tab thường, tab Claude, tab Skip Permissions và tab trên Host không tmux qua đường
    thật của cầu (terminal.terminal_command, mac_tmux.claude_tab): giả không bị gọi login, không mốc jig:gl-* nào; tab Claude gõ claude ngay. Đối chứng: lệnh của
    nút (login=True) qua cùng đường thì có mốc gl-bat-dau và gọi login (bộ ghi nhạy)."""
    C = "AC-672"
    ac641(C)  # công tắc theo Host đã gỡ (D-G16)
    H = "uat-app-01"
    (TMP / "bin").mkdir(exist_ok=True)
    GL.write_text(FAKE_GL.replace("__D__", shlex.quote(str(TMP))), encoding="utf-8")
    GL.chmod(0o755)
    for name in ("gl-fmt", "gl-uri", "gl-code", "gl-cho"):
        (TMP / name).unlink(missing_ok=True)
    (TMP / "gl-mode").write_text("ok", encoding="utf-8")
    on = host_tmux.script_host_tmux(H, SRV)
    check(C, "lệnh mở tab (thường, Claude, Skip) không gọi k; chỉ lệnh login=True gọi", all("b || k" not in x and "then k;" not in x for x in
          (on, host_tmux.script_host_tmux(H, SRV, True), host_tmux.script_host_tmux(H, SRV, "nguy")))
          and "b || k" in host_tmux.script_host_tmux(H, SRV, login=True))
    real_tmux = shutil.which("tmux")
    if not real_tmux:
        check(C, "máy chạy test có tmux (ca tmux thật)", False)
        return
    hbin = TMP / "hbin-672"
    hbin.mkdir(exist_ok=True)
    for name, target in (("tmux", real_tmux), ("gitlab-login", str(GL))):
        if not (hbin / name).exists():
            (hbin / name).symlink_to(target)
    nbin = TMP / "nbin-672"  # Host không tmux: chỉ lệnh nhỏ, không tmux
    nbin.mkdir(exist_ok=True)
    for x in ("sh", "awk", "sort", "head", "cut", "sleep", "date", "od", "tr", "grep", "cat"):
        w = shutil.which(x, path="/usr/bin:/bin")
        if w and not (nbin / x).exists():
            (nbin / x).symlink_to(w)
    hhome = TMP / "home-672"
    hhome.mkdir(exist_ok=True)
    tdir = TMP / "t672"
    tdir.mkdir(exist_ok=True)
    clog = TMP / "claude-672"
    fake_claude = TMP / "bin" / "claude-gia-672"
    fake_claude.write_text("#!/bin/sh\nPATH=/usr/bin:/bin\nv=$(env | awk -F= '/^GITLAB_LOGIN_/ { print $1 }' | sort | tr '\\n' ' ')\n"
                           f"printf 'args=%s vars=%s\\n' \"$*\" \"$v\" >> {shlex.quote(str(clog))}\nexec sleep 600\n", encoding="utf-8")
    fake_claude.chmod(0o755)
    titles = TMP / "tieu-de-672"
    clean = clean_env()

    def fake_ssh(path: str) -> str:
        f = TMP / ("ssh-gia-672-" + str(abs(hash(path)) % 10000))
        f.write_text("#!/bin/sh\nwhile [ \"$1\" != -t ]; do shift; done; shift 2\n"
                     f"PATH={shlex.quote(path)}; SHELL=/bin/sh; HOME={shlex.quote(str(hhome))}; ENV=; TMUX_TMPDIR={shlex.quote(str(tdir))}; export PATH SHELL HOME ENV TMUX_TMPDIR\n"
                     "cd /\nexec /bin/sh -c \"$*\"\n")
        f.chmod(0o755)
        return str(f)
    with_tmux, no_tmux = fake_ssh(f"{hbin}:/usr/bin:/bin"), fake_ssh(str(nbin))
    saved = config.SSH_BIN, config.TMUX, os.environ.get("TMUX_TMPDIR"), host_tmux.CLAUDE_COMMAND, host_tmux.CLAUDE_SKIP
    config.SSH_BIN, config.TMUX = with_tmux, real_tmux
    os.environ["TMUX_TMPDIR"] = str(tdir)
    host_tmux.CLAUDE_COMMAND, host_tmux.CLAUDE_SKIP = str(fake_claude), str(fake_claude) + " --dangerously-skip-permissions"
    config.SSH_CONTROL_DIR.mkdir(parents=True, exist_ok=True)
    base = machines.session_name(H)
    T = [real_tmux, "-L", config.SSH_SOCK, "-f", "/dev/null"]
    HX = [real_tmux, "-u", "-L", host_tmux.HOST_TMUX_SOCK, "-f", "/dev/null"]

    def tx(*a):
        return subprocess.run([*T, *a], capture_output=True, text=True, timeout=10, env={**clean, "SHELL": "/bin/sh", "TMUX_TMPDIR": str(tdir)})

    def hx(*a):
        return subprocess.run([*HX, *a], capture_output=True, text=True, timeout=10, env={**clean, "TMUX_TMPDIR": str(tdir)})

    def seen() -> list:
        return titles.read_text(encoding="utf-8").split() if titles.exists() else []

    def opt(pane: str) -> str:
        return tx("display-message", "-p", "-t", pane, "#{@jig_host}|#{@jig_gl_pha}|#{@jig_gl}|#{@jig_gh}").stdout.strip()

    def claude_lines() -> list:
        return clog.read_text(encoding="utf-8").splitlines() if clog.exists() else []
    try:
        tx("new-session", "-d", "-s", base, "-n", "t", "-x", "120", "-y", "40", "sleep 600")
        tx(*host_tmux.HOST_MARK_HOOK)
        tx("set-hook", "-g", "pane-title-changed[9]", f"run-shell -b \"echo '#{{pane_title}}' >> {titles}\"")  # ghi mọi tiêu đề pane (kể cả mốc gl)
        n0 = len(gl_calls())
        # 1. Ba tab thường + tab Claude + tab Skip Permissions trên Host có tmux và có gitlab-login giả
        panes = []
        for _ in range(3):
            panes.append(tx("new-window", "-P", "-F", "#{pane_id}", "-t", f"={base}:", "-n", "t", terminal.terminal_command(H, "/")).stdout.strip())
        rc = mac_tmux.claude_tab(H, base, "/")
        rn = mac_tmux.claude_tab(H, base, "/", nguy=True)
        panes += [rc.get("pane", ""), rn.get("pane", "")]
        names = [host_tmux.host_tmux_name(H, x) for x in panes]
        ok = wait(lambda: all(opt(x).startswith(host_tmux.HOST_MARK + "tmux") for x in panes) and len(claude_lines()) >= 2, 25)
        time.sleep(1)
        o = {x: opt(x) for x in panes}
        lines = claude_lines()
        check(C, "mở 3 tab thường + tab Claude + tab Skip trên Host có gitlab-login: giả KHÔNG bị gọi login (gl-n không có), mọi tab vào tmux",
              ok and "login" not in gl_calls()[n0:] and not (TMP / "gl-n").exists() and all(hx("has-session", "-t", f"={n}").returncode == 0 for n in names),
              [ok, gl_calls()[n0:], o])
        check(C, "không mốc jig:gl-* nào (không gl-bat-dau) tới tmux Mac khi chưa bấm; @jig_gl rỗng, pha không lên 2; mốc hạn là jig:gh-0 (không token)",
              not any(t.startswith("jig:gl-") for t in seen()) and all(v.split("|")[2:] == ["", "jig:gh-0"] and v.split("|")[1] != "2" for v in o.values())
              and any(t.startswith(host_tmux.HOST_MARK + "tmux") for t in seen()), [seen()[-12:], o])
        check(C, "tab Claude và Skip Permissions gõ claude ngay, mỗi tab đúng 1 lần, không token (chưa có gì để mượn)",
              rc.get("ok") and rn.get("ok") and sorted(x.split(" vars=")[0] for x in lines) == ["args=", "args=--dangerously-skip-permissions"]
              and all(x.endswith("vars=") for x in lines), lines)
        # 2. Host không tmux: tab thường và tab Claude qua đường thật; cầu gõ claude ở Mac
        config.SSH_BIN = no_tmux
        clog.unlink(missing_ok=True)
        before = len(seen())
        p_plain = tx("new-window", "-P", "-F", "#{pane_id}", "-t", f"={base}:", "-n", "t", terminal.terminal_command(H, "/")).stdout.strip()
        rc2 = mac_tmux.claude_tab(H, base, "/")
        ok = wait(lambda: opt(p_plain).startswith(host_tmux.HOST_MARK + "shell") and len(claude_lines()) >= 1, 25)
        check(C, "Host không tmux: tab thường và tab Claude vào shell ngay (mốc shell), không mốc gl, không gọi login; cầu gõ claude 1 lần",
              ok and rc2.get("ok") and not any(t.startswith("jig:gl-") for t in seen()[before:]) and "login" not in gl_calls()[n0:]
              and claude_lines() == ["args= vars="], [ok, seen()[before:], gl_calls()[n0:], claude_lines()])
        # 3. Đối chứng: lệnh của nút (login=True) qua cùng đường → mốc gl-bat-dau tới Mac và giả bị gọi login (bộ ghi không mù)
        config.SSH_BIN = with_tmux
        before = len(seen())
        pl = tx("new-window", "-P", "-F", "#{pane_id}", "-t", f"={base}:", "-n", "t", terminal.terminal_command(H, "/", login=True)).stdout.strip()
        ok = wait(lambda: opt(pl).startswith(host_tmux.HOST_MARK + "tmux"), 20)
        check(C, "đối chứng: lệnh login=True phát jig:gl-bat-dau và gọi login đúng 1 lần (bộ ghi tiêu đề và đếm lần gọi hoạt động)",
              ok and "jig:gl-bat-dau" in seen()[before:] and gl_calls()[n0:].count("login") == 1, [ok, seen()[before:], gl_calls()[n0:]])
    finally:
        tx("kill-server")
        hx("kill-server")
        config.SSH_BIN, config.TMUX = saved[0], saved[1]
        host_tmux.CLAUDE_COMMAND, host_tmux.CLAUDE_SKIP = saved[3], saved[4]
        if saved[2] is None:
            os.environ.pop("TMUX_TMPDIR", None)
        else:
            os.environ["TMUX_TMPDIR"] = saved[2]


def ac674() -> None:
    """AC-674 (D-G18): link của «Open GitLab sign-in» có sẵn mã. Lệnh Host thật bằng sh thật (dash, bash, bash 3.2 nếu có) và awk thật; mốc gl-ma → cầu
    (mac_tmux.gitlab_mark) → POST /ssh/gitlab-mo → open giả nhận đúng link. Phần trang (glLink, glNut) ở ssh_gitlab_login.test.cjs."""
    C = "AC-674"
    H = "plain"
    (TMP / "bin").mkdir(exist_ok=True)
    GL.write_text(FAKE_GL.replace("__D__", shlex.quote(str(TMP))), encoding="utf-8")
    GL.chmod(0o755)
    for f in ("gl-fmt", "gl-cho"):
        (TMP / f).unlink(missing_ok=True)
    (TMP / "gl-mode").write_text("ok", encoding="utf-8")
    script = host_tmux.script_host_tmux(H, SRV, login=True)  # AC-672: pha đăng nhập chỉ có ở lệnh của nút
    check(C, "lệnh Host không có gạch chéo ngược (fish), $(…) khả chuyển với bash 3.2", "\\" not in script and not bash32_comsub_ok(script))
    login_sh = TMP / "dang-nhap-674"
    login_sh.write_text("#!/bin/sh\necho \"$PWD $* TOK=${GITLAB_LOGIN_TOKEN:+co}\"\n")
    login_sh.chmod(0o755)
    shells = ["/bin/sh"] + [x for x in (shutil.which("bash"), os.path.expanduser("~/.local/opt/bash32/bin/sh")) if x and os.access(x, os.X_OK)]
    combos = []
    for awk in ("gawk", "mawk", "busybox", "awk"):
        if not shutil.which(awk):
            continue
        d = TMP / f"p674-{awk}"
        d.mkdir(exist_ok=True)
        for x in ("sh", "sort", "head", "cut", "sleep", "date"):
            if shutil.which(x) and not (d / x).exists():
                (d / x).symlink_to(shutil.which(x))
        if not (d / "awk").exists():
            if awk == "busybox":
                (d / "awk").write_text(f"#!/bin/sh\nexec {shutil.which('busybox')} awk \"$@\"\n")
                (d / "awk").chmod(0o755)
            else:
                (d / "awk").symlink_to(shutil.which(awk))
        combos += [(awk, sh, d) for sh in shells]
    ma_re = re.compile(r"\x1b\]2;jig:gl-ma:([0-9a-f]+):([0-9a-f]+):([0-9]+)\x07")

    def run(sh, d, uric=None, uri=None, code=None, chen=None):
        for name, v in (("gl-uric", uric), ("gl-uri", uri), ("gl-code", code), ("gl-chen", chen)):
            if v is None:
                (TMP / name).unlink(missing_ok=True)
            else:
                (TMP / name).write_text(v + "\n", encoding="utf-8")
        env = {"PATH": str(d), "SHELL": str(login_sh), "HOME": str(TMP), "LANG": "C.UTF-8"}
        r = subprocess.run([sh, "-c", script, "jig", "5"], env=env, capture_output=True, text=True, timeout=20, cwd=str(TMP))
        marks = [(bytes.fromhex(a).decode(), bytes.fromhex(b).decode(), int(n)) for a, b, n in ma_re.findall(r.stdout)]
        return r, marks

    evil = "https://evil.io/oauth/device?user_code=" + GL_CODE
    rich = GL_URI + "?user_code=" + GL_CODE + "&src=cli"  # khác link ghép, để biết dòng uric thật sự được dùng
    cases = [
        ("có dòng uric đúng origin, user_code trùng mã: dùng nguyên dòng đó", dict(uric=rich), rich),
        ("uric có user_code KHÁC mã: không dùng, ghép <uri>?user_code=<mã>", dict(uric=GL_URI + "?user_code=AAAA-0000&src=cli"), GL_LINK),
        ("uric https://evil…: không dùng, ghép", dict(uric=evil), GL_LINK),
        ("uric máy …systematicfunctions.com.evil.io: không dùng, ghép", dict(uric=GL_URI.replace(".com/", ".com.evil.io/") + "?user_code=" + GL_CODE), GL_LINK),
        ("uric http (không s): không dùng, ghép", dict(uric=rich.replace("https:", "http:")), GL_LINK),
        ("uric có hai user_code: không dùng, ghép", dict(uric=rich + "&user_code=" + GL_CODE), GL_LINK),
        ("uric không có user_code: không dùng, ghép", dict(uric=GL_URI + "?src=cli"), GL_LINK),
        ("uric chỉ có mã trong fragment: không dùng, ghép", dict(uric=GL_URI + "#user_code=" + GL_CODE), GL_LINK),
        ("không có dòng uric: ghép <uri>?user_code=<mã>", dict(uric="none"), GL_LINK),
        ("dòng uric không đứng ngay trước dòng mã: ghép", dict(uric=rich, chen="  ghi chu"), GL_LINK),
        ("dòng trước có hai trường: ghép", dict(uric="x " + rich), GL_LINK),
        ("mã khác, không uric: ghép đúng mã đó", dict(uric="none", code="QQQQ-9876"), GL_URI + "?user_code=QQQQ-9876"),
    ]
    for awk, sh, d in combos:
        tag = f"({sh}, {awk})"
        for name, kw, want in cases:
            r, marks = run(sh, d, **kw)
            code = kw.get("code", GL_CODE)
            check(C, f"{tag} {name}", [m[:2] for m in marks] == [(want, code), (want, code)] and [m[2] for m in marks] == [300, 900]
                  and r.stdout.endswith(SRV + " -l TOK=co\n") and code in r.stderr, [marks, r.stdout[-120:], r.stderr[-200:]])
    awk, sh, d = combos[0]
    r, marks = run(sh, d, uri="https://evil.io/oauth/device", uric=evil)
    check(C, "uri và uric cùng evil: mốc mang link evil (Host không biết origin), cầu và trang chặn (bên dưới)", marks and marks[0][0] == evil, marks)
    evil_mark = "jig:gl-ma:" + evil.encode().hex() + ":" + GL_CODE.encode().hex() + ":900"

    # Cầu: mốc → tab.gl.uri là link có mã; POST /ssh/gitlab-mo gửi link đó → open giả nhận nguyên link, không phải uri trần
    opener = TMP / "open-gia-674"
    argv = TMP / "open-argv-674"
    opener.write_text(f"#!/bin/sh\nprintf '%s\\n' \"$*\" >> {shlex.quote(str(argv))}\n")
    opener.chmod(0o755)
    os.environ["CAU_GITLAB_MO"] = str(opener)
    try:
        for name, kw, want in (cases[0], cases[1], cases[8]):
            r, marks = run(sh, d, **kw)
            mac_tmux.gitlab_seen.clear()
            g = mac_tmux.gitlab_mark("%74", "jig:gl-ma:" + marks[-1][0].encode().hex() + ":" + marks[-1][1].encode().hex() + f":{marks[-1][2]}") if marks else {}
            argv.unlink(missing_ok=True)
            ro = route("POST", "/ssh/gitlab-mo", {"url": g.get("uri")})
            opened = argv.read_text(encoding="utf-8").splitlines() if argv.exists() else []
            check(C, f"cầu → open giả: {name} → open nhận {want}", g.get("uri") == want and g.get("ma") == GL_CODE and ro == {"ok": True} and opened == [want],
                  [g, ro, opened])
        argv.unlink(missing_ok=True)
        g = mac_tmux.gitlab_mark("%75", evil_mark)
        ro = route("POST", "/ssh/gitlab-mo", {"url": g.get("uri")})
        check(C, "mốc link evil: cầu từ chối, open giả không chạy", g.get("uri") == evil and bool(ro.get("loi")) and not argv.exists(), [g, ro])
    finally:
        os.environ.pop("CAU_GITLAB_MO", None)
        for name in ("gl-uric", "gl-uri", "gl-code", "gl-chen"):
            (TMP / name).unlink(missing_ok=True)
    # Trang: node --test (glLink, glNut, nút) chạy cùng make test-man; chạy lại đúng các ca AC-674 ở đây cho receipt
    node = shutil.which("node")
    if node:
        r = subprocess.run([node, "--test", "--test-name-pattern=AC-674", str(ROOT / "man/ssh/tests/ssh_gitlab_login.test.cjs")], capture_output=True, text=True, timeout=120,
                           env=clean_env())
        m = re.search(r"(?:#|ℹ) pass (\d+)", r.stdout)
        check(C, "trang (node --test AC-674): glLink giữ link có mã trùng, ghép lại khi lệch; nút evil không hiện; bấm gửi link có mã",
              r.returncode == 0 and m and int(m.group(1)) >= 3, r.stdout[-600:])
    else:
        check(C, "máy chạy test có node (ca trang)", False)


GROUPS = {"AC-641": ac641, "AC-672": ac672, "AC-642": ac642, "AC-673": ac673, "AC-644": ac644, "AC-645": ac645, "AC-647": ac647, "AC-648": ac648, "AC-646": ac646, "AC-674": ac674}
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
