"""FR-233 (PRD bỏ phiên PROD, AC-364): sổ đăng ký trạng thái sẵn sàng PROD theo nguồn (C-PROD-1), thay chỗ phiên PROD cũ (module phiên đã gỡ ở AC-367).

Chủ nguồn viết phép kiểm và đăng ký lúc nạp màn: register("<nguon>", fn) với fn(ws) -> C-PROD-1, tự dừng trong ≤ 8 s; ở đây cắt cứng sau TIMEOUT.
Setup, Connections và màn của nguồn chỉ đọc qua view() / one() / peek(), không tự kiểm riêng (cau/ và nguon/ không nạp man/, nên dùng sổ đăng ký).
view() không chặn: còn hạn thì trả bộ đệm; chưa có thì trả dang_kiem và kiểm ở nền (owner.spawn, ws truyền tường minh); quá hạn thì trả bản cũ kèm
kiem_lai và kiểm lại ở nền (Q-S2). Một khoá (nguon, ws) chỉ có một lượt kiểm chạy mỗi lúc. forget() tăng thế hệ: kết quả của lượt cũ về muộn bị bỏ.
Chỉ giữ khoá của C-PROD-1: không token, không value, không thông điệp thô của ngoại lệ.
FR-242 (D-80, AC-410): nguồn áp dụng khi «đã cấu hình» theo nguồn, không theo Project khai PROD. register(..., co=fn) với co(ws) -> bool chỉ đọc tệp
hay biến (không mạng, không tiến trình con, không đệm); không truyền co thì Jenkins, Argo theo URL cụm prod (to_chuc.cluster_url), AWS theo profile PROD,
Keycloak là False. Mỗi dòng view/one mang thêm "co" (không thuộc KHOA, không vào bộ đệm); co False ⇔ khong_dung."""

from __future__ import annotations

import re
import threading
import time

import to_chuc

from cau import owner
from nguon.aws import env_profile

NGUON = ("jenkins", "argo", "aws", "keycloak")  # thứ tự cố định
TEN = {"jenkins": "Jenkins PROD", "argo": "Argo CD PROD", "aws": "AWS PROD", "keycloak": "Keycloak PROD"}
TRANG_THAI = frozenset(("dang_kiem", "chua_kiem", "san_sang", "thieu", "tu_choi", "het_phien", "loi", "khong_dung"))
MA = frozenset(("chua_dat", "thieu_token", "sai_dang", "401", "403", "qua_gio", "khong_toi", "sai_cum"))  # cùng mã HTTP ba chữ số
KHOA = ("nguon", "trang_thai", "ma", "ly_do", "danh_tinh", "sua", "luc")
TIMEOUT = 10
TTL_TOT = 60
TTL_LOI = 15
LY_DO_MAX = 200
DANH_TINH_MAX = 120
KHONG_DUNG = {"jenkins": "No Jenkins PROD address. Add it in Setup › General.",
              "argo": "No Argo CD PROD address. Add it in Setup › General.",
              "aws": "No AWS PROD profile or saved PROD env file.",
              "keycloak": "No Keycloak PROD settings in API."}

_dang_ky: dict = {}  # nguon -> (fn, nen, quen, co)
_cache: dict = {}  # (nguon, ws) -> dòng C-PROD-1 đã chuẩn hoá
_dang: dict = {}  # (nguon, ws) -> (thế hệ, Event) của lượt kiểm đang chạy
_gen: dict = {}  # (nguon, ws) -> thế hệ; forget/put tăng
_lock = threading.Lock()


def _now() -> float:
    return time.time()


def _check_nguon(nguon: str) -> None:
    if nguon not in NGUON:
        raise ValueError(f"unknown PROD source: {nguon!r}")


def register(nguon: str, fn, nen: bool = True, quen=None, co=None) -> None:
    """fn(ws) -> C-PROD-1. nen=False (Keycloak): không kiểm ở nền, chỉ khi fresh. quen(): forget(nguon) gọi để chủ nguồn xoá đệm riêng.
    co(ws) -> bool: «đã cấu hình» (chỉ đọc tệp hay biến). Không truyền co thì về mặc định, kể cả khi đăng ký lại."""
    _check_nguon(nguon)
    with _lock:
        _dang_ky[nguon] = (fn, bool(nen), quen, co)


def _mac_dinh(ws: str, nguon: str) -> bool:
    """«Đã cấu hình» khi chủ nguồn không truyền co. Jenkins, Argo: có URL cụm prod (biến, rồi Setup, rồi devops.env; của cả máy, không theo ws).
    AWS: workspace có profile PROD (luật tạm tới AC-416). Keycloak: False."""
    if nguon in ("jenkins", "argo"):
        return bool(to_chuc.cluster_url(nguon, "prod"))
    if nguon == "aws":
        return bool(env_profile.read().get(ws, {}).get("PROD"))
    return False


def cau_hinh(ws: str, nguon: str) -> bool:
    """FR-242: nguồn đã cấu hình cho workspace chưa. Rẻ: không mạng, không tiến trình con, không đệm, không mở phép kiểm. co ném lỗi thì False."""
    _check_nguon(nguon)
    ws = str(ws or "")
    with _lock:
        reg = _dang_ky.get(nguon)
    co = reg[3] if reg and len(reg) > 3 else None
    try:
        return bool(co(ws)) if co else _mac_dinh(ws, nguon)
    except Exception:  # noqa: BLE001 — hàm co của chủ nguồn hỏng thì coi như chưa cấu hình
        return False


def cau_hinh_ds(ws: str) -> dict:
    """{nguon: bool} theo NGUON, cho màn hỏi tab PROD mà không mở phép kiểm (khác view())."""
    return {n: cau_hinh(ws, n) for n in NGUON}


dung = cau_hinh  # tên cũ: cau/connections.py, nguon/aws/prod.py


def _row(nguon: str, trang_thai: str, ly_do: str = "", ma: str | None = None, danh_tinh: str | None = None, luc: float | None = None) -> dict:
    return {"nguon": nguon, "trang_thai": trang_thai, "ma": ma, "ly_do": "" if trang_thai == "san_sang" else ly_do, "danh_tinh": danh_tinh,
            "sua": f"setup:prod:{nguon}", "luc": int(_now() if luc is None else luc)}


def _cant(nguon: str) -> dict:
    return _row(nguon, "loi", f"Jig could not check {TEN[nguon]}.")


def _chuan(nguon: str, raw) -> dict:
    """Ép nguon, sua, luc; trạng thái lạ thành loi; cắt ly_do, danh_tinh; bỏ mọi khoá ngoài C-PROD-1."""
    if not isinstance(raw, dict) or raw.get("trang_thai") not in TRANG_THAI - {"dang_kiem"}:
        return _cant(nguon)
    ma = raw.get("ma")
    ma = str(ma) if ma is not None and (str(ma) in MA or re.fullmatch(r"\d{3}", str(ma))) else None
    who = raw.get("danh_tinh")
    who = str(who)[:DANH_TINH_MAX] if isinstance(who, str) and who.strip() else None
    ly = raw.get("ly_do")
    ly = str(ly).strip()[:LY_DO_MAX] if isinstance(ly, str) and ly.strip() else f"Jig could not check {TEN[nguon]}."
    return _row(nguon, raw["trang_thai"], ly, ma, who)


def _het(row: dict) -> bool:
    return _now() - row["luc"] >= (TTL_TOT if row["trang_thai"] == "san_sang" else TTL_LOI)


def _goi(fn, ws: str, nguon: str, box: dict) -> None:
    try:
        box["row"] = _chuan(nguon, fn(ws))
    except Exception:  # noqa: BLE001 — phép kiểm của chủ nguồn hỏng thì thành loi, không lộ thông điệp thô
        box["row"] = _cant(nguon)


def _giam(nguon: str, ws: str, fn, gen: int, ev: threading.Event) -> None:
    """Luồng giám sát: chạy phép kiểm ở luồng riêng, chờ TIMEOUT; quá giờ thì ghi loi/qua_gio, kết quả về muộn không ghi đè (box bị bỏ)."""
    box: dict = {}
    han = TIMEOUT
    owner.spawn(_goi, fn, ws, nguon, box).join(han)
    row = box.get("row") or _row(nguon, "loi", f"Check timed out after {han:g} s.", "qua_gio")
    k = (nguon, ws)
    with _lock:
        if _dang.get(k, (None,))[0] == gen and _gen.get(k, 0) == gen:
            _cache[k] = row
            del _dang[k]
    ev.set()


def _bat_dau(nguon: str, ws: str) -> threading.Event:
    """Mở một lượt kiểm nền nếu chưa có lượt nào của (nguon, ws) đang chạy. Gọi khi đang giữ _lock."""
    k = (nguon, ws)
    if k in _dang:
        return _dang[k][1]
    gen, ev = _gen.get(k, 0), threading.Event()
    _dang[k] = (gen, ev)
    owner.spawn(_giam, nguon, ws, _dang_ky[nguon][0], gen, ev)  # AC-201: luồng nền chỉ qua owner.spawn
    return ev


def _mot(ws: str, nguon: str, fresh: bool) -> tuple[dict, threading.Event | None]:
    """Dòng mang thêm "co" (bản sao, không vào _cache)."""
    co = cau_hinh(ws, nguon)
    row, ev = _mot_tho(ws, nguon, fresh) if co else (_row(nguon, "khong_dung", KHONG_DUNG[nguon]), None)
    return {**row, "co": co}, ev


def _mot_tho(ws: str, nguon: str, fresh: bool) -> tuple[dict, threading.Event | None]:
    k = (nguon, ws)
    with _lock:
        reg = _dang_ky.get(nguon)
        if not reg:
            return _row(nguon, "chua_kiem", "Not checked yet."), None
        nen, c = reg[1], _cache.get(k)
        if fresh:
            return _row(nguon, "dang_kiem", "Checking access…"), _bat_dau(nguon, ws)
        if c is None:
            if k in _dang:
                return _row(nguon, "dang_kiem", "Checking access…"), _dang[k][1]
            if not nen:
                return _row(nguon, "chua_kiem", "Not checked yet."), None
            return _row(nguon, "dang_kiem", "Checking access…"), _bat_dau(nguon, ws)
        if not _het(c) or not nen:  # nen=False: chủ nguồn tự giữ hạn (put/forget), không kiểm lại ở nền
            return dict(c), _dang.get(k, (0, None))[1]
        return {**c, "kiem_lai": True}, _bat_dau(nguon, ws)


def view(ws: str, fresh: bool = False) -> dict:
    """{ds: 4 dòng theo NGUON, san_sang, tong (số dòng khác khong_dung), dau (nguồn đầu chưa sẵn sàng, hay None), co ({nguon: bool})}. Không chặn."""
    ws = str(ws or "")
    ds = [_mot(ws, n, fresh)[0] for n in NGUON]
    dung_ = [r for r in ds if r["trang_thai"] != "khong_dung"]
    return {"ds": ds, "san_sang": sum(r["trang_thai"] == "san_sang" for r in ds), "tong": len(dung_),
            "dau": next((r["nguon"] for r in dung_ if r["trang_thai"] != "san_sang"), None), "co": {r["nguon"]: r["co"] for r in ds}}


def one(ws: str, nguon: str, fresh: bool = False, wait: bool = False) -> dict:
    """Một dòng C-PROD-1. wait=True: chờ lượt kiểm (tối đa TIMEOUT và chút dư) rồi trả kết quả."""
    _check_nguon(nguon)
    ws = str(ws or "")
    row, ev = _mot(ws, nguon, fresh)
    if wait and ev is not None and (row["trang_thai"] == "dang_kiem" or row.get("kiem_lai")):
        ev.wait(TIMEOUT + 1)
        with _lock:
            c = _cache.get((nguon, ws))
        return {**c, "co": row["co"]} if c else row
    return row


def put(ws: str, nguon: str, row: dict) -> dict:
    """Chủ nguồn ghi trạng thái vừa học (401 → het_phien, 403 → tu_choi) mà không chạy lại phép kiểm. Lượt kiểm đang chạy bị bỏ kết quả."""
    _check_nguon(nguon)
    k, r = (nguon, str(ws or "")), _chuan(nguon, row)
    with _lock:
        _gen[k] = _gen.get(k, 0) + 1
        old = _dang.pop(k, None)
        _cache[k] = r
    if old:
        old[1].set()
    return dict(r)


def forget(nguon: str | None = None, ws: str | None = None) -> None:
    """Xoá bộ đệm (một nguồn hay mọi nguồn; một workspace hay mọi workspace), tăng thế hệ, gọi quen() của chủ nguồn."""
    if nguon is not None:
        _check_nguon(nguon)
    ws = None if ws is None else str(ws)
    hit = lambda k: (nguon is None or k[0] == nguon) and (ws is None or k[1] == ws)  # noqa: E731
    with _lock:
        keys = {k for k in (*_cache, *_dang, *_gen) if hit(k)}
        if ws is not None:
            keys |= {(n, ws) for n in NGUON if nguon is None or n == nguon}
        for k in keys:
            _gen[k] = _gen.get(k, 0) + 1
            _cache.pop(k, None)
            old = _dang.pop(k, None)
            if old:
                old[1].set()
        quen = [r[2] for n, r in _dang_ky.items() if (nguon is None or n == nguon) and r[2]]
    for f in quen:
        try:
            f()
        except Exception:  # noqa: BLE001 — đệm riêng của chủ nguồn không xoá được thì bộ đệm ở đây vẫn đã xoá
            pass


def peek(nguon: str | None = None, ws: str | None = None):
    """Chỉ đọc bộ đệm, không kiểm, không chặn. nguon có: dòng (của ws; ws None thì dòng mới nhất mọi workspace) hay None.
    nguon None: {nguon: dòng | None} theo NGUON. Dòng quá hạn mang kiem_lai."""
    if nguon is None:
        return {n: peek(n, ws) for n in NGUON}
    _check_nguon(nguon)
    with _lock:
        rows = [r for (n, w), r in _cache.items() if n == nguon and (ws is None or w == str(ws))]
    if not rows:
        return None
    r = max(rows, key=lambda x: x["luc"])
    return {**r, "kiem_lai": True} if _het(r) else dict(r)
