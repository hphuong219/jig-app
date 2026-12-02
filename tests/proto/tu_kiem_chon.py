#!/usr/bin/env python3
"""tests/proto/tu_kiem_chon.py — phần chọn lỗi cố ý của tests/proto/tu_kiem.sh (tách khỏi heredoc: bash 3.2 của Mac không đọc được heredoc trong $( )).

    python3 tests/proto/tu_kiem_chon.py <JSON của lần đo bản chép y nguyên> <thư mục bản chép prototype> <màn>

Chọn một nhãn tĩnh probe thấy ở bên proto (khung: nhãn rail; màn: nhãn trong màn) có đúng một lần trong tệp nguồn (app.js hay screens/<màn>.js),
thêm « ZZ» vào chuỗi đó trong bản chép, in nhãn đã chọn. Không chọn được thì không in gì."""
import json, re, sys
from pathlib import Path
k, ban, m = json.load(open(sys.argv[1])), Path(sys.argv[2]), sys.argv[3]
p = k["proto-1440x900"]
labels = [x["label"] for x in (p.get("khung") or {}).get("items", [])] if m == "khung" else (p.get("screen") or {}).get("labels", [])
f = ban / ("app.js" if m == "khung" else f"screens/{m}.js")
src = f.read_text(encoding="utf-8")
for t in sorted(set(labels), key=lambda x: (-len(x), x)):
    if len(t) < 4 or not re.search(r"[A-Za-z]{3}", t) or re.search(r"[<>&$`\\]", t):
        continue
    hits = [x.start() for x in re.finditer(r"(?<=['\">])" + re.escape(t) + r"(?=['\"<])", src)]
    if len(hits) == 1:
        i = hits[0]
        f.write_text(src[:i] + t + " ZZ" + src[i + len(t):], encoding="utf-8")
        print(t)
        break
