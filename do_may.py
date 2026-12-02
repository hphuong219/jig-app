#!/usr/bin/env python3
"""do_may.py — tìm công cụ trên máy đang chạy Jig (FR-83, AC-170). Chỉ dùng thư viện chuẩn: cầu, cai_dat.py và skill đều nhập được.

App mở từ Finder hay launchd chỉ có PATH hệ thống, nên không được giả định /opt/homebrew (Mac Intel dùng /usr/local).
Thứ tự tìm một công cụ:
  1. biến CAU_* của công cụ: thắng mọi thứ, để test trỏ vào công cụ giả; biến trỏ tệp không chạy được thì coi là không có
  2. đường người dùng nhập ở Setup, rồi đường đã dò lần trước, cả hai nằm trong cache (CAU_CONG_CU_TEP); tệp đã mất thì bỏ qua
  3. PATH của tiến trình, rồi các thư mục quen (Homebrew Apple Silicon, Homebrew Intel, MacPorts, ~/.local/bin…)
  4. chỉ khi deep: PATH của login shell người dùng, một lần mỗi tiến trình, hạn 3 s. Import không bao giờ gọi shell, không ghi cache.
"""
from __future__ import annotations

import glob
import json
import os
import pwd
import re
import signal
import subprocess
import sys
import threading
import time
from pathlib import Path

# ten: biến môi trường, tham số hỏi phiên bản, mẫu phải thấy trong đầu ra, cách cài, dùng cho việc gì
TOOLS = {
    "tmux": {"env": "CAU_TMUX", "ask": ["-V"], "sign": r"^tmux ", "install": "brew install tmux", "for": "SSH terminals"},
    "ttyd": {"env": "CAU_TTYD", "ask": ["--version"], "sign": r"^ttyd ", "install": "brew install ttyd", "for": "SSH terminals"},
    "ssh": {"env": "CAU_SSH_BIN", "ask": ["-V"], "sign": r"OpenSSH", "install": "Comes with macOS.", "for": "SSH"},
    "aws": {"env": "CAU_AWS", "ask": ["--version"], "sign": r"^aws-cli/", "install": "use the Install AWS tools button below, or brew install awscli", "for": "Fetch Secrets"},
    "brew": {"env": "CAU_BREW", "ask": ["--version"], "sign": r"^Homebrew ", "install": "get it from brew.sh", "for": "Installing AWS tools"},
    "node": {"env": "CAU_NODE", "ask": ["--version"], "sign": r"^v\d+\.", "install": "brew install node", "for": "Argo sign-in in a separate window"},
    "python3": {"env": "CAU_PYTHON", "ask": ["--version"], "sign": r"^Python 3\.", "install": "brew install python", "for": "Starting Jig"},
}
SHELL_TIMEOUT = 3
ASK_TIMEOUT = 3
MARK = "__JIG_PATH__"

_lock = threading.Lock()
_shell_path: list | None = None  # PATH của login shell, hỏi một lần mỗi tiến trình


def cache_file() -> Path:
    return Path(os.environ.get("CAU_CONG_CU_TEP", "~/.config/fa-cau/cong-cu.json")).expanduser()


def usual_dirs() -> list[str]:
    """Thư mục quen trên Mac. Test đặt CAU_CONG_CU_THU_MUC để giả máy không có Homebrew."""
    fixed = os.environ.get("CAU_CONG_CU_THU_MUC")
    if fixed is not None:
        return [d for d in fixed.split(":") if d]
    home = Path.home()
    return ["/opt/homebrew/bin", "/usr/local/bin", "/opt/local/bin", str(home / ".local/bin"), str(home / "bin"), str(home / ".volta/bin"),
            str(home / ".local/share/mise/shims"), *sorted(glob.glob(str(home / ".nvm/versions/node/*/bin")), reverse=True), "/usr/bin", "/bin", "/usr/sbin", "/sbin"]


def runs(p: str) -> bool:
    return bool(p) and os.path.isabs(p) and os.path.isfile(p) and os.access(p, os.X_OK)


def read_cache() -> dict:
    try:
        d = json.loads(cache_file().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return {k: v for k, v in d.items() if isinstance(v, dict) and isinstance(v.get("duong"), str)} if isinstance(d, dict) else {}


def write_cache(d: dict) -> None:
    f = cache_file()
    try:
        f.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        tmp = f.with_name(f"{f.name}.{os.getpid()}.{threading.get_ident()}.tmp")
        fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as w:
            json.dump(d, w, ensure_ascii=False, indent=1, sort_keys=True)
        tmp.replace(f)
    except OSError:
        pass  # không ghi được cache thì lần sau dò lại, không hỏng gì


def login_shell() -> str:
    """Shell của người dùng. CAU_CONG_CU_SHELL='' tắt hẳn bước này (test giả máy không có công cụ)."""
    s = os.environ.get("CAU_CONG_CU_SHELL")
    if s is not None:
        return s
    s = os.environ.get("SHELL") or ""
    if not runs(s):
        try:
            s = pwd.getpwuid(os.getuid()).pw_shell
        except KeyError:
            s = ""
    return s if runs(s) else ("/bin/zsh" if runs("/bin/zsh") else "")


def shell_path() -> list[str]:
    """PATH mà Terminal của người dùng thấy: login và interactive, vì nvm, mise, brew shellenv hay nằm trong .zshrc, .zprofile."""
    global _shell_path
    with _lock:
        if _shell_path is not None:
            return _shell_path
        _shell_path, sh = [], login_shell()
        if not sh:
            return _shell_path
        try:
            p = subprocess.Popen([sh, "-ilc", f'printf "\\n{MARK}%s{MARK}\\n" "$PATH"'], stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                                 text=True, start_new_session=True)
            try:
                out = p.communicate(timeout=SHELL_TIMEOUT)[0]
            except subprocess.TimeoutExpired:  # .zshrc treo hay tự mở tmux: giết cả nhóm, không để tiến trình con mồ côi
                os.killpg(p.pid, signal.SIGKILL)
                p.communicate(timeout=2)
                out = ""
        except (OSError, subprocess.SubprocessError):
            out = ""
        m = re.search(f"{MARK}(.*?){MARK}", out or "")
        _shell_path = [d for d in (m.group(1).split(":") if m else []) if d.startswith("/")]
        return _shell_path


_clt: list = []


def has_clt() -> bool:
    """/usr/bin/python3 của macOS chỉ là vỏ khi chưa có Command Line Tools: gọi nó bật hộp cài Xcode."""
    if not _clt:
        try:
            _clt.append(subprocess.run(["/usr/bin/xcode-select", "-p"], capture_output=True, timeout=ASK_TIMEOUT).returncode == 0)
        except (OSError, subprocess.SubprocessError):
            _clt.append(False)
    return _clt[0]


def _usable(name: str, p: str) -> bool:
    return runs(p) and not (name == "python3" and p == "/usr/bin/python3" and sys.platform == "darwin" and not has_clt())


def _search(name: str, dirs) -> str | None:
    for d in dirs:
        p = os.path.join(d, name)
        if _usable(name, p):
            return p
    return None


def locate(name: str, deep: bool = False, cache: dict | None = None) -> tuple[str | None, str]:
    """(đường, nguồn). Nguồn: env, nguoi-dung, dang-chay (python3 đang chạy cầu), cache, path, thu-muc, shell, hay '' khi không có."""
    t = TOOLS[name]
    own = os.environ.get(t["env"])
    if own:
        return (own, "env") if runs(own) else (None, "env")
    c = (read_cache() if cache is None else cache).get(name) or {}
    if c.get("nguon") == "nguoi-dung" and _usable(name, c["duong"]):
        return c["duong"], "nguoi-dung"
    if name == "python3" and sys.executable and _usable(name, sys.executable):
        return sys.executable, "dang-chay"  # python3 đang chạy cầu là đúng bản app dùng; PATH ngắn của app hay ra /usr/bin/python3
    if _usable(name, c.get("duong", "")):
        return c["duong"], "cache"
    p = _search(name, os.environ.get("PATH", "").split(":"))
    if p:
        return p, "path"
    p = _search(name, usual_dirs())
    if p:
        return p, "thu-muc"
    if deep:
        p = _search(name, shell_path())
        if p:
            return p, "shell"
    return None, ""


def find(name: str, deep: bool = False) -> str | None:
    return locate(name, deep)[0]


def path_of(name: str) -> str:
    """Đường để chạy. Không tìm thấy thì biến CAU_* hay tên trần, không lấy đường cũ /opt/homebrew mà bộ dò đã nói là không có:
    gọi ra OSError như trước, chỗ gọi báo «chưa cài» và chỉ tới Setup."""
    return find(name) or os.environ.get(TOOLS[name]["env"]) or name


def scan(new: bool = False) -> list[dict]:
    """Dò sâu mọi công cụ và ghi cache: đường tự dò kèm lúc dò, bỏ dòng trỏ tệp đã mất. new: quên đường tự dò cũ, hỏi lại shell."""
    global _shell_path
    if new:
        with _lock:
            _shell_path = None
    old = read_cache()
    d = {k: v for k, v in old.items() if k in TOOLS and runs(v["duong"]) and (v.get("nguon") == "nguoi-dung" or not new)}
    for name in TOOLS:
        if name not in d:
            p, src = locate(name, deep=True, cache=d)
            if p and src not in ("env", "dang-chay"):  # đường từ biến môi trường hay python3 đang chạy cầu không phải đường dò ra
                d[name] = {"duong": p, "luc": int(time.time()), "nguon": "tu-dong"}
    if d != old:
        write_cache(d)
    return status()


def check(name: str, path: str) -> dict:
    """Kiểm đường người dùng nhập: có tệp, chạy được, đúng công cụ (hỏi phiên bản, hạn 3 s). Đúng thì lưu, sai thì không lưu gì."""
    if name not in TOOLS:
        return {"loi": "Unknown tool."}
    path = os.path.expanduser(str(path or "").strip())
    if not path:
        d = read_cache()
        if (d.get(name) or {}).get("nguon") == "nguoi-dung":
            d.pop(name)
            write_cache(d)
        return {"ok": True, **row(name, deep=True)}
    if not os.path.isabs(path) or len(path) > 1024 or "\n" in path:
        return {"loi": "Enter the full path, starting with /."}
    if not os.path.exists(path):
        return {"loi": f"There is no file at {path}."}
    if not runs(path):
        return {"loi": f"{path} is not a program Jig can run."}
    try:
        r = subprocess.run([path, *TOOLS[name]["ask"]], stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=ASK_TIMEOUT,
                           env={"PATH": "/usr/bin:/bin:/usr/sbin:/sbin", "HOME": str(Path.home()), "LANG": "C"})
        said = (r.stdout + "\n" + r.stderr).strip()
    except (OSError, subprocess.SubprocessError):
        said = ""
    if not any(re.search(TOOLS[name]["sign"], line) for line in said.splitlines()):
        return {"loi": f"{path} does not look like {name}."}
    d = read_cache()
    d[name] = {"duong": path, "luc": int(time.time()), "nguon": "nguoi-dung"}
    write_cache(d)
    return {"ok": True, "phien_ban": said.splitlines()[0][:80], **row(name)}


def row(name: str, deep: bool = False) -> dict:
    p, src = locate(name, deep)
    t = TOOLS[name]
    return {"ten": name, "duong": p or "", "nguon": src, "co": bool(p), "cai": t["install"], "dung": t["for"], "bien": t["env"]}


def status() -> list[dict]:
    """Không gọi shell: đọc cache, PATH, thư mục quen. Trang Setup gọi scan() khi mở hay khi bấm Check again."""
    return [row(n) for n in TOOLS]


def path_env() -> str:
    """PATH cho tiến trình con (skill, aws): thư mục của công cụ đã tìm thấy, thư mục quen, rồi PATH hiện có. Không gọi shell."""
    dirs = [os.path.dirname(v["duong"]) for v in read_cache().values() if v.get("nguon") != "dang-chay" and runs(v["duong"])]  # python3 đang chạy cầu không phải công cụ dò ra
    dirs += ["/opt/homebrew/bin", "/usr/local/bin", *os.environ.get("PATH", "").split(":")]
    seen: list = []
    for d in dirs:
        if d and d not in seen:
            seen.append(d)
    return ":".join(seen)


def chrome_app() -> str:
    """Google Chrome.app: hai thư mục quen, rồi Spotlight theo bundle id, hạn 3 s. Không có thì ''."""
    for p in ("/Applications/Google Chrome.app", str(Path.home() / "Applications/Google Chrome.app")):
        if os.path.isdir(p):
            return p
    try:
        r = subprocess.run(["/usr/bin/mdfind", "kMDItemCFBundleIdentifier == 'com.google.Chrome'"], capture_output=True, text=True, timeout=SHELL_TIMEOUT)
        return next((x for x in r.stdout.splitlines() if x.endswith(".app") and os.path.isdir(x)), "")
    except (OSError, subprocess.SubprocessError):
        return ""
