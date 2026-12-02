#!/usr/bin/env python3
"""probes.py — chạy probe của đơn vị AD/C do `shield dig` sinh, xuất khẳng định cho lăng kính đo máy.

    python3 .shield/scripts/probes.py --root . --lop 1 --json > /tmp/state.jsonl
    python3 .shield/scripts/probes.py --root . --lop 2 --json > /tmp/dua.jsonl

`shield dig` đào 693 đơn vị và sinh 406 probe chạy được, nhưng không có gì CHẠY chúng, nên đơn vị
đứng mãi ở CHUA_CO. Vòng 6 giải bằng cách để agent gọi từng probe: 25 đơn vị thì được, 334 thì
không — và bảo một agent lặp 334 lệnh shell là trả tiền model cho việc của `for`.

## Vì sao hai lớp là hai biên lai ĐỘC LẬP

`independent()` đòi `sources` rời nhau, `by` khác nhau. Ở đây cả hai điều kiện đều có THẬT, không
phải đặt tên cho khác:

  - **lớp 1** đọc catalog Postgres (`pg_index`, `pg_constraint`, `pg_trigger`) trên DB đang chạy:
    nguồn `db-song`. Nó trả lời «ràng buộc có ĐƯỢC KHAI không».
  - **lớp 2** mở hai kết nối, ghi đồng thời vào bảng bóng trên một DB dùng một lần: nguồn `dua`.
    Nó trả lời «ràng buộc có CHẶN THẬT không».

Hai câu hỏi khác nhau, hai cơ chế khác nhau, hai kiểu hỏng khác nhau: một index khai UNIQUE nhưng
`NULLS NOT DISTINCT` sai thì lớp 1 GIỮ còn lớp 2 BÁC. Đó đúng là thứ cặp độc lập sinh ra để bắt.
`by` ghi rõ lớp nào chạy (`agent:probe-l1@...`), để ai đọc sổ cũng truy được về đúng script.

## Mã thoát

0 = GIỮ · 1 = BÁC · khác = CHƯA RÕ (kèm `chuaro_reason` trỏ log). Probe của `dig` cố ý dùng 3 cho
«chưa cấu hình» và cho index biểu thức máy chưa so được — đọc 3 thành BÁC là biến lỗi cấu hình
thành lời buộc tội, đúng lỗi đã vấp ở vòng 6.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import tomllib
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

LOP = {1: ("state", ["db-song"], "agent:probe-l1"),
       2: ("dua", ["dua"], "agent:probe-l2")}


def nap_env(root: Path) -> list[str]:
    """Nạp `.shield/env` như `shield` vẫn làm trước mọi lệnh.

    Không nạp thì mọi probe thoát 3 «CHƯA CẤU HÌNH: thiếu SHIELD_DSN» và cả 334 đơn vị thành
    CHƯA RÕ — đúng dạng lỗi cấu hình đội lốt kết quả đo mà vòng 6 đã vấp một lần.
    """
    for base in (root / ".shield", Path(__file__).resolve().parents[1]):
        if (base / "core" / "util.py").is_file():
            if str(base.parent) not in sys.path:
                sys.path.insert(0, str(base.parent))
            try:
                mod = __import__(f"{base.name.lstrip('.')}.core.util", fromlist=["util"]) if base.name != ".shield" \
                    else __import__("core.util", fromlist=["util"])
            except ImportError:
                sys.path.insert(0, str(base))
                from core import util as mod  # type: ignore[no-redef]
            return mod.load_env(root)
    return []


def snapshot(root: Path) -> str:
    try:
        return subprocess.run(["git", "-C", str(root), "rev-parse", "--short", "HEAD"],
                              capture_output=True, text=True, check=True).stdout.strip() or "worktree:unknown"
    except Exception:
        return "worktree:unknown"


def don_vi(root: Path, lop: int, chi: str) -> list[tuple[dict, str]]:
    """(đơn vị, lệnh) cho lớp đã chọn.

    Lớp 1 dùng thẳng `receipt_cmd`. Lớp 2 chỉ có với đơn vị AD mà `dig` sinh được probe `.l2.sh`
    (UNIQUE trên cột thường, có schema) — index biểu thức thì không đua được, bỏ qua chứ không
    bịa ra một lệnh.
    vd: → [({"id": "AD-x...", ...}, "bash .shield/dig/probes/x.l2.sh")]
    """
    f = root / ".shield" / "units.toml"
    if not f.is_file():
        return []
    ra: list[tuple[dict, str]] = []
    for u in tomllib.loads(f.read_text(encoding="utf-8")).get("unit", []):
        if u.get("type") not in ("AD", "C") or chi and not u["id"].startswith(chi):
            continue
        cmd = str(u.get("receipt_cmd", ""))
        if not cmd or cmd == "TODO":
            continue
        if lop == 1:
            ra.append((u, cmd))
            continue
        if u.get("type") != "AD" or not cmd.endswith(".sh"):
            continue
        l2 = root / (cmd.split()[-1][:-3] + ".l2.sh")
        if l2.is_file():
            ra.append((u, f"bash {l2.relative_to(root).as_posix()}"))
    return ra


def chay(root: Path, lenh: str, timeout: int) -> tuple[int, str]:
    """Chạy một probe. Trả (mã thoát, dòng cuối có nghĩa).

    `stdin=DEVNULL`: `psql` ở máy này là vỏ bọc `docker run -i`, nó hút sạch stdin và làm vòng
    lặp nuốt các dòng còn lại.
    """
    try:
        p = subprocess.run(lenh, shell=True, cwd=str(root), stdin=subprocess.DEVNULL,
                           capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        return 124, f"quá {timeout}s"
    dong = [l for l in (p.stdout + p.stderr).splitlines() if l.strip()]
    return p.returncode, (dong[-1][:200] if dong else f"exit {p.returncode}")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--root", default=".")
    ap.add_argument("--lop", type=int, choices=(1, 2), default=1, help="1 = đọc catalog (state) · 2 = đua ghi (dua)")
    ap.add_argument("--round", type=int, default=0)
    ap.add_argument("--only", default="", help="chỉ đơn vị có id bắt đầu bằng chuỗi này")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--jobs", type=int, default=8, help="số probe chạy song song (lớp 2 nên để 1)")
    ap.add_argument("--timeout", type=int, default=120)
    a = ap.parse_args()
    root = Path(a.root).resolve()
    if not root.is_dir():
        print(f"root không tồn tại: {root}", file=sys.stderr)
        return 3

    nap_env(root)
    viec = don_vi(root, a.lop, a.only)
    if not viec:
        print(f"không có đơn vị nào chạy được ở lớp {a.lop}", file=sys.stderr)
        return 3
    lens, sources, by_goc = LOP[a.lop]
    snap = snapshot(root)
    log_dir = root / ".shield" / "pack" / str(a.round) / "probe-log"
    log_dir.mkdir(parents=True, exist_ok=True)

    # Dedupe theo lệnh: nhiều đơn vị dùng chung một probe thì chạy một lần rồi chia kết quả.
    theo_lenh: dict[str, list[dict]] = {}
    for u, cmd in viec:
        theo_lenh.setdefault(cmd, []).append(u)

    jobs = 1 if a.lop == 2 else max(1, a.jobs)
    with ThreadPoolExecutor(max_workers=jobs) as ex:
        ket = list(ex.map(lambda c: (c, *chay(root, c, a.timeout)), theo_lenh))

    dem = {"GIU": 0, "BAC": 0, "CHUA_RO": 0}
    for cmd, ma, cuoi in ket:
        verdict = "GIU" if ma == 0 else ("BAC" if ma == 1 else "CHUA_RO")
        for u in theo_lenh[cmd]:
            dem[verdict] += 1
            # Không nộp `verdict`: nhãn do `receipt mint` suy từ mã thoát khi nó CHẠY LẠI lệnh.
            # `verdict` ở đây chỉ để đếm cho dòng tóm tắt bên dưới.
            c = {"unit": u["id"], "kind": "DO", "lens": lens,
                 "claim": f"lớp {a.lop} · {u.get('title', u['id'])[:120]}",
                 "reproduce": cmd, "evidence": f"exit {ma} · {cuoi}",
                 "by": f"{by_goc}@r{a.round}", "snapshot": snap,
                 "falsifier_tried": u.get("falsifier", "probe tự mang phép bác"),
                 "ts": datetime.now(timezone.utc).isoformat(timespec="seconds")}
            if verdict == "CHUA_RO":
                p = log_dir / (u["id"].replace("/", "_") + ".log")
                p.write_text(f"$ {cmd}\nexit {ma}\n{cuoi}\n", encoding="utf-8")
                c["chuaro_reason"] = str(p.relative_to(root))
            if a.json:
                print(json.dumps(c, ensure_ascii=False))
    if not a.json:
        print(f"lớp {a.lop} ({lens}): {len(theo_lenh)} lệnh cho {sum(len(v) for v in theo_lenh.values())} đơn vị "
              f"→ GIỮ {dem['GIU']} · BÁC {dem['BAC']} · CHƯA RÕ {dem['CHUA_RO']}")
    return 1 if dem["BAC"] else 0


if __name__ == "__main__":
    sys.exit(main())
