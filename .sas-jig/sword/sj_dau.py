#!/usr/bin/env python3
"""sj_dau.py — Sword-Jig: một việc của Jig đang ở bước nào, bước kế là gì. Tất định, chỉ nhận ĐẦU RA CÓ MẶT, không nhận lời tự khai.

    python3 .sas-jig/sword/sj_dau.py AC-113                 bảng bước của đơn vị · bước kế và lệnh · exit 0 khi mọi bước bắt buộc xong
    python3 .sas-jig/sword/sj_dau.py AC-113 --khong-chay    không chạy receipt_cmd (bước xanh hiện ?)
    python3 .sas-jig/sword/sj_dau.py                        danh mục bước · các đơn vị đang dở trong cây làm việc
    python3 .sas-jig/sword/sj_dau.py ky AC-113 --anh <ảnh> --ghi "…"   ghi lần người dùng chạy thật, gắn với mã nguồn hiện tại và
                                                            tạo tác máy (--anh ảnh chụp, --log tệp log; ít nhất một)
    python3 .sas-jig/sword/sj_dau.py phat-hanh [--tu <ref>]  cổng phát hành: đơn vị chạm từ lần phát hành trước đủ bước bắt buộc,
                                                            giao toàn app còn hiệu lực, ky có tạo tác cho đơn vị chạm giao diện;
                                                            đơn vị có tests/e2e_* mà tệp nguồn trong scope đổi sau mốc (dù commit
                                                            không nhắc mã) phải có biên bản e2e khớp mã (AC-736)

Bước lấy từ danh-muc.csv. Bằng chứng: units.toml, PRD, tệp test, receipt_cmd, CHECK.json của Shield, biên bản e2e/giao
của Shield-Jig (.shield/sas-jig/bien-ban), ky.jsonl, git. Lệch với gate của Shield thì tin gate.
"""
from __future__ import annotations

import argparse
import csv
import json
import re
import subprocess
import sys
import time
import tomllib
from datetime import datetime
from fnmatch import fnmatch
from pathlib import Path

DAY = Path(__file__).resolve().parent
sys.path.insert(0, str(DAY.parent / "shield"))
import bo_do  # noqa: E402
import mac  # noqa: E402


def danh_muc() -> list[dict]:
    with (DAY / "danh-muc.csv").open(encoding="utf-8") as f:
        return list(csv.DictReader(f))


def git(goc: Path, *a: str) -> str:
    r = subprocess.run(["git", "-C", str(goc), *a], capture_output=True, text=True, timeout=60)
    return r.stdout if r.returncode == 0 else ""


def hash_cay(goc: Path) -> str | None:
    """Cùng phép băm với Shield (CHECK.json): mượn thẳng util của Shield đã cài trong dự án."""
    core = goc / ".shield" / "core"
    if not (core / "util.py").is_file():
        return None
    sys.path.insert(0, str(core))
    import util  # noqa: PLC0415
    return util.worktree_hash(goc)


def tim_don_vi(goc: Path, ma: str) -> dict | None:
    return next((u for u in bo_do.don_vi(goc) if u.get("id") == ma), None)


def tep_test(u: dict) -> list[str]:
    return bo_do.TEP_DO.findall(str(u.get("receipt_cmd", "")))


def pham_vi(u: dict | None) -> list[str]:
    """Phạm vi của đơn vị khi xét bằng chứng e2e/ky: glob scope trong units.toml cộng tệp test của receipt_cmd."""
    return [*(u or {}).get("scope", []), *tep_test(u or {})]


def ky_doc(goc: Path) -> list[dict]:
    f = goc / ".shield" / "sas-jig" / "ky.jsonl"
    return [json.loads(d) for d in f.read_text(encoding="utf-8").splitlines() if d.strip()] if f.is_file() else []


def buoc_khai(goc, ma, u, _):
    if not u:
        return False, f"{ma} chưa có trong .shield/units.toml"
    thieu = [k for k in ("title", "receipt_cmd", "falsifier") if not str(u.get(k, "")).strip()]
    return (not thieu), ("thiếu " + ", ".join(thieu)) if thieu else u["title"][:90]


def buoc_prd(goc, ma, u, _):
    prd = {p: p.read_text(encoding="utf-8") for p in sorted((goc / "docs" / "prds").glob("*/prd.md"))}
    fr = [str(x) for x in (u or {}).get("fr", [])]
    co = [x for x in fr if any(re.search(rf"^#{{2,5}}\s+{re.escape(x)}\b", t, re.M) for t in prd.values())]
    nhac = [p.parent.name for p, t in prd.items() if re.search(rf"(?<![\w-]){re.escape(ma)}(?!\d)", t)]
    if fr and len(co) < len(fr):
        return False, "FR không có mục trong PRD: " + ", ".join(sorted(set(fr) - set(co)))
    if co or nhac:
        return True, " · ".join(([", ".join(co)] if co else []) + ([f"PRD nhắc {ma}: {nhac[0]}"] if nhac else []))
    return False, "đơn vị chưa nối PRD: thêm fr = [\"FR-n\"] hoặc ghi mã vào FR"


def buoc_do(goc, ma, u, _):
    if not u:
        return False, "chưa khai"
    loi = [f.msg for f in bo_do.do_phep_do(goc) if f.msg.startswith(ma + ":")]
    return (not loi), (loi[0] if loi else "chấm trong " + ", ".join(tep_test(u) or ["lệnh trong receipt_cmd"]))


def buoc_xanh(goc, ma, u, ch):
    if not u:
        return False, "chưa khai"
    if not ch.get("chay"):
        return None, "bỏ qua (--khong-chay)"
    t0 = time.time()
    try:
        r = subprocess.run(u["receipt_cmd"], shell=True, cwd=goc, capture_output=True, text=True, timeout=900)
    except subprocess.TimeoutExpired:
        return False, "receipt_cmd quá 900 giây"
    hong = [d for d in (r.stdout + r.stderr).splitlines() if d.startswith(("HONG", "not ok", "✖"))]
    return r.returncode == 0, f"exit {r.returncode} trong {time.time() - t0:.1f}s" + (f" · {hong[0][:80]}" if hong else "")


def buoc_check(goc, ma, u, _):
    vong = (goc / ".shield" / "ROUND").read_text().strip() if (goc / ".shield" / "ROUND").is_file() else "1"
    f = goc / ".shield" / "pack" / vong / "CHECK.json"
    if not f.is_file():
        return False, "chưa có CHECK.json"
    c = json.loads(f.read_text(encoding="utf-8"))
    if c.get("exit") != 0:
        return False, f"CHECK.json đỏ lúc {c.get('ts')}"
    h = hash_cay(goc)
    if h and c.get("tree") != h:
        return False, f"CHECK.json lúc {c.get('ts')} chấm cây khác: mã đã đổi sau lần check"
    return True, f"xanh lúc {c.get('ts')}"


def e2e_cua(goc: Path, ma: str) -> list[str]:
    return [str(p.relative_to(goc)) for p in sorted((goc / "tests").glob("e2e_*"))
            if re.search(rf"(?<![\w-]){re.escape(ma)}(?!\d)", p.read_text(encoding="utf-8", errors="replace"))]


def vo_xanh(goc, t, pv):
    """Kịch bản .sh cần cầu thử dựng sẵn nên mac.py không chạy thẳng được; nó chạy qua một vỏ tests/e2e_*.sh (vd qua
    tests/e2e_thu.sh). Tính là đã đo khi có vỏ nhắc đúng đường tests/<tên> và biên bản của vỏ còn hiệu lực. Trả tên vỏ."""
    for v in sorted((goc / "tests").glob("e2e_*.sh")):
        r = f"tests/{v.name}"
        if r == t or f"tests/{Path(t).name}" not in v.read_text(encoding="utf-8", errors="replace"):
            continue
        if not mac.ly_do_e2e(goc, mac.moi_nhat(goc, "e2e", r), pv):
            return r
    return ""


def buoc_e2e(goc, ma, u, _):
    ds = e2e_cua(goc, ma)
    if not ds:
        return None, "không có e2e nhắc mã này"
    ra, ok = [], True
    for t in ds:
        if not t.endswith(".sh"):
            ra.append(f"{t}: chưa chạy được bằng mac.py (.cjs cần cầu thử)")
            continue
        b = mac.moi_nhat(goc, "e2e", t)
        ly_do = mac.ly_do_e2e(goc, b, pham_vi(u))
        if not b and (v := vo_xanh(goc, t, pham_vi(u))):
            ra.append(f"{t}: xanh qua vỏ {v}")
            continue
        ok &= not ly_do
        ra.append(f"{t}: {ly_do or 'xanh, khớp mã'}")
    return ok, " · ".join(ra)


def buoc_giao(goc, ma, u, _):
    b = mac.moi_nhat(goc, "giao")
    if mac.con_hieu_luc(goc, b):
        return True, f"{b['so_tep']}/{b['so_tep']} tệp khớp, cầu đang chạy là bản đã cài · {b['luc']}"
    if not b:
        return False, "chưa có biên bản giao"
    if b.get("ma_nguon") != mac.ma_nguon(goc):
        return False, "mã đã đổi sau lần giao gần nhất"
    return False, "; ".join(b.get("ly_do") or ["biên bản giao đỏ"])


def buoc_ky(goc, ma, u, _):
    ds = [k for k in ky_doc(goc) if k.get("ma") == ma]
    if ds and not (doi := mac.ma_doi(goc, ds[-1], pham_vi(u))):
        return xet_tao_tac(goc, ds[-1])
    return False, f"{mac.bao_doi(doi)} sau lần chạy thật gần nhất" if ds else "người dùng chưa chạy thật"


# --- tạo tác máy của ky: ảnh chụp, log (SHIELD.md §4 luật 3: bằng chứng là tạo tác máy, không là lời tự khai) ---

def luc_giay(luc) -> float | None:
    try:
        return datetime.strptime(str(luc), "%Y-%m-%dT%H:%M:%S%z").timestamp()
    except ValueError:
        return None


def giao_hieu_luc(goc: Path) -> dict | None:
    """Biên bản giao còn hiệu lực mới nhất. Tạo tác của ky phải tạo SAU mốc này: chụp trên bản đã cài, không trên bản cũ."""
    ds = [b for b in mac.doc_bb(goc) if b.get("loai") == "giao" and mac.con_hieu_luc(goc, b)]
    return ds[-1] if ds else None


def tao_tac(goc: Path, loai: str, duong: str) -> dict:
    p = Path(duong).resolve()
    rel = str(p.relative_to(goc)) if p.is_relative_to(goc) else str(p)
    return {"loai": loai, "duong": rel, "sha": mac.sha(p), "mtime": p.stat().st_mtime}


def loi_tao_tac(goc: Path, t: dict, moc: float) -> str:
    """Một tạo tác hỏng ở đâu; chuỗi rỗng khi còn nguyên, cùng sha lúc ký và tạo sau lần giao."""
    d = str(t.get("duong", "?"))
    p = Path(d) if Path(d).is_absolute() else goc / d
    if not p.is_file():
        return f"{d}: tạo tác không còn"
    if mac.sha(p) != t.get("sha"):
        return f"{d}: tạo tác đã bị sửa, sha khác lúc ký"
    if not float(t.get("mtime") or 0) > moc:
        return f"{d}: tạo trước lần giao, không phải trên bản đã cài"
    return ""


def xet_tao_tac(goc: Path, k: dict) -> tuple[bool, str]:
    tt = k.get("tao_tac") or []
    if not tt:
        return False, f"{k.get('luc')}: ký cũ, thiếu tạo tác máy"
    # Mốc là lần giao lúc KÝ (giao_luc), không phải lần giao còn hiệu lực bây giờ: giao mất hiệu lực khi bất kỳ tệp nào
    # đổi, nên neo vào nó thì sửa một tệp CSS xoá chữ ký của mọi đơn vị — đúng thứ bằng chứng theo scope bỏ đi. Mã trong
    # scope đã đổi thì buoc_ky bắt bằng ma_doi; cổng phat-hanh vẫn đòi giao toàn app còn hiệu lực. Dòng cũ thiếu giao_luc
    # thì so với lần giao còn hiệu lực như trước.
    if k.get("giao_luc"):
        g = next((b for b in mac.doc_bb(goc) if b.get("loai") == "giao" and b.get("exit") == 0
                  and b.get("luc") == k["giao_luc"]), None)
        if not g:
            return False, f"biên bản giao lúc ký ({k['giao_luc']}) không còn hay đã đỏ"
    else:
        g = giao_hieu_luc(goc)
    moc = luc_giay(g.get("luc")) if g else None
    if moc is None:
        return False, "không có biên bản giao còn hiệu lực để đối chiếu tạo tác"
    loi = [x for t in tt if (x := loi_tao_tac(goc, t, moc))]
    if loi:
        return False, loi[0]
    return True, f"{k.get('luc')}: {str(k.get('ghi', ''))[:60]} · " + ", ".join(Path(str(t.get("duong"))).name for t in tt)


def buoc_commit(goc, ma, u, _):
    log = git(goc, "log", "-E", f"--grep=(^|[^0-9A-Za-z-]){re.escape(ma)}([^0-9]|$)", "--format=%h %s", "--", ".").splitlines()
    tep = set((u or {}).get("scope", [])) | set(tep_test(u or {})) | {".shield/units.toml"}
    doi = [d[3:] for d in git(goc, "status", "--porcelain", "--", ".").splitlines()]
    goc_git = git(goc, "rev-parse", "--show-prefix").strip()
    doi = [d[len(goc_git):] if d.startswith(goc_git) else d for d in doi]
    con = sorted(d for d in doi if any(fnmatch(d, g) for g in tep))
    if con:
        return False, f"{len(con)} tệp trong scope chưa commit: " + ", ".join(con[:4])
    if not log:
        return False, "chưa có commit nhắc mã"
    return True, log[0][:90]


KIEM = {"khai": buoc_khai, "prd": buoc_prd, "do": buoc_do, "xanh": buoc_xanh, "check": buoc_check,
        "e2e": buoc_e2e, "giao": buoc_giao, "ky": buoc_ky, "commit": buoc_commit}


def bang(goc: Path, ma: str, chay: bool) -> int:
    u = tim_don_vi(goc, ma)
    ke = None
    print(f"{ma}{' — ' + u['title'][:100] if u else ''}")
    for b in danh_muc():
        ok, ghi = KIEM[b["ma"]](goc, ma, u, {"chay": chay})
        bb = b["bat_buoc"]
        dau = "✓" if ok else "–" if ok is None else ("✗" if bb == "co" or (bb == "khi-co") else "·")
        print(f"  {dau} {b['ma']:<6} {ghi}")
        if ke is None and ok is False and bb in ("co", "khi-co"):
            ke = b
    if ke:
        print(f"\nBước kế: {ke['ma']} — {ke['buoc']}\n  → {ke['lenh'].replace('AC-n', ma)}")
        return 1
    print("\nMọi bước bắt buộc đã có đầu ra. Bước 'nên' còn chấm · thì nói rõ với người dùng, không gọi là xong trọn."
          "\nPhát hành thì qua cổng: python3 .sas-jig/sword/sj_dau.py phat-hanh")
    return 0


def tong_quan(goc: Path) -> int:
    print("Các bước của một việc Jig (danh-muc.csv):")
    for b in danh_muc():
        print(f"  {b['ma']:<6} [{b['bat_buoc']}] {b['buoc']}")
    them = git(goc, "diff", "HEAD", "-U0", "--", ".shield/units.toml", "tests")
    for p in git(goc, "ls-files", "-o", "--exclude-standard", "--", "tests").splitlines():
        them += (goc / p).read_text(encoding="utf-8", errors="replace") if (goc / p).is_file() else ""
    dang = sorted({m for m in re.findall(r"\b((?:AC|AD)-\d+)\b", "\n".join(d for d in them.splitlines() if d.startswith("+") or not d.startswith(("-", "@", " "))))},
                  key=lambda x: int(x.split("-")[1]))
    print("\nĐơn vị đang dở trong cây làm việc: " + (", ".join(dang) if dang else "không có"))
    if dang:
        print(f"→ python3 .sas-jig/sword/sj_dau.py {dang[-1]}")
    return 0


def loi_ky(goc: Path, ma: str, ghi: str, dua: list[tuple[str, str]]) -> str:
    """Lý do không ghi được chữ ký; chuỗi rỗng khi ghi được."""
    if not tim_don_vi(goc, ma):
        return f"{ma} chưa có trong units.toml"
    if len(ghi.strip()) < 10:
        return "--ghi phải nói người dùng đã bấm gì và thấy gì"
    if not dua:
        return "cần tạo tác máy: --anh <ảnh chụp> hoặc --log <tệp log>, không nhận lời tự khai suông"
    thieu = [x for _, x in dua if not Path(x).is_file()]
    if thieu:
        return f"không có tệp {thieu[0]}"
    g = giao_hieu_luc(goc)
    moc = luc_giay(g.get("luc")) if g else None
    if moc is None:
        return "chưa có biên bản giao còn hiệu lực: ./deploy.sh, Cmd+Q, mở lại Jig, mac.py giao rồi mới chạy và chụp"
    cu = [x for _, x in dua if not Path(x).stat().st_mtime > moc]
    return f"{cu[0]} tạo trước lần giao {g['luc']}: chụp lại trên bản đã cài" if cu else ""


def ky(goc: Path, ma: str, ghi: str, anh: list[str] | None = None, log: list[str] | None = None) -> int:
    dua = [("anh", x) for x in anh or []] + [("log", x) for x in log or []]
    if loi := loi_ky(goc, ma, ghi, dua):
        print(f"✗ {loi}", file=sys.stderr)
        return 2
    f = goc / ".shield" / "sas-jig" / "ky.jsonl"
    f.parent.mkdir(parents=True, exist_ok=True)
    dong = {"ma": ma, "ghi": ghi.strip(), **mac.chup_ma(goc), "luc": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
            "tao_tac": [tao_tac(goc, loai, x) for loai, x in dua], "giao_luc": giao_hieu_luc(goc)["luc"]}
    with f.open("a", encoding="utf-8") as o:
        o.write(json.dumps(dong, ensure_ascii=False) + "\n")
    print(f"✓ đã ghi lần chạy thật của {ma} với mã {mac.ma_nguon(goc)} · " + ", ".join(t["duong"] for t in dong["tao_tac"]))
    return 0


# --- cổng phát hành ---

MOC_PH = r": phát hành Jig [0-9]+\.[0-9]+\.[0-9]+"  # Jig đánh dấu phát hành từ 1.15.0: «FR-…: phát hành Jig 1.21.0 — …»
DAI = re.compile(r"(?<![\w-])(AC|AD)-(\d+) đến \1-(\d+)")  # «AC-194 đến AC-209»
DUOI_GD = {".html", ".css", ".js", ".mjs", ".swift"}
TRANG_PY = re.compile(r"^(?:TRANG|PAGE|JS)(?:_[A-Z0-9_]+)?\s*=", re.M)  # chuỗi trang trong Python: TRANG_SSH, PAGE_SM, JS_CHUNG


def moc_phat_hanh(goc: Path) -> str:
    return git(goc, "log", "-1", "-E", f"--grep={MOC_PH}", "--format=%H", "--", ".").strip()


def mo_dai(chu: str) -> str:
    return chu + " " + " ".join(f"{m[1]}-{n}" for m in DAI.finditer(chu) if int(m[3]) - int(m[2]) < 300
                                for n in range(int(m[2]), int(m[3]) + 1))


def don_vi_cham(goc: Path, tu: str) -> list[str]:
    """Đơn vị trong units.toml được nhắc trong message các commit sau mốc (không tính commit mốc)."""
    chu = mo_dai(git(goc, "log", "--format=%B", f"{tu}..HEAD", "--", "."))
    return [i for u in bo_do.don_vi(goc) if (i := str(u.get("id", ""))) and re.search(rf"(?<![\w-]){re.escape(i)}(?!\d)", chu)]


def tep_nguon_doi(goc: Path, tu: str) -> list[str]:
    """AC-736: tệp đổi từ mốc tới HEAD (thêm, sửa, xoá), trừ test và tài liệu (tests/, docs/, man/<màn>/tests/)."""
    ds = git(goc, "diff", "--name-only", "--no-renames", "--relative", f"{tu}..HEAD", "--", ".").splitlines()
    return [t for t in ds if t and not t.startswith(("tests/", "docs/")) and "/tests/" not in t]


def don_vi_scope_doi(goc: Path, tu: str, bo: set[str]) -> list[tuple[str, list[str]]]:
    """AC-736: đơn vị có tests/e2e_* nhắc mã mà tệp nguồn trong scope đổi sau mốc, dù commit không nhắc mã.
    Bỏ đơn vị trong `bo` (đã nhắc trong commit, xét đủ bước). Đơn vị chỉ có scope tests/docs không bị kéo vào."""
    doi = tep_nguon_doi(goc, tu)
    if not doi:
        return []
    e2e = "\n".join(p.read_text(encoding="utf-8", errors="replace") for p in sorted((goc / "tests").glob("e2e_*")))
    ra = []
    for u in bo_do.don_vi(goc):
        i = str(u.get("id", ""))
        if not i or i in bo or u.get("retired") or not re.search(rf"(?<![\w-]){re.escape(i)}(?!\d)", e2e):
            continue
        cham = [t for t in doi if any(mac.khop(t, str(g)) for g in u.get("scope", []))]
        if cham:
            ra.append((i, cham))
    return ra


def dong_e2e(goc: Path, sd: list[tuple[str, list[str]]]) -> bool:
    """In một dòng ✗ cho mỗi đơn vị có e2e chưa khớp mã; đơn vị đạt gom một dòng (thường là hàng chục)."""
    dat_ = []
    for ma, cham in sd:
        ok, ghi = buoc_e2e(goc, ma, tim_don_vi(goc, ma), {})
        if ok is not False:
            dat_.append(ma)
            continue
        them = ", ".join(cham[:2]) + (f" (+{len(cham) - 2})" if len(cham) > 2 else "")
        print(f"  ✗ {ma:<8} e2e {ghi[:110]} [scope đổi sau mốc: {them}]")
    if dat_:
        print(f"  ✓ e2e khớp mã hay không đòi biên bản: {', '.join(dat_)}")
    return len(dat_) == len(sd)


def la_giao_dien(goc: Path, rel: str) -> bool:
    if rel.startswith(("tests/", "docs/", ".shield/", ".sas-jig/")):
        return False
    if Path(rel).suffix in DUOI_GD:
        return True
    f = goc / rel
    return rel.endswith(".py") and f.is_file() and bool(TRANG_PY.search(f.read_text(encoding="utf-8", errors="replace")))


def tep_scope(u: dict, tep: list[str]) -> list[str]:
    g = [str(x) for x in u.get("scope", [])]
    return [t for t in tep if any(fnmatch(t, x) or fnmatch(t, x.replace("**/", "")) for x in g)]


def can_ky(goc: Path, u: dict, tep: list[str]) -> tuple[bool, str]:
    """Đơn vị cần người dùng chạy thật khi scope chạm tệp giao diện. Miễn chỉ khi units.toml ghi ky_khong_can = "lý do"."""
    gd = [t for t in tep_scope(u, tep) if la_giao_dien(goc, t)]
    if not gd:
        return False, "không chạm giao diện"
    ly = str(u.get("ky_khong_can", "")).strip()
    if len(ly) >= 10:
        return False, f"miễn ky: {ly[:70]}"
    return True, "giao diện " + ", ".join(gd[:2]) + (f" (+{len(gd) - 2})" if len(gd) > 2 else "")


def dat(ok, bb: str) -> bool:
    return ok is True or (ok is None and bb == "khi-co")


def hong_bat_buoc(goc: Path, ma: str, u: dict | None, chay: bool) -> list[str]:
    ra = []
    for b in danh_muc():
        if b["bat_buoc"] in ("co", "khi-co"):
            ok, ghi = KIEM[b["ma"]](goc, ma, u, {"chay": chay})
            ra += [] if dat(ok, b["bat_buoc"]) else [f"{b['ma']}: {ghi[:70]}"]
    return ra


def dong_don_vi(goc: Path, ma: str, tep: list[str], chay: bool) -> bool:
    u = tim_don_vi(goc, ma) or {}
    hong = hong_bat_buoc(goc, ma, u, chay)
    can, ly = can_ky(goc, u, tep)
    k_ok, k_ghi = buoc_ky(goc, ma, u, {}) if can else (None, ly)
    ok = not hong and k_ok is not False
    bb = "✓" if not hong else "✗ " + hong[0] + (" · cũng ✗ " + ", ".join(h.split(":")[0] for h in hong[1:]) if hong[1:] else "")
    kk = ("✓ " if k_ok else "✗ " if k_ok is False else "– ") + (k_ghi if k_ok is None else f"{k_ghi[:70]} [{ly}]")
    print(f"  {'✓' if ok else '✗'} {ma:<8} bắt buộc {bb}\n             ky {kk}")
    return ok


def phat_hanh(goc: Path, tu: str, chay: bool) -> int:
    tu = tu or moc_phat_hanh(goc)
    sha_tu = git(goc, "rev-parse", "--verify", "-q", f"{tu}^{{commit}}").strip() if tu else ""
    if not sha_tu:
        print(f"✗ không thấy mốc phát hành{' ' + tu if tu else ' (commit «: phát hành Jig X.Y.Z»)'}: dùng --tu <git ref>", file=sys.stderr)
        return 2
    ds = don_vi_cham(goc, sha_tu)
    tep = git(goc, "ls-files", "--", ".").splitlines()
    print(f"Cổng phát hành từ {git(goc, 'log', '-1', '--format=%h %s', sha_tu).strip()[:110]}")
    print(f"  {len(ds)} đơn vị được nhắc trong commit sau mốc: {', '.join(ds) or 'không có'}")
    g_ok, g_ghi = buoc_giao(goc, "", None, {})
    print(f"  {'✓' if g_ok else '✗'} giao     toàn app · {g_ghi}")
    tat = g_ok
    for ma in ds:
        tat &= dong_don_vi(goc, ma, tep, chay)
    sd = don_vi_scope_doi(goc, sha_tu, set(ds))
    print(f"  {len(sd)} đơn vị khác có e2e và tệp nguồn trong scope đổi sau mốc: {', '.join(m for m, _ in sd) or 'không có'}")
    tat &= dong_e2e(goc, sd)
    if not chay:
        print("  (--khong-chay: bước xanh không chạy nên cổng không mở)")
    print("\n" + ("✓ đủ điều kiện phát hành" if tat else "✗ chưa phát hành được: sửa các dòng ✗ ở trên"))
    return 0 if tat else 1


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description="Sword-Jig: việc đang ở bước nào")
    ap.add_argument("viec", nargs="*")
    ap.add_argument("--goc", default=".")
    ap.add_argument("--khong-chay", action="store_true")
    ap.add_argument("--ghi", default="")
    ap.add_argument("--anh", action="append", help="ảnh chụp người dùng chạy thật (ky)")
    ap.add_argument("--log", action="append", help="tệp log của lần chạy thật (ky)")
    ap.add_argument("--tu", default="", help="mốc git cho phat-hanh (mặc định: commit «: phát hành Jig X.Y.Z» gần nhất)")
    a = ap.parse_args(argv)
    goc = Path(a.goc).resolve()
    if not (goc / "build-app.sh").is_file() or not (goc / ".shield").is_dir():
        print(f"✗ {goc} không phải thư mục Jig có Shield", file=sys.stderr)
        return 2
    if a.viec[:1] == ["ky"] and len(a.viec) == 2:
        return ky(goc, a.viec[1], a.ghi, a.anh, a.log)
    if a.viec == ["phat-hanh"]:
        return phat_hanh(goc, a.tu, not a.khong_chay)
    if len(a.viec) == 1 and re.fullmatch(r"(AC|AD)-\d+", a.viec[0]):
        return bang(goc, a.viec[0], not a.khong_chay)
    if not a.viec:
        return tong_quan(goc)
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
