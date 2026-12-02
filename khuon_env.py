#!/usr/bin/env python3
"""khuon_env.py — FR-141 đến FR-146: khuôn đầu ra chung của bộ đọc env (đề xuất 26/11 §6) và bộ chuyển vào lõi so kiem_env.check().

Chỉ dùng cho Project khác ClassForMe. ClassForMe giữ đường cũ (jig_check.scan_sources, khuôn `cfm` viết trong mã), không qua tệp này.

  tu_node(doc_env_node.doc(...), repo, khuon)  →  một bản theo khuôn chung (phien_ban 1): bien{bat_buoc, mac_dinh, mac_dinh_ngam, kieu, cho, cach, tin_cay}
  vao_kiem({repo: bản}, nguon_ngoai)           →  (code, merge, ngoai) đúng đầu vào của kiem_env.check
  hau_kiem(ket_qua, ban, khuon_repo)           →  rút biến bắt buộc thiếu và mặc định chỉ đúng ở local sang hai nhóm ⚠ (không chặn, Phương 26/11 câu 2),
                                                  thêm hai nhóm thông tin so với .env.example

Không bao giờ có value của tệp secret: bản chung chỉ có tên, chỗ đọc, mặc định viết trong mã (tên bí mật thì «…»).
"""
from __future__ import annotations

import re
from types import SimpleNamespace

import kiem_env as K

PHIEN_BAN = 1
KIEU = {"so": "int", "bool": "bool", "url": "url", "danh_sach": "list", "json": "json"}  # chỉ để hiện; lõi so không kiểm kiểu của Node (chưa đo)
NHOM_CANH_BAO = {"bat_buoc_thieu": "bat_buoc_canh_bao", "mac_dinh_local": "mac_dinh_local_canh_bao"}  # ❌ của khuôn cfm → ⚠ của khuôn node
NHAN_REPO = {"co_the": "", "mot_phan": "mot_phan"}  # nhãn trên màn: «partial» cho web build-time
SO_SANH = ("node", "web")  # khuôn Jig so được ở 1.21
VITE_SAN = {"BASE_URL", "MODE", "DEV", "PROD", "SSR"}  # import.meta.env của Vite tự đặt lúc dựng, không phải biến môi trường (đo trên edu-ai 27/11)


def tu_node(k: dict, repo: str, khuon: str = "node") -> dict:
    """Kết quả doc_env_node.doc() của một repo (có thể nhiều package.json) → một bản theo khuôn chung. Biến chỉ đọc ở tệp công cụ (vite.config…) bỏ.
    Khuôn web (Vite, build-time): chỉ tên. Bắt buộc, mặc định không lấy, vì trình duyệt không có tiến trình đọc env lúc chạy (Phương 26/11 câu 1)."""
    bien, dong, mau, khung = {}, [], {}, []
    chi_ten = khuon == "web"
    for d in k.get("dich") or []:
        for b in d.get("bien") or []:
            if b.get("chi_cong_cu") or b["ten"] in VITE_SAN and set(b.get("cach") or []) <= {"import.meta.env"}:
                continue
            ten = b["ten"]
            x = bien.setdefault(ten, {"bat_buoc": False, "mac_dinh": None, "mac_dinh_ngam": None, "kieu": None, "cho": [], "cach": [], "tin_cay": "doan" if chi_ten else "chac"})
            if not chi_ten:
                if b.get("bat_buoc"):
                    moi = f"khi:{b['dieu_kien']}" if b.get("dieu_kien") else True
                    x["bat_buoc"] = True if True in (x["bat_buoc"], moi) else moi
                if b.get("mac_dinh") is not None and x["mac_dinh"] is None:
                    x["mac_dinh"] = "…" if K.SECRET_RE.search(ten) else str(b["mac_dinh"])
                x["kieu"] = x["kieu"] or KIEU.get(b.get("kieu") or "")
            x["cho"] += [v for v in b.get("vi_tri") or [] if v not in x["cho"]]
            x["cach"] += [c for c in b.get("cach") or [] if c not in x["cach"]]
        for z in d.get("khong_xac_dinh") or []:
            m = re.search(r"['\"`]([A-Z][A-Z0-9_]*_)['\"`]", z.get("ma") or "")
            dong.append({"tien_to": m.group(1) if m else "", "cho": z.get("vi_tri", ""), "mau": z.get("ma", "")[:120]})
        for f, ten in (d.get("khai") or {}).items():
            mau[f] = list(ten)
    return {"phien_ban": PHIEN_BAN, "repo": repo, "ngon_ngu": "node", "khuon": khuon, "khung": khung, "bien": dict(sorted(bien.items())), "dong": dong[:50],
            "mau_env": mau, "loi": ["cut: too many files"] if k.get("cat") else []}


def la_ngoai(ten: str, nguon_ngoai) -> bool:
    """Tiền tố khai tay trong du-an.json (Phương 26/11 câu 3): «DB_», «REDIS_*» là tiền tố, tên đầy đủ thì khớp đúng tên."""
    for p in nguon_ngoai or ():
        p = str(p).strip()
        if not p:
            continue
        if p.endswith("*"):
            p = p[:-1]
            if ten.startswith(p):
                return True
        elif p.endswith("_"):
            if ten.startswith(p):
                return True
        elif ten == p:
            return True
    return False


def vao_kiem(ban: dict, nguon_ngoai=()) -> tuple:
    """{repo: bản chung} → (code, merge, ngoai) cho kiem_env.check. Bắt buộc KHÔNG vào code[t][1]: lõi so xếp nó ❌ chặn, còn khuôn node chỉ ⚠ (hau_kiem)."""
    code = {}
    merge = SimpleNamespace(condition={}, by_flag={}, default={}, kind={}, implicit={}, stream_tg=set(), has={}, stream={}, khuon="node")
    ngoai = set()
    for repo, b in ban.items():
        code[repo] = (set(b["bien"]), set())
        for ten, x in b["bien"].items():
            if isinstance(x["bat_buoc"], str) and x["bat_buoc"].startswith("khi:"):
                merge.condition.setdefault(repo, set()).add(ten)
            if x["mac_dinh"] is not None:
                merge.default.setdefault(repo, {})[ten] = x["mac_dinh"] if x["mac_dinh"] != "" else "''"
            elif x["mac_dinh_ngam"]:
                merge.implicit.setdefault(repo, {})[ten] = x["mac_dinh_ngam"]
            if la_ngoai(ten, nguon_ngoai):
                ngoai.add(ten)
    return code, merge, ngoai


def hau_kiem(r: dict, b: dict) -> dict:
    """Một repo sau kiem_env.check: biến bắt buộc (bat_buoc true) mà env không đặt rời nhóm thường sang ⚠ bat_buoc_canh_bao;
    mac_dinh_local sang ⚠ mac_dinh_local_canh_bao. Hai nhóm thông tin so với .env.example. Không đổi nhóm nào khác."""
    bat = {t for t, x in b["bien"].items() if x["bat_buoc"] is True}
    r = dict(r)
    can = []
    for g in ("khong_mac_dinh", "thieu_so_tham_chieu", "bi_mat_rong", "bat_buoc_thieu"):
        giu = []
        for v in r.get(g) or []:
            (can if str(v).split(" ")[0] in bat else giu).append(v)
        r[g] = giu
    r["bat_buoc_canh_bao"] = sorted(dict.fromkeys(can))
    r["mac_dinh_local_canh_bao"], r["mac_dinh_local"] = list(r.get("mac_dinh_local") or []), []
    r["bat_buoc_thieu"] = []
    khai = {t for ds in b["mau_env"].values() for t in ds}
    if khai:
        r["khai_khong_doc"] = sorted(khai - set(b["bien"]))
        r["doc_khong_khai"] = sorted(set(b["bien"]) - khai)
    return r
