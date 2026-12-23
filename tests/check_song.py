#!/usr/bin/env python3
"""AC-687: make check chạy test song song (check-song: mỗi test một đích kt/…, make con -j -O).

1. Tập lệnh test của check-song (make -n kiem-song) với CHECK_J=1 và CHECK_J=4 trùng nhau, và chứa đủ BAN_TUAN_TU
   (61 lệnh của check tuần tự trước AC-687, chép tay) cộng mọi man/….py khai ở man/*/tests/TESTS (đọc lại ở đây, không qua make).
2. Mọi đích kt/… khai trong Makefile đều nằm trong kiem-song (không có đích bị bỏ rơi).
3. check song song với một test cố ý exit 1 (Makefile phụ ở thư mục tạm): make thoát ≠ 0, log có tên đích đỏ và dòng in của test đỏ,
   dòng in của mỗi test liền một khối (-O). Test xanh cùng lô vẫn chạy.
Không chạy test thật nào; vài giây.

Thêm test vào check: thêm vào Makefile là đủ, tệp này không cần sửa. Bỏ một test khỏi check: phải bỏ cả dòng ở BAN_TUAN_TU (cố ý)."""

import os
import re
import signal
import subprocess
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
UNIT = "AC-687"
broken = []

BAN_TUAN_TU = [
    "python3 tests/ranh_gioi.py",
    "python3 tests/kiem_icon.py",
    "python3 tests/kiem_mau.py",
    "python3 tests/bat_bien.py",
    "python3 tests/capnhat_appcast.py",
    "python3 tests/phien_ban.py",
    "python3 tests/ssh_luu.py",
    "python3 tests/ssh_giu.py",
    "python3 tests/ssh_cay.py",
    "python3 tests/ssh_su_kien.py",
    "python3 tests/ui_kiem.py",
    "python3 tests/cai_dat.py",
    "python3 tests/cong_cu_moi.py",
    "python3 tests/do_may.py",
    "python3 tests/to_chuc.py",
    "python3 tests/pty_cau.py",
    "python3 tests/sm_prod.py",
    "python3 tests/bo_skill.py",
    "python3 tests/goi_du.py",
    "python3 tests/sm_dien.py",
    "python3 tests/ket_noi.py",
    "python3 tests/ma_tran.py",
    "python3 tests/bo_vai.py",
    "python3 tests/xac_nhan.py",
    "python3 tests/hoi_claude.py",
    "python3 tests/cho_toi.py",
    "python3 tests/workspace.py",
    "python3 tests/pham_vi.py --khong-bat-buoc",
    "python3 tests/pham_vi.py",
    "python3 tests/gop.py",
    "python3 tests/thay_doi.py",
    "python3 tests/cum_prod.py",
    "python3 tests/jenkins_bang.py",
    "python3 tests/argo_commit.py",
    "python3 tests/argo_why.py",
    "python3 tests/argo_log.py",
    "python3 tests/argo_xoa.py",
    "python3 tests/argo_hoi.py",
    "python3 tests/argo_sync.py",
    "python3 tests/chuyen_thu_muc.py",
    "python3 tests/quet_kha_nang.py",
    "python3 tests/doc_env_node.py",
    "python3 tests/cmp_khuon.py",
    "python3 tests/keychain.py",
    "python3 tests/jig_check.py",
    "python3 tests/touch_id.py",
    "python3 tests/skill_replay.py",
    "python3 tests/pty_mac_dinh.py",
    "python3 tests/memo_gop.py",
    "python3 tests/hang_cho.py",
    "python3 tests/tac_vu.py",
    "python3 tests/tac_vu_http.py",
    "python3 tests/ma_nho.py",
    "python3 tests/du_an_prod.py",
    "python3 tests/du_an_tim_ten.py",
    "python3 tests/khung_huy.py",
    "python3 tests/nhat_ky_prod.py",
    "python3 tests/ssh_go_lai.py",
    "node --test tests/*.test.cjs",
    "node --test man/*/tests/*.test.cjs",
    "python3 .sas-jig/shield/do.py .",
]


def check(name: str, correct: bool, more: object = "") -> None:
    print(("ok   " if correct else "HONG ") + f"{UNIT} {name}" + (f"  ({str(more)[:400]})" if more != "" and not correct else ""))
    if not correct:
        broken.append(name)


def make(*args: str, cwd: Path = G, timeout: int = 60) -> subprocess.CompletedProcess:
    env = {k: v for k, v in os.environ.items() if k not in ("MAKEFLAGS", "MFLAGS", "MAKELEVEL", "KT", "CHECK_J")}
    p = subprocess.Popen(["make", "--no-print-directory", *args], cwd=cwd, env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, start_new_session=True)
    try:
        out, err = p.communicate(timeout=timeout)
    except subprocess.TimeoutExpired:
        os.killpg(p.pid, signal.SIGKILL)  # cả make con và test nó sinh
        out, err = p.communicate()
        err += f"\nquá {timeout} s"
    return subprocess.CompletedProcess(p.args, p.returncode if p.returncode is not None else -9, out, err)


def du_kien(lenh: str) -> set[str]:
    return {re.sub(r"\s+#.*", "", x).strip() for x in lenh.splitlines() if x.strip()}


# 1. tập lệnh
man_py = set()
for p in sorted(G.glob("man/*/tests/TESTS")):
    for ln in p.read_text(encoding="utf-8").splitlines():
        ln = ln.split("#", 1)[0].strip()
        if ln.startswith("man/") and ln.split()[0].endswith(".py"):
            man_py.add("python3 " + ln.split()[0])
can = set(BAN_TUAN_TU) | man_py
r1 = make("-n", "kiem-song", "CHECK_J=1")
r4 = make("-n", "kiem-song", "CHECK_J=4")
s1, s4 = du_kien(r1.stdout), du_kien(r4.stdout)
check("make -n kiem-song chạy được", r1.returncode == 0 and r4.returncode == 0, r1.stderr + r4.stderr)
check("CHECK_J=1 và CHECK_J=4 cùng một tập lệnh", s1 == s4, s1 ^ s4)
check(f"đủ {len(BAN_TUAN_TU)} lệnh của check tuần tự cũ và {len(man_py)} test Python của màn", can <= s1, sorted(can - s1))
check("không lệnh nào chạy hai lần", len(r1.stdout.strip().splitlines()) == len(s1), len(r1.stdout.strip().splitlines()))

# 2. mọi đích kt/… vào kiem-song
mk = (G / "Makefile").read_text(encoding="utf-8")
dich = set(re.findall(r"^(kt/[^ :]+):", mk, re.M))
r = make("-p", "-n", "-q", "kiem-song")
m = re.search(r"^kiem-song: (.*)$", r.stdout, re.M)
dep = set(m.group(1).split()) if m else set()
check("mọi đích kt/… trong Makefile là điều kiện của kiem-song", bool(dich) and dich <= dep, sorted(dich - dep))
check("check gồm check-tinh và check-song", re.search(r"^check: check-tinh check-song\s*$", mk, re.M) is not None)
check("CHECK_J mặc định ≤ 8", re.search(r"^CHECK_J \?= .*-gt 8 \] && n=8", mk, re.M) is not None)
mac = make("-n", "check-song", "CHECK_J=3")
# GNU make 3.x (make của macOS) không có -O: Makefile tự chạy tuần tự (-j1). Make 4 trở lên (.203): -j$(CHECK_J) -O.
cu = make("--version").stdout.startswith("GNU Make 3.")
muon = "-j1 kiem-song" if cu else "-j3 -O kiem-song"
check("make con chạy -j$(CHECK_J) -O" + (" (make 3.x: -j1, không -O)" if cu else ""), muon in mac.stdout, mac.stdout[-300:])

# 3. test đỏ làm check-song đỏ
with tempfile.TemporaryDirectory(prefix="ac687-") as t:
    phu = Path(t) / "phu.mk"
    phu.write_text(
        "kt/zz-xanh:\n\t@python3 -c \"import time; print('XANH-687 a', flush=True); time.sleep(0.4); print('XANH-687 b')\"\n"
        "kt/zz-hong:\n\t@python3 -c \"import sys, time; print('HONG-687 a', flush=True); time.sleep(0.2); print('HONG-687 b'); sys.exit(1)\"\n",
        encoding="utf-8",
    )
    for j in ("1", "2"):
        r = make("-f", "Makefile", "-f", str(phu), "check-song", "KT=kt/zz-hong kt/zz-xanh", f"CHECK_J={j}", "-k")
        log = r.stdout + r.stderr
        check(f"CHECK_J={j}: một test exit 1 → check-song thoát ≠ 0", r.returncode != 0, r.returncode)
        check(f"CHECK_J={j}: log nêu đích đỏ kt/zz-hong", re.search(r"\*\*\* \[[^]]*kt/zz-hong\] Error 1", log) is not None, log[-400:])
        check(f"CHECK_J={j}: test xanh cùng lô vẫn chạy (-k)", "XANH-687 b" in log, log[-400:])
        dong = r.stdout.splitlines()
        lien = all(
            any(dong[i] == f"{k} a" and dong[i + 1] == f"{k} b" for i in range(len(dong) - 1)) for k in ("XANH-687", "HONG-687")
        )
        check(f"CHECK_J={j}: dòng in của mỗi test liền một khối", lien, dong)
    r = make("-f", "Makefile", "-f", str(phu), "check-song", "KT=kt/zz-xanh", "CHECK_J=2")
    check("chỉ test xanh → check-song thoát 0", r.returncode == 0, r.stdout + r.stderr)

if broken:
    print(f"{UNIT}: {len(broken)} HONG")
    sys.exit(1)
print(f"{UNIT}: ok")
