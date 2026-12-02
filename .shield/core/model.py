"""model.py: schema + validate cho đơn vị, lăng kính, khẳng định, biên lai, sự kiện nợ (SPEC §1,2,4,5,7).

Mỗi hàm validate_* trả list lỗi (rỗng = hợp lệ), thông điệp tiếng Việt.
"""
from __future__ import annotations

import re
from pathlib import Path

from . import util

UNIT_TYPES = ("AC", "AD", "C", "S", "P", "X", "M", "L")
UNIT_ID_RE = re.compile(r"^(AC|AD|C|S|P|X|M|L)-[A-Za-z0-9._-]+$")
SOURCES = {"ma", "schema", "db-song", "trinh-duyet", "persona", "dua", "git", "ban-sao",
           "tai", "du-lieu-ngoai", "nguoi-ky", "goi", "tai-lieu"}
KINDS = ("DO", "DOC", "SUY", "KY")
VERDICTS = ("GIU", "BAC", "CHUA_RO", "MAU_THUAN")
CLAIM_VERDICTS = ("GIU", "BAC", "CHUA_RO")
STATES = ("CHUA_CO", "MOT_NGUON", "DA_KIEM", "BI_BAC", "NO", "MAU_THUAN", "CHUA_RO")
TOUCH_TAGS = {"trigger-table", "money", "external", "auth"}
FIXTURE_ORIGINS = ("ngoai", "tu-viet", "khong-dung")
MINT_RESULTS = ("reproduced", "failed", "contradicted", "signed")
# `so:` là chính sổ — `shield tai-do` chạy lại lệnh tái hiện cũ, không agent, không người.
BY_RE = re.compile(r"^(agent:[^@\s]+@[^\s]+|nguoi:\S.*|so:[^@\s]+@[^\s]+)$")
DOC_SOURCES = {"goi", "tai-lieu"}

# `runner` nói AI chạy lăng kính: "agent" thì panel spawn, "script" thì bộ dò tự chạy, "nguoi" thì
# chờ chữ ký. Thiếu trường này thì `machine` (covers rỗng) bị đếm nhầm là lăng kính SĂN, và
# BATCHES.md bảo panel spawn `shield-catalog` — một agent không tồn tại.
BUILTIN_LENSES = [
    {"id": "machine", "agent": "shield-catalog", "sources": ["ma"], "covers": [], "writes": False,
     "namespace": "machine", "runner": "script"},
    {"id": "human", "agent": "authority", "sources": ["nguoi-ky"], "covers": [], "writes": False,
     "namespace": "human", "runner": "nguoi"},
]


def _is_list_of_str(v) -> bool:
    return isinstance(v, list) and all(isinstance(x, str) for x in v)


def validate_unit(u: dict) -> list[str]:
    """vd: {"id":"AD-7","type":"AD","round_born":2,"receipt_cmd":"x"} thiếu falsifier → ["AD-7: AD/L cần falsifier"]"""
    errs: list[str] = []
    uid = str(u.get("id", "?"))
    if not UNIT_ID_RE.match(uid):
        errs.append(f"{uid}: id sai dạng (AC|AD|C|S|P|X|M|L)-<tên>")
    t = u.get("type")
    if t not in UNIT_TYPES:
        errs.append(f"{uid}: type phải thuộc {UNIT_TYPES}")
    elif not uid.startswith(t + "-"):
        errs.append(f"{uid}: tiền tố id không khớp type {t}")
    if not isinstance(u.get("round_born"), int) or u["round_born"] < 1:
        errs.append(f"{uid}: round_born phải là số nguyên ≥ 1")
    if not str(u.get("receipt_cmd", "")).strip():
        errs.append(f"{uid}: thiếu receipt_cmd (lệnh tạo biên lai là bắt buộc)")
    if t in ("AD", "L") and not str(u.get("falsifier", "")).strip():
        errs.append(f"{uid}: AD/L cần falsifier")
    if "scope" in u and not _is_list_of_str(u["scope"]):
        errs.append(f"{uid}: scope phải là danh sách glob")
    if "needs" in u and not _is_list_of_str(u["needs"]):
        errs.append(f"{uid}: needs phải là danh sách lens id")
    touches = u.get("touches", [])
    if not _is_list_of_str(touches) or not set(touches) <= TOUCH_TAGS:
        errs.append(f"{uid}: touches chỉ nhận {sorted(TOUCH_TAGS)}")
    if "candidate" in u and not isinstance(u["candidate"], bool):
        errs.append(f"{uid}: candidate phải là bool")
    to = u.get("tier_override", 0)
    if not isinstance(to, int) or to not in (0, 1, 2, 3):
        errs.append(f"{uid}: tier_override phải là 0..3")
    return errs


def validate_lens(l: dict) -> list[str]:
    errs: list[str] = []
    lid = str(l.get("id", "?"))
    if not re.match(r"^[a-z][a-z0-9_-]*$", lid):
        errs.append(f"lens {lid}: id chỉ gồm chữ thường, số, gạch")
    src = l.get("sources", [])
    if not _is_list_of_str(src) or not src or not set(src) <= SOURCES:
        errs.append(f"lens {lid}: sources phải là tập con khác rỗng của {sorted(SOURCES)}")
    cov = l.get("covers", [])
    if not _is_list_of_str(cov) or not set(cov) <= set(UNIT_TYPES):
        errs.append(f"lens {lid}: covers chỉ nhận loại đơn vị {UNIT_TYPES}")
    if not isinstance(l.get("writes", False), bool):
        errs.append(f"lens {lid}: writes phải là bool")
    mode = l.get("mode")
    if mode is not None and mode not in ("phu", "san"):
        errs.append(f"lens {lid}: mode chỉ nhận 'phu' (phủ, có bảng đơn vị) hoặc 'san' (săn, tự do, cấm PACK)")
    if mode == "san" and cov:
        errs.append(f"lens {lid}: lăng kính săn không được khai covers, nó không phủ ai cả")
    runner = l.get("runner", "agent")
    if runner not in ("agent", "script", "nguoi"):
        errs.append(f"lens {lid}: runner chỉ nhận 'agent' (panel spawn), 'script' (bộ dò tự chạy), 'nguoi' (người ký)")
    return errs


def lens_mode(l: dict) -> str:
    """Chế độ lăng kính: 'phu' khi có covers hoặc khai rõ, 'san' khi không phủ ai.
    vd: {"covers":["AD"]} → "phu"; {"covers":[]} → "san"
    """
    m = l.get("mode")
    if m in ("phu", "san"):
        return m
    return "phu" if l.get("covers") else "san"


def _kiem_pham_vi(uid, kind: str | None, verdict: str | None, c: dict) -> list[str]:
    """«Sạch» phải nói ĐÃ SOI BAO NHIÊU TRÊN TỔNG BAO NHIÊU, và đếm tổng bằng cách nào.

    Một phát hiện sai thì người đọc mở file ra là thấy. Một chữ «sạch» sai thì KHÔNG AI đi kiểm —
    nó là lời mời ngừng nhìn. Mà để nói sạch đúng nghĩa thì phải phủ hết, còn cái người/agent
    thật sự làm gần như luôn là lấy mẫu rồi suy rộng. Đây là chỗ bịa dễ lọt nhất trong cả sổ.

    `DO` được miễn: `reproduce` chính là lời khai phạm vi, và `receipt mint` chạy lại nó — máy
    kiểm hộ. Mọi `GIU` còn lại phải khai `pham_vi`:

        "pham_vi": {"da_soi": 27, "tong": 27, "cach": "grep -rln 'requireServiceToken' srcroot | wc -l"}

    Soi một chỗ thì khai `1/1` kèm chính `loc` — rẻ, và nó chặn đúng mẹo nguy hiểm nhất: nộp một
    `loc` duy nhất rồi viết câu khẳng định phủ cả kho. Con số đứng cạnh câu chữ, đọc là thấy lệch.

    `da_soi < tong` là MẪU ⇒ không được `GIU`. Đó là `CHUA_RO` — nói thẳng còn soi dở.
    """
    if verdict != "GIU" or kind == "DO":
        return []
    pv = c.get("pham_vi")
    if not isinstance(pv, dict):
        return [f"{uid}: GIU (kind {kind}) cần pham_vi {{da_soi, tong, cach}} — «sạch» phải nói "
                f"đã soi bao nhiêu trên tổng bao nhiêu"]
    errs = []
    try:
        da_soi, tong = int(pv["da_soi"]), int(pv["tong"])
    except (KeyError, TypeError, ValueError):
        errs.append(f"{uid}: pham_vi.da_soi và pham_vi.tong phải là số nguyên")
    else:
        if da_soi < 1 or tong < 1:
            errs.append(f"{uid}: pham_vi.da_soi và pham_vi.tong phải ≥ 1")
        elif da_soi > tong:
            errs.append(f"{uid}: pham_vi soi {da_soi} trên tổng {tong} — soi nhiều hơn tổng")
        elif da_soi < tong:
            errs.append(f"{uid}: mới soi {da_soi}/{tong} là LẤY MẪU, không được GIU. "
                        f"Dùng CHUA_RO, hoặc soi nốt")
    if not str(pv.get("cach", "")).strip():
        errs.append(f"{uid}: pham_vi.cach phải nói đếm/soi BẰNG CÁCH NÀO (lệnh, hoặc loc khi soi 1 chỗ)")
    return errs


def validate_claim(c: dict, units: dict, lenses: dict, lens_file: str | None = None,
                   nhan_may: bool = False) -> list[str]:
    """Kiểm một khẳng định (SPEC §4).

    vd: {"unit":"AD-7","claim":"x","kind":"DO","lens":"state","by":"agent:a@1","snapshot":"s","reproduce":"…"}
        thiếu reproduce → ["AD-7: DO/DOC cần reproduce"]

    `nhan_may=True` (đường `claim add`): khẳng định `DO` KHÔNG ĐƯỢC mang `verdict` — nhãn do
    `receipt mint` suy từ mã thoát của `reproduce` (0 GIỮ · 1 BÁC · khác CHƯA RÕ). `DOC` vẫn khai
    verdict, vì cách hiểu một đoạn mã là lời khai của người đọc, máy không suy được từ `quote`.

    Vì sao cấm chứ không chỉ khuyên: vòng 7 đo được nhãn ngược theo CẢ HAI chiều — một vai dùng
    thử nộp 10 lỗi thật dưới nhãn `GIU` («tôi thấy đúng là nó hỏng»), một lăng kính tấn công nộp
    4 giả thuyết BỊ BÁC dưới nhãn `BAC» («giả thuyết của tôi sai»). Cả hai đều đúng theo nghĩa
    của người nộp và sai theo nghĩa của sổ: nhãn là của BẤT BIẾN, không phải của giả thuyết hay
    cảm nhận. Chừng nào agent còn viết được chữ `GIU`/`BAC` thì lỗ này còn; bỏ ô ấy đi là hết.

    `nhan_may=False` (đường mint) nhận cả khẳng định cũ có verdict, để sổ các vòng trước vẫn đúc
    lại được.
    """
    errs: list[str] = []
    uid = c.get("unit")
    if uid not in units:
        errs.append(f"{uid}: đơn vị không có trong units.toml")
    if not str(c.get("claim", "")).strip():
        errs.append(f"{uid}: thiếu claim")
    kind = c.get("kind")
    if kind not in ("DO", "DOC", "SUY"):
        errs.append(f"{uid}: kind phải là DO, DOC hoặc SUY")
    verdict = c.get("verdict")
    if kind == "DO" and nhan_may and "verdict" in c:
        errs.append(f"{uid}: DO không mang verdict — máy suy từ mã thoát của reproduce "
                    f"(0 GIỮ · 1 BÁC · khác CHƯA RÕ); bỏ trường verdict, viết reproduce khẳng định BẤT BIẾN")
    elif kind == "DOC" and verdict not in CLAIM_VERDICTS:
        errs.append(f"{uid}: DOC cần verdict GIU, BAC hoặc CHUA_RO")
    elif "verdict" in c and verdict not in CLAIM_VERDICTS:
        errs.append(f"{uid}: verdict phải là GIU, BAC hoặc CHUA_RO")
    if kind == "DO" and str(uid).startswith("X-") and nhan_may and not str(c.get("invariant", "")).strip():
        errs.append(f"{uid}: đơn vị mới cần `invariant` — một câu nói bất biến PHẢI GIỮ là gì, "
                    f"và reproduce phải thoát 1 khi nó bị phá")
    lens = c.get("lens")
    if lens not in lenses:
        errs.append(f"{uid}: lens '{lens}' không có trong lenses.toml")
    if lens_file and lens != lens_file:
        errs.append(f"{uid}: lens '{lens}' không khớp file claims của lens '{lens_file}'")
    if kind in ("DO", "DOC") and not str(c.get("reproduce", "")).strip():
        errs.append(f"{uid}: DO/DOC cần reproduce")
    if kind == "DOC":
        if not c.get("loc"):
            errs.append(f"{uid}: DOC cần loc dạng path:line")
        if not str(c.get("quote", "")).strip():
            errs.append(f"{uid}: DOC cần quote (chuỗi phải có trong đoạn loc)")
    if kind == "DO" and verdict != "CHUA_RO" and not c.get("evidence"):
        errs.append(f"{uid}: DO cần evidence")
    errs += _kiem_pham_vi(uid, kind, verdict, c)
    if not BY_RE.match(str(c.get("by", ""))):
        errs.append(f"{uid}: by phải là agent:<tên>@<run> hoặc nguoi:<tên>")
    if not str(c.get("snapshot", "")).strip():
        errs.append(f"{uid}: thiếu snapshot")
    ut = units.get(uid, {}).get("type")
    if ut in ("AD", "L") and not str(c.get("falsifier_tried", "")).strip():
        errs.append(f"{uid}: đơn vị AD/L cần falsifier_tried")
    if verdict == "CHUA_RO" and not c.get("chuaro_reason"):
        errs.append(f"{uid}: CHUA_RO cần chuaro_reason (đường dẫn log máy)")
    return errs


def validate_receipt(r: dict, units: dict | None = None, lenses: dict | None = None) -> list[str]:
    errs: list[str] = []
    rid = str(r.get("id", "?"))
    if not re.match(r"^R-\d+-\d+$", rid):
        errs.append(f"{rid}: id biên lai sai dạng R-<vòng>-<số>")
    for k in ("unit", "kind", "verdict", "lens", "sources", "fixture_origin", "by", "snapshot",
              "minted_at", "mint", "round", "prev_hash", "hash"):
        if k not in r:
            errs.append(f"{rid}: thiếu trường {k}")
    if r.get("kind") not in KINDS:
        errs.append(f"{rid}: kind sai")
    if r.get("verdict") not in VERDICTS:
        errs.append(f"{rid}: verdict sai")
    if r.get("fixture_origin") not in FIXTURE_ORIGINS:
        errs.append(f"{rid}: fixture_origin sai")
    if r.get("mint") not in MINT_RESULTS:
        errs.append(f"{rid}: mint sai")
    src = r.get("sources", [])
    if not _is_list_of_str(src) or not set(src) <= SOURCES:
        errs.append(f"{rid}: sources sai")
    if units is not None and r.get("unit") not in units:
        errs.append(f"{rid}: đơn vị {r.get('unit')} không tồn tại")
    if lenses is not None:
        lz = lenses.get(r.get("lens"))
        if lz is None:
            errs.append(f"{rid}: lens {r.get('lens')} không tồn tại")
        elif not set(src) <= set(lz.get("sources", [])):
            errs.append(f"{rid}: sources không là tập con của nguồn lens {r.get('lens')}")
    return errs


def validate_debt_event(e: dict) -> list[str]:
    errs: list[str] = []
    op = e.get("op")
    did = str(e.get("id", "?"))
    if op not in ("open", "move", "close"):
        errs.append(f"{did}: op phải là open, move hoặc close")
    if not re.match(r"^D-[A-Za-z0-9._-]+$", did):
        errs.append(f"{did}: id nợ sai dạng D-<tên>")
    if not isinstance(e.get("round"), int):
        errs.append(f"{did}: thiếu round")
    if op == "open":
        for k in ("unit", "target", "owner"):
            if not e.get(k):
                errs.append(f"{did}: open cần {k}")
    if op == "move" and not isinstance(e.get("target"), int):
        errs.append(f"{did}: move cần target")
    if op == "close" and not e.get("receipt"):
        errs.append(f"{did}: close cần receipt")
    return errs


CANDIDATE_FILE = "units.candidate.toml"


def load_units(root: Path) -> dict[str, dict]:
    """Đọc .shield/units.toml + .shield/units.candidate.toml → {id: unit}. Lỗi schema → BmvError exit 3.

    Tệp ứng viên là chỗ CẤT phát hiện của lăng kính SĂN — thứ chưa ai viết thành đơn vị. Không có
    nó thì một thợ săn tìm ra điều thật chỉ còn hai đường, và cả hai làm hỏng sổ: ghi `BAC` lên
    một đơn vị thật ra không sai, hoặc ghi `GIU` rồi giấu phát hiện vào phần văn xuôi. Vòng 7 đo
    được ca thứ hai: `authz` nộp 11/11 `GIU` trong khi hai dòng của nó mô tả «boundary KHÔNG kiểm
    vai» và «vết audit giả mạo được».

    Đơn vị trong tệp này LUÔN mang `candidate = true`, nên gate không đếm cho tới khi người ký gỡ
    cờ ở thì B của vòng sau (SPEC §1). Tách tệp thay vì thêm vào `units.toml` là cố ý: panel
    không được sửa `units.toml` giữa vòng.
    """
    data = util.read_toml(util.shield_dir(root) / "units.toml")
    ung_vien = util.read_toml(util.shield_dir(root) / CANDIDATE_FILE)
    for u in ung_vien.get("unit", []):
        u["candidate"] = True
    units: dict[str, dict] = {}
    errs: list[str] = []
    for u in list(data.get("unit", [])) + list(ung_vien.get("unit", [])):
        errs += validate_unit(u)
        u.setdefault("scope", [])
        u.setdefault("needs", [])
        u.setdefault("touches", [])
        u.setdefault("tier_override", 0)
        if u.get("id") in units:
            errs.append(f"{u['id']}: id trùng")
        units[u.get("id", "?")] = u
    if errs:
        raise util.BmvError("[ERR] units.toml không hợp lệ:\n  " + "\n  ".join(errs), 3)
    return units


def load_lenses(root: Path) -> dict[str, dict]:
    """Đọc .shield/lenses.toml + lens dựng sẵn machine, human → {id: lens}."""
    data = util.read_toml(util.shield_dir(root) / "lenses.toml")
    lenses: dict[str, dict] = {}
    errs: list[str] = []
    for l in list(data.get("lens", [])) + BUILTIN_LENSES:
        if l.get("id") in lenses:
            continue
        errs += validate_lens(l)
        l.setdefault("covers", [])
        l.setdefault("writes", False)
        l.setdefault("namespace", l.get("id"))
        l.setdefault("runner", "agent")
        lenses[l.get("id", "?")] = l
    if errs:
        raise util.BmvError("[ERR] lenses.toml không hợp lệ:\n  " + "\n  ".join(errs), 3)
    return lenses


DEFAULT_RULES = {
    "phase": {
        "V": {"require_sign": True},
        "I": {"forbid_states": ["CHUA_CO", "MOT_NGUON", "BI_BAC", "MAU_THUAN"], "require_summary": True,
              "coverage": 1.0, "chuaro_max": 0.10, "require_prev_leak": True},
        "P": {"require_external_fixture": True},
        "E": {"require_metric": True},
        "R": {},
    },
    "debt": {"max_moves_without_sign": 1},
}


def load_rules(root: Path) -> dict:
    """Đọc rules.toml, đắp mặc định cho khoá thiếu."""
    data = util.read_toml(util.shield_dir(root) / "rules.toml")
    rules = {"phase": {}, "debt": {}}
    for ph, dflt in DEFAULT_RULES["phase"].items():
        rules["phase"][ph] = {**dflt, **data.get("phase", {}).get(ph, {})}
    rules["debt"] = {**DEFAULT_RULES["debt"], **data.get("debt", {})}
    return rules
