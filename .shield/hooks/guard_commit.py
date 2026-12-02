#!/usr/bin/env python3
"""guard_commit.py — PreToolUse Bash: gác `git commit`.

Chặn khi (a) có file mã staged mà chưa có CHECK.json xanh khớp cây làm việc (do `shield check` ghi),
(b) staged > 30 file mã, (c) message không có mã đơn vị. Lệnh `make check` đi qua hook chỉ được ghi vết.
"""
from __future__ import annotations

import re
import shlex
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402

MAX_CODE_FILES = 30
COMMIT_RE = re.compile(r"\bgit\b[^;&|\n]*\bcommit\b")
CHECK_RE = re.compile(r"\bmake\s+check\b|\bbmv(\.py)?\s+catalog\s+(run|selfcheck)\b|\bbmv(\.py)?\s+fitness\s+run\b")
MSG_RE = re.compile(r"(?:-m|--message)(?:=|\s+)(?:\"((?:[^\"\\]|\\.)*)\"|'([^']*)'|(\S+))")


def commit_message(cmd: str, root: Path) -> str | None:
    """Ghép mọi -m; -F/--file thì đọc file; không có thì None.
    vd: git commit -m "AD-7: sửa" → "AD-7: sửa"
    """
    parts = ["".join(g for g in m.groups() if g) for m in MSG_RE.finditer(cmd)]
    if parts:
        return "\n".join(parts)
    m = re.search(r"(?:-F|--file)(?:=|\s+)(\S+)", cmd)
    if m:
        p = Path(m.group(1))
        p = p if p.is_absolute() else root / p
        try:
            return p.read_text(encoding="utf-8")
        except Exception:
            return None
    return None


def staged_code_files(root: Path, cmd: str) -> int:
    """Đếm file mã trong lượt commit; có -a/--all thì cộng cả file tracked đang sửa.
    vd: 3 file .go staged → 3
    """
    files = set(C.git(root, "diff", "--cached", "--name-only").split())
    if re.search(r"\s-(a|-all)\b|\s-am\b", cmd):
        files |= set(C.git(root, "diff", "--name-only").split())
    return sum(1 for f in files if C.is_code(f))


def main() -> None:
    payload = C.read_payload()
    root = C.find_root(payload)
    cmd = str((payload.get("tool_input") or {}).get("command") or "")
    if root is None or not cmd:
        C.allow()
    if CHECK_RE.search(cmd):
        C.log_fire(root, "guard_commit", "allow", "make-check", payload)
        C.allow()
    if not COMMIT_RE.search(cmd):
        C.allow()

    reasons: list[str] = []
    spike = C.spike_active(root)
    if spike:
        # Commit trong spike: không cần CHECK.json, message phải mang SPIKE-<tên> để sau này dò được.
        msg0 = commit_message(cmd, root) or ""
        if f"SPIKE-{spike}" not in msg0:
            C.log_fire(root, "guard_commit", "block", f"spike:{spike} message thiếu SPIKE-{spike}", payload)
            C.block([f"Đang trong spike `{spike}`: message commit phải chứa `SPIKE-{spike}`.",
                     "Commit spike không cần CHECK.json, nhưng phải dò lại được khi đóng spike."])
        C.log_fire(root, "guard_commit", "allow", f"spike:{spike} commit", payload)
        C.allow()
    n = staged_code_files(root, cmd)
    if n > 0:
        # Bằng chứng xanh, không phải vết "đã chạy": CHECK.json do `shield check` ghi, hash cây phải khớp.
        ok, why = C.check_evidence(root, C.current_round(root))
        if not ok:
            reasons.append(f"{why}. Chạy `python3 .shield/core/shield.py check` cho xanh rồi commit.")
    if n > MAX_CODE_FILES:
        reasons.append(f"Commit chạm {n} file mã, trần {MAX_CODE_FILES}. Chia lô theo đơn vị.")
    msg = commit_message(cmd, root)
    if msg is None:
        reasons.append("Không đọc được message: dùng `-m` và ghi mã đơn vị (AC-/AD-/C-/S-/P-/X-/M-/L-/D-).")
    elif not C.UNIT_ID_RE.search(msg):
        reasons.append("Message không có mã đơn vị (AC-/AD-/C-/S-/P-/X-/M-/L-/D-).")
    if reasons:
        C.log_fire(root, "guard_commit", "block", " | ".join(reasons), payload)
        C.block(["COMMIT bị chặn:"] + [f"- {r}" for r in reasons])
    C.log_fire(root, "guard_commit", "allow", "commit hợp lệ", payload)
    C.allow()


if __name__ == "__main__":
    main()
