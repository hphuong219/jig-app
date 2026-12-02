#!/usr/bin/env python3
"""l-lens.py — biên lai cho một LĂNG KÍNH: nó có nổ không, và nó có bắt được gì không.

    python3 .shield/scripts/l-lens.py --root . --lens edge --round 7

Đơn vị `L-lens.<id>` (do `shield dig --shield` đào từ `lenses.toml`) là cách thì M của Shield chịu cùng kỷ
luật với code sản phẩm: thêm lăng kính là thêm một thứ PHẢI CÓ BIÊN LAI mỗi vòng, không phải thêm
một dòng cấu hình rồi quên. §6 pattern: lăng kính 3 vòng CÓ KÍCH HOẠT mà không phát BÁC nào thì
ngủ — luật ấy chỉ chạy được khi có con số này.

Mã thoát (đúng quy ước sổ):
  0  lăng kính nộp biên lai ở vòng này VÀ trong ≤ 3 vòng gần nhất có kích hoạt đã phát ≥ 1 BÁC
  1  lăng kính đã kích hoạt ở 3 vòng liên tiếp gần nhất mà 0 BÁC — bất biến «cơ chế có ích» bị phá
  3  chưa đủ dữ liệu: lăng kính chưa từng nộp biên lai ở vòng này (không kích hoạt) hoặc < 3 vòng
In một dòng tóm tắt để làm evidence.
"""
from __future__ import annotations

import argparse
import json
import sys
from collections import defaultdict
from pathlib import Path


def doc_bien_lai(root: Path) -> list[dict]:
    out = []
    for f in (root / ".shield" / "receipts").glob("*/*.jsonl"):
        for line in f.read_text(encoding="utf-8").splitlines():
            try:
                out.append(json.loads(line))
            except json.JSONDecodeError:
                pass
    return out


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=".")
    ap.add_argument("--lens", required=True)
    ap.add_argument("--round", type=int, required=True)
    ap.add_argument("--cua-so", type=int, default=3, help="số vòng có kích hoạt để xét ngủ")
    a = ap.parse_args(argv)
    root = Path(a.root).resolve()
    recs = [r for r in doc_bien_lai(root) if r.get("lens") == a.lens and r.get("kind") != "KY"]
    theo_vong: dict[int, dict[str, int]] = defaultdict(lambda: {"tong": 0, "bac": 0})
    for r in recs:
        v = int(r.get("round", 0))
        theo_vong[v]["tong"] += 1
        if r.get("verdict") == "BAC":
            theo_vong[v]["bac"] += 1
    if a.round not in theo_vong:
        print(f"CHƯA RÕ: lăng kính {a.lens} không nộp biên lai nào ở vòng {a.round} — không kích hoạt, không kết luận")
        return 3
    # Các vòng CÓ kích hoạt (có biên lai), mới nhất trước.
    co_kich_hoat = sorted((v for v in theo_vong if v <= a.round), reverse=True)[: a.cua_so]
    bac_gan = sum(theo_vong[v]["bac"] for v in co_kich_hoat)
    tom = ", ".join(f"v{v}: {theo_vong[v]['bac']}/{theo_vong[v]['tong']} BÁC" for v in co_kich_hoat)
    if len(co_kich_hoat) < a.cua_so and bac_gan == 0:
        print(f"CHƯA RÕ: {a.lens} mới kích hoạt {len(co_kich_hoat)} vòng, chưa phát BÁC ({tom}) — chưa đủ cửa sổ {a.cua_so}")
        return 3
    if bac_gan == 0:
        print(f"BÁC: {a.lens} kích hoạt {len(co_kich_hoat)} vòng liên tiếp mà 0 BÁC ({tom}) — cơ chế không bắt được gì, xét ngủ")
        return 1
    print(f"GIỮ: {a.lens} có ích — {tom}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
