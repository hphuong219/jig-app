#!/usr/bin/env python3
"""do.py — chạy catalog Shield-Jig trên cây Jig. `make check` của Jig gọi lệnh này.

    python3 .sas-jig/shield/do.py .                 mọi mục · exit 1 khi mục mode=block có phát hiện
    python3 .sas-jig/shield/do.py . --chi J-RSYNC-1 một mục · receipt_cmd của đơn vị P-J-RSYNC-1 · exit 1 khi mục đó có phát hiện
    python3 .sas-jig/shield/do.py . --json          mỗi dòng một khẳng định theo schema Shield (lens machine)
    python3 .sas-jig/shield/do.py --don-vi          đoạn TOML khai các đơn vị P-* (chỉ mục block) để cai.py dán vào units.toml
    python3 .sas-jig/shield/do.py . --phan-loai     phát hiện của mục warn kèm mã và phán quyết (phan_loai.py)
    python3 .sas-jig/shield/do.py . --ghi <mã> dung|oan|chap-nhan --ly-do "…"   ghi phán quyết vào .shield/sas-jig/phan-loai.jsonl
    python3 .sas-jig/shield/do.py . --thong-ke      mỗi mục warn: đã phân loại bao nhiêu, độ chính xác, gợi ý cho Authority

Phát hiện → DOC/BAC có loc và quote. Sạch → DO/GIU với reproduce là chính lệnh này.
"""
from __future__ import annotations

import argparse
import json
import sys
import tomllib
from datetime import datetime, timezone
from pathlib import Path

DAY = Path(__file__).resolve().parent
sys.path.insert(0, str(DAY))
import bo_do  # noqa: E402
import phan_loai  # noqa: E402


def muc() -> list[dict]:
    return tomllib.loads((DAY / "catalog.toml").read_text(encoding="utf-8"))["muc"]


def khang_dinh(m: dict, ds: list, luc: str) -> list[dict]:
    unit, repro = "P-" + m["id"], f"python3 .sas-jig/shield/do.py . --chi {m['id']}"
    chung = {"unit": unit, "lens": "machine", "by": "agent:machine@sas-jig", "ts": luc, "reproduce": repro}
    if not ds:
        return [{**chung, "claim": m["title"] + ": sạch", "kind": "DO", "verdict": "GIU"}]
    return [{**chung, "claim": f"{f.msg}: {f.path}:{f.line}", "kind": "DOC", "verdict": "BAC", "loc": f"{f.path}:{f.line}",
             "quote": f.snippet.strip(), "mode": m["mode"]} for f in ds]


def don_vi_toml() -> str:
    """Chỉ mục mode=block thành đơn vị P-*: biên lai `--chi` bác khi còn phát hiện, mục warn mà vào sổ thì thành chặn
    gate I. Nâng warn lên block (và vào sổ) là quyết định của Authority."""
    ra = []
    for m in (x for x in muc() if x["mode"] == "block"):
        tieu_de = m["title"].replace('"', "'")
        ra += ["[[unit]]", f'id = "P-{m["id"]}"', 'type = "P"', "round_born = 1", f'title = "{tieu_de}"',
               f'receipt_cmd = "python3 .sas-jig/shield/do.py . --chi {m["id"]}"', f'falsifier = "{m["born_from"].replace(chr(34), chr(39))}"',
               'needs = ["machine"]', ""]
    return "\n".join(ra)


def phan_loai_chay(goc: Path, ds_muc: list[dict], a) -> int:
    """--phan-loai / --ghi / --thong-ke: chỉ chạy mục warn; chỉ --ghi viết, và chỉ vào sổ phan-loai.jsonl."""
    hien = {m["id"]: phan_loai.gan_ma(goc, m["id"], bo_do.DO[m["id"]](goc)) for m in ds_muc if m["mode"] == "warn"}
    if not hien:
        print("không có mục warn nào để phân loại", file=sys.stderr)
        return 3
    try:
        if a.ghi:
            ma, lenh = phan_loai.ghi(goc, [x for ds in hien.values() for x in ds], a.ghi[0], a.ghi[1], a.ly_do)
            print(lenh, file=sys.stderr if ma else sys.stdout)
            return ma
        so = phan_loai.doc_so(goc)
    except phan_loai.SoHong as e:
        print(f"✗ sổ phân loại bị sửa ngoài lệnh --ghi: {e}. Khôi phục bản cũ (git) rồi ghi lại.", file=sys.stderr)
        return 2
    print(phan_loai.in_thong_ke(phan_loai.thong_ke(hien, so)) if a.thong_ke else phan_loai.liet_ke(hien, so))
    return 0


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description="Shield-Jig: bộ dò theo stack của Jig")
    ap.add_argument("goc", nargs="?", default=".")
    ap.add_argument("--chi", help="chỉ chạy một mục, vd J-RSYNC-1")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--don-vi", action="store_true")
    ap.add_argument("--phan-loai", action="store_true", help="phát hiện của mục warn kèm mã và phán quyết")
    ap.add_argument("--ghi", nargs=2, metavar=("MA", "PHAN_QUYET"), help="ghi phán quyết dung|oan|chap-nhan cho một mã")
    ap.add_argument("--ly-do", default="", help="lý do của phán quyết (bắt buộc với --ghi)")
    ap.add_argument("--thong-ke", action="store_true", help="độ chính xác từng mục warn")
    a = ap.parse_args(argv)
    if a.don_vi:
        print(don_vi_toml())
        return 0
    goc = Path(a.goc).resolve()
    ds_muc = [m for m in muc() if not a.chi or m["id"] == a.chi]
    if not ds_muc:
        print(f"không có mục {a.chi}", file=sys.stderr)
        return 3
    if a.phan_loai or a.ghi or a.thong_ke:
        return phan_loai_chay(goc, ds_muc, a)
    luc = datetime.now(timezone.utc).isoformat(timespec="seconds")
    do_chan = 0
    for m in ds_muc:
        ds = bo_do.DO[m["id"]](goc)
        chan = bool(ds) and (m["mode"] == "block" or bool(a.chi))  # biên lai của một mục: còn phát hiện là bác, kể cả mục nhắc
        do_chan += chan
        if a.json:
            for k in khang_dinh(m, ds, luc):
                print(json.dumps(k, ensure_ascii=False))
            continue
        nhan = "sạch" if not ds else f"{len(ds)} phát hiện" + (" — CHẶN" if m["mode"] == "block" else " (nhắc)")
        print(f"{'ĐỎ ' if chan else 'ok '} P-{m['id']}: {nhan}")
        for f in ds[:20]:
            print(f"      {f.path}:{f.line}: {f.msg}")
        if len(ds) > 20:
            print(f"      … thêm {len(ds) - 20}")
    return 1 if do_chan else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
