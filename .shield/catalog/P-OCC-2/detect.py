#!/usr/bin/env python3
"""OCC-2 — hàm tăng `version` nhưng không so version, không khoá dòng, không so phiên bản nguồn.

Luật (shield/luat/GO-KHOA-NHAT-QUAN.md K1, K5): tăng version mà WHERE chỉ theo `id` là "người ghi sau
thắng" — cột version thành đồ trang trí (file-asset `SetStatus`). Hợp lệ khi hàm có một trong:
`version = ?` (lạc quan), `FOR UPDATE`/`clause.Locking`/advisory (bi quan), hoặc so
`source_*version` (thứ tự nguồn ngoài).

vd: `Where("id = ?", id).Updates(map[string]any{"status": s, "version": gorm.Expr("version + 1")})` → phát hiện
    `Where("id = ? AND version = ?", id, exp).Updates(... "version": gorm.Expr("version + 1") ...)` → sạch
    `Where("path LIKE ?", p+"%").Updates(... "version": version + 1 ...)` (dây chuyền theo tập)    → sạch
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _common import Finding, func_spans, run  # noqa: E402

BUMP = re.compile(r"(?<![\w.])version\s*\+\s*1\b|TangVersion|\"version\"\s*:\s*[\w.]+\s*\+\s*1", re.IGNORECASE)
GUARDED = re.compile(r"version\s*=\s*\?|IDVaVersion|AND\s+version\b|FOR\s+UPDATE|clause\.Locking|pg_\w*advisory|"
                     r"source_\w*version\s*[<>]|[Ll]ock\w*\(ctx", re.IGNORECASE)
SKIP_LINE = re.compile(r"^\s*//")
SINGLE_ROW = re.compile(r"\bid\s*=\s*\?|\bdkID\b|IDVa\w*|Where\(\s*\"id\"|\.Save\(|ON\s+CONFLICT", re.IGNORECASE)
WRITE = re.compile(r"\bUpdates?\(|\bUpdateColumns?\(|\bUPDATE\s+\w|ON\s+CONFLICT[^\n]*DO\s+UPDATE", re.IGNORECASE)


def scan(path: str, text: str) -> list[Finding]:
    if not path.endswith(".go"):
        return []
    lines = text.splitlines()
    out = []
    for s, e in func_spans(lines):
        body = "\n".join(l for l in lines[s:e + 1] if not SKIP_LINE.match(l))
        hit = next((k for k in range(s, e + 1) if not SKIP_LINE.match(lines[k]) and BUMP.search(lines[k])), None)
        if hit is None or GUARDED.search(body):
            continue
        if not WRITE.search(body):
            continue  # chỉ dựng giá trị (tạo mới, DTO) — không có lượt ghi đè nào
        if not SINGLE_ROW.search(body):
            continue  # cập nhật hàng loạt theo tập (path LIKE, teacher_page_id = ?) — bump để VÔ HIỆU bản cũ, có chủ ý
        out.append(Finding(path, hit + 1, lines[hit], "tăng version nhưng không so version/khoá dòng/thứ tự nguồn"))
    return out


if __name__ == "__main__":
    run(scan, {"id": "OCC-2", "title": "tăng version nhưng WHERE không so version (version trang trí)",
               "fix": "thêm `AND version = ?` + kiểm RowsAffected ⇒ ErrVersionConflict; hoặc khoá dòng FOR UPDATE trong cùng tx; nguồn ngoài thì so source_version"})
