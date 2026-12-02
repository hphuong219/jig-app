#!/usr/bin/env python3
"""JG-DLG-1 — hộp thoại JS mà app Mac không dựng.

Jig chạy trong WKWebView. Trang gọi alert/confirm/prompt thì WebKit hỏi WKUIDelegate; delegate không có hàm tương ứng thì
WebKit làm như người dùng bấm Cancel: `prompt()` trả null, không hiện gì, không lỗi. Chrome thì hiện bình thường, nên e2e
bằng Chrome xanh mà app thật hỏng thầm.

Bộ dò đọc `app/main.swift` để biết app đang dựng hộp nào (runJavaScriptAlertPanel / ConfirmPanel / TextInputPanel), rồi báo
mọi lời gọi hộp còn thiếu trong JS của trang. Ứng viên (warn): bẫy của nền tảng, chưa có lỗi lọt ghi lại.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from _jig import Finding, chay, doan, khoi_js  # noqa: E402

META = {"id": "JG-DLG-1", "title": "alert/confirm/prompt mà WKWebView của app không dựng (trả Cancel thầm)"}
HOP = {"alert": "runJavaScriptAlertPanelWithMessage", "confirm": "runJavaScriptConfirmPanelWithMessage", "prompt": "runJavaScriptTextInputPanelWithPrompt"}


def scan(root: Path) -> list[Finding]:
    app = root / "app" / "main.swift"
    swift = app.read_text(encoding="utf-8", errors="replace") if app.is_file() else ""
    thieu = [h for h, ham in HOP.items() if ham not in swift]
    if not thieu:
        return []
    goi = re.compile(r"(?<![\w$.])(?:window\.)?(" + "|".join(thieu) + r")\s*\(")
    ra = []
    for k in khoi_js(root):
        for m in goi.finditer(k.text):
            ra.append(Finding(k.path, k.dong(m.start()), doan(k.text, m.start()),
                              f"app/main.swift không có {HOP[m.group(1)]}: trong app {m.group(1)}() trả Cancel, không hiện gì"))
    return ra


if __name__ == "__main__":
    sys.exit(chay(scan, META))
