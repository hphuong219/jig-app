#!/usr/bin/env python3
"""tests/do_1_1_bao_cao.py — biên lai 1:1 (PRD Midnight §8, D-20) đọc từ báo cáo đo trên Mac, không đo lại.

    python3 tests/do_1_1_bao_cao.py AC-308        (khung, setup)
    python3 tests/do_1_1_bao_cao.py AC-309        (cho, jenkins)
    python3 tests/do_1_1_bao_cao.py AC-310        (git, argo)
    python3 tests/do_1_1_bao_cao.py AC-311        (secret, ssh, api)
    python3 tests/do_1_1_bao_cao.py               (cả bốn)

Mỗi màn của AC phải có `docs/prds/prd-jig-midnight-prototype-2026-11-30/do-1-1/<màn>.md` (do `make do-1-1-mac MAN=<màn> TRANG_THAI=tat-ca`
sinh, tests/proto/bao_cao.py) với:
- dòng Tổng 0 lệch ngoài §9 ở cả 1440×900 và 1180×760;
- mã băm prototype trong báo cáo khớp prototype hiện có (báo cáo đo đúng prototype này, không phải bản cũ);
- đủ các trạng thái khai ở `man/<màn>/tests/trang_thai.cjs` (hay tests/proto cho khung): màn thêm trạng thái mà chưa đo lại thì đỏ;
- commit ghi ở «Mã đo» có trong lịch sử git.
In thêm (không làm đỏ) các commit chạm mã trang của màn sau commit đã đo, để biết khi nào cần đo lại.
Không gọi mạng, không cần trình duyệt.
"""
import hashlib
import re
import subprocess
import sys
from pathlib import Path

G = Path(__file__).resolve().parent.parent
PRD = G / "docs/prds/prd-jig-midnight-prototype-2026-11-30"
AC = {"AC-308": ("khung", "setup"), "AC-309": ("cho", "jenkins"), "AC-310": ("git", "argo"), "AC-311": ("secret", "ssh", "api")}
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + ("" if ok else "  " + str(them)[:400]))
    sai += not ok


def states(man: str) -> set:
    """Tên trạng thái khai trong trang_thai.cjs của màn (khoá cấp một của module.exports, bỏ tên bắt đầu bằng _)."""
    f = G / ("tests/proto/khung.cjs" if man == "khung" else f"man/{man}/tests/trang_thai.cjs")
    if not f.is_file():
        return set()
    r = subprocess.run(["node", "-e", "const m=require(process.argv[1]);console.log(Object.keys(m).filter(k=>!k.startsWith('_')&&typeof m[k]==='function').join('\\n'))", str(f)],
                       cwd=str(G), capture_output=True, text=True, timeout=60)
    return {x.strip() for x in r.stdout.splitlines() if x.strip()} if r.returncode == 0 else set()


def one(ma: str, man: str) -> None:
    f = PRD / "do-1-1" / f"{man}.md"
    if not f.is_file():
        check(ma, f"{man}: có báo cáo đo 1:1", False, f"thiếu {f.relative_to(G)}")
        return
    s = f.read_text(encoding="utf-8")
    m = re.search(r"^\| \*\*Tổng\*\* \| \*\*(\d+)\*\* \| \*\*(\d+)\*\* \|", s, re.M)
    check(ma, f"{man}: 0 lệch ngoài §9 ở 1440×900 và 1180×760", bool(m) and m.group(1) == "0" and m.group(2) == "0", m.group(0) if m else "không có dòng Tổng")
    ghi = dict(re.findall(r"^- `(\S+) ([0-9a-f]{16})`$", s, re.M))
    lech = []
    for p in sorted((PRD / "prototype").rglob("*")):
        if p.is_file():
            ten = p.relative_to(PRD / "prototype").as_posix()
            h = hashlib.sha256(p.read_bytes()).hexdigest()[:16]
            if ghi.get(ten) != h:
                lech.append(f"{ten}: báo cáo {ghi.get(ten)}, nay {h}")
    check(ma, f"{man}: báo cáo đo đúng prototype hiện có (mã băm khớp)", bool(ghi) and not lech, lech[:5])
    da = set()
    mt = re.search(r"^- Trạng thái đo: \d+ \(([^)]*)\)", s, re.M)
    if mt:
        da = {x.strip() for x in mt.group(1).split(",")}
    can = states(man)
    thieu = sorted(can - da)
    check(ma, f"{man}: đã đo đủ {len(can)} trạng thái khai ở trang_thai.cjs", not thieu, f"chưa đo: {thieu}")
    mc = re.search(r"^- Mã đo: ([0-9a-f]{7,40})", s, re.M)
    co = bool(mc) and subprocess.run(["git", "cat-file", "-e", mc.group(1) + "^{commit}"], cwd=str(G), capture_output=True, timeout=30).returncode == 0
    check(ma, f"{man}: commit đã đo có trong lịch sử", co, mc.group(0) if mc else "không có dòng Mã đo")
    if co:
        duong = ["ui", "shell.html"] + ([] if man == "khung" else [f"man/{man}/trang"])
        r = subprocess.run(["git", "log", "--format=%h %s", f"{mc.group(1)}..HEAD", "--", *duong], cwd=str(G), capture_output=True, text=True, timeout=30)
        sau = [x for x in r.stdout.splitlines() if x.strip()]
        if sau:
            print(f"     {man}: {len(sau)} commit chạm mã trang sau lần đo ({sau[0][:90]} …): nên đo lại")


def main() -> int:
    chon = [a for a in sys.argv[1:] if a in AC] or list(AC)
    for ma in chon:
        for man in AC[ma]:
            one(ma, man)
    print("XANH" if not sai else f"HONG {sai}")
    return 1 if sai else 0


if __name__ == "__main__":
    sys.exit(main())
