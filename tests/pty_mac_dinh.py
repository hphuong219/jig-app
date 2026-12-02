#!/usr/bin/env python3
"""AC-185 (FR-89): terminal PTY là mặc định của cầu; CAU_TERM=ttyd lui về đường ttyd. Thiếu ttyd không chặn màn SSH ở đường pty,
Setup và màn SSH báo theo kiểu đang dùng. HOME, PATH, công cụ đều giả; không cần Mac, không đụng ~/.config/fa-cau thật.
Mỗi kiểm in một dòng theo mã đơn vị. `python3 tests/pty_mac_dinh.py AC-185`."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-pmd-"))
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))  # FR-100: security giả, không chạm Keychain thật
for d in ("h", "a", "rong"):
    (T / d).mkdir()
ORIG_PATH = os.environ["PATH"]
broken = []
only = sys.argv[1:]


def check(code: str, name: str, correct: bool, more: str = "") -> None:
    print(("ok   " if correct else "HONG ") + f"{code} {name}" + (f"  ({more})" if more and not correct else ""))
    if not correct:
        broken.append(code)


# ── 1. cờ đọc từ CAU_TERM, mỗi giá trị một tiến trình mới (config đọc biến lúc import) ─────────────────────────────
def mode(value: str | None) -> str:
    env = {k: v for k, v in os.environ.items() if k != "CAU_TERM"}
    if value is not None:
        env["CAU_TERM"] = value
    r = subprocess.run([sys.executable, "-c", "from cau import config; print(config.TERM_MODE)"], cwd=G, env=env, capture_output=True, text=True, timeout=30)
    return r.stdout.strip() or r.stderr.strip()[-200:]


got = {v: mode(v) for v in (None, "", "ttyd", " TTYD ", "pty", "khac")}
check("AC-185", "không đặt CAU_TERM thì cầu chạy đường pty", got[None] == "pty", json.dumps(got))
check("AC-185", "CAU_TERM rỗng hay giá trị lạ cũng là pty", got[""] == "pty" and got["khac"] == "pty" and got["pty"] == "pty", json.dumps(got))
check("AC-185", "CAU_TERM=ttyd (không phân biệt hoa thường, bỏ khoảng trắng) lui về ttyd", got["ttyd"] == "ttyd" and got[" TTYD "] == "ttyd", json.dumps(got))

# ── 2. cầu ở mặc định: trang SSH có xterm.js, màn SSH và Setup không đòi ttyd ─────────────────────────────────────
os.environ.update(HOME=str(T / "h"), CAU_CONG_CU_TEP=str(T / "h/cfg/cong-cu.json"), CAU_CONG_CU_THU_MUC="", CAU_CONG_CU_SHELL="",
                  CAU_MA_TEP=str(T / "h/ma.json"), CAU_NHAT_KY=str(T / "h/nk.log"), CAU_KHOA_APP_TEP=str(T / "h/khoa"), CAU_SSH_CONFIG=str(T / "h/ssh_config"),
                  CAU_SSH_DK=str(T / "h/dk"), DEVOPS_TOOL_HOME=str(T / "h/goc"))
for k in ("CAU_TERM", "CAU_TMUX", "CAU_TTYD", "CAU_SSH_BIN"):
    os.environ.pop(k, None)
(T / "h/ssh_config").write_text("Host thu\n  HostName 127.0.0.1\n")
import devops_cau as C  # noqa: E402
from cau import config  # noqa: E402
from man.ssh.cau import pty, terminal  # noqa: E402

check("AC-185", "import cầu không đặt CAU_TERM: TERM_MODE là pty", config.TERM_MODE == "pty")
check("AC-185", "trang SSH mặc định nạp xterm.js và bộ gõ của cầu", "/ssh/vendor/xterm.js" in pty.page_head() and "JIG_TERM='pty'" in pty.page_head())

tm = T / "a/tmux"
tm.write_text("#!/bin/sh\necho 'tmux 3.5a'\n")
tm.chmod(0o755)
os.environ["PATH"] = str(T / "rong")
config.TMUX, terminal.TTYD = str(T / "a/khong-tmux"), str(T / "a/khong-ttyd")
r = C.ssh_open("thu")
check("AC-185", "pty, thiếu tmux: chỉ báo tmux, không đòi ttyd", r.get("cai_dat") == ["tmux"] and "ttyd" not in r.get("loi", "") and "Setup" in r.get("loi", ""), json.dumps(r))

starts, ttyds = [], []
orig_start, orig_ttyd, orig_keep = pty.start_session, terminal.start_ttyd, C.HOST_KEEP


def fake_session(*a):
    starts.append(a[0])
    return type("P", (), {"poll": lambda s: None, "terminate": lambda s: None})()


def fake_ttyd(*a):
    ttyds.append(a)
    raise FileNotFoundError(terminal.TTYD)


pty.start_session, terminal.start_ttyd, C.HOST_KEEP = fake_session, fake_ttyd, False  # không để cầu ssh thật tới Host thử
config.TMUX = str(tm)
r = C.ssh_open("thu")
check("AC-185", "pty, có tmux, không có ttyd: mở được Phiên, không gọi ttyd", r == {"ok": True} and starts == ["thu"] and not ttyds, json.dumps([r, starts, len(ttyds)]))
C.ssh_sessions.clear()

st = C.setup_status()
row = next(x for x in st["cong_cu"] if x["ten"] == "ttyd")
check("AC-185", "Setup ở pty: hàng ttyd ghi không cần, nói rõ chỉ dùng khi CAU_TERM=ttyd", row.get("khong_can") is True and row["co"] is False and "CAU_TERM=ttyd" in row["dung"], json.dumps(row))
check("AC-185", "Setup ở pty: tmux vẫn là công cụ phải có", "khong_can" not in next(x for x in st["cong_cu"] if x["ten"] == "tmux"))
check("AC-185", "Check again (setup_tools) trả cùng hàng ttyd không cần", next(x for x in C.setup_tools()["ds"] if x["ten"] == "ttyd").get("khong_can") is True)

# ── 3. cờ lui CAU_TERM=ttyd: như trước FR-89 ─────────────────────────────────────────────────────────────────
config.TERM_MODE = "ttyd"
starts.clear()
r = C.ssh_open("thu")
check("AC-185", "ttyd, thiếu ttyd: báo ttyd, chỉ tới Setup, không dựng phiên pty", r.get("cai_dat") == ["ttyd"] and "Setup" in r.get("loi", "") and not starts and ttyds, json.dumps([r, starts]))
C.ssh_sessions.clear()
config.TMUX = str(T / "a/khong-tmux")
r = C.ssh_open("thu")
check("AC-185", "ttyd, thiếu cả tmux và ttyd: báo cả hai", r.get("cai_dat") == ["tmux", "ttyd"], json.dumps(r))
row = next(x for x in C.setup_status()["cong_cu"] if x["ten"] == "ttyd")
check("AC-185", "Setup ở ttyd: thiếu ttyd là thiếu thật (không có khong_can)", "khong_can" not in row and row["dung"] == "SSH terminals", json.dumps(row))
check("AC-185", "trang SSH ở ttyd không nạp xterm.js của cầu", pty.page_head() == "")

pty.start_session, terminal.start_ttyd, C.HOST_KEEP = orig_start, orig_ttyd, orig_keep
C.ssh_sessions.clear()
os.environ["PATH"] = ORIG_PATH
shutil.rmtree(T, ignore_errors=True)
sys.exit(1 if [m for m in broken if not only or m in only] else 0)
