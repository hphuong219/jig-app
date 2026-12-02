#!/usr/bin/env python3
"""pack.py — gom gói context của một vòng (BMV-PATTERN §2 "Gói context", SPEC §13).

Gói chỉ chứa con trỏ, ID, bảng máy sinh và giả thuyết SUY. Từ chối nếu phát hiện
kết luận do agent viết (dòng bắt đầu bằng "Kết luận") hoặc biên lai đã đúc.

    python3 shield/scripts/pack.py --root <dự án> --round 4
    → .shield/pack/4/PACK.md  (exit 0) · exit 2 nếu nội dung bị cấm · exit 3 nếu thiếu overview
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import tomllib
from pathlib import Path

FORBIDDEN_LINE = re.compile(r"^\s*(kết luận|ket luan)\b", re.I)
RECEIPT_LINE = re.compile(r'"prev_hash"\s*:|"hash"\s*:|^\s*R-\d+-\d+\b')


def find_root(arg: str | None) -> Path:
    if arg:
        return Path(arg).resolve()
    if os.environ.get("SHIELD_ROOT"):
        return Path(os.environ["SHIELD_ROOT"]).resolve()
    return Path.cwd().resolve()


def read_or_empty(p: Path) -> str:
    return p.read_text(errors="ignore") if p.exists() else ""


def check_forbidden(name: str, text: str) -> list[str]:
    """Dòng bị cấm trong gói. vd: 'Kết luận: hệ ổn' → ['hypotheses.md:3 bắt đầu bằng "Kết luận"']"""
    bad = []
    for i, line in enumerate(text.splitlines(), 1):
        if FORBIDDEN_LINE.match(line):
            bad.append(f'{name}:{i} bắt đầu bằng "Kết luận"')
        elif RECEIPT_LINE.search(line):
            bad.append(f"{name}:{i} chứa biên lai đã đúc")
    return bad


def catalog_index(root: Path) -> str:
    """Bảng chỉ mục catalog từ catalog.toml, chỉ ID và tên. vd: → '| IB-1 | ... | block |'"""
    for cand in (root / ".shield" / "catalog" / "catalog.toml", root / "shield" / "catalog" / "catalog.toml"):
        if cand.exists():
            try:
                data = tomllib.load(cand.open("rb"))
            except Exception as e:  # noqa: BLE001
                return f"_(catalog.toml lỗi: {e})_\n"
            rows = data.get("pattern", [])
            if not rows:
                return "_(catalog rỗng)_\n"
            out = "| ID | Tên | Mức | Chế độ |\n|---|---|---|---|\n"
            for p in rows:
                out += f"| {p.get('id','?')} | {p.get('title','')} | {p.get('severity','')} | {p.get('mode','')} |\n"
            return out
    return "_(chưa có catalog)_\n"


def list_block(text: str) -> str:
    lines = [l for l in text.splitlines() if l.strip()]
    return "\n".join(f"- {l.lstrip('- ').strip()}" for l in lines) + "\n" if lines else "_(trống)_\n"


def build_pack(root: Path, round_no: int, pack_dir: Path) -> tuple[str, list[str]]:
    """Ghép PACK.md; trả (nội dung, danh sách vi phạm). Vi phạm ≠ rỗng thì không ghi."""
    overview = read_or_empty(pack_dir / "overview.md")
    hyp = read_or_empty(pack_dir / "hypotheses.md")
    open_md = read_or_empty(pack_dir / "OPEN.md")
    touched = read_or_empty(pack_dir / "TOUCHED.md")
    bad = check_forbidden("hypotheses.md", hyp) + check_forbidden("OPEN.md", open_md) + check_forbidden("overview.md", overview)

    units_path = root / ".shield" / "units.toml"
    unit_rows = "_(chưa có units.toml)_\n"
    if units_path.exists():
        try:
            units = tomllib.load(units_path.open("rb")).get("unit", [])
            unit_rows = "| ID | Loại | Tiêu đề |\n|---|---|---|\n" + "".join(
                f"| {u.get('id')} | {u.get('type')} | {str(u.get('title',''))[:80]} |\n" for u in units) if units else "_(units.toml rỗng)_\n"
        except Exception as e:  # noqa: BLE001
            unit_rows = f"_(units.toml lỗi: {e})_\n"

    body = [
        f"# PACK — vòng {round_no}",
        "",
        "> Gói context máy dựng. Chỉ con trỏ, ID, bảng máy sinh, giả thuyết SUY. Không chứa kết luận, không chứa biên lai.",
        "> Biên lai đọc qua `python3 .shield/core/shield.py receipts --unit <ID>`; lệnh đó ghi vết, đọc là nhiễm.",
        "> Đọc PACK này trước, không tự dò lại những gì đã có bảng.",
        "",
        "## Con trỏ",
        f"- Đơn vị: `.shield/units.toml` · lăng kính: `.shield/lenses.toml` · luật pha: `.shield/rules.toml`",
        f"- Khẳng định của vòng: `.shield/claims/{round_no}/<lens>.jsonl` · biên lai: `.shield/receipts/{round_no}/<lens>.jsonl`",
        f"- Overview đầy đủ: `.shield/pack/{round_no}/overview.md` và `overview.json`",
        "",
        "## Đơn vị trong phạm vi",
        unit_rows,
        "## Chỉ mục catalog",
        catalog_index(root),
        "## Giả thuyết chờ bắn (SUY)",
        hyp.strip() + "\n" if hyp.strip() else "_(chưa có)_\n",
        "## Đang mở (OPEN.md, chụp trước compact)",
        list_block(open_md),
        "## File đã chạm trong vòng (TOUCHED.md)",
        list_block(touched),
        "## Bảng máy sinh (overview.md)",
        overview.strip() + "\n" if overview.strip() else "_(chưa chạy overview.py)_\n",
    ]
    return "\n".join(body), bad


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Gom gói context Shield cho một vòng")
    ap.add_argument("--root")
    ap.add_argument("--round", type=int, required=True)
    ap.add_argument("--pack-dir", help="mặc định <root>/.shield/pack/<round>")
    a = ap.parse_args(argv)
    root = find_root(a.root)
    pack_dir = Path(a.pack_dir).resolve() if a.pack_dir else root / ".shield" / "pack" / str(a.round)
    if not (pack_dir / "overview.md").exists():
        print(f"[ERR] thiếu {pack_dir / 'overview.md'} — chạy overview.py trước", file=sys.stderr)
        return 3
    content, bad = build_pack(root, a.round, pack_dir)
    if bad:
        print("[ERR] gói bị từ chối, nội dung cấm:", file=sys.stderr)
        for b in bad:
            print(f"  ✗ {b}", file=sys.stderr)
        return 2
    (pack_dir / "PACK.md").write_text(content)
    print(f"OK — {pack_dir / 'PACK.md'} ({len(content.splitlines())} dòng)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
