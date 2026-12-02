#!/usr/bin/env python3
"""tests/proto/bao_cao.py — gộp kết quả đo 1:1 của một màn (mọi trạng thái, hai cỡ) thành một tệp Markdown cho PRD Jig Midnight §8.

    python3 tests/proto/bao_cao.py <màn> <thư mục kết quả> [<thư mục ảnh>] > do-1-1/<màn>.md

Thư mục kết quả chứa <màn>[-<trạng thái>].json của tests/proto/chay.cjs và <…>.so.json (so.py --json) do tests/proto/do_1_1_mac_chay.sh ghi.
Biến môi trường: GOC (mã đã đo, vd «98747ce + thay đổi chưa commit»), LENH (lệnh đo lại), THOI_GIAN (giây đo cả màn).
Mỗi lệch ngoài §9 một dòng: trạng thái, cỡ, nhóm (chỉ-prototype, chỉ-app, khác-chữ, khác-số), selector hay khoá, giá trị hai bên.
Đầu tệp ghi mã băm prototype (16 ký tự đầu sha256) và so với Phụ lục A của PRD (L7)."""

from __future__ import annotations

import hashlib
import json
import os
import re
import sys
import time
from pathlib import Path

G = Path(__file__).resolve().parent.parent.parent
PRD = G / "docs/prds/prd-jig-midnight-prototype-2026-11-30"
PROTO = PRD / "prototype"
NHOM = {"chi_proto": "chỉ prototype", "chi_app": "chỉ app", "khac_chu": "khác chữ", "khac_so": "khác số"}
SIZES = ("1440x900", "1180x760")


def ma_bam() -> tuple[list[str], list[str]]:
    """(dòng «tệp sha16», tệp lệch Phụ lục A)."""
    prd = (PRD / "prd.md").read_text(encoding="utf-8")
    phu_luc = prd[prd.index("## Phụ lục A"):]
    ghi = {}
    for ten, bam in re.findall(r"^\| `([^`]+)`(?: · `\.css`)? \| `([0-9a-f]{16})`", phu_luc, re.M):
        ghi[ten] = bam
    for goc, js, css in re.findall(r"^\| `(screens/\w+)\.js` · `\.css` \| `([0-9a-f]{16})` · `([0-9a-f]{16})`", phu_luc, re.M):
        ghi[goc + ".js"], ghi[goc + ".css"] = js, css
    dong, lech = [], []
    for f in sorted(PROTO.rglob("*")):
        if not f.is_file():
            continue
        ten = f.relative_to(PROTO).as_posix()
        h = hashlib.sha256(f.read_bytes()).hexdigest()[:16]
        dong.append(f"{ten} {h}")
        if ghi.get(ten) and ghi[ten] != h:
            lech.append(f"{ten} (Phụ lục A {ghi[ten]}, đo {h})")
    return dong, lech


def o(v: str) -> str:
    v = str(v).replace("|", "\\|").replace("\n", " ")
    return f"`{v}`" if v else "—"


def main() -> int:
    if len(sys.argv) < 3:
        print(__doc__)
        return 2
    man, ra = sys.argv[1], Path(sys.argv[2])
    anh = sys.argv[3] if len(sys.argv) > 3 else ""
    tep = sorted(ra.glob(f"{man}*.so.json"), key=lambda p: (p.name != f"{man}.so.json", p.name))
    tong = {s: 0 for s in SIZES}
    hang, chi_tiet, loi, mien_all, may = [], [], [], {}, {}
    for f in tep:
        st = f.name[len(man):-len(".so.json")].lstrip("-") or "mặc định"
        try:
            k = json.loads(f.read_text(encoding="utf-8"))
        except ValueError:
            # trạng thái hỏng (thường là hàm trạng thái không tới được phần tử): lấy lỗi từng bên trong JSON thô của chay.cjs
            raw, ben = f.with_name(f.name[: -len(".so.json")] + ".json"), []
            try:
                for k_, v in json.loads(raw.read_text(encoding="utf-8")).items():
                    if isinstance(v, dict) and v.get("loi"):
                        ben.append(f"{k_}: {' '.join(str(v['loi']).split())[:400]}" + (f" (frame: {', '.join(v.get('frames') or [])})" if v.get("frames") else ""))
            except (OSError, ValueError):
                pass
            loi.append(f"- `{st}`: " + ("; ".join(ben[:2]) if ben else " ".join(f.read_text(encoding="utf-8").split())[:400]))
            hang.append(f"| {st} | HỎNG | HỎNG | — | xem mục Lỗi |")
            for s in SIZES:
                tong[s] += 0
            continue
        may = k.get("may") or may
        so = []
        ghi_chu = []
        for s in SIZES:
            r = k["co"].get(s, {})
            n = len(r.get("lech", []))
            tong[s] += n
            so.append(str(n))
            if r.get("chua_dung"):
                ghi_chu.append(f"{s}: trạng thái chưa dựng ở một bên")
            for ben, errs in (r.get("loi_trang") or {}).items():
                for e in errs:
                    loi.append(f"- `{st}` {s.replace('x', '×')} lỗi JS ở {ben}: {e}")
            for g, khoa, pv, av in r.get("lech", []):
                chi_tiet.append(f"| {st} | {s.replace('x', '×')} | {NHOM.get(g, g)} | {o(khoa)} | {o(pv)} | {o(av)} |")
        for c, n in (k.get("mien_tru") or {}).items():
            mien_all[c] = mien_all.get(c, 0) + n
        hang.append(f"| {st} | {so[0]} | {so[1]} | {', '.join(f'{c} ×{n}' for c, n in sorted((k.get('mien_tru') or {}).items())) or '—'} | {'; '.join(ghi_chu) or '—'} |")
    bam, bam_lech = ma_bam()
    out = [f"# Đo 1:1 màn `{man}`", ""]
    out += [
        f"- Đo lúc: {time.strftime('%Y-%m-%d %H:%M %Z', time.localtime(max((x.stat().st_mtime for x in tep), default=time.time())))} trên Mac, {may.get('engine', '?')} {may.get('version', '')} (Playwright 1.65.1), cầu thử và đồ giả trên loopback (tests/proto/do_1_1.sh).",
        f"- Mã đo: {os.environ.get('GOC', '?')}.",
        f"- Lệnh đo lại (từ .203): `{os.environ.get('LENH', f'make do-1-1-mac MAN={man} TRANG_THAI=tat-ca')}`" + (f", mất {os.environ['THOI_GIAN']} giây." if os.environ.get("THOI_GIAN") else "."),
        f"- Trạng thái đo: {len(tep)} ({', '.join(f.name[len(man):-len('.so.json')].lstrip('-') or 'mặc định' for f in tep)}).",
        f"- JSON thô trên .203: `cfm-devops-console/build/do-1-1/{man}/` (không commit). Ảnh trên Mac: `{anh or '?'}/proto-vs-app_jig_{man}-<trạng thái>[-1180x760]-{{proto,app}}.png`.",
        "- Prototype: " + ("mã băm khớp Phụ lục A của PRD." if not bam_lech else "LỆCH Phụ lục A: " + "; ".join(bam_lech) + "."),
        "",
        "## Tóm tắt: số lệch ngoài §9",
        "",
        "| Trạng thái | 1440×900 | 1180×760 | Miễn trừ §9 đã trừ | Ghi chú |",
        "|---|---|---|---|---|",
        *hang,
        f"| **Tổng** | **{tong['1440x900']}** | **{tong['1180x760']}** | {', '.join(f'{c} ×{n}' for c, n in sorted(mien_all.items())) or '—'} | |",
        "",
        "## Chi tiết lệch ngoài §9",
        "",
    ]
    if chi_tiet:
        out += ["| Trạng thái | Cỡ | Nhóm | Selector / khoá | Prototype | App |", "|---|---|---|---|---|---|", *chi_tiet]
    else:
        out += ["Không có lệch ngoài §9."]
    if loi:
        out += ["", "## Lỗi", "", *loi]
    out += ["", "<details><summary>Mã băm prototype đã đo (16 ký tự đầu sha256)</summary>", "", *[f"- `{x}`" for x in bam], "", "</details>", ""]
    print("\n".join(out))
    return 0


if __name__ == "__main__":
    sys.exit(main())
