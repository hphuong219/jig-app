#!/usr/bin/env python3
"""AC-737: `mac.py e2e|giao` chạy trên chính Mac (Darwin) mà không đặt SAS_JIG_SSH/SAS_JIG_MAC thì chạy tại chỗ, không rsync
và không ssh; biên bản ghi như cũ.

Chạy thì đảm bảo: trên Mac của Authority (không còn máy .203 và ssh_config tailscale) receipt e2e của mọi đơn vị chạy được và
ghi biên bản thật; không chạy thì mac.py có thể quay lại gọi ssh tới Mac không tồn tại và mọi receipt e2e đỏ trước khi chạy kịch bản.

Repo thử trong thư mục tạm: build-app.sh một dòng cp, tests/e2e_x.sh. PATH đặt ssh và rsync giả lên đầu; mỗi lần gọi ghi một
dòng vào tệp đếm. mac.py chạy như CLI với SAS_JIG_GOC.

1. Không đặt biến: e2e xanh → 0 lời gọi ssh/rsync; biên bản exit 0, may tai-cho, duoi có dòng của kịch bản, sha_tep khớp,
   kịch bản chạy với cwd là gốc repo; mã thoát mac.py 0.
2. Kịch bản exit 3: biên bản exit 3, mac.py thoát 1, vẫn 0 lời gọi ssh/rsync.
3. giao không đặt biến: 0 lời gọi ssh, có biên bản giao (may tai-cho).
4. Đặt SAS_JIG_SSH: đi đường từ xa như trước (ssh giả bị gọi, rsync giả bị gọi).
Tầng: check. Dưới 1 giây. Chỉ có nghĩa trên Darwin; máy khác in «bỏ qua».
"""

import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
UNIT = "AC-737"
MAC = G / ".sas-jig" / "shield" / "mac.py"
broken = []


def check(name: str, correct: bool, more: object = "") -> None:
    print(("ok   " if correct else "HONG ") + f"{UNIT} {name}" + (f"  ({str(more)[:600]})" if more != "" and not correct else ""))
    if not correct:
        broken.append(name)


def dung(goc: Path) -> tuple[Path, Path]:
    (goc / "tests").mkdir(parents=True)
    (goc / "cau").mkdir()
    (goc / "cau" / "a.py").write_text("x = 1\n")
    (goc / "build-app.sh").write_text('#!/bin/bash\ncp cau/a.py "$C/Resources/cau/"\n')
    (goc / "tests" / "e2e_x.sh").write_text('echo "cwd=$(pwd -P)"\necho "ok   AC-901 chạy được"\nexit 0\n')
    (goc / "tests" / "e2e_y.sh").write_text('echo "HONG AC-901 cố ý"\nexit 3\n')
    bin_ = goc.parent / "bin"
    bin_.mkdir()
    dem = goc.parent / "dem.txt"
    for ten, ma in (("ssh", 0), ("rsync", 0)):
        f = bin_ / ten
        f.write_text(f'#!/bin/sh\necho "{ten} $*" >> "{dem}"\necho "ok   AC-901 qua {ten}"\nexit {ma}\n')
        f.chmod(0o755)
    return bin_, dem


def chay(goc: Path, bin_: Path, *args: str, **them: str) -> subprocess.CompletedProcess:
    env = {k: v for k, v in os.environ.items() if k not in ("SAS_JIG_SSH", "SAS_JIG_MAC", "SAS_JIG_THU_MUC")}
    env.update(PATH=f"{bin_}:{env.get('PATH', '/usr/bin:/bin')}", SAS_JIG_GOC=str(goc), **them)
    return subprocess.run([sys.executable, str(MAC), *args], env=env, capture_output=True, text=True, timeout=60)


def bb_moi(goc: Path, loai: str) -> list[dict]:
    d = goc / ".shield" / "sas-jig" / "bien-ban"
    return [json.loads(f.read_text()) for f in sorted(d.glob("*.json"))] if d.is_dir() else []


def goi(dem: Path) -> list[str]:
    return dem.read_text().splitlines() if dem.is_file() else []


def main() -> int:
    if sys.platform != "darwin":
        print(f"ok   {UNIT} bỏ qua: chỉ có nghĩa trên Darwin")
        return 0
    with tempfile.TemporaryDirectory() as tam:
        goc = Path(tam).resolve() / "jig"
        bin_, dem = dung(goc)

        r = chay(goc, bin_, "e2e", "tests/e2e_x.sh")
        bbs = [b for b in bb_moi(goc, "e2e") if b.get("tep") == "tests/e2e_x.sh"]
        b = bbs[-1] if bbs else {}
        check("1 không lời gọi ssh/rsync", goi(dem) == [], goi(dem))
        check("1 mac.py thoát 0", r.returncode == 0, r.stdout + r.stderr)
        check("1 biên bản exit 0, may tai-cho", b.get("exit") == 0 and b.get("may") == "tai-cho", b)
        check("1 duoi có dòng của kịch bản", any("ok   AC-901 chạy được" in d for d in b.get("duoi", [])), b.get("duoi"))
        check("1 kịch bản chạy ở gốc repo", f"cwd={goc}" in b.get("duoi", []), b.get("duoi"))
        check("1 sha_tep, ma_nguon, tep_sha khớp", bool(b) and b.get("sha_tep") == __import__("hashlib").sha256(
            (goc / "tests/e2e_x.sh").read_bytes()).hexdigest() and "cau/a.py" in b.get("tep_sha", {}) and len(b.get("ma_nguon", "")) == 16, b)

        r = chay(goc, bin_, "e2e", "tests/e2e_y.sh")
        bbs = [b for b in bb_moi(goc, "e2e") if b.get("tep") == "tests/e2e_y.sh"]
        b = bbs[-1] if bbs else {}
        check("2 kịch bản exit 3 → biên bản exit 3, mac.py 1", b.get("exit") == 3 and r.returncode == 1 and b.get("hong"), (r.returncode, b))
        check("2 không lời gọi ssh/rsync", goi(dem) == [], goi(dem))

        r = chay(goc, bin_, "giao")
        bbs = [b for b in bb_moi(goc, "giao") if b.get("loai") == "giao"]
        check("3 giao không gọi ssh", goi(dem) == [], goi(dem))
        check("3 giao có biên bản tại chỗ", bool(bbs) and bbs[-1].get("may") == "tai-cho" and bbs[-1].get("so_tep") == 1,
              (r.returncode, r.stderr[-300:], bbs[-1:] if bbs else None))

        r = chay(goc, bin_, "e2e", "tests/e2e_x.sh", SAS_JIG_SSH="ssh -o BatchMode=yes")
        g = goi(dem)
        check("4 SAS_JIG_SSH đặt → rsync rồi ssh như cũ",
              any(x.startswith("rsync ") for x in g) and any(x.startswith("ssh ") and "e2e_x.sh" in x for x in g), g)
    print(("HONG" if broken else "ok  ") + f" {UNIT} {len(broken)} ca hỏng")
    return 1 if broken else 0


if __name__ == "__main__":
    sys.exit(main())
