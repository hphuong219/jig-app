#!/usr/bin/env python3
"""tests/bo_skill.py — skill đóng vào app lấy từ repo (bo-skill/), không từ ~/Documents của máy dựng (1.21)."""
import hashlib
import re
import sys
from pathlib import Path

G = Path(__file__).resolve().parent.parent
B = G / "bo-skill"
hong = 0
MA_DV = "AC-211"  # FR-140: skill trong app lấy từ repo


def check(name, ok, extra=""):
    global hong
    print(("ok   " if ok else "HONG ") + "AC-211 " + name + (f"  {extra}" if extra and not ok else ""))
    hong += 0 if ok else 1


readme = (B / "README.md").read_text(encoding="utf8")
table = dict((p, h) for h, p in re.findall(r"^([0-9a-f]{64})  (\S+)$", readme, re.M))
files = sorted(str(p.relative_to(B)) for p in B.rglob("*") if p.is_file() and p.name != "README.md" and "__pycache__" not in p.parts)
check("bo-skill: bảng sha256 trong README liệt kê đúng các tệp", sorted(table) == files, f"{sorted(table)} vs {files}")
bad = [p for p in files if hashlib.sha256((B / p).read_bytes()).hexdigest() != table.get(p)]
check("bo-skill: sha256 từng tệp khớp bảng (sửa skill thì cập nhật bảng trong cùng commit)", not bad, bad)
for s, f in (("jenkins", "jenkins.py"), ("aws-sm", "aws_sm.py"), ("argo", "argo.py")):
    check(f"bo-skill: có {s}/scripts/{f} (phat-hanh.sh từ chối gói thiếu)", (B / s / "scripts" / f).is_file())
check("bo-skill: không có chuỗi giống token thật (glpat-…, AKIA…, ghp_…)",
      not [p for p in files if re.search(rb"glpat-[A-Za-z0-9_-]{20}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30}", (B / p).read_bytes())])
check("mã nguồn không có skills/ (IN_APP): cầu thử chạy từ repo không có skill thật", not (G / "skills").exists())
ba = (G / "build-app.sh").read_text(encoding="utf8")
check("build-app.sh lấy skill từ bo-skill/, không từ ~/Documents hay DEVOPS_TOOL_HOME của máy dựng",
      "SK=bo-skill" in ba and "Documents/devops-tool-skill}/.skills" not in ba and "DEVOPS_TOOL_HOME:-" not in ba)
check("build-app.sh dừng khi một skill thiếu mã, không dựng bản thiếu công cụ", 'has no scripts."; exit 1' in ba)
print("XANH" if not hong else f"DO {hong}")
sys.exit(1 if hong else 0)
