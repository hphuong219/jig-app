#!/usr/bin/env python3
"""hoi_claude.py — FR-107, FR-111 ở cầu: man/ssh/cau/ask.py. Ask Claude about a failure: che secret trong câu hỏi, giới hạn 200 dòng,
mở tab Claude, chờ ô nhập rồi dán bằng bracketed paste (không Enter); chưa thấy ô nhập thì chép clipboard, không dán mù.

    python3 tests/hoi_claude.py

Không chạy tmux thật: ask.tm, mac_tmux.ssh_tabs, PBCOPY là đồ giả; HOME, CAU_NHAT_KY trỏ vào thư mục tạm.
"""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-hoi-"))
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"))
(T / "goc").mkdir()
from man.ssh.cau import ask, mac_tmux, sessions  # noqa: E402

sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:400] if not ok else ""))
    sai += not ok


q = ask.question("DB_PASSWORD=hunter2 and API_KEY: 'abc def'\nAuthorization: Bearer eyJhbGciOiJIUzI1NiJ9.x\ntoken glpat-ABCDEFGHIJ1234 and AKIAABCDEFGHIJKLMNOP\nSECRET missing")
check("FR-107", "che value của biến bí mật, Bearer, token GitLab, khoá AWS; tên key và chữ thường còn nguyên",
      "hunter2" not in q and "abc def" not in q and "eyJhbG" not in q and "glpat-ABC" not in q and "AKIAABCD" not in q
      and "DB_PASSWORD=[hidden]" in q and "API_KEY: [hidden]" in q and "Bearer [hidden]" in q and "SECRET missing" in q, q)
check("FR-107", "tối đa 200 dòng", ask.question("\n".join(str(i) for i in range(500))).count("\n") == 199)

ghi, chep, man = [], [], {"chu": ""}
ask.tm = lambda *a, data=None: (ghi.append((a, data)), subprocess.CompletedProcess(a, 0, man["chu"].encode() if a[0] == "capture-pane" else b"", b""))[1]
mac_tmux.ssh_tabs = lambda h, op, code="", directory="", name="": (ghi.append((("tab", h, op, directory), None)), {"ok": True, "pane": "%7"})[1]
ask.to_clipboard = lambda t: chep.append(t) or True

check("FR-107", "chưa mở Host thì nói rõ, không mở tab", ask.ask_claude("srv", "x")["loi"] == "Open the Host first." and not ghi)
sessions.ssh_sessions["srv"] = {"phien": "jig-srv"}
check("FR-107", "câu hỏi rỗng thì từ chối", "loi" in ask.ask_claude("srv", "  \n "))

man["chu"] = "JIG-CLAUDE-GIA cwd=/srv/app\n"
r = ask.ask_claude("srv", "Why did it fail?\nline 2", "/srv/app")
tab = [a for a, _ in ghi if a[0] == "tab"]
paste = [a for a, _ in ghi if a[0] == "paste-buffer"]
buf = [d for a, d in ghi if a[0] == "load-buffer"]
check("FR-107", "mở tab Claude ở thư mục Explorer, dán vào đúng pane bằng bracketed paste, không send-keys Enter",
      r == {"ok": True, "dong": 2} and tab == [("tab", "srv", "claude", "/srv/app")] and paste == [("paste-buffer", "-p", "-d", "-b", "jig-hoi", "-t", "%7")]
      and buf == [b"Why did it fail?\nline 2"] and not any(a[0] == "send-keys" for a, _ in ghi), [r, ghi])
nk = (T / "nk.log").read_text(encoding="utf-8") if (T / "nk.log").exists() else ""
check("FR-107", "nhật ký ghi số dòng, không ghi nội dung câu hỏi", "SSH-CLAUDE" in nk and "Why did it fail" not in nk, nk[-300:])

ghi.clear()
man["chu"] = "Do you trust the files in this folder?\n"
r = ask.ask_claude("srv", "Why?", "", wait=0.7)
check("FR-107", "Claude chưa hiện ô nhập (vd hỏi tin cậy thư mục) thì không dán mù: chép clipboard và nói rõ",
      r.get("chep") is True and "did not type" in r["loi"] and "clipboard" in r["loi"] and chep == ["Why?"] and not any(a[0] == "paste-buffer" for a, _ in ghi), r)
man["chu"] = "\n╭───╮\n│ > │\n╰───╯\n  ? for shortcuts\n"
check("FR-107", "nhận ra ô nhập của Claude Code thật (? for shortcuts)", ask.ask_claude("srv", "Why?").get("ok") is True)
# Màn thật của Claude Code 2.1.332 có status line riêng và auto mode: không có «? for shortcuts»
K = "─" * 60
man["chu"] = f"  Claude Code v2.1.332\n{K}\n❯ Try \"write a test\"\n{K}\n  [Opus 5.5] │ repo\n  ⏵⏵ auto mode on (shift+tab to cycle)\n"
check("FR-107", "nhận ra ô nhập ❯ giữa hai đường kẻ khi không có «? for shortcuts»", ask.ask_claude("srv", "Why?").get("ok") is True)
for nhan, chu in (("hỏi tin cậy thư mục", f"{K}\n Do you trust the files in this folder?\n ❯ 1. Yes, proceed\n   2. No, exit\n{K}\n"), ("chọn theme", f"{K}\n❯ 1. Dark mode\n  2. Light mode\n{K}\n"), ("dấu nhắc shell", "❯ claude\n"), ("đang khởi động", f"  Claude Code\n{K}\n")):
    check("FR-107", f"{nhan}: không phải ô nhập", not ask.READY.search(chu))
src = (G / "man/ssh/cau/__init__.py").read_text(encoding="utf-8")  # FR-215: đường của màn SSH
check("FR-107", "cầu có POST /ssh/hoi-claude gọi ask.ask_claude", '"/ssh/hoi-claude"' in src and "ask.ask_claude(" in src)
check("FR-111", "hộp build đỏ đọc ≤ 40 dòng log", __import__("man.jenkins.cau.jenkins", fromlist=["x"]).WHY_LINE == 40)
print("XANH" if not sai else f"HONG {sai}")
sys.exit(1 if sai else 0)
