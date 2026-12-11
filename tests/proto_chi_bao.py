#!/usr/bin/env python3
"""proto_chi_bao.py — AC-485 (FR-262, M-K13): prototype chỉ báo tác vụ giữ đúng falsifier của đơn vị.

    python3 tests/proto_chi_bao.py

1. Khung 5 (#k=5, «4c · Rail warn») có rail warn `.chay.tre`.
2. Khung SSH (frame 9, #k=10) không còn dải nổi `.tv-noi`: chỉ rail (Q-V1 a); cả tệp cũng không còn `.tv-noi`.
3. prototype.html khớp bản dựng lại từ prototype.src.html bằng dung_prototype.py (chạy trên bản sao trong thư mục tạm, không ghi đè tệp thật).
Không mạng, không ghi ngoài thư mục tạm. Đổi nguồn mà quên dựng lại thì ca 3 đỏ.
"""
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
P = G / "docs" / "prds" / "prd-jig-chi-bao-tac-vu-2026-12-08" / "prototype"
sai = 0


def ca(ma: str, ten: str, ok: bool, them: str = "") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + ("" if ok else " " + them))
    sai += 0 if ok else 1


def khung(html: str) -> list[str]:
    """Cắt mảng FRAMES thành từng khung (mỗi khung bắt đầu ở «{ ten: '»)."""
    a = html.index("const FRAMES = [")
    b = html.index("\n];", a)
    return re.split(r"\n  (?=\{ ten: ')", html[a:b])[1:]


def kiem(html: str, nhan: str) -> None:
    fr = khung(html)
    k5 = fr[4] if len(fr) > 4 else ""
    ca("AC-485", nhan + ": khung 5 (#k=5) có rail warn .chay.tre", "4c" in k5[:40] and ".chay.tre" in k5, "khung 5 không có .chay.tre")
    k10 = fr[9] if len(fr) > 9 else ""
    ca("AC-485", nhan + ": khung SSH (#k=10) có mặt và là «rail only»", "SSH: rail only" in k10[:60], "không thấy khung SSH ở vị trí 10")
    ca("AC-485", nhan + ": khung SSH không còn dải nổi .tv-noi (chỉ rail, Q-V1 a)", "tv-noi" not in k10, "khung SSH còn .tv-noi")
    ca("AC-485", nhan + ": cả tệp không còn .tv-noi", "tv-noi" not in html, "tệp còn .tv-noi")


if __name__ == "__main__":
    if "--thu" in sys.argv:  # falsifier: bản sao bị sửa phải đỏ
        h = (P / "prototype.html").read_text(encoding="utf-8")
        kiem(h.replace(".chay.tre", ".chay.xx").replace("SSH: rail only", "SSH: rail only tv-noi"), "bản sao hỏng")
        sys.exit(0 if sai else 1)  # mong đợi có ca đỏ
    thật = (P / "prototype.html").read_text(encoding="utf-8")
    kiem(thật, "prototype.html")
    # dựng lại trên bản sao: dung_prototype.py tính GOC = D.parents[3], nên sao cả cây tối thiểu
    tmp = Path(tempfile.mkdtemp(prefix="jig-proto-"))
    try:
        rel = P.relative_to(G)
        for f in ("ui/theme/midnight.css", "ui/ui.css", "ui/jig.js", "ui/brand.js", "shell.html"):
            (tmp / f).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(G / f, tmp / f)
        d = tmp / rel
        d.mkdir(parents=True)
        for f in ("dung_prototype.py", "prototype.src.html"):
            shutil.copy2(P / f, d / f)
        r = subprocess.run([sys.executable, str(d / "dung_prototype.py")], capture_output=True, text=True, timeout=120)
        dung = (d / "prototype.html")
        ca("AC-485", "dung_prototype.py dựng được trên bản sao", r.returncode == 0 and dung.is_file(), (r.stderr or r.stdout)[-200:])
        if dung.is_file():
            ca("AC-485", "prototype.html khớp bản dựng lại từ prototype.src.html", dung.read_text(encoding="utf-8") == thật, "chạy dung_prototype.py rồi commit prototype.html")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print("proto_chi_bao:", "hỏng %d" % sai if sai else "đúng")
    sys.exit(1 if sai else 0)
