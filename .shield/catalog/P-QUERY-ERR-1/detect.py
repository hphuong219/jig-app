#!/usr/bin/env python3
"""QUERY-ERR-1 — useQuery bóc kết quả mà không lấy `error`: lỗi mạng hoặc BFF chết thành màn trống hoặc số 0.

Review vòng 4 §7.5: 10 chỗ `useQuery` thiếu nhánh error, hai chỗ sai nghiệp vụ vì UI giữ trạng thái cũ.

vd: `const { data, loading } = useQuery<...>(Q)` → phát hiện
    `const { data, loading, error } = useQuery(Q)` → sạch
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _common import Finding, run  # noqa: E402

DESTRUCT = re.compile(r"const\s*\{([^}]*)\}\s*=\s*useQuery\b")


def scan(path: str, text: str) -> list[Finding]:
    out = []
    lines = text.splitlines()
    for i, l in enumerate(lines):
        m = DESTRUCT.search(l)
        if not m:
            continue
        # destructure có thể kéo dài nhiều dòng: gom tới dấu } trước useQuery
        fields = m.group(1)
        if "}" not in l[: m.end()] and i + 1 < len(lines):
            j = i
            buf = l
            while "useQuery" not in buf.split("}")[-1] and j + 1 < len(lines) and j - i < 6:
                j += 1
                buf += lines[j]
            fields = buf.split("{", 1)[1].split("}", 1)[0]
        if not re.search(r"\berror\b", fields):
            out.append(Finding(path, i + 1, l, "useQuery không lấy error: BFF lỗi thành màn trống hoặc số 0"))
    return out


if __name__ == "__main__":
    run(scan, {"id": "QUERY-ERR-1", "title": "useQuery thiếu nhánh error", "suffixes": (".ts", ".tsx"),
               "fix": "bóc `error` và render khuôn lỗi, không giữ trạng thái cũ; với hook đếm thì trả null thay vì 0"})
