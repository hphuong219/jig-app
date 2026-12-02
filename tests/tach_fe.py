#!/usr/bin/env python3
"""tach_fe.py — ADR-5 (AC-129): JS màn SSH tách thành module ở ssh/js/, ghép lúc khởi động, không đổi hành vi.

    python3 tests/tach_fe.py        kiểm, thoát 1 khi lệch

Kiểm:
  1. ssh/js/THU_TU kể mỗi tệp ssh/js/*.js đúng một lần; ssh/trang.js không còn; cầu ghép đúng theo THU_TU.
  2. Commit tách (commit thêm ssh/js/THU_TU) ghép ra trùng byte ssh/trang.js của bản gốc e2673ad.
  3. esbuild --minify-whitespace của chuỗi ghép hiện tại trùng byte của bản gốc: các commit sau (định dạng bằng Biome)
     chỉ đổi khoảng trắng, dấu chấm phẩy, ngoặc thừa, kiểu dấu nháy và chú thích. esbuild in lại từ cây cú pháp nên
     hai bên chỉ trùng khi cây trùng.
  4. Mỗi module qua node --check.
  5. tests/ không còn kiểm dò chữ trong C.PAGE_SSH (SM-27); Shield chặn kiểm mới dạng đó (P-FIT-J-DO).

esbuild là công cụ của người làm: tools/cong-cu.sh tải bản ghim. Thiếu thì mục 3 báo HONG, không bỏ qua.
"""
from __future__ import annotations

import hashlib
import subprocess
import sys
from pathlib import Path

GOC = Path(__file__).resolve().parent.parent  # cfm-devops-console/
BAN_GOC = "e2673ad"
SHA_GOC = "22a236edaab6ae0688caf55640e8cee68e6fdd2b0bc95abe4657dac29c38797d"  # ssh/trang.js ở e2673ad, 79 497 byte
UNIT = "AC-129"
hong: list[str] = []


def bao(dung: bool, chu: str) -> None:
    print(("ok   " if dung else "HONG ") + f"{UNIT} {chu}")
    if not dung:
        hong.append(chu)


def git(*a: str) -> bytes | None:
    r = subprocess.run(["git", "-C", str(GOC), *a], capture_output=True)
    return r.stdout if r.returncode == 0 else None


def esbuild() -> str | None:
    r = subprocess.run(["sh", str(GOC / "tools" / "cong-cu.sh"), "in"], capture_output=True, text=True)
    duong = r.stdout.split()[1] if r.returncode == 0 else ""
    return duong if duong and Path(duong).is_file() else None


def rut_gon(es: str, js: bytes) -> bytes:
    r = subprocess.run([es, "--minify-whitespace", "--loader=js", "--log-level=error"], input=js, capture_output=True)
    if r.returncode:
        raise SystemExit(r.stderr.decode())
    return r.stdout


sys.path.insert(0, str(GOC))
from man.ssh import cau as pages  # noqa: E402  FR-215: ssh_js, PAGE_SSH ở man/ssh/cau

# FR-215: module SSH nay ở man/ssh/trang/js/ (mục 1, 3, 4 đọc cây hiện tại); mục 2 vẫn đọc ssh/js/ trong lịch sử git.
thu_tu = [t.strip() for t in (GOC / "man" / "ssh" / "trang" / "js" / "THU_TU").read_text(encoding="utf-8").splitlines() if t.strip()]
co = sorted(p.name for p in (GOC / "man" / "ssh" / "trang" / "js").glob("*.js"))
bao(sorted(thu_tu) == co and len(set(thu_tu)) == len(thu_tu) and not (GOC / "ssh" / "trang.js").exists(),
    f"1. THU_TU kể đủ {len(co)} module, mỗi module một lần, ssh/trang.js không còn")
ghep = "".join((GOC / "man" / "ssh" / "trang" / "js" / t).read_text(encoding="utf-8") for t in thu_tu)
bao(pages.ssh_js() == ghep and ghep in pages.PAGE_SSH, "1b. cầu ghép JS màn SSH đúng thứ tự THU_TU vào chỗ __SSH_JS__")

goc = git("show", f"{BAN_GOC}:cfm-devops-console/ssh/trang.js")
bao(goc is not None and hashlib.sha256(goc).hexdigest() == SHA_GOC, f"2a. đọc được ssh/trang.js bản gốc {BAN_GOC} ({len(goc or b'')} byte, sha256 đã ghim)")
tach = (git("log", "--format=%h", "--diff-filter=A", "--", "ssh/js/THU_TU") or b"").decode().split()
if tach:
    c = tach[-1]
    tt = (git("show", f"{c}:cfm-devops-console/ssh/js/THU_TU") or b"").decode().split()
    lan_tach = b"".join(git("show", f"{c}:cfm-devops-console/ssh/js/{t}") or b"?" for t in tt)
    bao(lan_tach == goc, f"2b. commit tách {c} ghép {len(tt)} module ra trùng byte bản gốc ({len(lan_tach)} byte)")
else:  # chưa commit: cây đang làm chính là lần tách
    bao(ghep.encode() == goc, f"2b. chưa có commit tách; cây hiện tại ghép ra trùng byte bản gốc ({len(ghep.encode())} byte)")

es = esbuild()
if es is None:
    bao(False, "3. thiếu esbuild: chạy sh tools/cong-cu.sh")
else:
    a, b = rut_gon(es, goc or b""), rut_gon(es, ghep.encode())
    bao(a == b, f"3. esbuild --minify-whitespace trùng byte: bản gốc {len(a)} = hiện tại {len(b)} byte"
        + ("" if a == b else f"; lệch từ byte {next(i for i in range(min(len(a), len(b)) + 1) if a[i:i + 1] != b[i:i + 1])}"))

sai = [t for t in thu_tu if subprocess.run(["node", "--check", str(GOC / "man" / "ssh" / "trang" / "js" / t)], capture_output=True).returncode]
bao(not sai, f"4. node --check qua {len(thu_tu)} module" + (f"; hỏng {sai}" if sai else ""))
import re  # noqa: E402
do_chuoi = [f"{t.name}:{i + 1}" for t in sorted((GOC / "tests").glob("*.py")) if t.name != "tach_fe.py" for i, d in enumerate(t.read_text(encoding="utf-8").split("\n"))
            if re.search(r"""["'][^"'\n]*["']\s+(?:not\s+)?in\s+\w+\.PAGE_SSH\b""", d)]
bao(not do_chuoi, "5. tests/ không còn kiểm dò chữ trong C.PAGE_SSH (SM-27: 37 → 0), hành vi đo ở tests/ssh_hanh_vi.test.cjs" + (f"; còn {do_chuoi}" if do_chuoi else ""))
sys.exit(1 if hong else 0)
