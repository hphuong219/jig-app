#!/usr/bin/env python3
"""IB-3 — consumer Kafka `continue` sau lỗi HandleEvent mà không commit.

Với kafka-go, `FetchMessage` đã đẩy con trỏ đọc; `continue` không đọc lại thông điệp lỗi mà
đọc thông điệp KẾ. Commit thông điệp kế là nhảy qua thông điệp lỗi vĩnh viễn.

vd: `if err := c.svc.HandleEvent(...); err != nil { log; continue }` → phát hiện tại dòng continue
    nhánh lỗi `return err` hoặc đẩy vào DLQ rồi commit → sạch
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _common import Finding, block_end, run  # noqa: E402

HANDLE = re.compile(r"\bHandleEvent\(")
ERR_BRANCH = re.compile(r"err\s*!=\s*nil\s*\{")
COMMIT = re.compile(r"\b(commit|Commit|CommitMessages|dlq|DeadLetter|deadLetter)\b")
LOOK = 12


def scan(path: str, text: str) -> list[Finding]:
    lines = text.splitlines()
    out = []
    for i, l in enumerate(lines):
        if not HANDLE.search(l) or "func " in l:
            continue
        # tìm `err != nil {` mở nhánh lỗi trong vài dòng sau lời gọi
        open_idx = next((j for j in range(i, min(len(lines), i + LOOK)) if ERR_BRANCH.search(lines[j])), None)
        if open_idx is None:
            continue
        end = block_end(lines, open_idx)
        body = lines[open_idx + 1:end]
        seen_commit = False
        for k, bl in enumerate(body):
            code = re.sub(r'"(?:\\.|[^"\\])*"|`[^`]*`|//.*$', "", bl)  # bỏ comment và chuỗi: "KHÔNG commit" trong comment không tính
            if COMMIT.search(code):
                seen_commit = True
            if re.match(r"\s*continue\b", bl) and not seen_commit:
                out.append(Finding(path, open_idx + 2 + k, bl, "continue sau lỗi HandleEvent, không commit và không DLQ: thông điệp lỗi bị nhảy qua"))
                break
    return out


if __name__ == "__main__":
    run(scan, {"id": "IB-3", "title": "consumer Kafka continue sau lỗi HandleEvent",
               "fix": "nhánh lỗi phải return để đọc lại từ offset cũ, hoặc đẩy DLQ rồi mới commit; không continue trần"})
