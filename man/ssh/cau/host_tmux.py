"""tmux trên Host: script dựng, liệt kê, tắt, thư mục, chép; nhận lại phiên (AC-114, AC-119)."""

from __future__ import annotations

import os
import re
import secrets
import shlex
import time

from cau import activity, config
from man.ssh.cau import copy_paste, mac_tmux, machines, ports, remote_run, sessions


# Giữ chương trình chạy trên Host (AC-114). Mỗi tab chạy trong một phiên tmux trên Host, nên ssh đứt, Mac ngủ, Disconnect hay hết 4 giờ
# thì shell và chương trình trong đó (vd Claude Code) vẫn chạy; mở lại là nối vào đúng màn đó. Không cài gì lên Host: Host không có tmux thì tab là shell thường như trước.
# Server tmux riêng trên Host (-L) và không đọc ~/.tmux.conf, để không lẫn với tmux của người dùng và hành vi giống nhau trên mọi Host.
HOST_KEEP = os.environ.get("CAU_SSH_GIU", "1") != "0"
HOST_TMUX_SOCK = "jig"
# tmux trong Host giữ lịch sử và chuột: tmux ở Mac chỉ thấy màn đã vẽ lại, chữ ra nhanh là mất phần lớn lịch sử (đo 58/301 dòng).
# set-clipboard on: chữ chương trình tự chép (OSC 52, tmux load-buffer của Claude Code) vào bộ đệm tmux trên Host, chỉ tới Mac khi người dùng bấm Cmd+C.
# Nó cũng được gửi tiếp cho tmux ở Mac, nơi set-clipboard giữ mặc định (external) nên bị bỏ: chương trình trên Host không tự ghi được clipboard của Mac.
# tmux ở Mac thấy chương trình trong pane bật chuột thì chuyển cuộn, kéo, bấm đúp vào trong. Chép thì đặt bộ đệm theo tên phiên trên Host, Cmd+C đọc từ đó.
HOST_TMUX_SET = ["set", "-g", "status", "off", ";", "set", "-g", "prefix", "None", ";", "set", "-g", "prefix2", "None", ";", "set", "-g", "escape-time", "0", ";",
                 "set", "-g", "mouse", "on", ";", "set", "-g", "history-limit", "20000", ";", "set", "-g", "set-clipboard", "on", *config.SSH_SCROLL, *config.SSH_COPY_BINDINGS]
HOST_FALLBACK_NOTE = "Jig could not start tmux on this Host, so this terminal stops when the connection drops."
# FR-63: lệnh Host báo lại nó chạy trong tmux hay rơi về shell thường bằng tiêu đề pane (OSC 2), không thêm lệnh dò nào.
# tmux ở Mac ghi tiêu đề có tiền tố này vào tuỳ chọn @jig_host của pane: shell trên Host đổi tiêu đề về sau cũng không mất mốc.
# tmux trên Host tắt set-titles (mặc định) nên chương trình bên trong không ghi đè được tiêu đề của pane ở Mac.
HOST_MARK = "jig:host-"
# Phiên trên Host mà tab mở ra được nhận: đã từng có client nối. Phiên tab khác vừa tạo (new-session -d, rồi đọc tên FR-114, rồi mới attach; tab Claude
# còn chờ shell tới 10 giây) chưa bao giờ được nối nên không nhận. tmux mới để trống session_last_attached khi chưa nối, tmux cũ ghi 0: cả hai là 0.
ADOPTABLE = "#{?session_last_attached,1,0}"

# AC-642 (FR-301, D-G1..G3, D-G8, C-G1..C-G3): tab mới tự đăng nhập GitLab trên Host có lệnh gitlab-login (nguon/gitlab-login-mo-ta.md), khi công tắc
# của Host BẬT (workspace.gitlab_login_on, AC-641). Đăng nhập chạy trong /bin/sh bọc ngoài, trước khi tạo phiên: link và mã (stderr của lệnh) hiện thẳng trong tab.
# CAU_GITLAB_LOGIN_LENH (C-G1) chỉ để test/e2e chạy một gitlab-login giả thay lệnh thật, cùng khuôn với CAU_CLAUDE_LENH.
GITLAB_LOGIN_COMMAND = (lambda v: v if re.fullmatch(r"/[A-Za-z0-9._/-]+", v) else "gitlab-login")(os.environ.get("CAU_GITLAB_LOGIN_LENH", ""))
GITLAB_BORROW_SECONDS = 600  # Q3: chỉ mượn token của phiên anh em còn ít nhất 10 phút
GITLAB_MARK = "jig:gl-"  # C-G2: mốc OSC 2 của pha đăng nhập (bat-dau, xong, loi); khác HOST_MARK nên móc @jig_host ở Mac không giữ nó
GITLAB_ORIGIN = "https://gitlab.devops.systematicfunctions.com"  # D-G5: nút «Open GitLab sign-in» chỉ mở trang của đúng máy này (trang và cầu cùng kiểm)
GITLAB_LOGIN_AGAIN = 'eval "$(gitlab-login login)"'  # AC-643: chữ cố định «Sign in again» gõ vào shell rảnh, không ghép gì
GITLAB_LOGIN_HINT = "Not signed in to GitLab. To sign in: " + GITLAB_LOGIN_AGAIN
# AC-643: mốc hạn token của phiên, jig:gh-<GITLAB_LOGIN_EXPIRES> (0 là phiên không có token). Phát ở sh ngoài ngay trước mốc tmux (mốc gl trong tmux Host
# không tới Mac); móc HOST_MARK_HOOK[3] chỉ chép vào @jig_gh khi pane đang ở pha của lệnh tab (@jig_gl_pha có), lệnh tab xoá @jig_gh cũ trước ssh.
# Tiền tố khác jig:gl- (không lẫn vào @jig_gl, AC-645) và khác jig:host-.
GITLAB_EXPIRES_MARK = "jig:gh-"
# AC-644 (D-G7): tab Claude mà đăng nhập hỏng hay bị bỏ thì không chạy claude, chỉ để dòng này rồi login shell. Lệnh phiên đọc bằng default-shell của tmux
# trên Host (có thể là fish): một exec /bin/sh -c '…', không gạch chéo ngược.
CLAUDE_NOT_STARTED = "Claude was not started: not signed in to GitLab"
CLAUDE_NOT_STARTED_SHELL = "exec /bin/sh -c " + shlex.quote(f'echo {CLAUDE_NOT_STARTED}; exec "${{SHELL:-/bin/sh}}" -l')
# AC-645: tách dòng «hoặc mở <uri> và nhập mã:  <user_code>» của gitlab-login (một trường https://… in được, không dấu cách; trường cuối là mã chữ số và -,
# đứng sau một trường kết thúc bằng «:»), in «<hex link>:<hex mã>». Không gạch chéo ngược (fish đọc lệnh Host).
# AC-674 (D-G18): awk đọc hai dòng: dòng ngay trước (gitlab-login:340 in verification_uri_complete một mình một dòng) rồi dòng mã. Link là dòng trước khi
# nó là một trường https://… cùng origin với uri và có đúng một tham số user_code bằng mã; không có hay lệch thì ghép <uri>?user_code=<mã>.
# Cầu (workspace.gitlab_url_ok) và trang (sh-lib.js glOk, glLink) vẫn kiểm origin và mã.
GITLAB_CODE_AWK = ('BEGIN { for (i = 33; i < 127; i++) H[sprintf("%c", i)] = sprintf("%02x", i); B = sprintf("%c", 92) } '
                   'function x(s,  i, o) { o = ""; for (i = 1; i <= length(s); i++) o = o H[substr(s, i, 1)]; return o } '
                   'function og(s) { return match(s, "^https?://[^/?#]+") ? substr(s, 1, RLENGTH) : "" } '
                   'NR == 1 { k = ""; if (NF == 1 && $1 ~ "^https://[!-~]+$" && length($1) <= 1000 && index($1, B) == 0) k = $1; next } '
                   '{ u = ""; for (i = 1; i < NF - 1; i++) if ($i ~ "^https?://[!-~]+$" && length($i) <= 1000) { if (u != "") exit; u = $i } '
                   'c = $NF; if (u == "" || $(NF - 1) !~ ":$" || length(c) > 32 || c !~ "^[A-Za-z0-9][A-Za-z0-9-]*$") exit; '
                   'l = ""; o = og(u); if (k != "" && o != "" && og(k) == o && substr(k, length(o) + 1, 1) == "/") { q = k; sub("#.*", "", q); m = 0; '
                   'if (index(q, "?")) { n = split(substr(q, index(q, "?") + 1), A, "&"); for (i = 1; i <= n; i++) if (A[i] ~ "^user_code=") m = (A[i] == "user_code=" c && m == 0) ? 1 : 2 } '
                   'if (m == 1) l = k } '
                   'if (l == "" && index(u, "#") == 0) l = u (index(u, "?") ? "&" : "?") "user_code=" c; if (l == "" || length(l) > 1000) l = u; '
                   'a = x(l); b = x(c); if (length(a) == 2 * length(l) && length(b) == 2 * length(c)) print a ":" b; exit }')
# AC-645: dòng thời hạn «(chờ tối đa N phút; Ctrl-C …)»: dòng mở bằng «(», số nguyên đầu tiên có chữ đơn vị theo sau → N × 60 giây (1..60).
# Chỉ chữ ASCII trong mã (AC-32), nên không so chữ «phút».
GITLAB_MINUTES_AWK = '$1 ~ "^[(]" { for (i = 1; i < NF; i++) if ($i ~ "^[0-9]+$") { if ($i + 0 >= 1 && $i + 0 <= 60) print $i * 60; exit } }'
# C-G3: tên biến mang theo phiên. GIT_CONFIG_KEY_i/VALUE_i thêm theo GIT_CONFIG_COUNT lúc chạy (tối đa 64 cặp).
GITLAB_ENV = "GITLAB_LOGIN_TOKEN GITLAB_LOGIN_EXPIRES GITLAB_LOGIN_SLOT GIT_CONFIG_COUNT"
# Chỉ các dòng export của nhóm biến này trong show-environment -s mới được eval (dòng unset, tên lạ, giá trị nhiều dòng bị bỏ).
GITLAB_ENV_LINES = "awk '/^(GITLAB_LOGIN|GIT_CONFIG)_[A-Z0-9_]*=/'"


# FR-63 + AC-645 (C-G2): móc ở tmux của Mac, chạy mỗi lần nối. [0] mốc host (tmux/shell) ghi vào @jig_host và đóng pha đăng nhập của pane.
# [1][2] mốc jig:gl-… chỉ được nhận trong pha đăng nhập: lệnh của tab (terminal.terminal_command) đặt @jig_gl_pha=1 trước khi chạy ssh; gl-bat-dau
# đưa pha lên 2 ([1]); chỉ khi pha=2 mới chép mốc gl (bat-dau, ma, xong, loi) vào @jig_gl ([2]). Mốc host xoá cả pha lẫn @jig_gl, nên chương trình chạy sau đó (shell, claude, tmux Host)
# in mốc gl gì cũng không ai nhận. Chữ của mốc chỉ gồm a-z 0-9 : - (hex), nên @jig_gl không có dấu cách.
HOST_MARK_HOOK = ["set-hook", "-g", "pane-title-changed", f"if -F '#{{m:{HOST_MARK}*,#{{pane_title}}}}' 'set -pF @jig_host \"#{{pane_title}}\" ; set -pu @jig_gl_pha ; set -pu @jig_gl'",
                  ";", "set-hook", "-g", "pane-title-changed[1]",
                  f"if -F '#{{&&:#{{==:#{{pane_title}},{GITLAB_MARK}bat-dau}},#{{==:#{{@jig_gl_pha}},1}}}}' 'set -p @jig_gl_pha 2'",
                  ";", "set-hook", "-g", "pane-title-changed[2]",
                  f"if -F '#{{&&:#{{&&:#{{m:{GITLAB_MARK}*,#{{pane_title}}}},#{{!:#{{m/r:[^-0-9a-z:],#{{pane_title}}}}}}}},#{{==:#{{@jig_gl_pha}},2}}}}' 'set -pF @jig_gl \"#{{pane_title}}\"'",
                  # AC-643: [3] mốc hạn jig:gh-<giây> (chỉ chữ số) khi pane còn trong pha của lệnh tab (pha 1 hay 2, mốc host chưa tới)
                  ";", "set-hook", "-g", "pane-title-changed[3]",
                  f"if -F '#{{&&:#{{&&:#{{m:{GITLAB_EXPIRES_MARK}*,#{{pane_title}}}},#{{!:#{{m/r:[^-0-9a-z:],#{{pane_title}}}}}}}},#{{@jig_gl_pha}}}}' 'set -pF @jig_gh \"#{{pane_title}}\"'"]


def script_gitlab(prefix: str) -> str:
    """Hàm sh của AC-642, đặt trước mọi lệnh tmux. Token chỉ nằm trong biến KHÔNG export `e` (chữ export của gitlab-login) cho tới lúc attach:
    tmux server khởi động từ client nào thì chép env của client đó vào môi trường chung (-g) của server `-L jig` dùng chung mọi Mac, nên new-session phải
    chạy khi token chưa vào env. Không token nào lên argv: eval và printf đều là builtin, env đi qua socket của tmux.
    k: đăng nhập (Ctrl+C chỉ dừng gitlab-login, không đóng tab; hỏng thì một dòng nhắc và f=1, AC-644). y <phiên>: nạp env của phiên đó.
    b: mượn env của phiên anh em cùng prefix (chỉ Mac này, Host này) có GITLAB_LOGIN_EXPIRES còn ít nhất GITLAB_BORROW_SECONDS, hạn xa nhất trước.
    Có biến CLAUDECODE thì không đăng nhập (gitlab-login cũng từ chối): test chạy trong phiên Claude không bao giờ gọi lệnh thật."""
    q = shlex.quote
    return ("L=$(command -v " + q(GITLAB_LOGIN_COMMAND) + " 2>/dev/null); e=; c=; f=; "
            "g() { awk -v s=\"$1\" 'BEGIN { printf \"%c]2;" + GITLAB_MARK + "%s%c\", 27, s, 7 }' 2>/dev/null; }; "
            # AC-645 (D-G8): stderr của gitlab-login đi qua h: mỗi dòng in lại nguyên ra terminal; dòng «… mở <uri> và nhập mã:  <user_code>» và dòng
            # «(chờ tối đa N phút…)» (nguon/gitlab-login-mo-ta.md §5.2–5.3) cho mốc jig:gl-ma:<hex link>:<hex user_code>:<giây> (link có mã, AC-674). Không tách được thì không mốc
            # (link vẫn hiện). Mốc phát ngay ở dòng mã với 300 giây (mặc định của script); dòng thời hạn trong 3 dòng sau khác 300 thì phát lại với số đó.
            # Chờ 0,2 giây sau mỗi mốc để móc ở Mac kịp đọc (AC-117). Đọc từng dòng bằng read: mawk đọc ống theo khối.
            'h() { p=; o=; w=0; N=$(awk \'BEGIN { printf "%c.", 10 }\'); N=${N%.}; while IFS= read -r l || [ -n "$l" ]; do printf "%s$N" "$l" >&2; '
            'if [ -z "$p" ]; then case $l in *://*) p=$(printf "%s$N%s$N" "$o" "$l" | awk ' + q(GITLAB_CODE_AWK) + ' 2>/dev/null); [ -z "$p" ] || { g "ma:$p:300"; sleep 0.2 2>/dev/null || sleep 1 2>/dev/null; };; esac; '
            'elif [ "$w" -lt 3 ]; then w=$((w + 1)); x=$(printf "%s$N" "$l" | awk ' + q(GITLAB_MINUTES_AWK) + ' 2>/dev/null); '
            'if [ -n "$x" ]; then w=3; [ "$x" = 300 ] || { g "ma:$p:$x"; sleep 0.2 2>/dev/null || sleep 1 2>/dev/null; }; fi; fi; o=$l; l=; done; }; '
            'k() { [ -n "$L" ] && [ -z "$CLAUDECODE" ] || return 0; g bat-dau; sleep 0.2 2>/dev/null || sleep 1 2>/dev/null; trap : INT; '
            '{ e=$( { { "$L" login 3>&- 4>&-; printf ":%s" "$?"; } 2>&1 1>&3 3>&- | h >&4 3>&-; } 3>&1 ); } 4>&1; '
            'r=${e##*:}; e=${e%:*}; case $r in ""|*[!0-9]*) r=1;; esac; trap - INT; '
            'if [ $r = 0 ] && [ -n "$e" ] && (eval "$e") >/dev/null 2>&1; then g xong; else e=; f=1; g loi; echo ' + q(GITLAB_LOGIN_HINT) + '; fi; }; '
            # AC-643: G báo hạn token của phiên sắp nối (e: đăng nhập, mượn hay env của phiên nhận lại) bằng mốc jig:gh-<giây>, 0 là không có token.
            # Chỉ khi Host có gitlab-login. Không gõ gì vào phiên: «Sign in again» chỉ gõ khi người dùng bấm (mac_tmux.gitlab_again).
            'G() { [ -n "$L" ] || return 0; v=$(unset GITLAB_LOGIN_EXPIRES; [ -z "$e" ] || eval "$e" >/dev/null 2>&1; printf %s "$GITLAB_LOGIN_EXPIRES"); '
            'case $v in ""|*[!0-9]*) v=0;; esac; [ ${#v} -le 12 ] || v=0; awk -v s="$v" \'BEGIN { printf "%c]2;' + GITLAB_EXPIRES_MARK + '%s%c", 27, s, 7 }\' 2>/dev/null; '
            'sleep 0.2 2>/dev/null || sleep 1 2>/dev/null; }; '
            'y() { e=$(j show-environment -s -t "=$1" 2>/dev/null | ' + GITLAB_ENV_LINES + '); [ -n "$e" ] && (eval "$e") >/dev/null 2>&1 || { e=; return 1; }; }; '
            'b() { [ -n "$L" ] || return 1; d=$(date +%s 2>/dev/null); case $d in ""|*[!0-9]*) return 1;; esac; w=$((d + ' + str(GITLAB_BORROW_SECONDS) + ')); '
            "s=$(j list-sessions -F '#{session_name}' 2>/dev/null | awk -v p=" + q(prefix) + " 'index($0, p) == 1' | while read -r x; do "
            'v=$(j show-environment -t "=$x" GITLAB_LOGIN_EXPIRES 2>/dev/null); v=${v#GITLAB_LOGIN_EXPIRES=}; '
            'case $v in (""|*[!0-9]*) ;; (*) [ "$v" -ge "$w" ] && echo "$v $x";; esac; done | sort -rn | head -n 1 | cut -d" " -f2); [ -n "$s" ] && y "$s"; }; '
            # Phiên vừa tạo: update-environment đặt THEO PHIÊN (D-G2, không -g), giữ danh sách mặc định của server; attach chép env của client vào phiên rồi
            # respawn-pane dựng lại shell với env đó (shell đầu do new-session sinh khi token chưa có). Phiên nhận lại thì chỉ attach kèm env của chính nó,
            # để attach không gỡ biến khỏi phiên (XÉT §3).
            'z() { [ "$c" = 1 ] && [ -n "$e" ] || return 0; u=$(eval "$e"; i=0; s=' + q(GITLAB_ENV) + '; '
            'while [ "$i" -lt "${GIT_CONFIG_COUNT:-0}" ] 2>/dev/null && [ "$i" -lt 64 ]; do s="$s GIT_CONFIG_KEY_$i GIT_CONFIG_VALUE_$i"; i=$((i + 1)); done; echo "$s"); '
            "j set-option -t \"=$n:\" update-environment \"$(j show-options -gv update-environment 2>/dev/null | awk '{ printf \"%s \", $0 }')$u\" >/dev/null 2>&1; }; ")


# AC-642: nối vào phiên. Có env (đăng nhập, mượn, hay của chính phiên nhận lại) thì export trong một subshell chỉ cho client attach; phiên vừa tạo thì
# respawn-pane ngay sau attach (cùng một chuỗi lệnh tmux). Đặt sau mốc tmux (AC-117: mốc trước lần attach đầu tiên trong lệnh).
GITLAB_ATTACH = ('a() { if [ -z "$e" ]; then j attach -t "=$n"; elif [ "$c" = 1 ]; then (eval "$e"; j attach -t "=$n" \';\' respawn-pane -k -t "=$n:"); '
                 'else (eval "$e"; j attach -t "=$n"); fi; }; ')


def mac_id() -> str:
    """Mã riêng của Mac này, ghi một lần. Nhiều người có thể dùng chung một tài khoản trên Host: Jig chỉ nhận và tắt phiên tmux của chính Mac này."""
    f = config.SSH_CONTROL_DIR.parent / "may-id"
    try:
        s = f.read_text(encoding="ascii").strip()
        if re.fullmatch(r"[0-9a-f]{8}", s):
            return s
    except OSError:
        pass
    s = secrets.token_hex(4)
    try:
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(s, encoding="ascii")
    except OSError:
        pass
    return s


def host_tmux_prefix(host: str) -> str:
    return f"jig-{mac_id()}-{machines.session_name(host)}-"


def host_tmux_name(host: str, pane: str) -> str:
    """Tên phiên trên Host theo pane ở Mac: Reconnect chạy lại đúng pane đó nên nối vào đúng phiên cũ."""
    return host_tmux_prefix(host) + pane.lstrip("%")


def script_host_tmux(host: str, directory: str = "", claude: bool | str = False, gitlab: bool | None = None) -> str:
    """Chạy trên Host bằng /bin/sh, $1 là số pane ở Mac. Phiên của tab còn thì nối vào. Chưa có thì nhận một phiên của Mac này đang không ai nối,
    cũ nhất trước (sau Disconnect hay hết giờ), đổi sang tên của tab. Không có nữa thì tạo mới ở thư mục được hỏi.
    Chỉ nhận phiên đã từng có người nối (ADOPTABLE): phiên tab khác vừa tạo mà chưa kịp nối cũng không ai nối, nhận nó là hai tab chung một phiên.
    `claude` (AC-119): không nhận phiên cũ, tạo phiên mới rồi gõ sẵn `claude` Enter vào shell của phiên trước khi nối vào.
    `claude="nguy"` (AC-639): như trên nhưng gõ CLAUDE_SKIP, một đối số của send-keys -l (q()), không ghép gì của người dùng.
    `gitlab` (AC-642): None là hỏi công tắc của Host (workspace.gitlab_login_on). BẬT thì tab mới (phiên tạo mới, không phải nhận lại) mượn token của phiên
    anh em hoặc đăng nhập trước khi tạo phiên (script_gitlab). Tắt thì lệnh giống hệt khi chưa có AC-642.
    Tab Claude khi BẬT (AC-644, D-G7): claude chỉ được gõ khi shell đã có token (đăng nhập xong hay mượn được), vào shell dựng lại sau respawn-pane
    (W: chờ pane_pid đổi rồi mới gõ, chạy nền để attach đi trước). Đăng nhập hỏng hay bị bỏ (f=1): không gõ; phiên mở bằng CLAUDE_NOT_STARTED_SHELL
    (dòng CLAUDE_NOT_STARTED rồi login shell). Không có lệnh gitlab-login (hay có CLAUDECODE) thì không có gì để đợi: gõ như trước."""
    q = shlex.quote
    p = host_tmux_prefix(host)
    if gitlab is None:
        from man.ssh.cau import workspace  # workspace nạp terminal, terminal nạp module này: nạp lúc gọi
        gitlab = workspace.gitlab_login_on(host)
    gl = bool(gitlab)
    # Tab Claude: C gõ lệnh vào shell của phiên như người dùng gõ, sau khi shell đọc rc xong và in dấu nhắc (pane hết trống, chờ tối đa 10 giây):
    # claude tìm được theo PATH của shell tương tác, tty không vọng chữ hai lần, thoát claude thì còn shell.
    typer = ('C() { w=0; while [ $w -lt 100 ] && ! j capture-pane -p -t "=$n:" 2>/dev/null | grep -q "[^ ]"; do sleep 0.1 2>/dev/null || sleep 1; w=$((w + 1)); done; '
             f'j send-keys -t "=$n:" -l {q(claude_command(claude))}; j send-keys -t "=$n:" Enter; }}; ') if claude else ''
    if claude and gl:
        # AC-644: respawn-pane (GITLAB_ATTACH) giết shell đầu của phiên, nên gõ vào shell mới: ghi pane_pid trước attach, chờ nó đổi (tối đa 10 giây).
        # Chạy nền với vào/ra là /dev/null: không giữ tty của tab, không có token (e không export, eval chỉ ở subshell của attach).
        typer += ('W() { v=$(j display-message -p -t "=$n:" \'#{pane_pid}\' 2>/dev/null); [ -n "$v" ] || return 0; '
                  '( i=0; while [ $i -lt 100 ]; do u=$(j display-message -p -t "=$n:" \'#{pane_pid}\' 2>/dev/null); [ -n "$u" ] && [ "$u" != "$v" ] && break; '
                  'sleep 0.1 2>/dev/null || sleep 1; i=$((i + 1)); done; [ $i -lt 100 ] && C ) </dev/null >/dev/null 2>&1 & }; '
                  'Q() { if [ "$f" = 1 ]; then o new-session -d -s "$n" ' + q(CLAUDE_NOT_STARTED_SHELL) + ' >/dev/null 2>&1 || j new-session -d -s "$n" '
                  + q(CLAUDE_NOT_STARTED_SHELL) + ' >/dev/null 2>&1; else o new-session -d -s "$n" >/dev/null 2>&1 || j new-session -d -s "$n" >/dev/null 2>&1; fi; }; ')
    not_started = f'[ "$f" != 1 ] || echo {q(CLAUDE_NOT_STARTED)}; ' if claude and gl else ''  # trước mốc shell: claude_on_shell ở Mac đọc dòng này
    shell = ('eval "$e"; ' if gl else '') + 'exec "${SHELL:-/bin/sh}" -l'  # rơi về shell thường vẫn mang token đã có
    # AC-647: Host không có tmux thì tab chết thật khi ssh đóng (Disconnect, ✕, hết giờ, rớt mạng) hay khi thoát shell, token đăng nhập ở tab này
    # (không mượn được: mượn cần tmux) chỉ còn trong sh này. Không exec: chờ login shell thoát (đứt kết nối thì nó nhận HUP; sh này bắt HUP bằng
    # trap : để sống tiếp), rồi gitlab-login logout chạy nền bỏ qua HUP, vào ra là /dev/null, để tab đóng ngay. Không token thì exec như cũ.
    alone = ('eval "$e"; if [ -n "$e" ]; then trap : HUP; "${SHELL:-/bin/sh}" -l; '
             '( trap "" HUP; "$L" logout </dev/null >/dev/null 2>&1 ) & exit 0; fi; exec "${SHELL:-/bin/sh}" -l') if gl else shell
    cd = f"cd {q(directory)} 2>/dev/null || echo 'Jig could not open this folder.'; " if directory else ""
    opts = " ".join(q(x) for x in HOST_TMUX_SET)
    # Không có gạch chéo ngược (fish đọc khác sh): ký tự ESC và BEL do awk in theo mã số.
    # Báo shell xong thì chờ 0,2 giây rồi mới vào shell (sleep không nhận số lẻ thì 1 giây): móc của tmux ở Mac đọc tiêu đề lúc móc chạy, shell đổi tiêu đề
    # ngay sau mốc là hai tiêu đề về cùng một lần đọc, mốc mất hẳn (AC-117). Đường nối vào tmux không chờ.
    mark = f"m() {{ awk -v s=\"$1\" 'BEGIN {{ printf \"%c]2;{HOST_MARK}%s%c\", 27, s, 7 }}' 2>/dev/null; [ \"$1\" != shell ] || sleep 0.2 2>/dev/null || sleep 1 2>/dev/null; }}; "
    return (f'n={q(p)}"$1"; t=$(command -v tmux 2>/dev/null); {mark}' + (script_gitlab(p) if gl else '')
            + f'if [ -z "$t" ]; then {"k; " if gl else ""}{not_started}m shell; {cd}{alone}; fi; '
            f'j() {{ "$t" -u -L {HOST_TMUX_SOCK} -f /dev/null "$@"; }}; '
            f"o() {{ j start-server ';' {opts} ';' \"$@\"; }}; " + typer
            + ('' if claude else 'if ! j has-session -t "=$n" 2>/dev/null; then '
            f"u=$(j list-sessions -F '#{{session_attached}} {ADOPTABLE} #{{session_created}} #{{session_name}}' 2>/dev/null | awk -v p={q(p)} '$1 == 0 && $2 == 1 && index($4, p) == 1 {{print $3, $4}}' | sort -n | head -n 1 | cut -d' ' -f2); "
            '[ -n "$u" ] && j rename-session -t "=$u" "$n" >/dev/null 2>&1; fi; ')
            + ('if j has-session -t "=$n" 2>/dev/null; then y "$n"; else b || k; fi; ' if gl else '')
            + 'if ! j has-session -t "=$n" 2>/dev/null; then '
            + (f'{cd}if Q; then c=1; z; [ -n "$e" ] || [ "$f" = 1 ] || C; '  # có token: W gõ sau respawn; hỏng: không gõ; không có gì để đợi: gõ ngay
               f'else {not_started}m shell; echo {q(HOST_FALLBACK_NOTE)}; {shell}; fi; fi; ' if claude and gl else
               f'{cd}if o new-session -d -s "$n" >/dev/null 2>&1 || j new-session -d -s "$n" >/dev/null 2>&1; then c=1; z; '
               f'else m shell; echo {q(HOST_FALLBACK_NOTE)}; {shell}; fi; fi; ' if gl else
               f'{cd}o new-session -d -s "$n" >/dev/null 2>&1 || j new-session -d -s "$n" >/dev/null 2>&1 || {{ m shell; echo {q(HOST_FALLBACK_NOTE)}; {shell}; }}; fi; ' if not claude else
               f'{cd}if o new-session -d -s "$n" >/dev/null 2>&1 || j new-session -d -s "$n" >/dev/null 2>&1; then C; '
               f'else m shell; echo {q(HOST_FALLBACK_NOTE)}; {shell}; fi; fi; ')
            + 'o list-sessions >/dev/null 2>&1; '  # phiên của bản cũ hay vừa nhận cũng có cùng cách cuộn và chép
            # FR-114: tên tab đặt ở Jig nằm trong tuỳ chọn @jig_ten của phiên trên Host, nên đi theo phiên khi nhận lại. Báo về Mac kèm mốc, dạng hex để không có dấu cách.
            + 'x=$(printf %s "$(j show-options -qv -t "=$n:" @jig_ten 2>/dev/null)" | od -An -tx1 | tr -d "[:space:]"); '
            + (('[ "$c" = 1 ] && [ -n "$e" ] && W; ' if claude else '') + f'G; m "tmux${{x:+:$x}}"; {GITLAB_ATTACH}a || TERM=xterm-256color a || {{ m shell; echo {q(HOST_FALLBACK_NOTE)}; {shell}; }}' if gl else
               f'm "tmux${{x:+:$x}}"; j attach -t "=$n" || TERM=xterm-256color j attach -t "=$n" || {{ m shell; echo {q(HOST_FALLBACK_NOTE)}; {shell}; }}'))


def script_host_tmux_name(name: str, tab: str) -> str:
    """FR-114: ghi tên tab vào phiên trên Host (@jig_ten); rỗng là bỏ tên. Host không có tmux hay không còn phiên thì thôi, không báo lỗi."""
    set_ = f"set-option -q -t {zq('=' + name + ':')} @jig_ten {zq(tab)}" if tab else f"set-option -qu -t {zq('=' + name + ':')} @jig_ten"
    return f't=$(command -v tmux 2>/dev/null) || exit 0; "$t" -L {HOST_TMUX_SOCK} {set_} 2>/dev/null; exit 0'


# AC-119: lệnh cố định, không bao giờ ghép chuỗi người dùng nhập. CAU_CLAUDE_LENH (AC-182) chỉ để cầu thử của e2e gõ một claude giả thay Claude Code thật:
# phải là đường tuyệt đối chỉ gồm chữ, số, . _ - /, sai khuôn thì vẫn là claude. Tên tab vẫn ghi claude (mac_tmux.claude_tab_name).
CLAUDE_COMMAND = (lambda v: v if re.fullmatch(r"/[A-Za-z0-9._/-]+", v) else "claude")(os.environ.get("CAU_CLAUDE_LENH", ""))
# AC-639 (D-122): tab Claude Skip Permissions. Hằng ghép sau CLAUDE_COMMAND (claude giả của e2e cũng nhận cờ), không bao giờ ghép thư mục hay tên.
# send-keys -l a b nối liền không dấu cách: lệnh này phải đi thành MỘT đối số (q()), tách hai là Host gõ claude--dangerously-skip-permissions.
CLAUDE_SKIP = CLAUDE_COMMAND + " --dangerously-skip-permissions"


def claude_command(claude: bool | str) -> str:
    """Lệnh gõ cho tab Claude: "nguy" là CLAUDE_SKIP, còn lại (True, "claude") là CLAUDE_COMMAND. Ask Claude (FR-107) luôn đi đường thường."""
    return CLAUDE_SKIP if claude == "nguy" else CLAUDE_COMMAND


CLAUDE_WAIT = 20  # giây chờ shell trên Host in ra màn trước khi gõ claude ở pane bên Mac
CLAUDE_GITLAB_MAX = 1800  # AC-644: tab Claude chờ pha đăng nhập GitLab (gitlab-login chờ Authorize tối đa 15 phút) tối đa ngần này giây


def zq(s: str) -> str:
    """Luôn trong nháy đơn: lệnh gửi Host chạy bằng shell đăng nhập của người dùng, và zsh đọc `=chữ` trần là tìm lệnh tên `chữ`
    (equals expansion, «zsh: … not found»). shlex.quote để trần chữ chỉ có ký tự an toàn, nên đích tmux `=phiên:` hỏng trên Host dùng zsh."""
    return "'" + s.replace("'", "'\\''") + "'"


def script_host_tmux_list(host: str, attached: str = "0") -> str:
    """Tên các phiên trên Host của Mac này và Host này, mỗi dòng một tên. `attached` rỗng là mọi phiên, "0" là phiên không ai nối mà tab mở ra nhận được
    (ADOPTABLE, cùng luật với script_host_tmux): host_tmux_adopt chỉ mở tab cho phiên tab đó sẽ nhận, không thì mở tab mãi tới đủ số."""
    test = f"$1 == {attached} && $2 == 1 && " if attached else ""
    return ("t=$(command -v tmux 2>/dev/null) || exit 0; "
            f"\"$t\" -L {HOST_TMUX_SOCK} list-sessions -F '#{{session_attached}} {ADOPTABLE} #{{session_name}}' 2>/dev/null | awk -v p={shlex.quote(host_tmux_prefix(host))} '{test}index($3, p) == 1 {{print $3}}'; exit 0")


def script_host_tmux_kill(names: list | None, host: str = "") -> str:
    """Tắt phiên tmux trên Host: theo tên, hoặc mọi phiên của Mac này và Host này khi `names` là None. Không có tmux hay phiên đã mất thì vẫn thành công."""
    if names is None:
        pick = script_host_tmux_list(host, "").replace("; exit 0", "")
        return f"{pick} | while read -r s; do \"$t\" -L {HOST_TMUX_SOCK} kill-session -t \"=$s\" 2>/dev/null; done; exit 0"
    return ("t=$(command -v tmux 2>/dev/null) || exit 0; "
            + "".join(f"\"$t\" -L {HOST_TMUX_SOCK} kill-session -t {zq('=' + n)} 2>/dev/null; " for n in names) + "exit 0")


# AC-647 (FR-301, C-G5): End on Host (và ✕ tab cuối, cùng đường) thu hồi token GitLab của các phiên Mac này trên Host TRƯỚC khi tắt phiên.
# Mỗi token khác nhau một lần (phiên mượn token của anh em giữ cùng token), chỉ token còn hạn. Token đi từ env của phiên (show-environment) vào biến
# của sh rồi vào env của gitlab-login logout trong một subshell: không lên argv, không vào tệp; stdout của logout (lệnh unset) bỏ đi.
# gitlab-login thoát 0 cả khi GitLab từ chối thu hồi, chỉ in «(HTTP <mã>)» ra stderr: có chữ đó là loi.
GITLAB_LOGOUT_LIMIT = 45  # giây: mỗi lần thu hồi curl chờ tối đa 15 giây


def script_host_gitlab_logout(host: str) -> str:
    """Mỗi token thu hồi một dòng gl-ok hoặc gl-loi. Host không có gitlab-login hay tmux, hoặc không phiên nào có token còn hạn: không in gì.
    Chạy bằng /bin/sh (lệnh gửi Host đi qua shell đăng nhập của người dùng, có thể là fish hay zsh)."""
    q = shlex.quote
    body = ("L=$(command -v " + q(GITLAB_LOGIN_COMMAND) + " 2>/dev/null); t=$(command -v tmux 2>/dev/null); [ -n \"$L\" ] && [ -n \"$t\" ] || exit 0; "
            'd=$(date +%s 2>/dev/null); case $d in ""|*[!0-9]*) exit 0;; esac; S=; '
            f"for x in $(\"$t\" -L {HOST_TMUX_SOCK} list-sessions -F '#{{session_name}}' 2>/dev/null | awk -v p={q(host_tmux_prefix(host))} 'index($0, p) == 1'); do "
            f'e=$("$t" -L {HOST_TMUX_SOCK} show-environment -s -t "=$x" 2>/dev/null | {GITLAB_ENV_LINES}); [ -n "$e" ] || continue; '
            'k=$(eval "$e" >/dev/null 2>&1 && printf %s "$GITLAB_LOGIN_TOKEN"); v=$(eval "$e" >/dev/null 2>&1 && printf %s "$GITLAB_LOGIN_EXPIRES"); '
            '[ -n "$k" ] || continue; case $v in ""|*[!0-9]*) continue;; esac; [ "$v" -gt "$d" ] || continue; '
            'case " $S " in *" $k "*) continue;; esac; S="$S $k"; '
            'o=$( (eval "$e" >/dev/null 2>&1; "$L" logout </dev/null 2>&1 >/dev/null) ); r=$?; case $o in *HTTP*) r=1;; esac; '
            'if [ "$r" = 0 ]; then echo gl-ok; else echo gl-loi; fi; done; exit 0')
    return "exec /bin/sh -c " + q(body)


def host_gitlab_logout(host: str) -> str:
    """AC-647: thu hồi rồi mới trả về (ssh_end_on_host tắt phiên sau đó). "ok" khi mọi token đã thu hồi, "loi" khi có token GitLab không nhận
    hay Host không trả lời, "" khi không có gì để thu hồi. Nhật ký SSH-GITLAB-THOAT <host> ok|loi, không bao giờ có token."""
    body, error = remote_run.ssh_remote(host, script_host_gitlab_logout(host), limit=GITLAB_LOGOUT_LIMIT)
    if error:
        result = "loi"
    else:
        lines = body.decode("utf-8", "replace").split()
        result = "loi" if "gl-loi" in lines else "ok" if "gl-ok" in lines else ""
    if result:
        activity.log_event("SSH-GITLAB-THOAT", host, result)
    return result


def script_host_tmux_cwd(names: list) -> str:
    """Thư mục của shell trong từng phiên trên Host, mỗi dòng `D<đường>` hoặc `-`, theo thứ tự `names`."""
    return ("t=$(command -v tmux 2>/dev/null); "
            + "".join(f"d=$([ -n \"$t\" ] && \"$t\" -L {HOST_TMUX_SOCK} display-message -p -t {zq('=' + n + ':')} '#{{pane_current_path}}' 2>/dev/null); "
                      "if [ -n \"$d\" ] && [ -d \"$d\" ]; then echo \"D$d\"; else echo -; fi; " for n in names) + "exit 0")


def script_host_tmux_command(name: str) -> str:
    """Chương trình đang chạy ở tiền cảnh trong phiên của một tab trên Host (`#{pane_current_command}`). Không có tmux hay phiên thì không in gì."""
    return ("t=$(command -v tmux 2>/dev/null); "
            f"[ -n \"$t\" ] && \"$t\" -L {HOST_TMUX_SOCK} display-message -p -t {zq('=' + name + ':')} '#{{pane_current_command}}' 2>/dev/null; exit 0")


COPY_SLACK = 3
COPY_MOUSE = b"\x01jig-mouse"  # chương trình đang giữ chuột và không có gì vừa chép


def script_host_tmux_copy(name: str) -> str:
    """Chữ vừa chọn trong phiên này, giờ của Host. Chương trình giữ chuột (Claude Code, vim, htop) thì cú kéo là của nó: lấy bộ đệm mới nhất nó tự chép
    (tên tự đặt của tmux, buffer<n>), không lấy chữ chọn từ trước khi nó chạy. Tên đó không gắn với tab nào, nên chỉ nhận bộ đệm đặt quanh lần chuột hay phím
    cuối của chính phiên này (COPY_SLACK giây): chữ chương trình ở tab khác chép không lọt vào. Không có thì in COPY_MOUSE. Không giữ chuột thì chỉ lấy bộ đệm do lần
    chọn trong phiên này đặt. list-buffers xếp mới trước nên cùng giây thì lấy dòng đầu. Mã 4 là chưa chọn gì."""
    target = zq('=' + name + ':')  # zsh trên Host hiểu =tên là tìm lệnh: phải có dấu nháy
    return (f"t=$(command -v tmux 2>/dev/null) || exit 4; now=$(date +%s); m=$(\"$t\" -L {HOST_TMUX_SOCK} display-message -p -t {target} '#{{mouse_any_flag}}' 2>/dev/null); "
            f"a=$(\"$t\" -L {HOST_TMUX_SOCK} list-clients -t {zq('=' + name)} -F '#{{client_activity}}' 2>/dev/null | sort -n | tail -n 1); "
            f"b=$(\"$t\" -L {HOST_TMUX_SOCK} list-buffers -F '#{{buffer_created}} #{{buffer_name}}' 2>/dev/null | awk -v p={shlex.quote('jig-' + name + '-')} -v m=\"$m\" -v a=\"$a\" "
            "'(m == 1 ? ($2 ~ /^buffer[0-9]+$/ && $1 >= a - " + str(COPY_SLACK) + ") : index($2, p) == 1) && $1 > c { c = $1; b = $1 \" \" $2 } END { print b }'); "
            f"if [ -z \"$b\" ] || [ $((now - ${{b%% *}})) -gt {copy_paste.SSH_COPY_SECONDS} ]; then [ \"$m\" = 1 ] && {{ printf '\\001jig-mouse'; exit 0; }}; exit 4; fi; "
            f"\"$t\" -L {HOST_TMUX_SOCK} show-buffer -b \"${{b#* }}\"")


HOST_ADOPT_WAIT = 180  # giây chờ tab đầu đăng nhập xong (mật khẩu, mã 2 lớp) trước khi hỏi Host
HOST_ADOPT_GAP = 2.0  # tab sau chỉ mở khi tab trước đã nhận xong phiên của nó, không thì hai tab tranh một phiên


def host_tmux_adopt(host: str, code: str) -> None:
    """Mở lại Host sau Disconnect hay hết giờ: tab đầu tự nhận một phiên còn chạy trên Host, các phiên còn lại mỗi phiên một tab mới, tới đủ số tab tối đa."""
    for _ in range(HOST_ADOPT_WAIT):
        with sessions.ssh_lock:
            k = sessions.ssh_sessions.get(host)
        if not k or k["ma"] != code:
            return
        if ports.pid_master(host):
            break
        time.sleep(1)
    else:
        return
    time.sleep(HOST_ADOPT_GAP)
    opened = 0
    while opened < config.SSH_MAX_TABS:
        with sessions.ssh_lock:
            k = sessions.ssh_sessions.get(host)
        if not k or k["ma"] != code:
            return
        body, error = remote_run.ssh_remote(host, script_host_tmux_list(host), limit=10)
        if error or not body or not body.strip():
            break
        if mac_tmux.ssh_tabs(host, "moi").get("loi"):
            break
        opened += 1
        time.sleep(HOST_ADOPT_GAP)
    if opened:
        activity.log_event("SSH-NHAN-PHIEN", host, str(opened))
