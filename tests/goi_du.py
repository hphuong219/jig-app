#!/usr/bin/env python3
"""tests/goi_du.py — gói app có đủ mã Python mà mã trong gói cần (1.21).

build-app.sh chép tệp .py ở gốc theo một danh sách viết tay. 1.21.0 bản dựng đầu thiếu khuon_env.py, doc_env_node.py, quet_kha_nang.py:
e2e chạy cầu từ mã nguồn nên không thấy, app thật thì Compare cho Project khác hỏng. Kiểm này đọc danh sách đó, rồi với mọi tệp .py sẽ vào gói
(gốc, cau/, man/ssh/cau/) tìm module ở gốc được import (mọi mức thụt lề) hay được gọi theo tên tệp trong chuỗi ("x.py"), và đòi chúng có trong danh sách.
"""
import re
import sys
from pathlib import Path

G = Path(__file__).resolve().parent.parent
MA_DV = "AC-212"  # FR-141: quet_kha_nang.py chạy từ gói; cũng giữ FR-140 (jig_move.py) và mọi module gốc khác
ba = (G / "build-app.sh").read_text(encoding="utf8")
m = re.search(r"^cp (devops_cau\.py[^\n]*?) \"\$C/Resources/cau/\"", ba, re.M)
if not m:
    print("HONG không tìm thấy dòng cp tệp gốc trong build-app.sh")
    sys.exit(1)
listed = set(m.group(1).split())
root_py = {p.name for p in G.glob("*.py")}
bundled = [G / n for n in sorted(listed) if n.endswith(".py")] + sorted((G / "cau").glob("*.py")) + sorted((G / "man" / "ssh" / "cau").glob("*.py"))
need = {}
for f in bundled:
    s = f.read_text(encoding="utf8", errors="replace")
    for name in re.findall(r"^\s*(?:import|from)\s+([A-Za-z_]\w*)", s, re.M):
        if f"{name}.py" in root_py:
            need.setdefault(f"{name}.py", set()).add(str(f.relative_to(G)))
    for name in re.findall(r"[\"'/]([A-Za-z_]\w*\.py)[\"']", s):
        if name in root_py:
            need.setdefault(name, set()).add(str(f.relative_to(G)))
missing = {k: sorted(v) for k, v in need.items() if k not in listed}
hong = 0
for k, v in sorted(missing.items()):
    print(f"HONG {MA_DV} gói thiếu {k}: {', '.join(v)} cần nó mà build-app.sh không chép")
    hong += 1
gone = sorted(n for n in listed if not (G / n).exists())
for n in gone:
    print(f"HONG {MA_DV} build-app.sh chép {n} mà tệp không có")
    hong += 1
print(f"ok   {MA_DV} gói có đủ {len(need)} module gốc mà mã trong gói dùng" if not hong else f"DO {hong}")
sys.exit(1 if hong else 0)
