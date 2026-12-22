"""Mở, gia hạn, nối lại, đóng Phiên; tắt trên Host (AC-29, AC-113)."""

from __future__ import annotations

import glob
import secrets
import socket
import subprocess
import threading
import time

from cau import activity, config, tools
from man.ssh.cau import events, files, finder, host_tmux, mac_tmux, machines, network, ports, pty, remote_run, terminal, workdir, workspace


ssh_sessions: dict = {}
ssh_lock = threading.Lock()
# AC-765 (FR-324): host → Phiên đã đóng mà người dùng không tự bấm Disconnect hay End on Host: {ly: "het_han" | "thoat", luc: mili giây lúc cầu thấy (cũng là mã
# của lần đóng), giu: như giu_tren_host lần thấy cuối}. Mở lại Host hay tự ngắt thì bỏ. Ảnh trạng thái mang ở dong_vi. Giữ bởi ssh_lock.
session_ends: dict = {}


def ssh_open(host: str, directory: str = "") -> dict:
    """Mở Phiên cho host: đường pty (mặc định, FR-89) dựng phiên tmux gốc; CAU_TERM=ttyd bật một ttyd, đường dẫn ngẫu nhiên thay cho mật khẩu: -O một mình không chặn được DNS rebinding."""
    machine = machines.ssh_machine()
    if host not in {m["ten"] for m in machine}:
        return {"loi": "This Host is not in ~/.ssh/config."}
    lack = tools.need_tools(("tmux",))  # FR-83: báo thiếu và chỉ tới Setup, không để tmux văng lỗi thô trong terminal. ttyd báo ở lần bật
    if lack:
        lack += tools.need_tools(("ttyd",)) if config.TERM_MODE == "ttyd" else []  # FR-89: đường pty không cần ttyd, không được đòi cài
        return {"loi": tools.missing_text(lack), "cai_dat": lack}
    seen = mac_tmux.ssh_tmux()
    current = seen or {}
    machines.change_old_session(machine, current)  # trước khi tmux tạo phiên, kẻo a-b nhận nhầm phiên cũ của a.b
    # Ổ Mac không phân biệt hoa thường nên ControlPath %n của Srv và srv là một tệp: mở cả hai thì srv đi nhờ kết nối của Srv, lệnh chạy nhầm máy.
    # Không đổi ControlPath, vì Phiên đang chạy phải giữ được đường đi nhờ master của nó.
    duplicate = [m["ten"] for m in machine if m["ten"] != host and m["ten"].casefold() == host.casefold() and (m["ten"] in ssh_sessions or machines.session_name(m["ten"]) in current)]
    if duplicate:
        return {"loi": f"{duplicate[0]} is open, and its name differs from {host} only by letter case, so they would share one connection. Disconnect {duplicate[0]} first."}
    with ssh_lock:
        k = ssh_sessions.get(host)
        if k and k["p"].poll() is None:
            return {"ok": True}
        if k:
            del ssh_sessions[host]
        if len(ssh_sessions) >= config.SSH_MAX:
            return {"loi": f"{config.SSH_MAX} Sessions are already open. Disconnect one first."}
        code = secrets.token_urlsafe(24)
        mac_tmux.expired_mark(host).unlink(missing_ok=True)  # dấu hết hạn của Phiên trước (cầu tắt lúc đó) không được tính cho Phiên này
        # AC-768 (FR-324): chưa đọc được mốc trong tmux thì để chưa biết, ssh_view đọc lại. Bộ hẹn «mo» nhận 4 giờ từ bây giờ nhưng chỉ đặt khi tmux chưa có mốc.
        # Phiên chắc chắn mới tạo thì cầu nhớ mốc đó ở dat, để đặt lại nếu bộ hẹn đặt hỏng. Phiên đang có trong tmux (kể cả rất cũ, chưa có @jig_het) thì chỉ đọc.
        hook = mac_tmux.session_hook(host)
        fresh = not hook and seen is not None and machines.session_name(host) not in current
        expire, limit = hook or (int(time.time()) + config.SSH_TIMEOUT, config.SSH_TIMEOUT)
        correct, retried = {x["cong"] for x in ssh_sessions.values()}, False
        p = pty.start_session(host, code, expire, limit, directory) if config.TERM_MODE == "pty" else None  # ADR-1: không ttyd, không cổng riêng
        port = 0
        for port in () if config.TERM_MODE == "pty" else config.SSH_PORTS:
            if port in correct:
                continue
            with socket.socket() as s:
                s.settimeout(0.2)
                if s.connect_ex(("127.0.0.1", port)) == 0:  # ttyd mồ côi hoặc app khác giữ cổng
                    continue
            try:
                p = terminal.start_ttyd(port, code, host, expire, limit, *([directory] if directory else []))
            except OSError:  # đường ttyd chết: dò sâu một lần (vừa brew install, hay ở /usr/local) rồi thử cổng sau
                if retried or tools.need_tools(("ttyd",)):
                    return {"loi": tools.missing_text(["ttyd"]), "cai_dat": ["ttyd"]}
                retried, p = True, None
            if p:
                break
        if not p:
            return {"loi": "Could not start the terminal: tmux did not respond." if config.TERM_MODE == "pty" else "Could not start the terminal: all ports are busy."}
        asked = None if hook else time.monotonic()
        ssh_sessions[host] = k = {"p": p, "cong": port, "ma": code, "phien": machines.session_name(host), "het": expire if hook else None, "han": limit if hook else None,
                                  "doc": asked, "dat": (expire, limit) if fresh else None, "thay": False, "luc": time.time()}  # doc: từ lúc nào (monotonic) thì đọc lại mốc trong tmux; None là khỏi đọc
        session_ends.pop(host, None)
    if fresh and hook is None and config.TERM_MODE == "pty":  # ttyd: Phiên chỉ có khi trang nối vào, để ssh_view hỏi. Lần hỏi trên vừa lỗi thì cũng vậy, không chờ tmux thêm
        mac_tmux.confirm_hook(host, k, asked, tries=5)
    activity.log_event("SSH-MO", host)
    if workspace.saved_ports(host):
        threading.Thread(target=workspace.open_port_for, args=(host, []), daemon=True).start()
    if host_tmux.HOST_KEEP:
        threading.Thread(target=host_tmux.host_tmux_adopt, args=(host, code), daemon=True).start()
    return {"ok": True}


def ssh_extend(host: str, hour=None) -> dict:
    """Không có `gio`: thêm một mốc như cũ. Có `gio`: đổi mốc của riêng Phiên này, tính từ bây giờ. Phiên mở sau vẫn dùng mặc định."""
    if hour is not None and (isinstance(hour, bool) or not isinstance(hour, (int, float)) or not 0.25 <= hour <= 24):
        return {"loi": "Enter a number of hours from 0.25 to 24."}
    with ssh_lock:
        k = ssh_sessions.get(host)
        if not k:
            return {"loi": "The Session has closed."}
        old = k["het"]
        if old is None or k.get("doc") is not None:  # AC-768: mốc chưa chắc thì hỏi tmux một lần nữa; vẫn không ra thì vẫn gia hạn, nhật ký ghi unknown
            hook = mac_tmux.session_hook(host)
            old = hook[0] if hook else None
            if hook:
                k["het"], k["han"], k["doc"], k["dat"] = *hook, None, None
        limit = (k["han"] or config.SSH_TIMEOUT) if hour is None else int(hour * 3600)
        expire = int(time.time()) + limit
        if not mac_tmux.shutdown_timer(host, expire, limit):
            return {"loi": "The terminal is still opening. Try again."}
        k["het"], k["han"] = expire, limit
        if k.get("doc") is not None:
            k["doc"] = k["dat"] = None
    activity.log_event("SSH-GIA-HAN", host, *("unknown" if t is None else time.strftime("%Y-%m-%dT%H:%M:%S", time.localtime(t)) for t in (old, expire)))  # AC-767: chỉ khi tmux đã nhận mốc mới
    return {"ok": True}


def ssh_reconnect(host: str, tree: str = "", auto: bool = False) -> dict:
    """Chạy lại ssh trong các tab đã đứt: terminal, Tab tệp và mốc tự tắt giữ nguyên. Tab đầu dựng lại master, các tab sau mới đi nhờ được.
    Mỗi tab mở lại ở thư mục đã ghi của nó; chưa ghi được thì ở thư mục của cây; không có nữa thì ở home như trước.
    Người bấm Reconnect thì việc tự nối lại của Host này đếm lại từ đầu. Hai lượt không chạy chồng nhau: lượt sau thấy tab đã hết dấu đứt thì thôi."""
    if not auto:
        network.ssh_auto_reconnect.pop(host, None)
    with network.reconnect_lock:
        events.status_changed()  # tự nối lại bắt đầu: lan_noi đổi, trang thấy ngay (AC-140)
        try:
            return reconnect_tabs(host, tree, auto)
        finally:
            events.status_changed()


def reconnect_tabs(host: str, tree: str, auto: bool) -> dict:
    tree = tree if tree.startswith("/") and files.valid_path(tree) else ""
    memo = workdir.ssh_cwd_memory.get(host, {})
    with ssh_lock:
        k = ssh_sessions.get(host)
    if not k:
        return {"loi": "The Session has closed."}
    broken = [t["pane"] for t in (mac_tmux.ssh_tmux() or {}).get(k["phien"], []) if mac_tmux.broken_mark(host, t["pane"]).exists()]
    none_val = {"loi": "Could not reconnect. Disconnect and open the Host again."}
    if auto and not broken:
        return {"ok": True}
    for i, pane in enumerate(broken):
        try:
            r = subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "respawn-pane", "-k", "-t", pane, terminal.terminal_command(host, memo.get(pane) or tree)], capture_output=True, timeout=5)
        except (OSError, subprocess.TimeoutExpired):
            return none_val
        if r.returncode:
            return none_val
        for _ in range(25 if i == 0 and len(broken) > 1 else 0):
            if subprocess.run([config.SSH_BIN, "-o", config.SSH_CTL, "-O", "check", host], capture_output=True, timeout=5).returncode == 0:
                break
            time.sleep(0.2)
        if i + 1 < len(broken):
            time.sleep(config.SSH_OPEN_GAP)
    activity.log_event("SSH-NOI-LAI", host, *(["tu-dong", str((network.ssh_auto_reconnect.get(host) or {}).get("lan", 0))] if auto else []))
    if workspace.saved_ports(host):
        threading.Thread(target=workspace.open_port_for, args=(host, []), daemon=True).start()
    return {"ok": True}


def ssh_end_on_host(host: str) -> dict:
    """End on Host: tắt mọi phiên tmux của Mac này trên Host (cả phiên bỏ dở từ lần trước), rồi mới ngắt. Host không trả lời thì không ngắt,
    để người dùng biết chương trình vẫn đang chạy trên đó. ✕ tab cuối cũng đi đường này (trang gửi cùng POST /ssh/tat tren_host).
    AC-647 (FR-301): trước khi tắt, thu hồi mỗi token GitLab khác nhau còn hạn của các phiên đó (host_tmux.host_gitlab_logout). Phản hồi có
    `gitlab`: "ok" (đã thu hồi hết, trang mới được báo đã đăng xuất) hay "loi" (GitLab không nhận, Host không trả lời); không có gì để thu hồi thì không có trường."""
    with ssh_lock:
        k = ssh_sessions.get(host)
        if not k:
            return {"loi": "The Session has closed."}
    gitlab = host_tmux.host_gitlab_logout(host)
    k["tu_tat"] = True  # AC-765: lệnh kill làm ssh của các tab thoát, nhịp hỏi có thể thấy Phiên mất trước ssh_close ở dưới; đó vẫn là người dùng tự tắt
    _, error = remote_run.ssh_remote(host, host_tmux.script_host_tmux_kill(None, host), limit=15)
    if error:
        k["tu_tat"] = False
        return {"loi": "Could not end the programs on the Host, so Jig did not disconnect. " + error}
    activity.log_event("SSH-TAT-TREN-HOST", host)
    r = ssh_close(host)
    return {**r, "gitlab": gitlab} if gitlab and r.get("ok") else r


def ssh_close(host: str, code: str = "", reason: str = "ngắt") -> dict:
    with ssh_lock:
        k = ssh_sessions.get(host)
        if not k or (code and k["ma"] != code):
            return {"ok": True}
    if reason == "hết hạn":
        workspace.ws_write_host(host)  # hết giờ thì vẫn mở lại được; người dùng tự ngắt hay thoát shell thì không
    else:
        workspace.ws_drop([host])
    workspace.ssh_ws.pop(host, None)
    workspace.ssh_port_report.pop(host, None)
    with ssh_lock:
        if ssh_sessions.get(host) is not k:
            return {"ok": True}
        del ssh_sessions[host]
        if reason == "ngắt" or k.get("tu_tat"):
            session_ends.pop(host, None)
        else:
            session_ends[host] = {"ly": "het_han" if reason == "hết hạn" else "thoat", "luc": int(time.time() * 1000), "giu": k.get("giu")}
    mac_tmux.expired_mark(host).unlink(missing_ok=True)
    mac_tmux.timer_file(host).unlink(missing_ok=True)  # lần hẹn còn trong tmux không còn gì để chạy
    ports.close_all_ports(host)
    if workdir.ssh_cwd_memory.pop(host, None) is not None:
        workdir.save_cwd_memory()
    k["p"].terminate()
    pty.drop_detached(host)  # FR-90: cửa sổ phụ của Host này tự đóng theo ảnh trạng thái; dấu tách không được sống sang Phiên sau
    try:
        k["p"].wait(3)
    except subprocess.TimeoutExpired:
        k["p"].kill()
    try:
        subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "kill-session", "-t", "=" + k["phien"]], capture_output=True, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        pass
    finder.ssh_cancel_search(host)
    try:  # master không còn nằm dưới tab nào: phải bảo nó dừng, không để kết nối thừa tới Host
        subprocess.run([config.SSH_BIN, "-o", config.SSH_CTL, "-O", "exit", host], capture_output=True, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        pass
    alive = {t["pane"] for items in (mac_tmux.ssh_tmux() or {}).values() for t in items}  # dấu cùng khuôn của Host khác đang đứt thì phải còn
    for head in config.SSH_CONTROL_DIR.glob(glob.escape(mac_tmux.broken_mark(host).name) + "%*"):
        if "%" + head.name.rpartition("%")[2] not in alive:
            head.unlink(missing_ok=True)
    for head in config.SSH_CONTROL_DIR.glob(glob.escape(mac_tmux.open_hook(host).name) + "%*"):
        head.unlink(missing_ok=True)
    activity.log_event("SSH-TAT", f"{host} {reason}")
    return {"ok": True}
