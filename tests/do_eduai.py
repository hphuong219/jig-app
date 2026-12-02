#!/usr/bin/env python3
"""do_eduai.py <mã Jig> <thư mục clone edu-ai> — đo độ đúng của bộ đọc Node trên clone chỉ đọc (AC-220). Chạy TRÊN MAC.

Chuẩn tạm: tên khai trong .env.example (và .env.*.example) của từng repo. Mỗi repo:
  khớp   = bộ đọc thấy ∩ khai
  thiếu  = khai − bộ đọc thấy
  thừa   = bộ đọc thấy − khai (theo chuẩn .env.example là dương tính giả; cột «bịa» đếm tên không có nguyên văn trong tệp mã nào: dương tính giả thật)
In bảng Markdown và JSON (chỉ tên, số đếm; không value). Không chạy node, không đọc .env thật.
"""
import json
import re
import sys
import time
from pathlib import Path

MA_DV = "AC-220"  # FR-142: biên lai của .shield/units.toml chấm mã này; dưới NGUONG % thì thoát 1
NGUONG = 90.0
J, GOC = Path(sys.argv[1]), Path(sys.argv[2])
sys.path.insert(0, str(J))
import doc_env_node as N  # noqa: E402
import khuon_env as KE  # noqa: E402
import quet_kha_nang as Q  # noqa: E402

DUOI = (".ts", ".tsx", ".js", ".mjs", ".cjs", ".jsx", ".mts", ".cts")
hang, tong = [], {"khop": 0, "thieu": 0, "thua": 0, "bia": 0, "khai": 0, "doc": 0, "bat_buoc": 0, "mac_dinh": 0}
for r in sorted(p for p in GOC.iterdir() if p.is_dir()):
    t0 = time.monotonic()
    q = Q.quet(Q.ThuMuc(r), r.name)
    khuon = {"node": "node", "web": "web"}.get(q["khuon_goi_y"], "")
    if not khuon:
        hang.append({"repo": r.name, "muc": q["muc"], "ly_do": q["ly_do"]})
        continue
    b = KE.tu_node(N.doc(r), r.name, khuon)
    doc = set(b["bien"])
    khai = {t for ds in b["mau_env"].values() for t in ds}
    if not khai:  # .env.example ở gốc repo khi package.json nằm sâu hơn
        for f in r.glob(".env*.example"):
            khai |= set(re.findall(r"(?m)^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=", f.read_text(errors="replace")))
    ma = "\n".join(f.read_text(errors="replace") for f in r.rglob("*") if f.suffix in DUOI and "node_modules" not in f.parts and f.is_file())
    thua = sorted(doc - khai)
    bia = [t for t in thua if not re.search(rf"\b{re.escape(t)}\b", ma)]
    x = {"repo": r.name, "muc": q["muc"], "khuon": khuon, "khai": len(khai), "doc": len(doc), "khop": len(doc & khai), "thieu": len(khai - doc), "thua": len(thua), "bia": len(bia),
         "bat_buoc": sum(1 for v in b["bien"].values() if v["bat_buoc"] is True), "mac_dinh": sum(1 for v in b["bien"].values() if v["mac_dinh"] is not None),
         "dong": len(b["dong"]), "giay": round(time.monotonic() - t0, 2), "thieu_mau": sorted(khai - doc)[:6], "thua_mau": thua[:6], "bia_mau": bia[:6]}
    hang.append(x)
    for k in tong:
        tong[k] += x[k]
print("| Repo | Mức | Khuôn | Khai (.env.example) | Bộ đọc thấy | Khớp | Thiếu | Thừa | Bịa | Bắt buộc | Mặc định | Tên ráp | Giây |")
print("|---|---|---|---|---|---|---|---|---|---|---|---|---|")
for x in hang:
    if "khai" not in x:
        print(f"| {x['repo']} | {x['muc']} | — | — | — | — | — | — | — | — | — | — | — |")
        continue
    print(f"| {x['repo']} | {x['muc']} | {x['khuon']} | {x['khai']} | {x['doc']} | {x['khop']} | {x['thieu']} | {x['thua']} | {x['bia']} | {x['bat_buoc']} | {x['mac_dinh']} | {x['dong']} | {x['giay']} |")
pk = round(100 * tong["khop"] / tong["khai"], 1) if tong["khai"] else 0
print(f"| **Tổng** | | | {tong['khai']} | {tong['doc']} | {tong['khop']} | {tong['thieu']} | {tong['thua']} | {tong['bia']} | {tong['bat_buoc']} | {tong['mac_dinh']} | | |")
print(f"\nPhủ .env.example: {tong['khop']}/{tong['khai']} = {pk} %")
Path(sys.argv[3] if len(sys.argv) > 3 else "do_eduai.json").write_text(json.dumps({"hang": hang, "tong": tong, "phu": pk}, ensure_ascii=False, indent=1))
print(("ok   " if pk >= NGUONG else "HONG ") + f"{MA_DV} phủ .env.example {pk} % (ngưỡng {NGUONG} %), bịa {tong['bia']}")
sys.exit(0 if pk >= NGUONG and tong["bia"] == 0 else 1)
