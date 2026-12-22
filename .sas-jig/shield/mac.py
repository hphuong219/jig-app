#!/usr/bin/env python3
"""mac.py — phép đo của Shield-Jig cần Mac thật. Chạy từ .203, nối Mac qua tailscale như deploy.sh. Ghi biên bản vào
<jig>/.shield/sas-jig/bien-ban/ (trong .shield/ nên không đổi hash cây làm việc mà CHECK.json đã chấm).

    python3 .sas-jig/shield/mac.py e2e tests/e2e_tu_noi.sh   đẩy mã sang Mac, chạy e2e ở đó, ghi exit và đuôi log
    python3 .sas-jig/shield/mac.py giao                        app trong /Applications khớp nguồn ở .203 từng tệp,
                                                               và cầu đang chạy được mở SAU lần cài (không thì vẫn là bản cũ)
    python3 .sas-jig/shield/mac.py xem                         biên bản mới nhất của từng loại, còn khớp mã hiện tại không

Biên bản chỉ "còn hiệu lực" khi ma_nguon (hash các tệp vào app, theo build-app.sh) bằng mã hiện tại.
Mức đơn vị (sj_dau.py e2e, ky) xét hẹp hơn: chỉ tệp trong scope của đơn vị và phần lõi (LOI), theo bản đồ tep_sha.
Đổi SAS_JIG_SSH, SAS_JIG_MAC, SAS_JIG_THU_MUC nếu Mac khác.
AC-737: chạy trên chính Mac (Darwin) mà không đặt SAS_JIG_SSH hay SAS_JIG_MAC thì e2e và giao chạy tại chỗ (không rsync,
không ssh); biên bản ghi như cũ, thêm "may": "tai-cho". Đặt một trong hai biến thì đi đường từ xa như trước.
"""
from __future__ import annotations

import glob
import hashlib
import json
import os
import re
import shlex
import subprocess
import sys
import time
from pathlib import Path

SSH = shlex.split(os.environ.get("SAS_JIG_SSH", f"ssh -F {Path.home()}/projects/phuonglh/.tailscale/ssh_config -o BatchMode=yes -o ConnectTimeout=15"))
MAC = os.environ.get("SAS_JIG_MAC", "mac")
THU_MUC = os.environ.get("SAS_JIG_THU_MUC", "cfm-devops-console")
APP = "/Applications/Jig.app/Contents"
BO_RSYNC = [".git", "node_modules", "__pycache__", "build"]  # cùng danh sách với deploy.sh
CP = re.compile(r'^\s*cp\s+(.+?)\s+"\$C/Resources/([^"]*)"\s*$')
# Lõi: đổi là đụng mọi đơn vị, nên luôn nằm trong phạm vi khi xét theo đơn vị (cùng danh sách «chạy đủ bộ» ở CLAUDE.md §7).
LOI = ["build-app.sh", "app/main.swift", "devops_cau.py", "cau/server.py", "cau/config.py"]
CHUNG = "(mã nguồn chung)"  # ma_doi trả về khi chỉ so được ma_nguon chung, không biết tệp nào


def tep_giao(goc: Path) -> dict[str, str]:
    """Tệp vào app theo đúng các dòng `cp … "$C/Resources/…"` của build-app.sh: {đường trong Contents: đường trong repo}.
    Bỏ nguồn có biến ($SK, skill ngoài repo) và build/ (sinh ra lúc dựng)."""
    ra = {}
    doan = [x for dong in (goc / "build-app.sh").read_text(encoding="utf-8").splitlines() for x in dong.split(";")]
    for d in doan:  # `mkdir -p …; cp ui/… "$C/Resources/cau/ui/"` nằm trên một dòng
        m = CP.match(d)
        if not m:
            continue
        for t in shlex.split(m.group(1)):
            if "$" in t or t.startswith(("build/", "-")):
                continue
            for f in sorted(glob.glob(str(goc / t))):
                rel = str(Path(f).relative_to(goc))
                ra[f"Resources/{m.group(2)}{Path(f).name}"] = rel
    return ra


def sha(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def ma_nguon(goc: Path) -> str:
    """Hash của mọi thứ làm nên app: tệp vào app, main.swift (biên dịch nên không so được từng byte), build-app.sh."""
    h = hashlib.sha256()
    for rel in sorted(set(tep_giao(goc).values()) | {"app/main.swift", "build-app.sh"}):
        f = goc / rel
        if f.is_file():
            h.update(rel.encode() + b"\0" + bytes.fromhex(sha(f)))
    return h.hexdigest()[:16]


def tep_theo_doi(goc: Path) -> list[str]:
    """Tệp được ghi hash riêng trong biên bản: mọi tệp của ma_nguon, cộng tests/ (scope đơn vị gồm cả tệp test)."""
    ds = set(tep_giao(goc).values()) | {"app/main.swift", "build-app.sh"}
    ds |= {str(p.relative_to(goc)) for p in (goc / "tests").rglob("*") if p.is_file()
           and not {"__pycache__", "node_modules"} & set(p.parts)} if (goc / "tests").is_dir() else set()
    return sorted(r for r in ds if (goc / r).is_file())


def ban_do(goc: Path) -> dict[str, str]:
    """{đường trong repo: 16 ký tự đầu sha256}, ghi vào biên bản và dòng ký dưới khoá tep_sha."""
    return {r: sha(goc / r)[:16] for r in tep_theo_doi(goc)}


def chup_ma(goc: Path, f: Path | None = None) -> dict:
    """Mã lúc đo, ghi vào biên bản và dòng ký: ma_nguon chung (mức toàn app), tep_sha từng tệp (mức đơn vị), sha_tep của kịch bản."""
    return {**({"sha_tep": sha(f)} if f else {}), "ma_nguon": ma_nguon(goc), "tep_sha": ban_do(goc)}


def khop(rel: str, g: str) -> bool:
    """Glob của scope theo nghĩa Path.glob như Shield: `**/` khớp 0 hay nhiều thư mục, `*` không qua `/`."""
    m, i = "", 0
    while i < len(g):
        if g.startswith("**/", i):
            m, i = m + "(?:.*/)?", i + 3
        elif g.startswith("**", i):
            m, i = m + ".*", i + 2
        else:
            m, i = m + {"*": "[^/]*", "?": "[^/]"}.get(g[i], re.escape(g[i])), i + 1
    return re.fullmatch(m, rel) is not None


def ma_doi(goc: Path, bb: dict, pham_vi: list[str]) -> list[str]:
    """Tệp trong phạm vi (cộng LOI) đã đổi kể từ bản ghi bb (biên bản hay dòng ký); [] là chưa đổi. Thêm, xoá, rời app đều là đổi.
    Bản ghi cũ không có tep_sha, hay phạm vi không chạm tệp nào của app (chỉ tests/, docs/…): so ma_nguon chung, lệch thì [CHUNG]."""
    cu = bb.get("tep_sha")
    if isinstance(cu, dict):
        moi = set(tep_theo_doi(goc))
        xet = [r for r in sorted(moi | set(cu)) if any(khop(r, g) for g in pham_vi)]
        if any(not r.startswith("tests/") for r in xet):
            xet += [r for r in LOI if r not in xet and (r in moi or r in cu)]
            return [r for r in xet if cu.get(r) != (sha(goc / r)[:16] if r in moi else None)]
    return [] if bb.get("ma_nguon") == ma_nguon(goc) else [CHUNG]


def bao_doi(doi: list[str], n: int = 3) -> str:
    if doi == [CHUNG]:
        return "mã đã đổi"
    return "mã trong scope đã đổi: " + ", ".join(doi[:n]) + (f", … (+{len(doi) - n})" if len(doi) > n else "")


def ly_do_e2e(goc: Path, bb: dict | None, pham_vi: list[str]) -> str:
    """'' khi biên bản e2e còn hiệu lực cho phạm vi của đơn vị; không thì lý do ngắn. Kịch bản đổi là hết hiệu lực."""
    if not bb:
        return "chưa chạy"
    if bb.get("exit") != 0:
        return f"exit {bb.get('exit')}"
    f = goc / bb.get("tep", "")
    if bb.get("tep") and (not f.is_file() or bb.get("sha_tep") != sha(f)):
        return f"kịch bản {bb['tep']} đã đổi sau lần chạy"
    doi = ma_doi(goc, bb, pham_vi)
    return f"{bao_doi(doi)} sau lần chạy" if doi else ""


def thu_muc_bb(goc: Path) -> Path:
    d = goc / ".shield" / "sas-jig" / "bien-ban"
    d.mkdir(parents=True, exist_ok=True)
    return d


def ghi(goc: Path, bb: dict) -> Path:
    f = thu_muc_bb(goc) / f"{time.strftime('%Y%m%d-%H%M%S')}-{bb['loai']}{'-' + Path(bb['tep']).stem if bb.get('tep') else ''}.json"
    f.write_text(json.dumps(bb, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return f


def doc_bb(goc: Path) -> list[dict]:
    d = goc / ".shield" / "sas-jig" / "bien-ban"
    ra = []
    for f in sorted(d.glob("*.json")) if d.is_dir() else ():
        try:
            ra.append({**json.loads(f.read_text(encoding="utf-8")), "_tep": f.name})
        except ValueError:
            continue
    return ra


def moi_nhat(goc: Path, loai: str, tep: str = "") -> dict | None:
    ds = [b for b in doc_bb(goc) if b.get("loai") == loai and (not tep or b.get("tep") == tep)]
    return ds[-1] if ds else None


def con_hieu_luc(goc: Path, bb: dict | None) -> bool:
    """Mức toàn app (giao, phát hành): ma_nguon chung phải bằng mã hiện tại. Không nới theo scope."""
    if not bb or bb.get("exit") != 0 or bb.get("ma_nguon") != ma_nguon(goc):
        return False
    return not bb.get("tep") or bb.get("sha_tep") == sha(goc / bb["tep"])


def tai_cho() -> bool:
    """AC-737: đang ở trên Mac và không ai chỉ định Mac từ xa."""
    return sys.platform == "darwin" and not os.environ.get("SAS_JIG_SSH") and not os.environ.get("SAS_JIG_MAC")


def day_ma(goc: Path) -> None:
    lenh = ["rsync", "-az", "--force", *sum((["--exclude", x] for x in BO_RSYNC), []), "-e", shlex.join(SSH), f"{goc}/", f"{MAC}:{THU_MUC}/"]
    subprocess.run(lenh, check=True, timeout=300)


def cmd_e2e(goc: Path, tep: str) -> int:
    f = goc / tep
    if not f.is_file() or not tep.startswith("tests/e2e_"):
        print(f"✗ {tep}: không phải e2e trong tests/", file=sys.stderr)
        return 2
    if f.suffix != ".sh":
        print(f"✗ {tep}: bản 0.1 chỉ chạy e2e .sh. Kịch bản .cjs cần cầu thử 8311 và sshd 8322 dựng sẵn trên Mac (README của Jig).", file=sys.stderr)
        return 2
    ma_luc_do = chup_ma(goc, f)  # chụp trước khi đẩy: sửa lúc e2e đang chạy không tính là đã đo
    o_day = tai_cho()
    if not o_day:
        day_ma(goc)
    t0 = time.time()
    try:
        lenh = ["/bin/bash", tep] if o_day else [*SSH, MAC, f"cd {shlex.quote(THU_MUC)} && /bin/bash {shlex.quote(tep)}"]
        r = subprocess.run(lenh, cwd=goc, capture_output=True, text=True, timeout=1200)
        ma, ra = r.returncode, (r.stdout + r.stderr)
    except subprocess.TimeoutExpired as e:
        ma, ra = 124, ((e.stdout or b"").decode(errors="replace") if isinstance(e.stdout, bytes) else (e.stdout or "")) + "\nHẾT GIỜ 1200s"
    hong = [d for d in ra.splitlines() if d.startswith(("HONG", "VO"))]
    bb = {"loai": "e2e", "tep": tep, **ma_luc_do, "exit": ma, "hong": hong, "may": "tai-cho" if o_day else MAC,
          "giay": round(time.time() - t0, 1), "luc": time.strftime("%Y-%m-%dT%H:%M:%S%z"), "duoi": ra.splitlines()[-60:]}
    p = ghi(goc, bb)
    print("\n".join(bb["duoi"][-25:]))
    print(f"{'✓' if ma == 0 else '✗'} e2e {tep} exit {ma} trong {bb['giay']}s · biên bản {p.relative_to(goc)}")
    return 0 if ma == 0 else 1


KB_GIAO = r'''
import hashlib, json, os, re, subprocess, sys, time
app, ds = sys.argv[1], json.loads(sys.argv[2])
ra = {}
for p in ds:
    f = os.path.join(app, p)
    ra[p] = hashlib.sha256(open(f, "rb").read()).hexdigest() if os.path.isfile(f) else None
cau = os.path.join(app, "Resources/cau/devops_cau.py")
ps = subprocess.run(["ps", "-axo", "pid=,command="], capture_output=True, text=True).stdout
pid = [l.split()[0] for l in ps.splitlines() if cau in l]
luc = None
if pid:
    s = subprocess.run(["ps", "-o", "lstart=", "-p", pid[0]], capture_output=True, text=True, env={**os.environ, "LC_ALL": "C"}).stdout.strip()
    try:
        luc = time.mktime(time.strptime(s, "%a %b %d %H:%M:%S %Y"))
    except ValueError:
        luc = None
print(json.dumps({"sha": ra, "cau_pid": pid[0] if pid else None, "cau_luc": luc, "cai_luc": os.path.getmtime(cau) if os.path.isfile(cau) else None}))
'''


def cmd_giao(goc: Path) -> int:
    ds = tep_giao(goc)
    if not ds:
        print("✗ không đọc được danh sách tệp từ build-app.sh", file=sys.stderr)
        return 2
    kb = f"P=/opt/homebrew/bin/python3; [ -x $P ] || P=/usr/bin/python3; exec $P -c {shlex.quote(KB_GIAO)} {shlex.quote(APP)} {shlex.quote(json.dumps(sorted(ds)))}"
    o_day = tai_cho()
    r = subprocess.run(["/bin/sh", "-c", kb] if o_day else [*SSH, MAC, kb], capture_output=True, text=True, timeout=120)
    if r.returncode:
        print(f"✗ không hỏi được Mac: {r.stderr.strip()[:300]}", file=sys.stderr)
        return 2
    mac = json.loads(r.stdout.strip().splitlines()[-1])
    lech = sorted(p for p, rel in ds.items() if mac["sha"].get(p) and mac["sha"][p] != sha(goc / rel))
    thieu = sorted(p for p in ds if not mac["sha"].get(p))
    cu = mac["cau_luc"] is not None and mac["cai_luc"] is not None and mac["cau_luc"] < mac["cai_luc"] - 2
    ly_do = [f"{len(lech)} tệp trong app khác nguồn"] * bool(lech) + [f"{len(thieu)} tệp không có trong app"] * bool(thieu)
    ly_do += ["cầu đang chạy được mở trước lần cài: app chưa mở lại, người dùng vẫn chạy bản cũ (Cmd+Q rồi mở lại Jig)"] * cu
    ly_do += ["Jig chưa mở: chưa đo được cầu đang chạy là bản nào"] * (mac["cau_pid"] is None)
    bb = {"loai": "giao", **chup_ma(goc), "may": "tai-cho" if o_day else MAC, "exit": 1 if (lech or thieu or cu or mac["cau_pid"] is None) else 0,
          "so_tep": len(ds), "lech": lech, "thieu": thieu, "cau_cu": cu, "cau_pid": mac["cau_pid"],
          "cau_luc": mac["cau_luc"], "cai_luc": mac["cai_luc"], "ly_do": ly_do, "luc": time.strftime("%Y-%m-%dT%H:%M:%S%z")}
    p = ghi(goc, bb)
    for x in lech + thieu:
        print(f"   {'khác' if x in lech else 'thiếu'}  {x}")
    print(f"{'✓ đã giao' if bb['exit'] == 0 else '✗ chưa giao'}: {len(ds) - len(lech) - len(thieu)}/{len(ds)} tệp khớp nguồn"
          + (f" · {'; '.join(ly_do)}" if ly_do else " · cầu đang chạy là bản đã cài") + f" · biên bản {p.relative_to(goc)}")
    return bb["exit"]


def cmd_xem(goc: Path) -> int:
    ma = ma_nguon(goc)
    print(f"mã hiện tại {ma}")
    loai = {}
    for b in doc_bb(goc):
        loai[(b["loai"], b.get("tep", ""))] = b
    for (l, t), b in sorted(loai.items()):
        print(f"  {'✓' if con_hieu_luc(goc, b) else '·'} {l} {t} exit {b.get('exit')} lúc {b.get('luc')} mã {b.get('ma_nguon')}"
              + ("" if b.get("ma_nguon") == ma else " (mã đã đổi)"))
    return 0


def main(argv: list[str]) -> int:
    goc = Path(os.environ.get("SAS_JIG_GOC", ".")).resolve()
    if not (goc / "build-app.sh").is_file():
        print(f"✗ {goc} không phải thư mục Jig (thiếu build-app.sh)", file=sys.stderr)
        return 2
    if argv[:1] == ["e2e"] and len(argv) == 2:
        return cmd_e2e(goc, argv[1])
    if argv == ["giao"]:
        return cmd_giao(goc)
    if argv == ["xem"]:
        return cmd_xem(goc)
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
