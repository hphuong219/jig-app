#!/usr/bin/env python3
"""Máy kiểm bộ icon (FR-168, FR-169; chạy trong make ranh-gioi, nên trong make check).

Luật: chỉ dùng bộ icon của prototype qua ui/jig.js: JIG.icon(name) (54 icon trong LINE: 42 của app.js + 9 của screens/ssh.js + 3 SVG viết tay của prototype có ghi nguồn dòng, D-07) và JIG.brand(name, size, {mono, tile})
(9 logo simple-icons trong ui/brand.js). Trong man/*/trang/ (trừ vendor/) và shell.html:
  - không <svg viết tay, không data:image/svg (mask CSS) — icon sinh lúc chạy bởi icon()/brand() không nằm trong mã nguồn;
  - không emoji hay ký tự thay icon: khối emoji, Misc Symbols, Dingbats (trừ ✻ prototype dùng cho Claude), Geometric Shapes (trừ ●),
    mũi tên ngoài → ↑ ↓ ↵ ⇧ ⇄, ký hiệu kỹ thuật ngoài ⌘ ⌥ ⌃ ⌫, ⋯, FE0F. Đây đúng là tập ký tự prototype dùng (đã quét prototype/*.js, screens/*.js).
  - ui/jig.js giữ LINE đúng 54 icon, mỗi icon theo khuôn lucide (thẻ circle, path, rect; không fill, không màu); icon() vẽ viewBox 24, stroke 1.8, currentColor.
  - D-07: icon chép từ prototype ghi nguồn «// prototype/<tệp>:<dòng>», chuỗi có nguyên văn ở dòng đó; FILL (vẽ fill="currentColor") chỉ cho icon
    có nguồn mà dòng nguồn tô fill.
Nợ 1.22 ở tests/kiem_icon_no.json (tệp → loại → số lần), chỉ được giảm: tăng là đỏ; giảm mà chưa ghi lại là đỏ (python3 tests/kiem_icon.py --gon-no).
Không mạng; chỉ ghi tệp nợ khi có --gon-no (không bao giờ tăng nợ)."""

from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

G = Path(os.environ.get("GOC") or Path(__file__).resolve().parent.parent)
NO = G / "tests" / "kiem_icon_no.json"
COMMENT = re.compile(r"/\*.*?\*/|<!--.*?-->|(?<![:\\'\"`])//[^\n]*", re.S)
ALLOWED = set("→↑↓↵⇧⇄⌘⌥⌃⌫●✻")


def banned(ch: str) -> bool:
    o = ord(ch)
    if ch in ALLOWED:
        return False
    return (0x1F000 <= o <= 0x1FAFF or 0x2600 <= o <= 0x27BF or 0x2B00 <= o <= 0x2BFF or o == 0xFE0F or 0x25A0 <= o <= 0x25FF
            or 0x2190 <= o <= 0x21FF or 0x2300 <= o <= 0x23FF or o == 0x22EF)


def scanned() -> list[Path]:
    out = [G / "shell.html"]
    for d in sorted((G / "man").glob("*/trang")):
        out += [p for p in d.rglob("*") if p.is_file() and p.suffix in (".js", ".html", ".css") and "vendor" not in p.parts]
    return [p for p in out if p.is_file()]


def count(p: Path) -> dict[str, int]:
    t = COMMENT.sub("", p.read_text(encoding="utf-8"))
    c: dict[str, int] = {}
    n = len(re.findall(r"<svg\b", t))
    if n:
        c["svg"] = n
    n = len(re.findall(r"data:image/svg", t))
    if n:
        c["svg-data"] = n
    for ch in t:
        if banned(ch):
            c["chu:" + ch] = c.get("chu:" + ch, 0) + 1
    return c


PROTO = G / "docs/prds/prd-jig-midnight-prototype-2026-11-30/prototype"
BASE = 51  # 42 của app.js + 9 của screens/ssh.js
COPIED = {"more-fill", "chev-up", "wrap"}  # D-07: SVG viết tay của prototype chép vào bộ chung, có ghi nguồn dòng


def line_items(js: str) -> list[tuple[str, str, str]]:
    """(tên, svg, nguồn) của LINE trong ui/jig.js. Nguồn là «prototype/<tệp>:<dòng>» ở chú thích cuối dòng, hay rỗng."""
    body = js[js.index("export const LINE = {"):]
    body = body[: body.index("\n};")]
    return [(a or b, svg, src) for a, b, svg, src in re.findall(r"^\s+(?:'([\w-]+)'|(\w+)): '(.*)',(?: // (prototype/\S+:\d+))?$", body, re.M)]


def check_line() -> list[str]:
    bad = []
    js = (G / "ui" / "jig.js").read_text(encoding="utf-8")
    items = line_items(js)
    names = [n for n, _, _ in items]
    if len(items) != BASE + len(COPIED) or not COPIED <= set(names):
        bad.append(f"ui/jig.js: LINE có {len(items)} icon, bộ là {BASE + len(COPIED)}: 42 của app.js + 9 của screens/ssh.js + {', '.join(sorted(COPIED))} chép từ prototype (D-07); thêm icon chỉ qua điều phối khung")
    m = re.search(r"export const FILL = new Set\(\[([^\]]*)\]\)", js)
    fill = set(re.findall(r"'([\w-]+)'", m.group(1))) if m else set()
    for name, svg, src in items:
        if re.search(r"fill=|stroke=|#[0-9a-fA-F]{3}|<(?!/?(?:circle|path|rect)\b)", svg):
            bad.append(f"ui/jig.js: icon {name} không theo khuôn lucide (chỉ circle, path, rect; không fill, stroke, màu)")
        if name in COPIED or src:
            # icon chép từ SVG viết tay của prototype: chuỗi phải có nguyên văn ở đúng dòng nguồn
            f, _, n = src.partition(":") if src else ("", "", "0")
            rows = (G / "docs/prds/prd-jig-midnight-prototype-2026-11-30" / f).read_text(encoding="utf-8").splitlines() if src and (G / "docs/prds/prd-jig-midnight-prototype-2026-11-30" / f).is_file() else []
            row = rows[int(n) - 1] if 0 < int(n) <= len(rows) else ""
            if not src or svg not in row.replace("></circle>", "/>"):
                bad.append(f"ui/jig.js: icon {name} phải chép nguyên văn từ prototype và ghi nguồn «// prototype/<tệp>:<dòng>» (D-07); {src or 'thiếu nguồn'} không có chuỗi đó")
            elif name in fill and 'fill="currentColor"' not in row:
                bad.append(f"ui/jig.js: icon {name} ở FILL nhưng dòng nguồn {src} không tô fill=\"currentColor\"")
    for name in sorted(fill - {n for n, _, src in items if src}):
        bad.append(f"ui/jig.js: FILL chỉ cho icon chép từ prototype có ghi nguồn (D-07); {name} không có nguồn")
    if 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"' not in js:
        bad.append("ui/jig.js: icon() phải vẽ viewBox 24, fill none, stroke currentColor, stroke-width 1.8 như prototype")
    brand = re.findall(r'^\s+"(\w+)": \{ c: "#', (G / "ui" / "brand.js").read_text(encoding="utf-8"), re.M)
    if sorted(brand) != sorted(["amazonaws", "argo", "gitlab", "gnubash", "helm", "jenkins", "kubernetes", "postman", "sonarqube"]):
        bad.append(f"ui/brand.js: logo phải đúng 9 logo của prototype, đang có {brand}")
    return bad


def main() -> int:
    gon = "--gon-no" in sys.argv
    now = {str(p.relative_to(G)): count(p) for p in scanned()}
    now = {k: v for k, v in now.items() if v}
    no = json.loads(NO.read_text(encoding="utf-8")) if NO.exists() else {}
    loi = check_line()
    for f, c in sorted(now.items()):
        for k, n in sorted(c.items()):
            d = no.get(f, {}).get(k, 0)
            if n > d:
                what = "<svg viết tay" if k == "svg" else "data:image/svg" if k == "svg-data" else f"ký tự thay icon «{k[4:]}» (U+{ord(k[4:]):04X})"
                loi.append(f"{f}: {what} ×{n} (nợ {d}); dùng JIG.icon(name) hay JIG.brand(name) của ui/jig.js")
    thua = [(f, k) for f, c in no.items() for k, d in c.items() if now.get(f, {}).get(k, 0) < d]
    if thua and not gon:
        loi.append(f"tests/kiem_icon_no.json: {len(thua)} nợ đã gỡ khỏi mã mà còn trong tệp nợ (chạy python3 tests/kiem_icon.py --gon-no), vd {thua[0]}")
    if gon:
        giu = {f: {k: min(d, now.get(f, {}).get(k, 0)) for k, d in c.items() if now.get(f, {}).get(k, 0)} for f, c in no.items()}
        NO.write_text(json.dumps({f: c for f, c in giu.items() if c}, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    for x in loi:
        print("✗", x)
    if loi:
        print(f"kiem-icon: {len(loi)} lỗi")
        return 1
    tong = sum(sum(c.values()) for c in no.values())
    print(f"✓ kiem-icon: LINE {BASE + len(COPIED)} icon (D-07: {len(COPIED)} chép từ prototype, có nguồn), 9 logo; man/*/trang và shell.html không thêm SVG tay hay ký tự thay icon (nợ 1.22: {tong} chỗ ở {len(no)} tệp)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
