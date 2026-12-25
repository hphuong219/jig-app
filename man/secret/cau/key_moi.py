"""Đánh dấu key mới trong kết quả Compare with code (AC-772, FR-326). Tách khỏi sm.py để sm.py giữ ≤ 800 dòng (AC-128). Chỉ tên biến, không value."""

from __future__ import annotations

import json
from pathlib import Path

MISSING_GROUPS = ("bat_buoc_thieu", "mac_dinh_local", "bat_buoc_canh_bao", "mac_dinh_local_canh_bao", "thieu_so_tham_chieu", "khong_mac_dinh", "bi_mat_rong", "co_dieu_kien", "mac_dinh")  # mã đọc mà secret chưa có value (AC-772); cùng bộ nhóm với MISSING của sm.js


def mark_new(p: Path, env: str, mode_flag: str) -> None:
    """AC-772: lúc mỗi biến «mã đọc mà secret chưa có» lần đầu xuất hiện trong kết quả ({repo: {biến: luc}}), để bảng xếp key mới lên trước.
    So với kết quả trước của cùng chế độ (lỗi hay chưa có thì của chế độ kia); repo chưa có gì để so thì không đánh dấu."""
    from man.secret.cau import sm  # nạp lúc gọi: sm nạp module này ở đầu tệp
    before = sm.read_compare(env, mode_flag)
    before = before if before and before.get("dich") else sm.fill_compare(env) or {}
    found, seen = json.loads(p.read_text(encoding="utf-8")), {}
    names = lambda x: {str(v).split(" ")[0] for g in MISSING_GROUPS for v in x.get(g) or []}
    for r, x in (found.get("dich") or {}).items():
        if r in (before.get("dich") or {}):
            known, dates = names(before["dich"][r]), (before.get("moi_thay") or {}).get(r) or {}
            marks = {n: dates.get(n) if n in known else found.get("luc") for n in sorted(names(x))}
            seen[r] = {n: at for n, at in marks.items() if at}
    if any(seen.values()):
        found["moi_thay"] = {r: x for r, x in seen.items() if x}
        p.write_text(json.dumps(found, ensure_ascii=False), encoding="utf-8")
