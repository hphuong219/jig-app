#!/usr/bin/env python3
"""IB-1 — `OnConflict{DoNothing: true}` trên bảng inbox.

Luật: ghi inbox phải insert-first và để unique violation nổ ra (23505) rồi rollback.
`DoNothing` biến ràng buộc UNIQUE thành "im lặng bỏ qua": hai consumer đồng thời cùng xử một
event_id, cả hai ghi projection + outbox, cả hai commit.

vd: `Clauses(clause.OnConflict{DoNothing: true}).Create(&inboxRow{...})` → phát hiện
    `Create(&inboxRow{...})` không DoNothing, bắt lỗi 23505 ở tầng trên → sạch
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _common import Finding, run  # noqa: E402

DO_NOTHING = re.compile(r"OnConflict\s*\{[^}]*DoNothing\s*:\s*true")
INBOX = re.compile(r"inbox", re.IGNORECASE)
WINDOW = 4


def scan(path: str, text: str) -> list[Finding]:
    lines = text.splitlines()
    out = []
    for i, l in enumerate(lines):
        if not DO_NOTHING.search(l):
            continue
        lo, hi = max(0, i - WINDOW), min(len(lines), i + WINDOW + 1)
        ctx = "\n".join(lines[lo:hi])
        if INBOX.search(ctx):
            out.append(Finding(path, i + 1, l, "DoNothing trên inbox nuốt xung đột unique"))
    return out


if __name__ == "__main__":
    run(scan, {"id": "IB-1", "title": "OnConflict DoNothing trên bảng inbox",
               "fix": "insert-first không DoNothing; bắt SQLSTATE 23505 bằng helper chung rồi rollback và coi là đã xử"})
