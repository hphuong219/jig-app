"""state.py: độc lập, bậc, hiệu lực, trạng thái dẫn xuất (SPEC §6). Toàn hàm thuần.

Đầu vào là dict biên lai đã đúc và dict đơn vị; không đọc đĩa.
"""
from __future__ import annotations

from .model import DOC_SOURCES

BLAST_TAGS = {"trigger-table", "money", "external", "auth"}


def independent(r1: dict, r2: dict) -> bool:
    """Hai biên lai độc lập: nguồn rời nhau, người phát khác, không cùng fixture tự viết, không cùng là DOC.

    vd: state(db-song,dua,agent A) × arch(schema,agent B) → True; arch(DOC) × reviewer(DOC) → False
    """
    if set(r1.get("sources", [])) & set(r2.get("sources", [])):
        return False
    if r1.get("by") == r2.get("by"):
        return False
    if r1.get("fixture_origin") == "tu-viet" and r2.get("fixture_origin") == "tu-viet":
        return False
    if r1.get("kind") == "DOC" and r2.get("kind") == "DOC":
        return False
    # Hai phép đo trên HAI HỆ KHÁC NHAU không ghép cặp — và cũng không mâu thuẫn được với nhau.
    # `he_do` là danh tính hệ được đo (`SHIELD_TARGET` lúc đúc). Đo 2026-09-11: một kịch bản rơi từ
    # cụm Mac sang cụm 203 khi đường hầm chết, vẫn thoát 0/1 như thường; hai «nguồn độc lập» nhìn
    # hai hệ khác nhau thì độ độc lập ấy không nói gì về hệ nào cả. Biên lai không khai `he_do`
    # (sổ cũ, hoặc DOC đọc mã) không bị chặn bởi luật này.
    h1, h2 = r1.get("he_do"), r2.get("he_do")
    if h1 and h2 and h1 != h2:
        return False
    return True


def tier(unit: dict, all_receipts: list[dict], signed_override: bool = False) -> int:
    """Bậc do máy xếp.  vd: type AD → 1; AC không touches → 2; P → 3; AC từng BÁC → 1"""
    if signed_override and unit.get("tier_override", 0) in (1, 2, 3):
        return int(unit["tier_override"])
    t = unit.get("type")
    touches = set(unit.get("touches", []))
    if t in ("AD", "C"):
        return 1
    if t == "X" and "auth" in touches:
        return 1
    if touches & BLAST_TAGS:
        return 1
    if any(r.get("unit") == unit.get("id") and r.get("verdict") == "BAC" for r in all_receipts):
        return 1
    if t == "P":
        return 3
    return 2


def is_valid(r: dict, unit_tier: int, round_now: int, scope_hash_now: str) -> bool:
    """Biên lai còn hiệu lực ở vòng round_now.

    vd: DO bậc 1 vòng 4, round_now 5 → False; DOC vòng 4, scope không đổi, round_now 5 → True
    """
    rr = int(r.get("round", 0))
    if r.get("lens") == "machine":
        return rr == round_now
    if r.get("kind") == "DO" and unit_tier == 1:
        return rr == round_now
    if round_now - rr >= 2:
        return False
    sh = r.get("scope_hash")
    if sh is not None and scope_hash_now is not None and sh != scope_hash_now:
        return False
    return True


def _no_doc_source(r: dict) -> bool:
    return not (set(r.get("sources", [])) & DOC_SOURCES)


def pair_ok(unit_tier: int, giu: list[dict]) -> bool:
    """Có cặp đúng bậc trong tập biên lai GIỮ còn hiệu lực không.

    vd: bậc 1, [DO state ngoài-gói, DOC arch] → True; bậc 2, [DO persona, machine] → True; bậc 3, [machine reproduced] → True
    """
    if unit_tier == 3:
        return any(r.get("lens") == "machine" and r.get("mint") == "reproduced" for r in giu)
    if unit_tier == 2:
        dos = [r for r in giu if r.get("kind") == "DO" and _no_doc_source(r)]
        machines = [r for r in giu if r.get("lens") == "machine"]
        return any(independent(a, b) for a in dos for b in machines)
    for i, a in enumerate(giu):
        for b in giu[i + 1:]:
            if not independent(a, b):
                continue
            if "DO" not in (a.get("kind"), b.get("kind")):
                continue
            if _no_doc_source(a) or _no_doc_source(b):
                return True
    return False


def _order_key(r: dict) -> tuple:
    return (int(r.get("round", 0)), str(r.get("minted_at", "")), int(str(r.get("id", "R-0-0")).split("-")[-1]))


def derive_state(unit: dict, receipts: list[dict], open_debt: bool, round_now: int,
                 scope_hash_now: str, all_receipts: list[dict] | None = None) -> dict:
    """Trạng thái dẫn xuất của một đơn vị.

    vd: AD-7 có DO BÁC vòng 4, chưa nợ → {"state":"BI_BAC","tier":1,...}
        thêm dòng nợ → "NO"; vòng 5 có DOC arch + DO state GIỮ độc lập → "DA_KIEM"
    """
    all_receipts = all_receipts if all_receipts is not None else receipts
    t = tier(unit, all_receipts)
    mine = [r for r in receipts if r.get("unit") == unit.get("id")]
    valid = [r for r in mine if is_valid(r, t, round_now, scope_hash_now)]
    evid = [r for r in valid if r.get("kind") in ("DO", "DOC")]
    ky = [r for r in valid if r.get("kind") == "KY"]
    giu = [r for r in evid if r.get("verdict") == "GIU"]
    bac = [r for r in evid if r.get("verdict") == "BAC"]
    chuaro = [r for r in evid if r.get("verdict") == "CHUA_RO"]
    detail = {"tier": t, "valid": len(valid), "giu": len(giu), "bac": len(bac), "chuaro": len(chuaro),
              "lenses_ok": sorted({r.get("lens") for r in giu} | {"human" for _ in ky}), "missing_needs": []}

    if any(r.get("verdict") == "MAU_THUAN" for r in evid):
        return {"state": "MAU_THUAN", **detail}
    # Mâu thuẫn thật: cùng snapshot, hai nguồn độc lập, cùng ĐO hoặc cùng câu khẳng định mà GIỮ ≠ BÁC.
    # ĐỌC "schema có UNIQUE" + ĐO "đua ra 2 dòng" KHÔNG mâu thuẫn: đó là ca BỊ_BÁC mẫu.
    for a in giu:
        for b in bac:
            same_snap = a.get("snapshot") == b.get("snapshot")
            same_kind_do = a.get("kind") == "DO" and b.get("kind") == "DO"
            same_claim = a.get("claim") == b.get("claim")
            if same_snap and independent(a, b) and (same_kind_do or same_claim):
                return {"state": "MAU_THUAN", **detail}

    newest_giu = max((_order_key(r) for r in giu), default=None)
    b_newer = [r for r in bac if newest_giu is None or _order_key(r) > newest_giu]

    # Một BÁC VỪA TÁI HIỆN LẠI Ở CHÍNH VÒNG NÀY thì còn hiệu lực, bất kể thứ tự đúc.
    #
    # Vì sao không để mỗi phép so thứ tự: thứ tự trả lời câu «cái nào ghi sau», còn câu cần trả lời
    # là «bất biến còn bị phá không» — và `receipt mint` đã trả lời câu ấy bằng cách CHẠY LẠI lệnh
    # tái hiện, ghi kết quả vào `mint`. Đo 2026-09-10: đúc 405 biên lai probe GIỮ (lớp 1 đọc catalog,
    # lớp 2 đua ghi) làm 16 đơn vị rời khỏi BI_BAC sang DA_KIEM/MOT_NGUON, trong đó bảy BÁC vẫn
    # `mint = "reproduced"` ngay tại vòng ấy — tức lỗi còn nguyên mà sổ đã coi là xong. Nặng nhất là
    # năm phát hiện của lăng kính `edge` về ký tự \x00 làm Postgres đổ 500.
    #
    # Chúng KHÔNG mâu thuẫn với các biên lai GIỮ kia: probe hỏi «ràng buộc có được khai không», BÁC
    # hỏi «tuyến có đổ với đầu vào hỏng không». Hai câu khác nhau nên nhánh MAU_THUAN ở trên cố ý
    # không bắt. Nhưng «khác câu hỏi» không có nghĩa là «đã sửa».
    #
    # Tự khỏi khi lỗi được sửa thật: lệnh tái hiện thôi thoát 1 thì `mint` thành `contradicted` hoặc
    # `failed`, không còn lọt vào đây nữa.
    b_con_song = [r for r in bac
                  if int(r.get("round", 0)) == round_now and r.get("mint") == "reproduced"]
    if b_newer or b_con_song:
        return {"state": "NO" if open_debt else "BI_BAC", **detail}

    if not giu:
        # CHUA_RO có hạn một vòng: biên lai CHUA_RO cũ hơn vòng hiện tại (kể cả đã hết hiệu lực) đòi nợ.
        chuaro_all = [r for r in mine if r.get("verdict") == "CHUA_RO" and r.get("kind") in ("DO", "DOC")]
        if any(round_now - int(r.get("round", round_now)) >= 1 for r in chuaro_all):
            return {"state": "NO" if open_debt else "BI_BAC", "expired_chuaro": True, **detail}
        if chuaro:
            return {"state": "CHUA_RO", **detail}
        return {"state": "CHUA_CO", **detail}

    needs = set(unit.get("needs", []))
    have = set(detail["lenses_ok"])
    detail["missing_needs"] = sorted(needs - have)
    if pair_ok(t, giu) and not detail["missing_needs"]:
        return {"state": "DA_KIEM", **detail}
    return {"state": "MOT_NGUON", **detail}


def missing_for(unit: dict, unit_tier: int, giu: list[dict], missing_needs: list[str]) -> list[str]:
    """Liệt kê biên lai còn thiếu để đơn vị lên DA_KIEM (dùng cho `shield next`)."""
    out: list[str] = []
    has_do_free = any(r.get("kind") == "DO" and _no_doc_source(r) for r in giu)
    has_machine = any(r.get("lens") == "machine" for r in giu)
    if unit_tier == 1:
        if not has_do_free:
            out.append("một biên lai ĐO từ lăng kính không dính gói/tài liệu (DB sống, trình duyệt, đua, dữ liệu ngoài)")
        if len(giu) < 2 or not pair_ok(1, giu):
            out.append("một biên lai độc lập thứ hai (nguồn thô khác, người phát khác)")
    elif unit_tier == 2:
        if not has_do_free:
            out.append("một biên lai ĐO từ lăng kính không dính gói/tài liệu")
        if not has_machine:
            out.append("một biên lai từ bộ dò (lens machine)")
    else:
        if not has_machine:
            out.append("bộ dò tự đúc (lens machine, mint reproduced)")
    for m in missing_needs:
        out.append(f"biên lai từ lăng kính bắt buộc '{m}'")
    return out
