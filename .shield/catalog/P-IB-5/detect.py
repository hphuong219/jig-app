#!/usr/bin/env python3
"""IB-5 — thân thông điệp Kafka thô (`msg.Value`) đi thẳng vào bản ghi lưu DB, không chuẩn hoá nil.

kafka-go trả `Value == nil` cho cả tombstone (độ dài −1) lẫn value 0 byte. pgx mã hoá `[]byte(nil)`
thành NULL ⇒ cột `BYTEA NOT NULL` (thân DLQ/inbox) từ chối, SQLSTATE 23502 — lỗi tất định, lưu
lại bao nhiêu lần cũng hỏng. `[]byte{}` thì ra bytea rỗng, lưu được.

vd: `DeadKafka{..., Body: msg.Value}` trong tệp import segmentio/kafka-go, hàm không có
    `msg.Value == nil` / `len(msg.Value) == 0` → phát hiện
    có nhánh chuẩn hoá trước (`if body == nil { body = []byte{} }` rồi `Body: body`) → sạch
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _common import Finding, func_spans, run  # noqa: E402

KAFKA_IMPORT = re.compile(r'"github\.com/segmentio/kafka-go"')
RAW_BODY = re.compile(r"\b(Body|Than|Payload|Value)\s*:\s*(\w+)\.Value\b")


def scan(path: str, text: str) -> list[Finding]:
    if not KAFKA_IMPORT.search(text):
        return []
    lines = text.splitlines()
    out = []
    for s, e in func_spans(lines):
        fn = "\n".join(lines[s:e + 1])
        for k in range(s, e + 1):
            code = re.sub(r'"(?:\\.|[^"\\])*"|`[^`]*`|//.*$', "", lines[k])
            m = RAW_BODY.search(code)
            if not m:
                continue
            v = re.escape(m.group(2))
            guard = re.compile(rf"({v}\.Value\s*==\s*nil|len\({v}\.Value\)\s*==\s*0|{v}\.Value\s*!=\s*nil)")
            if guard.search(fn):
                continue
            out.append(Finding(path, k + 1, lines[k],
                               f"{m.group(1)}: {m.group(2)}.Value không chuẩn hoá nil — tombstone/value rỗng thành NULL, cột NOT NULL từ chối (23502)"))
    return out


if __name__ == "__main__":
    run(scan, {"id": "IB-5", "title": "thân Kafka thô vào bản ghi DB không chuẩn hoá nil",
               "fix": "body := msg.Value; if body == nil { body = []byte{} } — và chặn lần nữa ở hàm lưu (SaveKafka) cho mọi nơi gọi"})
