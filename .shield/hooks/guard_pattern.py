#!/usr/bin/env python3
"""guard_pattern.py — PreToolUse Write|Edit|MultiEdit: chạy bộ dò catalog trên nội dung sắp ghi.

Chặn (exit 2) khi mục `mode = "block"` bắt được; in đúng 3 dòng: mã mục, vị trí, cách sửa.
Mục `mode = "warn"` chỉ ghi vết. Ghi vào `.shield/receipts/` bị chặn: biên lai chỉ CLI đúc.
"""
from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402

LANG_EXT = {"go": {".go"}, "ts": {".ts", ".tsx"}, "js": {".js", ".jsx"}, "py": {".py"},
            "sql": {".sql"}, "java": {".java"}}


def applies(pat: dict, ext: str) -> bool:
    """Mục áp cho file này không: langs rỗng = mọi file.
    vd: langs=["go"], ext=".go" → True
    """
    langs = pat.get("langs") or []
    if not langs:
        return True
    return any(ext in LANG_EXT.get(l, {"." + l}) for l in langs)


def main() -> None:
    payload = C.read_payload()
    root = C.find_root(payload)
    ti = payload.get("tool_input") or {}
    fp = str(ti.get("file_path") or "")
    if root is None or not fp:
        C.allow()
    rel = C.rel_path(root, fp)

    # So theo ĐOẠN ĐƯỜNG, không so theo tiền tố của `rel`: panel hay chạy từ kho cha (phiên
    # vòng 7 chạy từ `factory-agent` trong khi dự án nằm ở `_shield-trial/cfm-clean`), khi ấy
    # `rel` là `_shield-trial/cfm-clean/.shield/claims/...` và phép so tiền tố trượt sạch.
    doan = Path(fp).parts
    for i, ten in enumerate(doan):
        if ten != ".shield" or i + 1 >= len(doan):
            continue
        so = doan[i + 1]
        if so == "receipts":
            C.log_fire(root, "guard_pattern", "block", "ghi tay vào receipts", payload)
            C.block(["Shield: biên lai chỉ được CLI đúc (`shield receipt mint|sign`).",
                     f"{rel}: không được Write/Edit tay.",
                     "Sửa: ghi khẳng định qua `shield claim add` rồi `shield receipt mint`."])
        if so == "claims":
            # Vòng 7: năm agent cùng viết `.shield/claims/7/arch.jsonl`, một lượt Write đè mất
            # 153 dòng của ba lát đã chạy xong. `claim add` mở file ở chế độ nối nên an toàn;
            # đường ghi thẳng thì không. Sổ khẳng định phải kín y như sổ biên lai.
            C.log_fire(root, "guard_pattern", "block", "ghi tay vào claims", payload)
            C.block(["Shield: sổ khẳng định chỉ được ghi qua CLI.",
                     f"{rel}: không được Write/Edit tay — nhiều lăng kính cùng viết một tệp,",
                     "ghi thẳng là ĐÈ chứ không NỐI, và phần của agent khác mất im lặng.",
                     "Sửa: `python3 .shield/core/shield.py claim add --round <N> --lens <id> --file <jsonl của bạn>`",
                     "     (đặt tệp jsonl của bạn ở ngoài `.shield/claims/`, vd trong thư mục tạm)."])

    text = C.written_text(ti)
    cd, pats = C.patterns(root)
    if cd is None or not text.strip():
        C.log_fire(root, "guard_pattern", "allow", "không có catalog hoặc nội dung rỗng", payload)
        C.allow()

    ext = Path(fp).suffix.lower()
    with tempfile.NamedTemporaryFile("w", suffix=ext or ".txt", delete=False, encoding="utf-8") as tf:
        tf.write(text)
        tmp = Path(tf.name)
    try:
        warned: list[str] = []
        for pat in pats:
            if not applies(pat, ext):
                continue
            rc, out = C.run_detector(cd, str(pat.get("id")), tmp, root)
            if rc != 1:
                continue
            first = next((ln for ln in out.splitlines() if ln.strip()), "").replace(str(tmp), rel)
            pid, title = pat.get("id"), pat.get("title", "")
            if pat.get("mode", "warn") == "block" and C.spike_active(root):
                # Sân chơi: chỉ nhắc. Cái gì ra khỏi spike vẫn phải qua hook thật ở thì B.
                C.log_fire(root, "guard_pattern", "allow", f"spike:{C.spike_active(root)} nhắc P-{pid} {rel}", payload)
                print(f"[spike] P-{pid}: {title} tại {first or rel}. Không chặn trong spike; ra khỏi spike sẽ chặn.", file=sys.stderr)
                warned.append(f"P-{pid}")
                continue
            if pat.get("mode", "warn") == "block":
                C.log_fire(root, "guard_pattern", "block", f"P-{pid} {rel}", payload)
                C.block([f"P-{pid}: {title}", first or f"{rel}: khớp mẫu",
                         f"Sửa: {pat.get('fix') or 'xem catalog/P-' + str(pid) + '/README.md'}"])
            warned.append(f"P-{pid}")
        C.log_fire(root, "guard_pattern", "allow", ("warn " + ",".join(warned)) if warned else "sạch", payload)
        C.allow()
    finally:
        try:
            os.unlink(tmp)
        except Exception:
            pass


if __name__ == "__main__":
    main()
