"""tmux trên Mac: phiên, tab, móc, bộ hẹn tắt Phiên, tab Claude (AC-27, AC-49, AC-109)."""

from __future__ import annotations

import posixpath
import re
import shlex
import subprocess
import threading
import time
from pathlib import Path

from cau import activity, config
from man.ssh.cau import files, host_tmux, machines, network, ports, remote_run, sessions, terminal


SSH_TIMER_TICK = 300  # đồng hồ của tmux có thể đứng khi Mac ngủ: hẹn từng đoạn ngắn rồi so với giờ thật, ngủ dậy không bị trễ cả quãng đã ngủ

HOOK_RETRY = 3  # giây giữa hai lần đọc lại mốc tự đóng chưa đọc được (AC-768)

TAB_NAME_MAX = 40


def tab_name(s) -> str:
    """Tên người dùng đặt cho tab terminal: một dòng, bỏ ký tự điều khiển, tối đa 40 ký tự. Rỗng là dùng tên mặc định Terminal N."""
    return re.sub(r"[\x00-\x1f\x7f]", "", s).strip()[:TAB_NAME_MAX] if isinstance(s, str) else ""


def set_tab_name(window_id: str, name: str) -> bool:
    command = ["set-option", "-w", "-t", window_id, "@jig_ten", name] if name else ["set-option", "-w", "-u", "-t", window_id, "@jig_ten"]
    try:
        return subprocess.run([config.TMUX, "-L", config.SSH_SOCK, *command], capture_output=True, timeout=5).returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return False


def ssh_tmux() -> dict | None:
    """Phiên tmux và các tab của nó, tab cũ trước. None là không hỏi được: khác với không còn phiên, không được coi là các phiên đã thoát."""
    try:
        r = subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "list-windows", "-a", "-F", "#{session_name} #{window_id} #{window_active} #{pane_id} #{?@jig_host,#{@jig_host},-} #{?@jig_gl,#{@jig_gl},-} #{?@jig_gh,#{@jig_gh},-} #{@jig_ten}"], capture_output=True, text=True, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        return None
    if r.returncode:
        return {} if "no server running" in r.stderr or "error connecting" in r.stderr else None
    found: dict = {}
    for line in r.stdout.splitlines():
        p = line.split(" ", 7)  # tên tab ở cuối, có thể có dấu cách; mốc gl (AC-645), gh (AC-643) không có dấu cách (móc chỉ nhận a-z 0-9 : -)
        if len(p) >= 7 and all(p[:7]):
            found.setdefault(p[0], []).append({"id": p[1], "dang": p[2] == "1", "pane": p[3], "host": host_mark(p[4]), "ten_host": host_tab_name(p[4]),
                                               "gl": gitlab_mark(p[3], p[5]), "gh": gitlab_expires(p[6]), "ten": tab_name(p[7] if len(p) > 7 else "")})
    for pane in set(gitlab_seen) - {t["pane"] for items in found.values() for t in items}:
        gitlab_seen.pop(pane, None)
    for items in found.values():
        items.sort(key=lambda t: int(t["id"].lstrip("@")))
    return found


def host_mark(s: str) -> str:
    """Mốc lệnh Host báo lại qua tiêu đề pane (HOST_MARK): "tmux" là terminal chạy trong tmux trên Host, "shell" là rơi về login shell thường, rỗng là chưa báo.
    FR-114: "tmux:<hex>" là tmux kèm tên tab đã lưu ở phiên trên Host (host_tab_name)."""
    v = s[len(host_tmux.HOST_MARK):] if s.startswith(host_tmux.HOST_MARK) else ""
    return "tmux" if re.fullmatch(r"tmux(:[0-9a-f]{0,400})?", v) else v if v == "shell" else ""


# AC-645: pane → (mốc gl-ma, lúc cầu thấy nó lần đầu). Hạn của nút = lúc thấy + expires_in, để ảnh trạng thái giữ nguyên giữa các nhịp hỏi.
gitlab_seen: dict = {}


def gitlab_mark(pane: str, s: str) -> dict:
    """AC-645 (C-G2): mốc pha đăng nhập GitLab của pane (@jig_gl, móc HOST_MARK_HOOK chỉ ghi trong pha đăng nhập). {} là không ở pha đăng nhập.
    bat-dau, xong, loi → {"pha": …}; ma:<hex uri>:<hex user_code>:<giây> → {"pha": "ma", "uri", "ma", "het"}. Hỏng khuôn thì như bat-dau (không nút).
    Cầu không lọc origin ở đây: trang lọc trước khi vẽ nút, cầu lọc lại ở POST /ssh/gitlab-mo."""
    v = s[len(host_tmux.GITLAB_MARK):] if s.startswith(host_tmux.GITLAB_MARK) else ""
    if v in ("bat-dau", "xong", "loi"):
        return {"pha": v}
    m = re.fullmatch(r"ma:((?:[0-9a-f]{2}){1,1000}):((?:[0-9a-f]{2}){1,32}):([0-9]{1,4})", v)
    if not m:
        return {"pha": "bat-dau"} if v.startswith("ma:") else {}
    try:
        uri, code = bytes.fromhex(m.group(1)).decode("ascii"), bytes.fromhex(m.group(2)).decode("ascii")
    except ValueError:
        return {"pha": "bat-dau"}
    seconds = int(m.group(3))
    if not (re.fullmatch(r"https?://[!-~]+", uri) and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9-]*", code) and 0 < seconds <= 3600):
        return {"pha": "bat-dau"}
    seen = gitlab_seen.get(pane)
    if not seen or seen[0] != s:
        seen = gitlab_seen[pane] = (s, int(time.time()))
    return {"pha": "ma", "uri": uri, "ma": code, "het": seen[1] + seconds}


def gitlab_expires(s: str) -> int | None:
    """AC-643: mốc hạn token của phiên trên Host (@jig_gh = jig:gh-<GITLAB_LOGIN_EXPIRES>, móc HOST_MARK_HOOK[3]). None là không có mốc (Host không có
    gitlab-login, bản cũ), 0 là phiên không có token. Trang so với giờ của nó để hiện «GitLab sign-in expired»."""
    m = re.fullmatch(re.escape(host_tmux.GITLAB_EXPIRES_MARK) + r"([0-9]{1,12})", s)
    return int(m.group(1)) if m else None


def host_tab_name(s: str) -> str:
    """FR-114: tên tab mốc tmux:<hex> mang về từ phiên trên Host; hỏng thì rỗng."""
    m = re.fullmatch(re.escape(host_tmux.HOST_MARK) + r"tmux:([0-9a-f]{2,400})", s)
    try:
        return tab_name(bytes.fromhex(m.group(1)).decode("utf-8")) if m and len(m.group(1)) % 2 == 0 else ""
    except ValueError:
        return ""


# FR-114: (host, pane) → tên đã ghi lên Host, để mỗi tên chỉ gửi một lần; có mặt trong đây cũng là Jig đã đặt tên (kể cả rỗng) sau lần nhận lại.
host_names_sent: dict = {}


def sync_tab_names(host: str, tabs: list) -> None:
    """FR-114: tên tab ở Mac (tmux @jig_ten) và ở phiên trên Host đi theo nhau. Tab vừa nhận lại phiên chưa có tên ở Mac thì lấy tên Host báo về;
    tab có tên ở Mac (đổi tên, tab Claude) mà Host chưa biết thì ghi lên Host ở luồng riêng, không chặn nhịp hỏi."""
    for t in tabs:
        if t.get("host") != "tmux" or not t.get("pane"):
            continue
        key = (host, t["pane"])
        if not t.get("ten") and t.get("ten_host") and key not in host_names_sent:
            if set_tab_name(t["id"], t["ten_host"]):
                t["ten"] = t["ten_host"]
            host_names_sent[key] = t["ten_host"]
        elif t.get("ten", "") != host_names_sent.get(key, t.get("ten_host", "")):
            host_names_sent[key] = t.get("ten", "")
            name = host_tmux.host_tmux_name(host, t["pane"])
            threading.Thread(target=remote_run.ssh_remote, args=(host, host_tmux.script_host_tmux_name(name, t.get("ten", ""))), kwargs={"limit": 10}, daemon=True).start()


def session_state(host: str, s: dict) -> dict:
    """FR-63: trạng thái Phiên cho thanh Phiên, tính từ đúng thứ cầu đã có, không hỏi Host.
    ket_noi: dang (đang nối), xong, lai (đang tự nối lại), dut. lan_noi: lần tự nối lại thứ mấy trên toi_da_noi.
    giu: True là mọi tab đã báo chạy trong tmux trên Host, False là có tab rơi về shell thường (hay HOST_KEEP tắt), None là chưa biết."""
    tabs = s["tabs"]
    marks = [t.get("host", "") for t in tabs]
    if not host_tmux.HOST_KEEP or "shell" in marks:
        keep = False
    elif marks and all(m == "tmux" for m in marks if m) and any(marks):
        keep = True
    else:
        keep = None
    if s["dut"]:
        state = "lai" if s["tu_noi"] else "dut"
    elif any(marks) or (tabs and ports.pid_master(host)):  # tab từ bản trước không có mốc: master sống là đã nối
        state = "xong"
    else:
        state = "dang"
    return {"ket_noi": state, "giu_tren_host": keep, "lan_noi": (network.ssh_auto_reconnect.get(host) or {}).get("lan", 0), "toi_da_noi": len(config.SSH_AUTO_RECONNECT_WAITS)}


def refresh_hooks(current: dict) -> None:
    """AC-768 (FR-324): đọc lại mốc tự đóng của các Phiên cầu chưa biết chắc, theo nhịp của ssh_view, mỗi Phiên cách nhau HOOK_RETRY giây."""
    with sessions.ssh_lock:
        wait = [(h, k, k["doc"]) for h, k in sessions.ssh_sessions.items() if k.get("doc") is not None and k["doc"] <= time.monotonic() and k["phien"] in current]
    for h, k, asked in wait:
        if confirm_hook(h, k, asked) == ():  # tmux đang kẹt: các Phiên còn lại để nhịp sau, không cộng dồn thời gian chờ vào một ảnh
            break


def confirm_hook(host: str, k: dict, asked: float, tries: int = 1) -> tuple | None:
    """Hỏi tmux mốc của Phiên k và nhớ lại; trả như session_hook. Phiên mới mở (k["dat"]: mốc, hạn cầu tính lúc mở) mà tmux trả lời là chưa có mốc thì đặt đúng mốc đó
    rồi hỏi lại; đọc lỗi thì không đặt gì. Phiên cũ không có dat nên chỉ đọc. tries: số lần hỏi, cách 0,1 giây, chờ bộ hẹn «mo» vừa giao kịp đặt.
    Hỏi tmux ngoài khoá. Trong lúc hỏi mà Phiên đã đóng, mở lại hay vừa gia hạn (doc đổi) thì bỏ kết quả."""
    hook = session_hook(host)
    for _ in range(tries - 1):
        if hook is not None:
            break
        time.sleep(0.1)
        hook = session_hook(host)
    if hook is None and k.get("dat"):
        with sessions.ssh_lock:  # giữ khoá lúc đặt: Phiên không thể bị thay bằng Phiên khác cùng tên rồi nhận mốc của Phiên trước
            done = sessions.ssh_sessions.get(host) is k and k["doc"] == asked and place_hook(host, *k["dat"])
        hook = session_hook(host) if done else ()
    with sessions.ssh_lock:
        if sessions.ssh_sessions.get(host) is k and k["doc"] == asked:
            if hook:
                k["het"], k["han"], k["doc"], k["dat"] = *hook, None, None
            else:
                k["doc"] = time.monotonic() + HOOK_RETRY
    return hook


def time_left(k: dict) -> dict:
    """Phần giờ của một Phiên trong ảnh trạng thái. AC-768: chưa biết mốc thì het là None và không có con_phut (trang 1.22 và cửa sổ tách so con_phut < 15,
    None ở đó thành 0 phút); han_phut khi đó là số Extend sẽ cộng."""
    if k["het"] is None:
        return {"het": None, "han_phut": config.SSH_TIMEOUT // 60}
    return {"con_phut": max(0, int((k["het"] - time.time()) // 60)), "het": int(k["het"]), "han_phut": k["han"] // 60}


def ssh_view() -> dict:
    machine = machines.ssh_machine()
    current = ssh_tmux()
    machines.change_old_session(machine, current or {})
    finished = []
    with sessions.ssh_lock:
        for host, k in sessions.ssh_sessions.items() if current is not None else ():
            if k["phien"] in current:
                k["thay"] = True  # ttyd chỉ tạo phiên tmux khi trang nối vào, nên chưa thấy không có nghĩa đã kết thúc
            elif k["thay"] or k["p"].poll() is not None or time.time() - k["luc"] > 8:  # phiên thoát giữa hai nhịp hỏi thì không kịp thấy
                finished.append((host, k["ma"], "hết hạn" if expired_mark(host).exists() else "đã thoát"))  # AC-765: dấu do bộ hẹn ghi, không đoán theo giờ (shell thoát lúc không trang nào hỏi)
    for host, code, reason in finished:
        sessions.ssh_close(host, code, reason)
    if current:
        refresh_hooks(current)
    with sessions.ssh_lock:
        session, unknown = {}, []
        for h, k in sessions.ssh_sessions.items():
            if host_tmux.HOST_KEEP:
                sync_tab_names(h, (current or {}).get(k["phien"], []))
            tabs = [{"id": t["id"], "dang": t["dang"], "dut": broken_mark(h, t["pane"]).exists(), "ten": t.get("ten", ""), "host": t.get("host", ""), **({"gl": t["gl"]} if t.get("gl") else {}),
                     **({"gh": t["gh"]} if t.get("gh") is not None else {})} for t in (current or {}).get(k["phien"], [])]
            session[h] = {"url": f"http://127.0.0.1:{k['cong']}/{k['ma']}/", **time_left(k), "tabs": tabs, "dut": any(t["dut"] for t in tabs), "cong": len(ports.ssh_ports.get(h, [])),
                        "tu_noi": any(t["dut"] for t in tabs) and not (network.ssh_auto_reconnect.get(h) or {}).get("dung", False)}
            unknown.append(h)
        ends = [{"host": h, **e} for h, e in sessions.session_ends.items() if h not in session]
    from man.ssh.cau import pty  # pty nhập mac_tmux: nhập muộn để không vòng
    for h in unknown:  # ngoài khoá: pid_master gọi ssh -O check
        session[h].update(session_state(h, session[h]))
        if session[h]["giu_tren_host"] is not None and (k := sessions.ssh_sessions.get(h)):
            k["giu"] = session[h]["giu_tren_host"]  # AC-765: lúc Phiên đóng thì tab đã mất, không tính lại được
        ids = {t["id"] for t in session[h]["tabs"]}
        session[h]["tach"] = [w for w in pty.detached_tabs(h) if w in ids]  # FR-90: tab đang ở cửa sổ riêng, cửa sổ chính không hiện
    keep = [m["ten"] for m in machine if machines.session_name(m["ten"]) in (current or ()) and m["ten"] not in session]  # cầu khởi động lại: tmux còn, ttyd đã mất
    keep_count = {h: len((current or {}).get(machines.session_name(h), [])) for h in keep}  # màn rỗng ghi "2 terminals running" như prototype (AC-160)
    return {"may": machine, "phien": session, "giu": keep, "giu_so": keep_count, "toi_da": config.SSH_MAX, "han_phut": config.SSH_TIMEOUT // 60, "giu_host": host_tmux.HOST_KEEP, "dong_vi": ends}


def timer_file(host: str) -> Path:
    return config.SSH_CONTROL_DIR / ("hen-" + machines.session_name(host))


def expired_mark(host: str) -> Path:
    """AC-765: bộ hẹn ghi dấu này ngay trước khi tắt Phiên vì tới mốc. Có dấu là hết hạn, không có là Phiên mất vì lý do khác."""
    return config.SSH_CONTROL_DIR / ("hethan-" + machines.session_name(host))


def timer_command(host: str, *params_of) -> str:
    # tmux hiện chữ in ra và mã lỗi của run-shell lên pane đang dùng, nên lệnh phải im và luôn thành công, kể cả khi tệp đã bị xoá.
    return f"/bin/sh {shlex.quote(str(timer_file(host)))} {' '.join(str(x) for x in params_of)} >/dev/null 2>&1 || :"


def script_timer(host: str, code: str) -> str:
    """Bộ hẹn tắt Phiên, do chính tmux server gọi nên vẫn chạy khi Jig và cầu đã thoát. Lúc chờ không có tiến trình nào: `run-shell -d` chỉ là một đồng hồ trong server.
    Option @jig_het là mốc duy nhất. Lần hẹn nào thấy mốc đã khác thì tự bỏ, nên đổi mốc hay tắt Phiên là các lần hẹn cũ hết tác dụng."""
    t, s = f"{shlex.quote(config.TMUX)} -L {shlex.quote(config.SSH_SOCK)}", shlex.quote(f"={machines.session_name(host)}:")
    ctl = shlex.quote(str(config.SSH_CONTROL_DIR))
    read = f"cu=$({t} show-options -qv -t {s} @jig_het)"
    return (f"f={shlex.quote(shlex.quote(str(timer_file(host))))}\n"
            f"{read} || {{ sleep 1; {read}; }} || exit 0\n"  # AC-768: đọc hỏng không phải là chưa có mốc, kẻo «mo» đặt đè 4 giờ mới. -q nên chưa có mốc vẫn trả 0
            'if [ "$1" = mo ]; then\n'  # trang vừa nối vào. Phiên của bản cũ chưa có mốc thì đặt, Phiên đã có mốc thì giữ
            '  [ -z "$cu" ] || exit 0\n'
            f'  {t} set-option -o -t {s} @jig_het "$2" \\; set-option -t {s} @jig_han "$3" || exit 0\n'
            '  cu=$2\n'
            'fi\n'
            '[ "$2" = "$cu" ] || exit 0\n'
            'c=$(($2 - $(date +%s)))\n'
            'if [ "$c" -gt 0 ]; then\n'
            f'  [ "$c" -gt {SSH_TIMER_TICK} ] && c={SSH_TIMER_TICK}\n'
            f'  {t} run-shell -b -d "$c" "/bin/sh $f hen $2 >/dev/null 2>&1 || :"\n'
            '  exit 0\n'
            'fi\n'
            f"p=$({t} list-panes -s -t {shlex.quote('=' + machines.session_name(host))} -F '#{{pane_id}}')\n"  # dấu đứt theo khuôn cũ, a.b và a-b chung phần đầu nên chỉ xoá đúng pane của Phiên này
            f": > {shlex.quote(str(expired_mark(host)))}\n"  # AC-765: trước kill-session, kẻo cầu thấy Phiên mất mà chưa có dấu
            f"{t} kill-session -t {shlex.quote('=' + machines.session_name(host))}\n"
            f"{shlex.quote(config.SSH_BIN)} -o {shlex.quote(config.SSH_CTL)} -O exit {shlex.quote(host)}\n"
            f"for x in $p; do rm -f {ctl}/{shlex.quote(broken_mark(host).name)}$x; done\n"
            f"rm -f {ctl}/{shlex.quote(open_hook(host).name)}%*\n"
            f"pkill -f {shlex.quote('/' + code + ' -O')}\n"  # ttyd còn sót nếu cầu đã bị giết
            'rm -f "$0"\n')


def shutdown_timer(host: str, expire: int, limit: int) -> bool:
    """Đổi mốc của Phiên đang có trong tmux. Sai là Phiên chưa kịp mở hoặc đã tắt."""
    s = f"={machines.session_name(host)}:"
    try:
        r = subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "set-option", "-t", s, "@jig_het", str(expire), ";", "set-option", "-t", s, "@jig_han", str(limit), ";",
                            "run-shell", "-b", timer_command(host, "hen", expire)], capture_output=True, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        if k := sessions.ssh_sessions.get(host):  # AC-768: tmux có thể nhận lệnh sau khi ta thôi chờ, nên mốc đang nhớ không còn chắc
            k["doc"] = time.monotonic()
        return False
    return r.returncode == 0


def place_hook(host: str, expire: int, limit: int) -> bool:
    """AC-768: đặt mốc và chạy bộ hẹn chỉ khi tmux chưa có mốc. -o: đã có mốc (bộ hẹn «mo» hay Extend vừa đặt) thì set-option lỗi và tmux bỏ cả phần sau của chuỗi,
    nên không đè mốc và không thêm bộ hẹn. Sai là tmux không trả lời; đúng thì vẫn phải đọc lại mới biết mốc nào đang có."""
    s = f"={machines.session_name(host)}:"
    try:
        subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "set-option", "-o", "-t", s, "@jig_het", str(expire), ";", "set-option", "-t", s, "@jig_han", str(limit), ";",
                        "run-shell", "-b", timer_command(host, "hen", expire)], capture_output=True, timeout=2)
    except (OSError, subprocess.TimeoutExpired):
        return False
    return True


def session_hook(host: str) -> tuple | None:
    """Mốc đang hẹn trong tmux. Cầu khởi động lại phải giữ mốc này: tính lại từ đầu thì cứ mở app là Phiên được thêm 4 giờ.
    AC-768: (mốc, hạn); None là tmux trả lời và không có mốc (chưa có Phiên, hay Phiên rất cũ); () là đọc lỗi, không biết có mốc hay không."""
    try:
        r = subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "display-message", "-p", "-t", f"={machines.session_name(host)}:", "#{@jig_het} #{@jig_han}"], capture_output=True, text=True, timeout=2)
    except (OSError, subprocess.TimeoutExpired):
        return ()
    if r.returncode:
        return None if any(x in (r.stderr or "") for x in ("can't find", "no server running", "error connecting")) else ()
    p = r.stdout.split()
    if not p:
        return None
    return (int(p[0]), int(p[1])) if len(p) == 2 and p[0].isdigit() and p[1].isdigit() else ()


def broken_mark(host: str, pane: str = "") -> Path:
    """Mỗi tab một dấu, tên theo pane: `pane` rỗng là phần đầu chung, lệnh terminal tự nối $TMUX_PANE.
    Giữ khuôn tên cũ: pane đang chạy từ bản trước đã ghi cứng đường này. Mã pane là duy nhất trong server tmux nên hai Host không chung dấu."""
    return config.SSH_CONTROL_DIR / ("dut-" + machines.old_name(host) + pane)


def open_hook(host: str, pane: str = "") -> Path:
    """Lúc ssh của pane này chạy gần nhất. Shell trên Host xếp theo lúc mở, tab nối lại thì mới hơn các tab sau nó, nên không xếp theo số tab được."""
    return config.SSH_CONTROL_DIR / ("mo-" + machines.session_name(host) + pane)


def opened_at(host: str, pane: str) -> int:
    try:
        return open_hook(host, pane).stat().st_mtime_ns
    except OSError:
        return 0  # tab của bản cũ chưa có dấu: cũ hơn mọi tab có dấu


def claude_tab_name(directory: str, nguy: bool = False) -> str:
    """Tên tab Claude: chữ claude đứng đầu để cắt bớt tên thư mục dài vẫn thấy, kèm tên thư mục. Skip Permissions (AC-639): «claude ⚠», vẫn bắt đầu bằng claude
    nên trang vẫn nhận là tab Claude (sh-lib.js isClaudeTab)."""
    base = posixpath.basename(directory.rstrip("/"))
    head = "claude ⚠" if nguy else "claude"
    return tab_name(f"{head} · {base}" if base else head)  # không theo CLAUDE_COMMAND: claude giả của e2e (CAU_CLAUDE_LENH) cũng mang tên claude


def claude_tab(host: str, session: str, directory: str, nguy: bool = False) -> dict:
    """AC-119: tab terminal mới ở thư mục đó, chạy claude trong shell tương tác của Host. Host có tmux thì lệnh Host tự gõ claude vào phiên mới;
    rơi về shell thường (Host không có tmux, CAU_SSH_GIU=0) thì cầu gõ vào pane ở Mac khi shell trên Host đã in dấu nhắc.
    nguy (AC-639, D-122): gõ host_tmux.CLAUDE_SKIP thay claude, tên tab «claude ⚠ · <dir>», ghi nhật ký cầu SSH-CLAUDE-NGUY.
    AC-672 (D-G17): mở tab không đăng nhập GitLab, nên không có gì để chờ: gõ như AC-639."""
    kind = "nguy" if nguy else True
    try:
        r = subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "new-window", "-P", "-F", "#{window_id} #{pane_id}", "-t", f"={session}:", "-n", "t", terminal.terminal_command(host, directory, claude=kind)],
                           capture_output=True, text=True, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        return {"loi": "tmux did not respond."}
    p = (r.stdout or "").split()
    if r.returncode or len(p) != 2:
        return {"loi": "tmux could not do this."}
    set_tab_name(p[0], claude_tab_name(directory, nguy))
    threading.Thread(target=claude_on_shell, args=(p[1], None, host_tmux.claude_command(kind)), daemon=True).start()
    if nguy:
        activity.log_event("SSH-CLAUDE-NGUY", host, directory or "~")
    return {"ok": True, "pane": p[1]}  # pane: FR-107 dán câu hỏi vào đúng tab này


def claude_on_shell(pane: str, wait: float | None = None, command: str | None = None) -> bool:
    """Gõ claude vào pane ở Mac khi tab rơi về shell thường. Giữ chạy trên Host: chờ mốc, mốc tmux thì lệnh Host đã gõ rồi, không có mốc thì thôi
    (gõ mù thì có thể chạy claude hai lần). Shell đã in gì đó ra màn (dấu nhắc) mới gõ, hết giờ mà mốc là shell hay không giữ chạy thì vẫn gõ."""
    end = time.time() + (host_tmux.CLAUDE_WAIT if wait is None else wait)
    tm = lambda *a: subprocess.run([config.TMUX, "-L", config.SSH_SOCK, *a], capture_output=True, text=True, timeout=5)
    ready = not host_tmux.HOST_KEEP
    try:
        while time.time() < end:
            v = tm("display-message", "-p", "-t", pane, "#{pane_id} #{@jig_host}")
            if v.returncode or not v.stdout.startswith(pane):
                return False  # tab đã đóng
            mark = v.stdout.split(" ", 1)[1].strip()
            if host_tmux.HOST_KEEP and re.fullmatch(re.escape(host_tmux.HOST_MARK) + r"tmux(:[0-9a-f]*)?", mark):  # FR-114: "tmux:<hex>" cũng là tmux trên Host
                return False
            ready = ready or mark == host_tmux.HOST_MARK + "shell"
            if ready and re.search(r"\S", tm("capture-pane", "-p", "-t", pane).stdout or ""):
                break
            time.sleep(0.2)
        if not ready:
            return False
        return tm("send-keys", "-t", pane, "-l", command or host_tmux.CLAUDE_COMMAND).returncode == 0 and tm("send-keys", "-t", pane, "Enter").returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return False


SHELLS = {"sh", "bash", "zsh", "fish", "dash", "ksh", "mksh", "tcsh", "csh", "ash", "nu", "elvish", "xonsh"}
TAB_RUNNING_LIMIT = 1.5  # giây chờ Host trả lời khi hỏi tab có đang chạy lệnh (FR-90, AC-189)


def tab_running(host: str, tab: dict, last: bool) -> dict:
    """Cửa sổ phụ sắp đóng tab (⌘W, nút đỏ, AC-189): tab có đang chạy lệnh không. ranh True là shell đang rảnh, False là đang chạy `lenh`,
    None là không biết (Host không có tmux, không có master, đứt, quá hạn): trang hỏi lại người dùng, không đóng mù. cuoi: tab cuối của Phiên."""
    k = {"ok": True, "cuoi": last, "ranh": None, "lenh": "", "vi": ""}  # vi: vì sao không biết (ghi để đọc nhật ký và e2e, trang không hiện)
    if not host_tmux.HOST_KEEP:
        return {**k, "vi": "host-khong-tmux"}
    if broken_mark(host, tab["pane"]).exists():
        return {**k, "vi": "dut"}
    if not ports.pid_master(host):
        return {**k, "vi": "khong-master"}
    t0 = time.monotonic()
    body, error = remote_run.ssh_remote(host, host_tmux.script_host_tmux_command(host_tmux.host_tmux_name(host, tab["pane"])), limit=TAB_RUNNING_LIMIT)
    line = [] if error or body is None else body.decode("utf-8", "replace").strip().splitlines()[-1:]
    command = (line[0] if line else "").strip()
    if not command:
        return {**k, "vi": (error[:80] if error else "rong") + f" {time.monotonic() - t0:.2f}s"}
    if command:
        k["lenh"] = command[:60]
        k["ranh"] = command.lstrip("-").rsplit("/", 1)[-1] in SHELLS
    return k


GITLAB_AGAIN_BUSY = "Claude in this tab keeps the old sign-in. Exit it, sign in, then start it again"
GITLAB_AGAIN_UNKNOWN = "Jig could not check whether this terminal is free, so it did nothing. Try again in a moment."


def gitlab_again(host: str, tab: dict, last: bool) -> dict:
    """AC-673 (FR-301, D-G14): nút «Sign in to GitLab» / «Sign in again» của tab không có token còn hạn. Chỉ chạy khi người dùng bấm. Hỏi Host như FR-90
    (tab_running): shell rảnh thì chạy lại lệnh của tab với pha đăng nhập (respawn-pane pane ở Mac với terminal_command login=True): gitlab-login chạy ở sh
    bọc ngoài trên Host (link, mã, mốc gl tới Mac nên có nút Open GitLab sign-in), token vào env của phiên Host rồi shell của phiên khởi động lại (giá đã
    chấp nhận), nên tab mới mượn được và End on Host thu hồi được. Đang chạy chương trình (vd claude) thì không làm gì, trả câu GITLAB_AGAIN_BUSY;
    không biết (Host không tmux, đứt, không master, quá hạn) thì cũng không làm gì. Không gõ chữ nào vào pane; token không đi qua cầu."""
    from man.ssh.cau import workdir  # nạp lúc gọi: workdir nạp mac_tmux ở mức module
    r = tab_running(host, tab, last)
    if r.get("ranh") is None:
        activity.log_event("SSH-GITLAB-LAI", host, "loi")
        return {"loi": GITLAB_AGAIN_UNKNOWN}
    if not r["ranh"]:
        activity.log_event("SSH-GITLAB-LAI", host, "ban")
        return {"ok": True, "ban": True, "bao": GITLAB_AGAIN_BUSY}
    directory = workdir.ssh_cwd_memory.get(host, {}).get(tab["pane"]) or ""  # như Reconnect: chỉ dùng khi phiên trên Host đã mất
    try:
        done = subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "respawn-pane", "-k", "-t", tab["pane"], terminal.terminal_command(host, directory, login=True)],
                              capture_output=True, timeout=5).returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        done = False
    activity.log_event("SSH-GITLAB-LAI", host, "ok" if done else "loi")
    return {"ok": True, "lai": True} if done else {"loi": "tmux could not restart this terminal."}


def ssh_tabs(host: str, op: str, code: str = "", directory: str = "", name: str = "") -> dict:
    """Tab terminal là cửa sổ tmux của Phiên: cùng một ttyd, bền như Phiên, Phiên tắt thì tab tắt theo."""
    with sessions.ssh_lock:
        k = sessions.ssh_sessions.get(host)
    if not k:
        return {"loi": "The Session has closed."}
    if directory and not (directory.startswith("/") and files.valid_path(directory)):
        return {"loi": "Invalid path."}
    items = (ssh_tmux() or {}).get(k["phien"], [])
    if op in ("moi", "claude", "claude-nguy"):
        if not items:
            return {"loi": "The terminal is still opening. Try again."}
        if len(items) >= config.SSH_MAX_TABS:
            return {"loi": f"A Host can have {config.SSH_MAX_TABS} terminals at most. Close one first."}
        if op in ("claude", "claude-nguy"):
            return claude_tab(host, k["phien"], directory, op == "claude-nguy")
        command = ["new-window", "-t", f"={k['phien']}:", "-n", "t", terminal.terminal_command(host, directory)]
    elif op == "doi-ten" and code in {t["id"] for t in items}:
        if isinstance(name, str) and len(name) > 200:
            return {"loi": "Name is too long."}
        return {"ok": True, "ten": tab_name(name)} if set_tab_name(code, tab_name(name)) else {"loi": "tmux could not rename this terminal."}
    elif op == "chay" and code in {t["id"] for t in items}:
        return tab_running(host, next(t for t in items if t["id"] == code), len(items) < 2)
    elif op == "gitlab-lai" and code in {t["id"] for t in items}:
        return gitlab_again(host, next(t for t in items if t["id"] == code), len(items) < 2)
    elif op in ("chon", "dong", "tach") and code in {t["id"] for t in items}:
        if op in ("dong", "tach") and len(items) < 2:
            return {"loi": "This is the last terminal. Use Session ▾ to disconnect."}
        # D-10 (Midnight): Detach theo tab. Đóng cửa sổ tmux ở Mac mà không tắt phiên trên Host: ssh của tab thoát, phiên Host thành không ai nối,
        # tab mới (+) hay lần mở Host sau nhận lại nó (script_host_tmux, host_tmux_adopt). Host không giữ tmux thì tách cũng là đóng
        op_tmux = "dong" if op == "tach" else op
        if op == "dong" and host_tmux.HOST_KEEP:  # đóng tab là thôi việc trong tab đó, không để phiên trên Host chạy mãi. Host không trả lời thì lần mở sau tab mới nhận lại phiên đó
            pane = next(t["pane"] for t in items if t["id"] == code)
            if not broken_mark(host, pane).exists():
                remote_run.ssh_remote(host, host_tmux.script_host_tmux_kill([host_tmux.host_tmux_name(host, pane)]), limit=10)
        # Đích luôn kèm phiên gốc: @id trần để tmux tự chọn một phiên chứa cửa sổ đó, có phiên xem (nhóm, FR-90) thì thường là phiên xem
        # vừa dùng, nên phiên gốc không đổi và cửa sổ chính không chuyển được tab (lỗi 1.14.0)
        command = ["select-window" if op_tmux == "chon" else "kill-window", "-t", f"={k['phien']}:{code}"]
    else:
        return {"loi": "This terminal no longer exists."}
    try:
        r = subprocess.run([config.TMUX, "-L", config.SSH_SOCK, *command], capture_output=True, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        return {"loi": "tmux did not respond."}
    if r.returncode and op in ("dong", "tach") and code not in {t["id"] for t in (ssh_tmux() or {}).get(k["phien"], [{"id": code}])}:
        return {"ok": True}  # tắt phiên trên Host thì ssh trong tab thoát và tmux tự đóng cửa sổ trước kill-window: tab đã đóng, không phải lỗi
    return {"loi": "tmux could not do this."} if r.returncode else {"ok": True}
