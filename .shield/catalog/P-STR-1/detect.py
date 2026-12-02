#!/usr/bin/env python3
"""STR-1 — chuỗi tiếng Việt literal trong adapter/http đi thẳng vào response.

Câu chữ trả về client hoặc ghi sổ phải đến từ hằng hoặc taxonomy dùng chung, không phải literal
rải trong handler. Chỉ soi file dưới `adapter/http/`; chỉ dòng có lời gọi phát response.
mode = warn: bộ dò ứng viên, chưa chặn.

vd: `return jsonError(c, 400, "INVALID_INPUT", "id không hợp lệ")` → phát hiện
    `return jsonError(c, 400, "INVALID_INPUT", msgInvalidID)` → sạch
    `log.Error("id không hợp lệ")` → sạch (log, không phải response)
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _common import Finding, has_vietnamese, run  # noqa: E402

RESPONSE_CALL = re.compile(r"\b(jsonError|c\.JSON|c\.String|c\.Blob|echo\.NewHTTPError|h\.fail|fail|NewHTTPError|respond\w*)\s*\(")
STRING_LIT = re.compile(r'"((?:\\.|[^"\\])*)"')
HTTP_DIR = re.compile(r"(^|/)adapter/http/")


def scan(path: str, text: str) -> list[Finding]:
    if not HTTP_DIR.search(path.replace("\\", "/")):
        return []
    out = []
    for i, l in enumerate(text.splitlines()):
        s = l.strip()
        if s.startswith("//") or not RESPONSE_CALL.search(l):
            continue
        for m in STRING_LIT.finditer(l):
            if has_vietnamese(m.group(1)):
                out.append(Finding(path, i + 1, l, "câu chữ literal đi vào response, không qua hằng/taxonomy"))
                break
    return out


if __name__ == "__main__":
    run(scan, {"id": "STR-1", "title": "chuỗi tiếng Việt literal vào response",
               "fix": "đưa câu vào một file hằng/taxonomy của boundary, handler chỉ trỏ mã"})
