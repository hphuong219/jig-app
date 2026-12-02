#!/usr/bin/env python3
"""LOCK-2 — hàm quét hàng đợi/relay outbox không claim bằng `FOR UPDATE SKIP LOCKED`.

Luật (shield/luat/GO-KHOA-NHAT-QUAN.md K4): relay outbox, retry worker, hàng gửi phải claim dòng
bằng `SKIP LOCKED`. SELECT trần ⇒ hai replica (hoặc hai nhịp chồng nhau) cùng lấy một dòng và
cùng phát/gửi; `FOR UPDATE` không SKIP ⇒ worker thứ hai đứng chờ worker thứ nhất.

vd: `func (r *outboxRepo) ListUnpublished(...) { r.db.Where("published_at IS NULL").Find(&rows) }` → phát hiện
    cùng hàm có `Clauses(clause.Locking{Strength: "UPDATE", Options: "SKIP LOCKED"})`        → sạch
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _common import Finding, func_spans, run  # noqa: E402

QUEUE_FN = re.compile(
    r"^func\s+(?:\([^)]*\)\s*)?(ListUnpublished|\w*Unpublished\w*|ChoPhat|ChuaPhat|DenHan|ListDue\w*|ListPending\w*|"
    r"Claim\w*|NextBatch\w*|Poll\w*|DuePending\w*|PendingBatch\w*|LayLo\w*)\s*\(")
QUERY = re.compile(r"\.(Find|Raw|Scan|First|Take|Rows|Pluck)\(|SELECT\b", re.IGNORECASE)
SKIP = re.compile(r"SKIP\s+LOCKED", re.IGNORECASE)


def scan(path: str, text: str) -> list[Finding]:
    if not path.endswith(".go"):
        return []
    lines = text.splitlines()
    out = []
    for s, e in func_spans(lines):
        m = QUEUE_FN.match(lines[s])
        if not m:
            continue
        body = "\n".join(lines[s:e + 1])
        if QUERY.search(body) and not SKIP.search(body):
            out.append(Finding(path, s + 1, lines[s], f"{m.group(1)} quét hàng đợi không SKIP LOCKED"))
    return out


if __name__ == "__main__":
    run(scan, {"id": "LOCK-2", "title": "quét hàng đợi/relay outbox không FOR UPDATE SKIP LOCKED",
               "fix": "claim trong tx: SELECT … FOR UPDATE SKIP LOCKED LIMIT n (GORM: clause.Locking{Strength:\"UPDATE\",Options:\"SKIP LOCKED\"}), hoặc UPDATE … SET claimed_by … RETURNING; dùng helper RelayOutbox chung"})
