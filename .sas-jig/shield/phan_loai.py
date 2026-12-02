"""phan_loai.py — sổ phân loại phát hiện của mục warn: mỗi phát hiện một phán quyết, độ chính xác của từng bộ dò tính được.

    python3 .sas-jig/shield/do.py . --phan-loai                              phát hiện warn hiện có · mã · phán quyết · mục đã hết
    python3 .sas-jig/shield/do.py . --ghi <mã> dung|oan|chap-nhan --ly-do "…"  ghi phán quyết (lý do bắt buộc)
    python3 .sas-jig/shield/do.py . --thong-ke                               mỗi mục warn: gặp, đã phân loại, độ chính xác, gợi ý

Phán quyết: `dung` lỗi thật · `oan` báo oan · `chap-nhan` đúng khuôn nhưng chấp nhận rủi ro. Ghi lại cùng mã thì dòng sau thắng.
Sổ: <dự án>/.shield/sas-jig/phan-loai.jsonl, nằm trong .shield/ nên không đổi hash cây mà CHECK.json chấm. Chỉ nối thêm:
mỗi dòng mang `truoc` (sha256 của dòng trước) và `bam` (sha256 của chính nó). Sửa hay xoá một dòng cũ thì chuỗi gãy, lệnh nào
đọc sổ cũng bác (exit 2). Xoá dòng cuối thì chuỗi không thấy (giới hạn đã biết; sổ nên vào git).

Mã phát hiện: 10 hex đầu của sha256(mục, tệp, nội dung dòng bị báo đã gộp khoảng trắng). Không chứa số dòng: chèn hay xoá dòng
phía trên thì mã giữ nguyên, thụt lề lại cũng giữ. Sửa chính dòng đó thì mã mới, mã cũ thành «đã hết». Nhiều phát hiện cùng mục,
cùng tệp, cùng nội dung dòng thì thêm số thứ tự (#1, #2…) từ trên xuống: chèn một dòng giống hệt phía trên thì mã dưới đổi.

Gợi ý chỉ là gợi ý: nâng warn lên block hay sửa bộ dò vẫn là quyết định của Authority.
"""
from __future__ import annotations

import getpass
import hashlib
import json
import time
from dataclasses import dataclass
from fractions import Fraction
from pathlib import Path

SO = Path(".shield") / "sas-jig" / "phan-loai.jsonl"
PHAN_QUYET = ("dung", "oan", "chap-nhan")
LY_DO_TOI_THIEU = 10  # ký tự: lý do phải nói vì sao, không phải "ok"

# Ngưỡng gợi ý (đề xuất, không phải luật; Authority quyết):
NGUONG_MAU_NANG = 10           # cần ít nhất ngần này phán quyết dung+oan mới gợi ý xét nâng block
NGUONG_CHINH_XAC_NANG = Fraction(9, 10)   # độ chính xác dung/(dung+oan) từ mức này: đủ dữ liệu để Authority xét nâng block
NGUONG_MAU_SUA = 5             # cần ít nhất ngần này phán quyết dung+oan mới gợi ý sửa bộ dò
NGUONG_CHINH_XAC_SUA = Fraction(1, 2)     # độ chính xác dưới mức này: bộ dò báo oan nhiều hơn báo đúng, nên sửa


class SoHong(Exception):
    """Sổ bị sửa ngoài lệnh --ghi: chuỗi băm gãy."""


@dataclass
class PhatHien:
    ma: str
    muc: str
    path: str
    line: int
    snippet: str
    msg: str


def _gop(s: str) -> str:
    return " ".join(s.split())


def gan_ma(goc: Path, muc: str, ds: list) -> list[PhatHien]:
    """Mỗi Phat của một mục → PhatHien có mã ổn định (xem docstring đầu tệp).
    vd: gan_ma(goc, "JG-TIMEOUT-1", [Phat("x.py", 2, "subprocess.run(...)", "…")]) → [PhatHien("3f9a…", "JG-TIMEOUT-1", "x.py", 2, …)]
    """
    dong_tep: dict[str, list[str] | None] = {}
    ra, dem = [], {}
    for f in sorted(ds, key=lambda x: (x.path, x.line, x.snippet)):
        if f.path not in dong_tep:
            p = goc / f.path
            dong_tep[f.path] = p.read_text(encoding="utf-8", errors="replace").splitlines() if p.is_file() else None
        dong = dong_tep[f.path]
        noi_dung = _gop(dong[f.line - 1]) if dong and 1 <= f.line <= len(dong) else "~" + _gop(f.snippet)
        khoa = (f.path, noi_dung)
        thu_tu = dem.get(khoa, 0)
        dem[khoa] = thu_tu + 1
        goc_ma = "\0".join([muc, f.path, noi_dung] + ([f"#{thu_tu}"] if thu_tu else []))
        ra.append(PhatHien(hashlib.sha256(goc_ma.encode()).hexdigest()[:10], muc, f.path, f.line, f.snippet.strip(), f.msg))
    return ra


# ── sổ ───────────────────────────────────────────────────────────────────────────────────────────
def _bam(d: dict) -> str:
    return hashlib.sha256(json.dumps({k: v for k, v in d.items() if k != "bam"}, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


def doc_so(goc: Path) -> list[dict]:
    """Các dòng của sổ, đã kiểm chuỗi băm. Gãy → SoHong nói dòng nào."""
    f = goc / SO
    if not f.is_file():
        return []
    ra, truoc = [], ""
    for i, tho in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
        try:
            d = json.loads(tho)
        except json.JSONDecodeError as e:
            raise SoHong(f"{SO}:{i}: không phải JSON ({e.msg})") from e
        if d.get("truoc") != truoc:
            raise SoHong(f"{SO}:{i}: `truoc` không khớp dòng {i - 1}: dòng cũ đã bị sửa hay xoá")
        if d.get("bam") != _bam(d):
            raise SoHong(f"{SO}:{i}: `bam` không khớp nội dung: dòng này đã bị sửa tay")
        ra.append(d)
        truoc = hashlib.sha256(tho.encode()).hexdigest()
    return ra


def moi_nhat(so: list[dict]) -> dict[str, dict]:
    """mã → dòng phán quyết cuối cùng của mã đó."""
    return {d["ma"]: d for d in so}


def ghi(goc: Path, hien: list[PhatHien], ma: str, phan_quyet: str, ly_do: str) -> tuple[int, str]:
    """Nối một phán quyết. Chỉ nhận mã đang có trong phát hiện warn hiện tại. (exit, lời)."""
    if phan_quyet not in PHAN_QUYET:
        return 2, f"✗ phán quyết phải là {'|'.join(PHAN_QUYET)}, không phải {phan_quyet!r}"
    if len(ly_do.strip()) < LY_DO_TOI_THIEU:
        return 2, f"✗ --ly-do bắt buộc, ít nhất {LY_DO_TOI_THIEU} ký tự: vì sao là {phan_quyet}"
    ph = next((x for x in hien if x.ma == ma), None)
    if ph is None:
        return 2, f"✗ không có phát hiện warn nào mang mã {ma} trong cây hiện tại (xem --phan-loai)"
    f = goc / SO
    so_tho = f.read_text(encoding="utf-8").splitlines() if f.is_file() else []
    doc_so(goc)  # gãy thì SoHong, không ghi tiếp lên sổ đã bị sửa
    d = {"ma": ma, "muc": ph.muc, "loc": f"{ph.path}:{ph.line}", "quote": ph.snippet[:160], "phan_quyet": phan_quyet,
         "ly_do": ly_do.strip(), "ai": getpass.getuser(), "luc": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
         "truoc": hashlib.sha256(so_tho[-1].encode()).hexdigest() if so_tho else ""}
    d["bam"] = _bam(d)
    f.parent.mkdir(parents=True, exist_ok=True)
    if so_tho and not f.read_text(encoding="utf-8").endswith("\n"):
        return 2, f"✗ {SO}: dòng cuối không có xuống dòng, sổ đã bị sửa ngoài lệnh --ghi"
    with f.open("a", encoding="utf-8") as o:
        o.write(json.dumps(d, ensure_ascii=False) + "\n")
    return 0, f"✓ {ma} ({ph.muc} {ph.path}:{ph.line}) → {phan_quyet}"


# ── liệt kê và thống kê ───────────────────────────────────────────────────────────────────────────
def liet_ke(hien: dict[str, list[PhatHien]], so: list[dict]) -> str:
    """hien: mục warn → phát hiện hiện tại (đã gán mã)."""
    pq = moi_nhat(so)
    ra = []
    for muc, ds in hien.items():
        con = {x.ma for x in ds}
        het = [d for m, d in pq.items() if d["muc"] == muc and m not in con]
        ra.append(f"{muc}: {len(ds)} hiện có" + (f", {len(het)} đã hết" if het else ""))
        for x in ds:
            v = pq.get(x.ma, {}).get("phan_quyet", "chưa")
            ra.append(f"  {x.ma}  {v:<9} {x.path}:{x.line}  {x.snippet[:90]}")
        for d in het:
            v = "dung → đã sửa" if d["phan_quyet"] == "dung" else d["phan_quyet"] + " → đã hết"
            ra.append(f"  {d['ma']}  {v:<9} {d['loc']} (lúc ghi)  {d['quote'][:70]}")
    ra.append('Ghi: python3 .sas-jig/shield/do.py . --ghi <mã> dung|oan|chap-nhan --ly-do "vì sao"')
    return "\n".join(ra)


def thong_ke(hien: dict[str, list[PhatHien]], so: list[dict]) -> dict[str, dict]:
    """Mỗi mục warn: gap (hiện có ∪ đã từng phân loại), hien, da_phan_loai, dung, oan, chap_nhan, da_sua, chinh_xac (Fraction|None), goi_y.
    `gap` chỉ đếm được phát hiện còn hiện hay đã vào sổ: phát hiện đã hết mà chưa ai phân loại thì không còn dấu vết."""
    pq = moi_nhat(so)
    ra = {}
    for muc, ds in hien.items():
        con = {x.ma for x in ds}
        cua = {m: d for m, d in pq.items() if d["muc"] == muc}
        dem = {v: sum(1 for d in cua.values() if d["phan_quyet"] == v) for v in PHAN_QUYET}
        mau = dem["dung"] + dem["oan"]
        cx = Fraction(dem["dung"], mau) if mau else None
        if mau >= NGUONG_MAU_NANG and cx >= NGUONG_CHINH_XAC_NANG:
            goi_y = "đủ dữ liệu để Authority xét nâng block"
        elif mau >= NGUONG_MAU_SUA and cx < NGUONG_CHINH_XAC_SUA:
            goi_y = "nên sửa bộ dò"
        elif mau < NGUONG_MAU_NANG:
            goi_y = f"chưa đủ dữ liệu ({mau}/{NGUONG_MAU_NANG} phán quyết dung+oan)"
        else:
            goi_y = "giữ warn"
        ra[muc] = {"gap": len(con | set(cua)), "hien": len(con), "da_phan_loai": len(cua), "dung": dem["dung"], "oan": dem["oan"],
                   "chap_nhan": dem["chap-nhan"], "da_sua": sum(1 for m, d in cua.items() if d["phan_quyet"] == "dung" and m not in con),
                   "chinh_xac": cx, "goi_y": goi_y}
    return ra


def in_thong_ke(tk: dict[str, dict]) -> str:
    ra = [f"{'mục':<15} {'gặp':>4} {'hiện':>4} {'đã PL':>5} {'dung':>4} {'oan':>4} {'c-n':>4} {'đã sửa':>6}  chính xác"]
    for muc, t in tk.items():
        cx = f"{float(t['chinh_xac']):.2f} ({t['dung']}/{t['dung'] + t['oan']})" if t["chinh_xac"] is not None else "—"
        ra.append(f"{muc:<15} {t['gap']:>4} {t['hien']:>4} {t['da_phan_loai']:>5} {t['dung']:>4} {t['oan']:>4} {t['chap_nhan']:>4} {t['da_sua']:>6}  {cx}")
        ra.append(f"  → {t['goi_y']}")
    ra.append(f"Gợi ý theo ngưỡng đề xuất (nâng: ≥{NGUONG_MAU_NANG} dung+oan và ≥{float(NGUONG_CHINH_XAC_NANG):.2f}; "
              f"sửa: ≥{NGUONG_MAU_SUA} và <{float(NGUONG_CHINH_XAC_SUA):.2f}). Quyết định là của Authority.")
    return "\n".join(ra)
