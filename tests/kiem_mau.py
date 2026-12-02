#!/usr/bin/env python3
"""make kiem-mau (FR-167, AC-260, SM-M2): 0 mã màu thô (#hex, rgb(), rgba(), hsl(), tên màu sau thuộc tính màu) ngoài tệp theme và danh sách màu hãng.

Quét: ui/ (trừ ui/theme/*.css là tệp theme, ui/brand.js là 9 màu hãng simple-icons, ngoại lệ duy nhất của FR-167), man/*/trang/ (trừ vendor/),
shell.html, app/*.js. color-mix(in srgb, var(--x) N%, transparent) được phép. Chọn bộ chọn CSS kiểu #id và data URI của mask như tests/ui_kiem.py.
Thoát 1 và in tệp:dòng khi có. Không mạng, không ghi gì."""

from __future__ import annotations

import re
import sys
from pathlib import Path

G = Path(__file__).resolve().parent.parent
THEME_DIR = G / "ui" / "theme"
BRAND = G / "ui" / "brand.js"  # FR-167: 9 màu hãng, lý do ở đầu tệp đó
ATTRIBUTES = r"(?:color|background|background-color|border(?:-[a-z]+)?|outline|fill|stroke|box-shadow)"
SAMPLES = re.compile(rf"#[0-9a-fA-F]{{3,8}}\b(?=\s*[;,)}}!'\" ])|\b(?:rgb|hsl)a?\(|(?<![\w-]){ATTRIBUTES}:\s*(?:white|black|red|green|blue|gray|grey)\b")
SKIP = re.compile(r"""\$\(['"`]#|querySelector(?:All)?\(['"`]|href=|\bid=|locator|url\("data:|getElementById""")
EXT = (".css", ".js", ".html", ".cjs", ".mjs")


def files() -> list[Path]:
    out = [p for p in (G / "ui").rglob("*") if p.is_file() and p.suffix in EXT and THEME_DIR not in p.parents and p != BRAND]
    for d in sorted((G / "man").glob("*/trang")):
        out += [p for p in d.rglob("*") if p.is_file() and p.suffix in EXT and "vendor" not in p.parts]
    out += [G / "shell.html", *sorted((G / "app").glob("*.js"))]
    return sorted(p for p in out if p.is_file())


def stray(p: Path) -> list[str]:
    found = []
    for n, line in enumerate(p.read_text(encoding="utf-8").splitlines(), 1):
        for m in SAMPLES.finditer(line):
            before = line[max(0, m.start() - 24):m.start()]
            if SKIP.search(before) or re.search(r"[\s,>+~(]$", before) and line[m.end():m.end() + 1] in "{,:":
                continue  # bộ chọn CSS hay JS kiểu #abc, không phải màu
            found.append(f"{p.relative_to(G)}:{n} {m.group(0)}")
    return found


MA = "AC-260"  # đơn vị chấm trong .shield/units.toml (FR-167)


def main() -> int:
    theme = sorted(THEME_DIR.glob("*.css"))
    if not theme or not all(re.search(r'html\[data-theme="[\w-]+"\]', t.read_text(encoding="utf-8")) for t in theme):
        print("✗ ui/theme/: mỗi tệp theme khai html[data-theme=\"<tên>\"] (FR-167: thêm theme chỉ bằng một tệp)")
        return 1
    bad = [x for p in files() for x in stray(p)]
    for x in bad:
        print("✗", x)
    if bad:
        print(f"{MA} kiem-mau: {len(bad)} mã màu thô ngoài ui/theme/ và ui/brand.js")
        return 1
    print(f"✓ {MA} kiem-mau: 0 mã màu thô trong {len(files())} tệp (theme: {', '.join(t.name for t in theme)}; ngoại lệ ui/brand.js: 9 màu hãng)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
