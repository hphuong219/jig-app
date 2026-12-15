"""Không gian làm việc và lệnh lưu sẵn (AC-93, AC-95)."""

from __future__ import annotations

import json
import os
import re
import secrets
import subprocess
import threading
import time
import urllib.parse
from pathlib import Path

from cau import activity, config
from man.ssh.cau import copy_paste, files, host_tmux, mac_tmux, machines, ports, sessions, terminal, workdir


# ---------------------------------------------------------------- không gian làm việc, tunnel và lệnh lưu sẵn
WORKSPACE_FILE = config.SSH_CONTROL_DIR / "khong-gian.json"
PORTS_FILE = config.SSH_CONTROL_DIR / "cong-luu.json"
SAVED_COMMANDS_FILE = config.SSH_CONTROL_DIR / "lenh-luu.json"
GITLAB_LOGIN_FILE = config.SSH_CONTROL_DIR / "gitlab-login.json"  # AC-641 (FR-301, D-G4): chỉ {host: false} của Host đã tắt; jig-fork có CAU_SSH_DK riêng nên tệp riêng
WS_MAX_FILES = 20
COMMAND_MAX = 50
COMMAND_LIMIT = 2000
WS_WAIT_SECONDS = 90
ssh_ws: dict[str, dict] = {}  # phần của trang: tệp đang mở và thư mục cây của từng Host
ssh_port_report: dict[str, str] = {}
ws_lock = threading.Lock()


def read_json_locked(file: Path) -> dict:
    try:
        d = json.loads(file.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return d if isinstance(d, dict) else {}


def write_json_locked(file: Path, d: dict) -> None:
    """Tệp 600 trong thư mục điều khiển ssh, ghi qua tệp tạm để app tắt giữa chừng không để lại tệp hỏng."""
    config.SSH_CONTROL_DIR.mkdir(mode=0o700, parents=True, exist_ok=True)
    tmp = file.with_suffix(".tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False)
    tmp.replace(file)


def valid_port(t) -> dict | None:
    """Một tunnel đã lưu. Kiểm lại như lúc mở, vì tệp có thể bị sửa tay."""
    try:
        kind, mac, remote, target = t["kieu"], int(t["mac"]), int(t["xa"]), str(t.get("dich") or "localhost")
    except (KeyError, TypeError, ValueError):
        return None
    if kind not in ("L", "R") or not (0 < mac < 65536 and 0 < remote < 65536) or not ports.TARGET_NAME.fullmatch(target):
        return None
    return {"kieu": kind, "mac": mac, "xa": remote, "dich": target}


def port_lock(t: dict) -> str:
    return f"{t['kieu']}:{t['mac']}:{t['xa']}:{t['dich']}"


def path_list(items, max_count: int) -> list[str]:
    return [d for d in (items if isinstance(items, list) else []) if isinstance(d, str) and d.startswith("/") and files.valid_path(d)][:max_count]


def ws_read() -> dict:
    d = read_json_locked(WORKSPACE_FILE)
    found = {}
    for h, v in (d.get("host") or {}).items() if isinstance(d.get("host"), dict) else ():
        if not (isinstance(h, str) and config.HOST_NAME.fullmatch(h) and isinstance(v, dict)):
            continue
        tabs = [x if isinstance(x, str) and (x == "" or (x.startswith("/") and files.valid_path(x))) else "" for x in (v.get("tabs") if isinstance(v.get("tabs"), list) else [])][:config.SSH_MAX_TABS]
        tree = v.get("cay") if isinstance(v.get("cay"), str) and v["cay"].startswith("/") and files.valid_path(v["cay"]) else ""
        found[h] = {"tabs": tabs, "ten": [mac_tmux.tab_name(x) for x in (v.get("ten") if isinstance(v.get("ten"), list) else [])][:config.SSH_MAX_TABS], "tep": path_list(v.get("tep"), WS_MAX_FILES), "cay": tree,
                 "cong": [c for c in map(valid_port, v.get("cong") if isinstance(v.get("cong"), list) else []) if c][:ports.SSH_PORT_MAX],
                 "luc": v.get("luc") if isinstance(v.get("luc"), (int, float)) else 0}
    return found


def ws_write_host(host: str) -> None:
    """Ảnh của một Host đang mở: thư mục từng tab theo thứ tự tab, tệp đang mở, thư mục cây, tunnel đang mở.
    tmux không còn tab nào (Phiên vừa hết hạn) thì giữ danh sách tab của ảnh trước, không ghi đè bằng danh sách rỗng."""
    with sessions.ssh_lock:
        k = sessions.ssh_sessions.get(host)
        port = [valid_port(t) for t in ports.ssh_ports.get(host, []) if not t["dut"]]
    if not k:
        return
    items = (mac_tmux.ssh_tmux() or {}).get(k["phien"], [])
    memo = workdir.ssh_cwd_memory.get(host, {})
    with ws_lock:
        d = ws_read()
        old = d.get(host, {})
        fe = ssh_ws.get(host, {})
        d[host] = {"tabs": [memo.get(t["pane"], "") for t in items] if items else old.get("tabs", []), "ten": [t.get("ten", "") for t in items] if items else old.get("ten", []), "tep": fe.get("tep", old.get("tep", [])),
                   "cay": fe.get("cay", old.get("cay", "")), "cong": [c for c in port if c], "luc": time.time()}
        write_json_locked(WORKSPACE_FILE, {"host": d})


def ws_drop(hosts) -> None:
    with ws_lock:
        d = ws_read()
        for h in hosts:
            d.pop(h, None)
        write_json_locked(WORKSPACE_FILE, {"host": d})


def ssh_ws_page(host: str, file, tree: str) -> dict:
    """Trang báo tệp đang mở và thư mục cây. Chỉ đường dẫn, không có nội dung tệp."""
    with sessions.ssh_lock:
        has = host in sessions.ssh_sessions
    if not has:
        return {"ok": True}
    ssh_ws[host] = {"tep": path_list(file, WS_MAX_FILES), "cay": tree if isinstance(tree, str) and tree.startswith("/") and files.valid_path(tree) else ""}
    ws_write_host(host)
    return {"ok": True}


def ws_view() -> dict:
    """Host của lần làm việc trước mà nay chưa mở. `con`: Phiên tmux còn sống, mở lại là vào đúng các tab cũ."""
    known = {m["ten"] for m in machines.ssh_machine()}
    current = mac_tmux.ssh_tmux() or {}
    with sessions.ssh_lock:
        open_ = set(sessions.ssh_sessions)
    save = read_json_locked(PORTS_FILE)
    items = [{"host": h, "so_tab": max(1, len(v["tabs"])), "so_tep": len(v["tep"]), "so_cong": len({port_lock(c) for c in v["cong"] + saved_ports(h)}),
           "con": machines.session_name(h) in current, "luc": v["luc"]} for h, v in ws_read().items() if h in known and h not in open_]
    return {"host": sorted(items, key=lambda x: -x["luc"])[:config.SSH_MAX], "co_luu": bool(save)}


def ws_valid(host: str, add: list[str], port: list[dict], name: list | None = None) -> None:
    """Sau khi trang nối vào và tmux đã có Phiên: dựng các tab còn lại ở đúng thư mục, rồi mở tunnel khi kết nối chính sẵn sàng."""
    expire = time.time() + WS_WAIT_SECONDS
    with sessions.ssh_lock:
        k = sessions.ssh_sessions.get(host)
    while k and time.time() < expire and not (mac_tmux.ssh_tmux() or {}).get(k["phien"]):
        time.sleep(0.5)
    if not k or not (mac_tmux.ssh_tmux() or {}).get(k["phien"]):
        return
    head = (mac_tmux.ssh_tmux() or {}).get(k["phien"], [])[0]["id"]
    name = name or []
    if name and name[0]:
        mac_tmux.set_tab_name(head, name[0])
    for i, d in enumerate(add):
        time.sleep(config.SSH_OPEN_GAP)
        try:
            r = subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "new-window", "-P", "-F", "#{window_id}", "-t", f"={k['phien']}:", "-n", "t", terminal.terminal_command(host, d)], capture_output=True, text=True, timeout=5)
        except (OSError, subprocess.TimeoutExpired):
            break
        if r.returncode == 0 and (r.stdout or "").strip().startswith("@") and i + 1 < len(name) and name[i + 1]:
            mac_tmux.set_tab_name(r.stdout.strip(), name[i + 1])
    if add:
        try:
            subprocess.run([config.TMUX, "-L", config.SSH_SOCK, "select-window", "-t", f"={k['phien']}:{head}"], capture_output=True, timeout=5)
        except (OSError, subprocess.TimeoutExpired):
            pass
    open_port_for(host, port)


def saved_ports(host: str) -> list[dict]:
    v = read_json_locked(PORTS_FILE).get(host)
    return [c for c in map(valid_port, v if isinstance(v, list) else []) if c][:ports.SSH_PORT_MAX]


def open_port_for(host: str, add: list[dict]) -> None:
    """Mở tunnel đã lưu và tunnel của lần làm việc trước khi kết nối chính sẵn sàng. Không mở được thì ghi lý do để bảng Ports hiện."""
    items, replace = [], set()
    for t in saved_ports(host) + add:
        if port_lock(t) not in replace:
            replace.add(port_lock(t))
            items.append(t)
    if not items:
        return
    expire = time.time() + 120
    while time.time() < expire and not ports.pid_master(host):
        with sessions.ssh_lock:
            if host not in sessions.ssh_sessions:
                return
        time.sleep(0.5)
    error = []
    for t in items:
        with sessions.ssh_lock:
            old = next((x for x in ports.ssh_ports.get(host, []) if port_lock(x) == port_lock(t)), None)
        k = ports.ssh_port_again(host, old["id"]) if old and old["dut"] else {"ok": True} if old else ports.ssh_port_open(host, t["kieu"], t["mac"], t["xa"], t["dich"])
        if k.get("loi"):
            error.append(f"{'Mac' if t['kieu'] == 'L' else 'Host'} {t['mac'] if t['kieu'] == 'L' else t['xa']}: {k['loi']}")
    ssh_port_report[host] = ("Could not reopen: " + " ".join(error)) if error else ""


def ssh_restore(hosts: list[str]) -> dict:
    """GHI (mở kết nối tới Host): chỉ chạy khi người dùng bấm Reopen. Phiên tmux còn thì vào lại đúng các tab cũ; không còn thì dựng tab ở thư mục đã ghi."""
    ws, found, error = ws_read(), {}, {}
    for h in [h for h in dict.fromkeys(hosts) if h in ws][:config.SSH_MAX]:
        v = ws[h]
        child = machines.session_name(h) in (mac_tmux.ssh_tmux() or {})
        tabs = v["tabs"] or [""]
        k = sessions.ssh_open(h, "" if child else tabs[0])
        if k.get("loi"):
            error[h] = k["loi"]
            continue
        threading.Thread(target=ws_valid, args=(h, [] if child else tabs[1:], v["cong"], [] if child else v["ten"]), daemon=True).start()
        found[h] = {"tep": v["tep"], "cay": v["cay"]}
    activity.log_event("SSH-KHOI-PHUC", ",".join(found), "loi=%d" % len(error))
    return {"ok": not error, "mo": found, "loi_host": error}


def port_reply(host: str) -> dict:
    """Bảng Ports: tunnel đang mở (kèm cờ đã lưu), tunnel đã lưu mà chưa mở, và lý do lần tự mở gần nhất không qua."""
    save = {port_lock(c) for c in saved_ports(host)}
    current = ports.port_list(host)
    for t in current:
        t["luu"] = port_lock(t) in save
    open_ = {port_lock(t) for t in current}
    return {"cong": current, "luu": [c for c in saved_ports(host) if port_lock(c) not in open_], "bao": ssh_port_report.get(host, "")}


def ssh_port_save(host: str, code: str, save: bool, spec: str = "") -> dict:
    """Lưu một tunnel đang mở để tự mở mỗi lần Host này kết nối, hoặc bỏ lưu (theo id của tunnel đang mở, hoặc theo khoá của tunnel đã lưu)."""
    if host not in {m["ten"] for m in machines.ssh_machine()}:
        return {"loi": "This Host is not in ~/.ssh/config."}
    with sessions.ssh_lock:
        t = next((x for x in ports.ssh_ports.get(host, []) if x["id"] == code), None)
    c = valid_port(t) if t else next((x for x in saved_ports(host) if port_lock(x) == spec), None)
    if not c:
        return {"loi": "This forward no longer exists.", **port_reply(host)}
    with ws_lock:
        d = read_json_locked(PORTS_FILE)
        items = [x for x in saved_ports(host) if port_lock(x) != port_lock(c)]
        if save:
            if len(items) >= ports.SSH_PORT_MAX:
                return {"loi": f"This Host already has {ports.SSH_PORT_MAX} saved forwards.", **port_reply(host)}
            items.append(c)
        d[host] = items
        if not items:
            d.pop(host)
        write_json_locked(PORTS_FILE, d)
    activity.log_event("SSH-CONG", host, "luu" if save else "bo-luu", c["kieu"], port_lock(c))
    return {"ok": True, **port_reply(host)}


def saved_commands(host: str) -> list[dict]:
    v = read_json_locked(SAVED_COMMANDS_FILE).get(host)
    return [{"id": x["id"], "ten": x["ten"], "lenh": x["lenh"]} for x in (v if isinstance(v, list) else [])
            if isinstance(x, dict) and all(isinstance(x.get(k), str) for k in ("id", "ten", "lenh"))][:COMMAND_MAX]


def ssh_command_add(host: str, name: str, command: str) -> dict:
    """Lệnh hay dùng của một Host. Không cho xuống dòng hay ký tự điều khiển, để Insert không bao giờ tự chạy lệnh."""
    if host not in {m["ten"] for m in machines.ssh_machine()}:
        return {"loi": "This Host is not in ~/.ssh/config."}
    name, command = name.strip(), command.strip()
    if not 1 <= len(name) <= 60:
        return {"loi": "Give the command a name, up to 60 characters."}
    if not 1 <= len(command) <= COMMAND_LIMIT:
        return {"loi": f"The command must be 1 to {COMMAND_LIMIT} characters."}
    if any(ord(c) < 32 or ord(c) == 127 for c in name + command):
        return {"loi": "Use one line. Jig types the command without pressing Enter, so it cannot contain line breaks."}
    with ws_lock:
        d = read_json_locked(SAVED_COMMANDS_FILE)
        items = saved_commands(host)
        if len(items) >= COMMAND_MAX:
            return {"loi": f"This Host already has {COMMAND_MAX} saved commands. Delete one first."}
        items.append({"id": secrets.token_hex(4), "ten": name, "lenh": command})
        d[host] = items
        write_json_locked(SAVED_COMMANDS_FILE, d)
    activity.log_event("SSH-LENH", host, "them")
    return {"ok": True, "lenh": items}


def ssh_command_delete(host: str, code: str) -> dict:
    with ws_lock:
        d = read_json_locked(SAVED_COMMANDS_FILE)
        items = [x for x in saved_commands(host) if x["id"] != code]
        d[host] = items
        if not items:
            d.pop(host, None)
        write_json_locked(SAVED_COMMANDS_FILE, d)
    return {"ok": True, "lenh": items}


def ssh_command_type(host: str, code: str) -> dict:
    """Gõ lệnh vào terminal đang chọn, không bấm Enter: người dùng đọc lại rồi tự chạy. Nhật ký không ghi nội dung lệnh."""
    x = next((x for x in saved_commands(host) if x["id"] == code), None)
    if not x:
        return {"loi": "This saved command no longer exists."}
    k = copy_paste.ssh_type(host, x["lenh"])
    if not k.get("loi"):
        activity.log_event("SSH-LENH", host, "go", x["id"])
    return k


# ---------------------------------------------------------------- AC-641 (FR-301, D-G4): công tắc «Sign in to GitLab when a terminal opens» theo Host
def gitlab_login_off() -> list[str]:
    """Host đã tắt tự login GitLab. Tệp chỉ giữ Host tắt (giá trị false); Host không có trong tệp là BẬT. Không đọc nhãn env."""
    return sorted(h for h, v in read_json_locked(GITLAB_LOGIN_FILE).items() if isinstance(h, str) and config.HOST_NAME.fullmatch(h) and v is False)


def gitlab_login_on(host: str) -> bool:
    """Tab mới trên Host này có tự chạy gitlab-login không (AC-642 hỏi ở đây). Mặc định BẬT, mọi env như nhau; tệp hỏng hay sửa tay sai khuôn cũng là BẬT."""
    return host not in gitlab_login_off()


def ssh_gitlab_login_set(host: str, on) -> dict:
    """Bật hay tắt cho một Host trong ~/.ssh/config. Tắt thì ghi {host: false}; bật lại thì xoá khoá (tệp không bao giờ chứa true)."""
    if not isinstance(on, bool):
        return {"loi": "Say whether to turn GitLab sign-in on or off."}
    if host not in {m["ten"] for m in machines.ssh_machine()}:
        return {"loi": "This Host is not in ~/.ssh/config."}
    with ws_lock:
        d = {h: False for h in gitlab_login_off()}
        if on:
            d.pop(host, None)
        else:
            d[host] = False
        write_json_locked(GITLAB_LOGIN_FILE, d)
    activity.log_event("SSH-GITLAB-CONG-TAC", host, "bat" if on else "tat")
    return {"ok": True, "tat": sorted(d)}


# ---------------------------------------------------------------- AC-645 (FR-301, D-G5): nút «Open GitLab sign-in»
def gitlab_url_ok(url) -> bool:
    """Chỉ trang trên đúng máy GitLab của công ty: https, đúng tên máy, không userinfo, không cổng (kể cả :443), không ký tự lạ. Trang kiểm y hệt (sh-lib.js glOk)."""
    if not isinstance(url, str) or len(url) > 2000 or not re.fullmatch(r"[!-~]+", url) or not url.startswith(host_tmux.GITLAB_ORIGIN + "/"):
        return False
    try:
        u = urllib.parse.urlsplit(url)
    except ValueError:
        return False
    return u.scheme + "://" + u.netloc == host_tmux.GITLAB_ORIGIN and u.username is None and u.port is None and "\\" not in url


def ssh_gitlab_open(url) -> dict:
    """Mở trang đăng nhập GitLab (link có mã, AC-674) bằng trình duyệt mặc định của Mac, như argo_sso.open_chrome. Cầu kiểm lại origin: trang bị lừa hay
    ai đó POST thẳng tới cầu cũng không mở được máy khác. CAU_GITLAB_MO chỉ để test thay /usr/bin/open. Nhật ký không ghi đường dẫn hay mã."""
    if not gitlab_url_ok(url):
        activity.log_event("SSH-GITLAB-MO", "tu-choi")
        return {"loi": "Jig opens only the sign-in page on " + host_tmux.GITLAB_ORIGIN + "."}
    try:
        subprocess.run([os.environ.get("CAU_GITLAB_MO") or "/usr/bin/open", url], check=True, capture_output=True, timeout=30)
    except (OSError, subprocess.SubprocessError):
        activity.log_event("SSH-GITLAB-MO", "loi")
        return {"loi": "Could not open the browser. Open the link shown in the terminal."}
    activity.log_event("SSH-GITLAB-MO", "ok")
    return {"ok": True}
