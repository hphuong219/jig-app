#!/usr/bin/env python3
"""nao.py — bộ não riêng của từng agent: gợi ý nên thử gì trước, giữ dự đoán, học từ kết quả đã được chấm.

Não của một agent nằm ở `.claude/agent-memory/<agent>/`:
  goc-nhin.md   câu hỏi đầu tiên, điều sợ nhất, bằng chứng chịu tin
  mang.json     cạnh: tình huống → nguyên nhân hay cách làm, kèm phép thử, đúng/sai, du_doan đã chấm
  thu-vien.json cạnh đã cất: lỗi đã vá, điều ít dùng. `goi-y` tự mở khi mạng không còn gì để thử

Kiểm kê: cạnh ghi các đoạn mã nó dựa vào (`tep`). Đoạn đó đổi thì `goi-y` gắn nhãn CẦN SOÁT LẠI, tới khi có người
đọc lại mã rồi chạy `soat --canh` (còn đúng) hoặc `cat` (không còn dùng, đưa vào thư viện).

Ghi chú trong `bay.md` cũng kiểm kê được. Cuối dòng ghi trạng thái và nơi nó dựa vào:
  - 2026-12-02 [AC-318] … ⟦bẫy | man/ssh/trang/sh-term.js::<chuỗi có đúng một lần trong tệp>⟧
Trạng thái: `còn mở` (lỗi chưa vá), `đã vá`, `bẫy` (mã cố ý như vậy). Dấu của đoạn mã nằm ở `bay.dau.json`, do
`bay --chua … --bang-chung …` ghi. Mã đổi nghĩa là phải đọc lại, chưa phải ghi chú sai; mã không đổi cũng chưa chắc nó đúng.

Hàng chờ (dự đoán chưa chấm, giả thuyết đã loại trong ca, ghi thô) nằm NGOÀI repo, vì hash cây của `shield check`
tính cả thư mục nhớ. Các lệnh `ghi`, `soat --canh`, `cat`, `lay-ra` đổi tệp trong repo, nên chạy trước `shield check`.

Trọng số chỉ xếp thứ tự thử. Nó không phải bằng chứng.
"""
from __future__ import annotations

import argparse
import contextlib
import datetime as dt
import fcntl
import hashlib
import json
import os
import re
import sys
import tempfile
import time
import unicodedata
from pathlib import Path

GOC = Path(__file__).resolve().parents[2]
NHO = GOC / ".claude" / "agent-memory"
LOAI = ("nguyen-nhan", "cach-lam")
NUA_DOI = 180          # ngày; lâu không dùng thì trọng số trôi về 0,5 (không biết), không về 0
GIU_DU_DOAN = 30       # số dự đoán đã chấm giữ lại trên mỗi cạnh
QUANH = 3              # số dòng trên và dưới chuỗi neo được tính vào dấu của một đoạn mã
TRAN_MUC_LUC = 40      # số dòng mục lục; mạng lớn hơn thì chỉ in các dòng chung nhiều chữ nhất với câu hỏi
TRANG_THAI = ("còn mở", "đã vá", "bẫy")
TRAN_NAP = 2000        # ký tự nạp lúc agent bắt đầu
TRAN_THO = 500         # ký tự ghi thô mỗi lượt
# Ai được chấm ai. Tên do người gọi tự khai: chặn nhầm lẫn, không chặn được khai man.
NGUOI_CHAM = {"jig-svc-qc": ("nguoi-dung", "e2e", "jig-lead")}
NGUOI_CHAM_CHUNG = ("jig-svc-qc", "nguoi-dung", "e2e")


class Loi(Exception):
    """Lỗi do cách gọi; in một dòng, mã thoát 2."""


# ---------- tệp ----------

def ten_hop_le(agent: str) -> str:
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,63}", agent or ""):
        raise Loi(f"tên agent không hợp lệ: {agent!r}")
    return agent


def thu_muc_cho() -> Path:
    goc = os.environ.get("JIG_NAO_CHO") or str(Path.home() / ".cache" / "jig" / "nao")
    p = Path(goc) / f"{GOC.name}-{hashlib.sha1(str(GOC).encode()).hexdigest()[:8]}"
    p.mkdir(parents=True, exist_ok=True, mode=0o700)
    return p


@contextlib.contextmanager
def khoa(agent: str):
    """Nhiều agent cùng loại chạy song song dùng chung một não."""
    fd = os.open(thu_muc_cho() / f"{agent}.lock", os.O_CREAT | os.O_RDWR, 0o600)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX)
        yield
    finally:
        os.close(fd)


def ghi_nguyen_khoi(p: Path, chu: str) -> None:
    fd, tam = tempfile.mkstemp(dir=p.parent, prefix=f".{p.name}.")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(chu)
        os.chmod(tam, p.stat().st_mode & 0o777 if p.exists() else 0o600)
        os.replace(tam, p)
    except BaseException:
        with contextlib.suppress(FileNotFoundError):
            os.unlink(tam)
        raise


def doc_mang(agent: str) -> dict:
    p = NHO / ten_hop_le(agent) / "mang.json"
    if not p.exists():
        raise Loi(f"{agent} chưa có mạng ({p})")
    return json.loads(p.read_text(encoding="utf-8"))


def ghi_mang(agent: str, mang: dict) -> None:
    ghi_nguyen_khoi(NHO / agent / "mang.json", json.dumps(mang, ensure_ascii=False, indent=1) + "\n")


def doc_kho(agent: str) -> dict:
    p = NHO / ten_hop_le(agent) / "thu-vien.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {"phien_ban": 1, "agent": agent, "canh": []}


def ghi_kho(agent: str, kho: dict) -> None:
    ghi_nguyen_khoi(NHO / agent / "thu-vien.json", json.dumps(kho, ensure_ascii=False, indent=1) + "\n")


def co_canh(ds: dict, id: str) -> dict | None:
    return next((c for c in ds["canh"] if c["id"] == id), None)


def doc_cho(agent: str) -> list[dict]:
    p = thu_muc_cho() / f"{agent}.jsonl"
    if not p.exists():
        return []
    ra = []
    for dong in p.read_text(encoding="utf-8").splitlines():
        with contextlib.suppress(json.JSONDecodeError):
            ra.append(json.loads(dong))
    return ra


def them_cho(agent: str, viec: dict) -> None:
    """Gọi khi đang giữ khoá."""
    viec = {"t": int(time.time()), **viec}
    fd = os.open(thu_muc_cho() / f"{agent}.jsonl", os.O_CREAT | os.O_WRONLY | os.O_APPEND, 0o600)
    with os.fdopen(fd, "a", encoding="utf-8") as f:
        f.write(json.dumps(viec, ensure_ascii=False) + "\n")


# ---------- tính ----------

def bo_dau(s: str) -> str:
    s = s.replace("đ", "d").replace("Đ", "D")
    return "".join(c for c in unicodedata.normalize("NFD", s) if not unicodedata.combining(c))


def gon(s: str) -> str:
    return " " + " ".join(re.findall(r"\w+", unicodedata.normalize("NFC", s).lower())) + " "


def slug(s: str) -> str:
    ra = "-".join(re.findall(r"[a-z0-9]+", bo_dau(s).lower()))[:48].strip("-")
    if not ra:
        raise Loi("tên nguyên nhân hay cách làm phải có chữ hoặc số")
    return ra


def so_khop(tinh_huong: str, tu_khoa: list[str]) -> int:
    """Số từ khoá có mặt nguyên cụm. Người gõ không dấu thì so không dấu ("đỏ", "đo", "do" lúc đó là một)."""
    khong_dau = tinh_huong.isascii()
    chu = gon(tinh_huong)
    return sum(1 for k in tu_khoa if gon(bo_dau(k) if khong_dau else k) in chu)


def trong_so(c: dict, hom_nay: dt.date) -> float:
    w = (c["dung"] + 1) / (c["dung"] + c["sai"] + 2)
    ngay = max(0, (hom_nay - dt.date.fromisoformat(c["lan_cuoi"])).days)
    return 0.5 + (w - 0.5) * 0.5 ** (ngay / NUA_DOI)


def xep(mang: dict, tinh_huong: str, loai: str | None, bo: set[str], so: int, hom_nay: dt.date) -> list[tuple]:
    """[(cạnh, trọng số, là cạnh yếu?)]. Luôn chừa một chỗ cho cạnh ít được thử nhất ngoài nhóm đầu."""
    ung = []
    for c in mang["canh"]:
        k = so_khop(tinh_huong, c["tu_khoa"])
        if k and c["id"] not in bo and loai in (None, c["loai"]):
            w = trong_so(c, hom_nay)
            ung.append((w * min(k, 3) / 3, w, c))
    ung.sort(key=lambda x: (-x[0], x[2]["id"]))
    ra = [(c, w, False) for _, w, c in ung[:so]]
    if ung[so:]:
        _, w, c = min(ung[so:], key=lambda x: (x[2]["dung"] + x[2]["sai"], x[2]["id"]))
        ra.append((c, w, True))
    return ra


def dau(tep: str, neo: str | None) -> str | None:
    """Dấu của đoạn mã quanh chuỗi neo (không neo thì cả tệp). None: tệp hay neo không còn, hoặc neo không duy nhất.
    Dòng dịch chỗ mà nội dung giữ nguyên thì dấu không đổi."""
    p = (GOC / tep).resolve()
    if not p.is_relative_to(GOC) or not p.is_file():
        return None
    dong = [d.strip() for d in p.read_text(encoding="utf-8", errors="replace").splitlines()]
    if neo:
        o = [i for i, d in enumerate(dong) if neo in d]
        if len(o) != 1:
            return None
        dong = dong[max(0, o[0] - QUANH):o[0] + QUANH + 1]
    return hashlib.sha1("\n".join(dong).encode()).hexdigest()[:12]


def can_soat(c: dict) -> list[str]:
    """Các đoạn mã đã đổi hay mất từ lần soát cuối."""
    ra = []
    for t in c.get("tep", []):
        d = dau(t["tep"], t.get("neo"))
        if d != t["dau"]:
            ra.append(f"{t['tep']} {'không còn đoạn đã soát' if d is None else 'đã đổi'} từ {c['soat']}")
    return ra


def doc_bay(agent: str) -> list[dict]:
    """Ghi chú trong bay.md. Khoá là chính dòng chữ: sửa ghi chú thì phải soát lại."""
    d = NHO / ten_hop_le(agent)
    if not (d / "bay.md").exists():
        raise Loi(f"{agent} chưa có bay.md")
    so = json.loads((d / "bay.dau.json").read_text(encoding="utf-8")) if (d / "bay.dau.json").exists() else {}
    ra = []
    for i, dong in enumerate((d / "bay.md").read_text(encoding="utf-8").splitlines(), 1):
        if not dong.startswith("- "):
            continue
        m = re.fullmatch(r"- (.*?)(?:\s*⟦(.*)⟧)?\s*", dong)
        phan = [x.strip() for x in (m[2] or "").split(" | ")]
        khoa_ = hashlib.sha1(dong.strip().encode()).hexdigest()[:12]
        ra.append({"dong": i, "chu": m[1], "trang_thai": phan[0], "khoa": khoa_, "soat": so.get(khoa_),
                   "tep": [dict(zip(("tep", "neo"), x.split("::", 1))) for x in phan[1:]]})
    return ra


def bay_cu(b: dict) -> list[str]:
    """Vì sao ghi chú này phải soát lại; rỗng là không có lý do."""
    if b["trang_thai"] and b["trang_thai"] not in TRANG_THAI:
        return [f"trạng thái lạ «{b['trang_thai']}» (dùng: {', '.join(TRANG_THAI)})"]
    if m := re.search(r"[\w./-]+:\d+", re.sub(r"\d\d?:\d\d", "", b["chu"])):
        return [f"ghi số dòng «{m[0]}»: số dòng trôi rất nhanh, thay bằng tên hàm hay chuỗi neo"]
    if not b["tep"]:
        return []
    if not b["soat"]:
        return ["chưa ai soát với mã, hoặc ghi chú vừa bị sửa"]
    return can_soat({"tep": [{**t, "dau": d} for t, d in zip(b["tep"], b["soat"]["dau"])], "soat": b["soat"]["ngay"]})


def in_canh(c: dict, nhan: str) -> None:
    print(f"[{nhan}] {c['id']} ({c['loai']}): {c['den']}")
    for x in can_soat(c):
        print(f"    CẦN SOÁT LẠI: {x}. Đọc mã trước khi tin cạnh này.")
    print(f"    thử: {c['thu']}")
    print(f"    đúng {c['dung']}, sai {c['sai']} · nguồn: {c['nguon']}")
    if c.get("ghi_chu"):
        print(f"    lưu ý: {c['ghi_chu']}")
    if c.get("cat"):
        print(f"    đã cất {c['cat']['ngay']}: {c['cat']['ly_do']}")


def muc_luc(ds: list[dict], tinh_huong: str) -> list[dict]:
    """Từ khoá chỉ bắt được khoảng 1/5 câu nói tự nhiên (cau_tim.json, 2026-12-22), nên agent tự đọc mục lục và chọn.
    Quá trần thì xếp theo số chữ chung, chữ hiếm nặng hơn."""
    if len(ds) <= TRAN_MUC_LUC:
        return ds
    chu = [set(gon(bo_dau(" ".join([c["tu"], c["den"], *c["tu_khoa"]]))).split()) for c in ds]
    hoi = set(gon(bo_dau(tinh_huong)).split())
    diem_chu = [sum(1 / sum(w in x for x in chu) for w in hoi & b) for b in chu]
    return [ds[i] for i in sorted(range(len(ds)), key=lambda i: (-diem_chu[i], i))[:TRAN_MUC_LUC]]


def tim(ds: list[dict], kieu: str, ca: str, canh: str) -> dict | None:
    return next((v for v in ds if v.get("kieu") == kieu and v.get("ca") == ca and v.get("canh") == canh), None)


# ---------- lệnh ----------

def goi_y(a) -> None:
    mang = doc_mang(a.agent)
    da_loai = [v for v in doc_cho(a.agent) if v.get("kieu") == "loai" and v.get("ca") == a.ca] if a.ca else []
    bo = {v["canh"] for v in da_loai}
    ds = xep(mang, a.tinh_huong, a.loai, bo, a.so, dt.date.today())
    for c, w, yeu in ds:
        in_canh(c, f"{w:.2f}{' · cạnh ít thử' if yeu else ''}")
    da_in = bo | {c["id"] for c, _, _ in ds}
    loc = lambda m: [c for c in m["canh"] if c["id"] not in da_in and a.loai in (None, c["loai"])]
    con, kho = loc(mang), loc(doc_kho(a.agent))
    if con:
        print("Mục lục, chưa khớp chữ nhưng có thể cùng nghĩa. Dòng nào giống tình huống này thì mở (tối đa 3) bằng:\n"
              f"  python3 .claude/nao/nao.py mo --agent {a.agent} --canh <id>,<id>")
        for c in muc_luc(con, a.tinh_huong):
            print(f"  - {c['id']}: {c['tu']}")
    if not ds and not con:
        print("Mạng không còn gì để thử." + (" Mở thư viện:" if kho else " Thư viện cũng không có. "
              "Tự nêu giả thuyết hay cách làm, rồi ghi bằng `du-doan --moi`."))
        for c in muc_luc(kho, a.tinh_huong)[:a.so]:
            in_canh(c, "thư viện")
    elif kho:
        print("Trong thư viện (đã cất; mở khi hết giả thuyết, khi lỗi từng vá quay lại, hay khi người dùng chạy bản cũ):")
        for c in muc_luc(kho, a.tinh_huong):
            print(f"  - {c['id']}: {c['tu']}")
    for v in da_loai:
        print(f"[đã loại trong ca {a.ca}] {v['canh']}: {v['bang_chung']}")
    print("[?] Điều chưa nghĩ tới: còn khả năng nào ngoài danh sách này?")
    print("Số trong ngoặc chỉ xếp thứ tự thử, không phải bằng chứng.")


def mo(a) -> None:
    mang, kho = doc_mang(a.agent), doc_kho(a.agent)
    ids = [x.strip() for x in a.canh.split(",") if x.strip()]
    la = [i for i in ids if not (co_canh(mang, i) or co_canh(kho, i))]
    if la or not ids:
        raise Loi(f"không có cạnh {', '.join(la) or '(rỗng)'}")
    for i in ids:
        c = co_canh(mang, i)
        in_canh(c or co_canh(kho, i), f"{trong_so(c, dt.date.today()):.2f}" if c else "thư viện")


def thu_vien(a) -> None:
    kho = doc_kho(a.agent)
    ds = [c for c, _, _ in xep(kho, a.tinh_huong, None, set(), 99, dt.date.today())] if a.tinh_huong else kho["canh"]
    print(f"Thư viện {a.agent}: {len(ds)}/{len(kho['canh'])} mục.")
    for c in ds:
        in_canh(c, "thư viện")


def cat(a) -> None:
    if not a.ly_do.strip():
        raise Loi("cất phải có lý do, để lần sau biết khi nào lấy ra")
    with khoa(a.agent):
        mang, kho = doc_mang(a.agent), doc_kho(a.agent)
        c = co_canh(mang, a.canh)
        if not c:
            raise Loi(f"mạng không có cạnh {a.canh}")
        kho["canh"] = [x for x in kho["canh"] if x["id"] != a.canh]
        kho["canh"].append({**c, "cat": {"ngay": dt.date.today().isoformat(), "ly_do": a.ly_do}})
        mang["canh"].remove(c)
        ghi_kho(a.agent, kho)  # ghi kho trước: đứt giữa chừng thì thừa một bản, không mất
        ghi_mang(a.agent, mang)
    print(f"Đã cất {a.canh} vào thư viện. Nó tự quay lại mạng khi một dự đoán dùng nó được chấm đúng.")


def lay_ra(a) -> None:
    if not a.bang_chung.strip():
        raise Loi("lấy ra phải có bằng chứng là nó còn đúng")
    with khoa(a.agent):
        mang, kho = doc_mang(a.agent), doc_kho(a.agent)
        c = co_canh(kho, a.canh)
        if not c:
            raise Loi(f"thư viện không có {a.canh}")
        kho["canh"].remove(c)
        c.pop("cat", None)
        mang["canh"] = [x for x in mang["canh"] if x["id"] != a.canh] + [{**c, "lay_ra": a.bang_chung}]
        ghi_mang(a.agent, mang)
        ghi_kho(a.agent, kho)
    print(f"Đã đưa {a.canh} về mạng. Đúng/sai giữ nguyên.")


def soat(a) -> None:
    """Không có --canh: chỉ liệt kê. Có --canh: người gọi đã đọc lại mã và xác nhận cạnh còn đúng."""
    if not a.canh:
        ds, kho = doc_mang(a.agent)["canh"], doc_kho(a.agent)["canh"]
        cu = [(c, x) for c in ds for x in can_soat(c)]
        for c, x in cu:
            print(f"  {c['id']}: {x}")
        print(f"{a.agent}: {len({c['id'] for c, _ in cu})}/{len(ds)} cạnh cần soát lại; "
              f"{sum(not c.get('tep') for c in ds)} cạnh không dựa vào mã; thư viện {len(kho)} mục.")
        return
    if not (a.bang_chung or "").strip():
        raise Loi("soát phải có --bang-chung: đã đọc gì, thấy gì")
    with khoa(a.agent):
        mang = doc_mang(a.agent)
        c = co_canh(mang, a.canh)
        if not c:
            raise Loi(f"mạng không có cạnh {a.canh}")
        moi = []
        for t in ([dict(zip(("tep", "neo"), x.split("::", 1))) for x in a.tep] if a.tep else c.get("tep", [])):
            d = dau(t["tep"], t.get("neo"))
            if d is None:
                raise Loi(f"{t['tep']}: không có tệp, hoặc neo không xuất hiện đúng một lần. "
                          "Đặt lại bằng --tep '<tệp>::<chuỗi neo>', hoặc `cat` nếu cạnh hết đúng")
            moi.append({"tep": t["tep"], **({"neo": t["neo"]} if t.get("neo") else {}), "dau": d})
        if not moi:
            raise Loi("cạnh này chưa gắn tệp nào; thêm --tep '<tệp>::<chuỗi neo>'")
        if a.ghi_chu:
            c["ghi_chu"] = a.ghi_chu
        c.update(tep=moi, soat=dt.date.today().isoformat(), soat_boi=a.bang_chung)
        ghi_mang(a.agent, mang)
    print(f"Đã soát {a.canh}: {len(moi)} đoạn mã.")


def bay(a) -> None:
    """Không có --chua: liệt kê. Có --chua: người gọi đã đọc lại mã và xác nhận ghi chú còn đúng."""
    if not a.chua:
        ds = [b for b in doc_bay(a.agent) if not a.tep or any(t["tep"] == a.tep for t in b["tep"])]
        cu = [(b, bay_cu(b)) for b in ds]
        for b, vi in cu:
            if vi or a.tep:
                print(f"  dòng {b['dong']} [{b['trang_thai'] or 'chưa phân loại'}] {b['chu'][:150]}")
                for x in vi:
                    print(f"      SOÁT LẠI: {x}")
        print(f"{a.agent}/bay.md: {sum(bool(v) for _, v in cu)}/{len(ds)} ghi chú cần soát; "
              f"{sum(b['trang_thai'] == 'còn mở' for b in ds)} còn mở; {sum(not b['tep'] for b in ds)} không gắn mã.")
        return
    if not (a.bang_chung or "").strip():
        raise Loi("soát phải có --bang-chung: đã đọc gì, thấy gì")
    with khoa(a.agent):
        ds = doc_bay(a.agent)
        trung = [b for b in ds if a.chua in b["chu"]]
        if len(trung) != 1:
            raise Loi(f"«{a.chua}» có trong {len(trung)} ghi chú; cần đúng một")
        b = trung[0]
        if not b["tep"] or b["trang_thai"] not in TRANG_THAI:
            raise Loi(f"dòng {b['dong']} thiếu đuôi ⟦<{' / '.join(TRANG_THAI)}> | <tệp>::<chuỗi neo>⟧")
        ds_dau = [dau(t["tep"], t.get("neo")) for t in b["tep"]]
        for t, d in zip(b["tep"], ds_dau):
            if d is None:
                raise Loi(f"{t['tep']}: không có tệp, hoặc neo «{t.get('neo')}» không xuất hiện đúng một lần")
        so = {x["khoa"]: x["soat"] for x in ds if x["soat"]}  # dấu của ghi chú đã xoá hay đã sửa thì bỏ
        so[b["khoa"]] = {"ngay": dt.date.today().isoformat(), "boi": a.bang_chung, "dau": ds_dau}
        ghi_nguyen_khoi(NHO / a.agent / "bay.dau.json", json.dumps(so, ensure_ascii=False, indent=1) + "\n")
    print(f"Đã soát dòng {b['dong']}: {len(ds_dau)} đoạn mã.")


def giao(a) -> None:
    """In khối để phiên giao việc dán vào cuối đề bài: agent hay quên tự gọi `goi-y` (đo 2026-12-22: 0/2 việc)."""
    doc_mang(a.agent)
    lenh = f"python3 .claude/nao/nao.py du-doan --agent {a.agent} --ca {a.ca} --loai {a.loai}"
    nghia = ("nguyên nhân này được xác nhận" if a.loai == LOAI[0] else "cách này được QC cho ĐẠT ngay vòng đầu")
    print(f"## Gợi ý từ những lần trước (ca {a.ca})")
    goi_y(a)
    if (NHO / a.agent / "bay.md").exists():
        cu = [b for b in doc_bay(a.agent) if bay_cu(b)]
        if cu:
            print("Ghi chú trong bay.md mà mã đã đổi từ lần soát cuối, đọc mã trước khi tin:")
            for b in cu:
                print(f"  - dòng {b['dong']}: {b['chu'][:110]}")
    print(f"""
## Bắt buộc
0. Đọc mục lục ở trên, mở tối đa 3 dòng giống nghĩa nhất. Không dòng nào giống thì bỏ qua, đừng gượng.
1. TRƯỚC khi đọc mã, ghi 1 đến 3 dự đoán, mỗi dự đoán một lệnh. Phần trăm là khả năng {nghia}.
   {lenh} --canh <id ở trên> --tin <1-99>
   {lenh} --moi "<ý mới>" --tu "<tình huống>" --thu "<phép thử>" --tu-khoa "a,b" --tin <1-99>
   Chép nguyên từng lệnh, mỗi lần gọi Bash một lệnh: đặt lệnh vào biến hay thêm `cd` là bị chặn quyền. Chờ lệnh báo «Đã giữ» rồi mới đọc mã.
   Lệnh này ghi ngoài repo nên phiên chỉ đọc vẫn chạy được. Vẫn bị chặn thì ghi dự đoán vào báo cáo và nói rõ là bị chặn.
2. Gợi ý có thể đã cũ: kiểm lại với mã và git trước khi dựa vào.
3. Báo cáo có thêm hai dòng:
   Dự đoán: <id> <số>%, … → sau khi dò: <còn đứng, bị loại hay chưa rõ>
   Đã loại: <gì>, vì <lệnh → kết quả, hoặc tệp:dòng>. Không loại được gì thì ghi «chưa loại được gì».""")


def du_doan(a) -> None:
    if not 1 <= a.tin <= 99:
        raise Loi("--tin từ 1 đến 99 (phần trăm); 0 và 100 là không còn gì để học")
    with khoa(a.agent):
        mang = doc_mang(a.agent)
        moi = None
        if a.moi:
            if not (a.thu and a.tu_khoa and a.tu):
                raise Loi("--moi cần kèm --tu, --thu và --tu-khoa")
            canh = slug(a.moi)
            if co_canh(mang, canh) or co_canh(doc_kho(a.agent), canh):
                raise Loi(f"cạnh {canh} đã có trong mạng hay thư viện; dùng --canh {canh}")
            tu_khoa = [k.strip() for k in a.tu_khoa.split(",") if k.strip()]
            if not tu_khoa:
                raise Loi("--tu-khoa rỗng")
            moi = {"loai": a.loai, "tu": a.tu, "tu_khoa": tu_khoa, "den": a.moi, "thu": a.thu}
        else:
            canh = a.canh
            if not (co_canh(mang, canh) or co_canh(doc_kho(a.agent), canh)):
                raise Loi(f"không có cạnh {canh}; nguyên nhân mới thì dùng --moi")
        cu = tim(doc_cho(a.agent), "du_doan", a.ca, canh)
        if cu:
            raise Loi(f"ca {a.ca} đã đoán {canh} với {cu['tin']}%; không sửa dự đoán sau khi đã ghi")
        them_cho(a.agent, {"kieu": "du_doan", "ca": a.ca, "canh": canh, "tin": a.tin,
                           "ngay": dt.date.today().isoformat(), **({"moi": moi} if moi else {})})
    print(f"Đã giữ dự đoán: ca {a.ca}, {canh}, {a.tin}%. Giờ mới chạy phép thử.")


def loai(a) -> None:
    if not a.bang_chung.strip():
        raise Loi("loại phải có bằng chứng: lệnh kèm kết quả, hoặc tệp:dòng")
    with khoa(a.agent):
        ds = doc_cho(a.agent)
        if tim(ds, "loai", a.ca, a.canh):
            raise Loi(f"ca {a.ca} đã loại {a.canh}")
        if not tim(ds, "du_doan", a.ca, a.canh) and not (
                co_canh(doc_mang(a.agent), a.canh) or co_canh(doc_kho(a.agent), a.canh)):
            raise Loi(f"không có cạnh hay dự đoán {a.canh}")
        them_cho(a.agent, {"kieu": "loai", "ca": a.ca, "canh": a.canh, "bang_chung": a.bang_chung})
    print(f"Đã loại {a.canh}, chỉ trong ca {a.ca}. Trọng số giữ nguyên tới khi có người chấm.")


def ghi(a) -> None:
    duoc = NGUOI_CHAM.get(a.agent, NGUOI_CHAM_CHUNG)
    if a.nguoi_cham not in duoc:
        raise Loi(f"{a.nguoi_cham} không được chấm {a.agent}; người chấm: {', '.join(duoc)}")
    if not a.bang_chung.strip():
        raise Loi("chấm phải có bằng chứng")
    with khoa(a.agent):
        mang = doc_mang(a.agent)
        dd = tim(doc_cho(a.agent), "du_doan", a.ca, a.canh)
        if not dd:
            raise Loi(f"ca {a.ca} chưa có dự đoán cho {a.canh}: đoán sau khi biết kết quả thì không tính")
        kho = doc_kho(a.agent)
        c = co_canh(mang, a.canh)
        tu_kho = c is None and co_canh(kho, a.canh)
        c = c or tu_kho
        if tim(doc_cho(a.agent), "cham", a.ca, a.canh) or (c and any(d["ca"] == a.ca for d in c["du_doan"])):
            raise Loi(f"ca {a.ca}, {a.canh} đã chấm rồi")
        if c is None:
            c = {"id": a.canh, **dd["moi"], "dung": 0, "sai": 0, "lan_cuoi": "", "nguon": f"ca {a.ca}", "du_doan": []}
            mang["canh"].append(c)
        hom_nay = dt.date.today().isoformat()
        c[a.ket_qua] += 1
        c["lan_cuoi"] = hom_nay
        c["du_doan"] = (c["du_doan"] + [{"ca": a.ca, "ngay": dd["ngay"], "tin": dd["tin"], "ket_qua": a.ket_qua,
                                         "nguoi_cham": a.nguoi_cham, "bang_chung": a.bang_chung}])[-GIU_DU_DOAN:]
        if tu_kho and a.ket_qua == "dung":  # điều đã cất lại đúng: đưa về mạng
            c.pop("cat", None)
            mang["canh"].append(c)
            ghi_mang(a.agent, mang)
            kho["canh"].remove(c)
        if tu_kho:
            ghi_kho(a.agent, kho)
        else:
            ghi_mang(a.agent, mang)
        them_cho(a.agent, {"kieu": "cham", "ca": a.ca, "canh": a.canh, "ket_qua": a.ket_qua})
    print(f"{a.canh}: đúng {c['dung']}, sai {c['sai']}, trọng số {trong_so(c, dt.date.today()):.2f}. "
          "Bộ não trong repo đã đổi: chạy `shield check` sau bước này.")


def diem(a) -> None:
    ds = [d for c in doc_mang(a.agent)["canh"] + doc_kho(a.agent)["canh"] for d in c["du_doan"]]
    if not ds:
        print(f"{a.agent}: chưa có dự đoán nào được chấm.")
        return
    n = len(ds)
    trung = sum(d["ket_qua"] == "dung" for d in ds)
    tin = sum(d["tin"] for d in ds) / n
    brier = sum((d["tin"] / 100 - (d["ket_qua"] == "dung")) ** 2 for d in ds) / n
    print(f"{a.agent}: {n} dự đoán, trúng {trung} ({100 * trung / n:.0f}%), tự tin trung bình {tin:.0f}%, "
          f"Brier {brier:.2f} (0 là hoàn hảo, 0,25 là đoán bừa 50%).")
    lech = tin - 100 * trung / n
    if n < 10:
        print("Dưới 10 dự đoán: chưa kết luận được là quá tự tin hay không.")
    elif abs(lech) >= 15:
        print("Đang quá tự tin." if lech > 0 else "Đang quá dè dặt.")


def don(a) -> None:
    """Bỏ khỏi hàng chờ: ca đã chấm và mọi thứ quá --ngay ngày. Không đụng mang.json."""
    han = time.time() - a.ngay * 86400
    with khoa(a.agent):
        ds = doc_cho(a.agent)
        xong = {(v["ca"], v["canh"]) for v in ds if v.get("kieu") == "cham"}
        giu = [v for v in ds if v["t"] >= han and (v.get("ca"), v.get("canh")) not in xong]
        if len(giu) != len(ds):
            ghi_nguyen_khoi(thu_muc_cho() / f"{a.agent}.jsonl",
                            "".join(json.dumps(v, ensure_ascii=False) + "\n" for v in giu))
    print(f"Bỏ {len(ds) - len(giu)} mục, còn {len(giu)}.")
    for v in giu:
        if v["kieu"] == "du_doan":
            print(f"  chờ chấm: ca {v['ca']}, {v['canh']}, {v['tin']}% ({v['ngay']})")
        elif v["kieu"] == "tho":
            print(f"  ghi thô: {v['chu'][:120]!r}")


# ---------- hook ----------

def loi_nap(agent: str) -> str:
    """Phần cố định nạp lúc bắt đầu. Hook không nhận được đề bài nên không gợi ý theo tình huống ở đây."""
    lenh = f"python3 '{Path(__file__).resolve()}'"
    return ((NHO / agent / "goc-nhin.md").read_text(encoding="utf-8").strip() + f"""

Việc nhỏ, rõ: làm thẳng, bỏ qua phần dưới. Lỗi khó hay có nhiều cách làm:
1. {lenh} goi-y --agent {agent} --ca <mã ca> "<tình huống>"
2. Đoán TRƯỚC khi thử: … du-doan --agent {agent} --ca <mã ca> --canh <id> --tin <1-99>
   (ý mới: --moi "<ý>" --tu "<tình huống>" --thu "<phép thử>" --tu-khoa "a,b" thay cho --canh)
3. Loại bằng bằng chứng: … loai --agent {agent} --ca <mã ca> --canh <id> --bang-chung "<lệnh → kết quả>"
4. Báo cáo nêu mã ca, dự đoán, điều đã loại. Không tự chấm mình.""")


def nhac_sua_tep(vao: dict) -> str:
    """Tệp vừa sửa làm ghi chú nào hết chắc? Mỗi ghi chú nhắc một lần mỗi phiên."""
    p = Path(str((vao.get("tool_input") or {}).get("file_path") or "")).resolve()
    if not p.is_relative_to(GOC):
        return ""
    tep = str(p.relative_to(GOC))
    phien = re.sub(r"[^A-Za-z0-9_-]", "", str(vao.get("session_id") or ""))[:64] or "khong-ro"
    so = thu_muc_cho() / f"nhac-{phien}.txt"
    da = set(so.read_text(encoding="utf-8").split()) if so.exists() else set()
    ra = []
    for d in sorted(NHO.glob("*/bay.dau.json")):
        for b in doc_bay(d.parent.name):
            vi = [x for x in bay_cu(b) if b["soat"] and x.startswith(tep + " ")]
            if vi and b["khoa"] not in da:
                ra.append(f"- {d.parent.name}/bay.md dòng {b['dong']} [{b['trang_thai']}]: {b['chu'][:220]}")
                da.add(b["khoa"])
    if not ra:
        return ""
    so.write_text("\n".join(sorted(da)) + "\n", encoding="utf-8")
    return (f"Lần sửa {tep} vừa chạm đoạn mã mà các ghi chú sau dựa vào. Kiểm xem bản sửa có vướng điều ghi chú cảnh báo không, "
            "và ghi chú còn đúng không. Nêu các dòng hết đúng trong báo cáo.\n" + "\n".join(ra[:8]))


def hook(a) -> None:
    """Hook không bao giờ được làm hỏng hay chặn agent: lỗi gì cũng thoát 0."""
    try:
        vao = json.load(sys.stdin)
        if a.luc == "sua-tep":
            chu = nhac_sua_tep(vao)
            if chu:
                print(json.dumps({"hookSpecificOutput": {"hookEventName": "PostToolUse", "additionalContext": chu}},
                                 ensure_ascii=False))
            return
        agent = ten_hop_le(str(vao.get("agent_type") or ""))
        if not (NHO / agent / "goc-nhin.md").exists():
            return
        if a.luc == "bat-dau":
            print(json.dumps({"hookSpecificOutput": {"hookEventName": "SubagentStart",
                                                     "additionalContext": loi_nap(agent)}}, ensure_ascii=False))
        elif not vao.get("stop_hook_active"):
            chu = str(vao.get("last_assistant_message") or "").strip()
            if chu:
                with khoa(agent):
                    them_cho(agent, {"kieu": "tho", "chu": chu[:TRAN_THO]})
    except Exception as e:  # noqa: BLE001
        print(f"nao.py hook: {type(e).__name__}: {e}", file=sys.stderr)


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Bộ não riêng của từng agent")
    con = p.add_subparsers(dest="lenh", required=True)

    def lenh(ten, ham, giup, ca=True):
        q = con.add_parser(ten, help=giup)
        q.set_defaults(ham=ham)
        q.add_argument("--agent", required=True, type=str)
        if ca:
            q.add_argument("--ca", required=True, help="mã ca: AC-n hoặc tên ngắn, một ca một mã")
        return q

    q = lenh("goi-y", goi_y, "nên thử gì trước", ca=False)
    q.add_argument("--ca", help="bỏ qua điều đã loại trong ca này")
    q.add_argument("--loai", choices=LOAI)
    q.add_argument("--so", type=int, default=3)
    q.add_argument("tinh_huong")
    q = lenh("mo", mo, "xem đủ các cạnh chọn từ mục lục", ca=False)
    q.add_argument("--canh", required=True, help="một hay nhiều id, cách nhau bằng dấu phẩy")
    q = lenh("giao", giao, "khối dán vào cuối đề bài khi giao việc")
    q.add_argument("--loai", choices=LOAI, default=LOAI[0])
    q.add_argument("--so", type=int, default=3)
    q.add_argument("tinh_huong")
    q = lenh("du-doan", du_doan, "ghi dự đoán trước khi thử")
    g = q.add_mutually_exclusive_group(required=True)
    g.add_argument("--canh")
    g.add_argument("--moi", help="nguyên nhân hay cách làm chưa có trong mạng")
    q.add_argument("--tin", type=int, required=True, help="phần trăm chắc chắn, 1-99")
    q.add_argument("--loai", choices=LOAI, default=LOAI[0])
    q.add_argument("--tu", help="tình huống (kèm --moi)")
    q.add_argument("--thu", help="phép thử (kèm --moi)")
    q.add_argument("--tu-khoa", help="cách nhau bằng dấu phẩy (kèm --moi)")
    q = lenh("loai", loai, "loại một giả thuyết trong ca, có bằng chứng")
    q.add_argument("--canh", required=True)
    q.add_argument("--bang-chung", required=True)
    q = lenh("ghi", ghi, "người chấm ghi đúng/sai, mạng học")
    q.add_argument("--canh", required=True)
    q.add_argument("--ket-qua", choices=("dung", "sai"), required=True)
    q.add_argument("--nguoi-cham", required=True)
    q.add_argument("--bang-chung", required=True)
    lenh("diem", diem, "dự đoán trúng bao nhiêu, có quá tự tin không", ca=False)
    q = lenh("soat", soat, "liệt kê cạnh có mã đã đổi; kèm --canh để xác nhận còn đúng", ca=False)
    q.add_argument("--canh")
    q.add_argument("--bang-chung")
    q.add_argument("--tep", action="append", help="'<tệp>' hoặc '<tệp>::<chuỗi neo>'; lặp lại được")
    q.add_argument("--ghi-chu", help="thay dòng lưu ý của cạnh")
    q = lenh("bay", bay, "ghi chú trong bay.md có mã đã đổi; kèm --chua để xác nhận một ghi chú còn đúng", ca=False)
    q.add_argument("--tep", help="chỉ xem ghi chú dựa vào tệp này")
    q.add_argument("--chua", help="chuỗi chỉ có trong ghi chú cần xác nhận")
    q.add_argument("--bang-chung")
    q = lenh("lay-ra", lay_ra, "đưa một mục từ thư viện về mạng", ca=False)
    q.add_argument("--canh", required=True)
    q.add_argument("--bang-chung", required=True)
    q = lenh("cat", cat, "cất một cạnh vào thư viện", ca=False)
    q.add_argument("--canh", required=True)
    q.add_argument("--ly-do", required=True)
    q = lenh("thu-vien", thu_vien, "xem hay tìm trong thư viện", ca=False)
    q.add_argument("tinh_huong", nargs="?")
    q = lenh("don", don, "dọn hàng chờ", ca=False)
    q.add_argument("--ngay", type=int, default=30)
    q = con.add_parser("hook", help="gọi từ .claude/settings.json")
    q.set_defaults(ham=hook)
    q.add_argument("luc", choices=("bat-dau", "ket-thuc", "sua-tep"))

    a = p.parse_args(argv)
    try:
        if getattr(a, "agent", None) is not None:
            ten_hop_le(a.agent)
        a.ham(a)
    except Loi as e:
        print(f"nao: {e}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
