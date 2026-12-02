"""Ask Claude dùng chung cho SSH và Argo (FR-107, FR-111, FR-165): ô nhập của Claude đã sẵn sàng, bộ che secret, câu hỏi gọn.
Không thuộc màn nào: màn SSH (man/ssh/cau/ask.py) và màn Argo (man/argo/cau/argo_hoi.py, argo.py, argo_log.py) cùng đọc ở đây (FR-215)."""

from __future__ import annotations

import re

# Ô nhập của Claude Code đã sẵn sàng. Dòng «? for shortcuts» không phải lúc nào cũng có (status line riêng, auto mode: đo Claude Code 2.1.332), nên nhận ra
# chính ô nhập: dòng ❯ (bản cũ >) kẹp giữa hai đường kẻ. Hộp hỏi có mục chọn (❯ 1. Yes…: tin cậy thư mục, chọn theme) không phải ô nhập.
# JIG-CLAUDE-GIA là claude giả của e2e (CAU_CLAUDE_LENH).
READY = re.compile(r"\? for shortcuts|JIG-CLAUDE-GIA|^[ ]*[\u2500-\u257f]{10,}[^\n]*\n[ ]*[\u2502]?[ ]*[\u276f>](?![ ]*\d+[.)])[^\n]*\n(?:[^\n]*\n){0,3}?[ ]*[\u2500-\u257f]{10,}", re.M)
LINE_MAX = 200
TEXT_MAX = 32000
# Không có value secret hay token trong câu hỏi (FR-107). Jenkins đã che credential bằng ****; đây là lớp thứ hai cho dòng log in thẳng ra.
SECRET = (
    re.compile(r"(?i)\b([A-Z0-9_.-]*(?:TOKEN|SECRET|PASSWORD|PASSWD|PWD|API_?KEY|PRIVATE_?KEY|ACCESS_?KEY|CREDENTIALS?)[A-Z0-9_.-]*)(\s*[=:]\s*)(?!\[hidden)(\"[^\"]*\"|'[^']*'|\S+)"),
    re.compile(r"(?i)\b(Bearer|Basic)(\s+)(?!\[hidden)([A-Za-z0-9._~+/=-]{8,})"),
    re.compile(r"()()\b(glpat-[A-Za-z0-9_-]{10,}|AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{20,}|xox[abpr]-[A-Za-z0-9-]{10,})"),
)


def scrub(text: str) -> str:
    for p in SECRET:
        text = p.sub(lambda m: m.group(1) + m.group(2) + "[hidden]", text)
    return text


def question(text: str) -> str:
    lines = scrub(str(text or "").replace("\r\n", "\n").replace("\r", "\n")).split("\n")
    return "\n".join(lines[:LINE_MAX]).strip()[:TEXT_MAX]
