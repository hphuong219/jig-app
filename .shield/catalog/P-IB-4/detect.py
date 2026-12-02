#!/usr/bin/env python3
"""IB-4 — vòng thử lại lưu DLQ/inbox không có lối thoát cho lỗi tất định.

Mẫu «lưu DLQ xong mới commit» đúng ý (không mất thông điệp) nhưng nếu chính lượt lưu DLQ hỏng
vì lỗi TẤT ĐỊNH (vi phạm NOT NULL/CHECK, dữ liệu sai kiểu — SQLSTATE lớp 22/23) thì thử lại bao
nhiêu lần cũng hỏng ⇒ consumer đứng mãi ở một offset, chặn mọi thông điệp sau nó.

vd: `for { err := c.dlq(ctx, k, cause); if err == nil { return }; log; nghỉ 2s }` → phát hiện
    cùng vòng có đếm lượt (`lan >= toiDa`) / phân loại SQLSTATE (`errors.As(err, &pg)`) / `break` → sạch
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _common import Finding, block_end, run  # noqa: E402

FOR_BARE = re.compile(r"^\s*for\s*\{\s*$")
SAVE = re.compile(r"(\.dlq\(|\bdlq\(|\.SaveKafka\(|\.SaveDLQ\(|deadLetter\(|\.DeadLetter\(|luuDLQ\(|LuuDLQ\()")
WAIT = re.compile(r"(time\.After\(|time\.Sleep\(|nghiRoiThuLai\(|\bwait\(|backoff|Backoff)")
ESCAPE = re.compile(
    r"(\bbreak\b"
    r"|\b(lan|lanThu|tries|attempt|attempts|soLan|n|i|dem)\s*(>=|>)\s*\w+"
    r"|PgError|SQLSTATE|\.Code\b|[Tt]atDinh|[Pp]ermanent|[Kk]hongThuLai|toiDa|maxRetry|MaxRetry)")


def _code(l: str) -> str:
    return re.sub(r'"(?:\\.|[^"\\])*"|`[^`]*`|//.*$', "", l)


def scan(path: str, text: str) -> list[Finding]:
    lines = text.splitlines()
    out = []
    for i, l in enumerate(lines):
        if not FOR_BARE.match(_code(l)):
            continue
        end = block_end(lines, i)
        body = [_code(x) for x in lines[i + 1:end]]
        joined = "\n".join(body)
        if not SAVE.search(joined) or not WAIT.search(joined) or ESCAPE.search(joined):
            continue
        k = next(j for j, x in enumerate(body) if SAVE.search(x))
        out.append(Finding(path, i + 2 + k, lines[i + 1 + k],
                           "vòng for{} thử lưu DLQ mãi: không đếm lượt, không phân loại lỗi tất định (SQLSTATE 22/23), không break — một thông điệp chặn cả partition"))
    return out


if __name__ == "__main__":
    run(scan, {"id": "IB-4", "title": "vòng thử lại lưu DLQ không lối thoát cho lỗi tất định",
               "fix": "phân loại lỗi: tạm thời thì thử lại có backoff; tất định (lớp 22/23) hoặc quá N lượt thì rơi xuống tầng cuối không thể hỏng (log đủ toạ độ + thân base64, commit, báo động)"})
