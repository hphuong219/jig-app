"""FR-50: Waiting on me gom mọi Project. Mỗi Project một tiến trình con `jenkins_cfm.py cho-toi` với JIG_DU_AN, nên Project đang dùng
không đổi. Chỉ đọc: danh sách không có nút duyệt, mở một mục là đi tới hộp duyệt của trang Jenkins (vẫn đòi mã).
Đọc nền theo chu kỳ (mặc định 5 phút) cho mỗi Project, mỗi nguồn (tiêu chí 5); lỗi giữ 60 giây rồi đọc lại. Nguồn nào đọc lỗi thì
nói rõ kèm lần đọc được gần nhất, và số đếm là «?», không phải số mục của nguồn còn lại (tiêu chí 4)."""

from __future__ import annotations

import contextvars
import json
import os
import threading
import time
from concurrent.futures import Future, ThreadPoolExecutor, wait

import du_an

from cau import owner, runner, workspaces

CYCLE = max(60, int(os.environ.get("CAU_CHO_TOI_GIAY") or 300))
ERROR_HOLD = 60
NEW_MIN = 20  # Refresh bấm liền tay không gọi lại trong 20 giây
SOURCES = (("jenkins", "Jenkins"), ("gitlab", "GitLab"))
cache: dict[str, tuple[float, float, dict]] = {}  # mã Project -> (hết hạn, lúc đọc, kết quả)
last_ok: dict[str, str] = {}  # "mã|nguồn" -> giờ đọc được gần nhất
lock = threading.Lock()
# FR-131: Project ngoài workspace đọc ở nhóm luồng riêng, chỉ chờ thêm OUTSIDE_WAIT giây, nên một Project ngoài không trả lời không làm chậm danh sách của workspace.
OUTSIDE_WAIT = 3
outside_pool = ThreadPoolExecutor(2, thread_name_prefix="cho-ngoai")
outside_running: dict[str, Future] = {}


def parse(p: dict, rc: int, out: str) -> dict:
    try:
        k = json.loads(out.strip().splitlines()[-1])
        if not isinstance(k, dict) or k.get("du_an") != p["ma"]:
            k = None
    except (IndexError, ValueError):
        k = None
    if k is None:  # cả lệnh hỏng (thiếu skill, token, mạng): cả hai nguồn coi như không đọc được
        k = {"build": [], "mr": [], "loi": {s: out for s, _ in SOURCES}, "mot_phan": {}}
    res = {"ma": p["ma"], "ten": p["ten"], "build": [], "mr": [], "loi": [], "mot_phan": []}
    now = time.strftime("%H:%M")
    for src, name in SOURCES:
        key = p["ma"] + "|" + src
        if src in (k.get("loi") or {}):
            res["loi"].append({"du_an": p["ma"], "ten": p["ten"], "nguon": name, **runner.classify(rc or 1, str(k["loi"][src]), name), "doc_luc": last_ok.get(key, "")})
        else:
            last_ok[key] = now
    for b in k.get("build") or []:
        res["build"].append({**b, "du_an": p["ma"], "ten": p["ten"], "loai": "build"})
    for m in k.get("mr") or []:
        res["mr"].append({**m, "du_an": p["ma"], "ten": p["ten"], "loai": "mr"})
    for r in (k.get("mot_phan") or {}).get("gitlab") or []:
        res["mot_phan"].append({"du_an": p["ma"], "ten": p["ten"], "repo": r})
    return res


def read_project(p: dict, new: bool) -> dict:
    try:
        with du_an.scope(p["ma"]):  # mỗi Project đọc trong phạm vi của nó, không phải phạm vi của yêu cầu
            return _read_project(p, new)
    except du_an.ProjectError:  # vừa bị xoá ở Setup: không còn việc nào để chờ
        return {"ma": p["ma"], "ten": p["ten"], "build": [], "mr": [], "loi": [], "mot_phan": []}


@owner.on_change
def drop_cache(code: str) -> None:
    with lock:
        cache.pop(code, None)
        for src, _ in SOURCES:
            last_ok.pop(code + "|" + src, None)


def _read_project(p: dict, new: bool) -> dict:
    at = du_an.state()
    c = cache.get(p["ma"])
    if c and (c[0] > time.time() and not new or new and time.time() - c[1] < NEW_MIN):
        return c[2]
    rc, out = runner.run("cho-toi", limit=120, project=p["ma"])
    res = parse(p, rc, out)
    with du_an.guard, lock:
        if at.outdated():  # Project đổi repo hay bị xoá lúc đang đọc: không giữ kết quả cũ
            return res
        cache[p["ma"]] = (time.time() + (ERROR_HOLD if res["loi"] else CYCLE), time.time(), res)
    return res


def outside_start(items: list, new: bool) -> dict:
    with lock:
        for p in items:
            f = outside_running.get(p["ma"])
            if not f or f.done():
                outside_running[p["ma"]] = outside_pool.submit(contextvars.copy_context().run, read_project, p, new)
        return {p["ma"]: outside_running[p["ma"]] for p in items}


def outside_view(items: list, futures: dict) -> dict:
    """Việc ở Project ngoài workspace: chỉ để không bị quên. Lỗi ở đây không vào `loi`, không làm số của workspace thành «?»."""
    wait(list(futures.values()), timeout=OUTSIDE_WAIT)
    found, unread, reading = [], [], []  # Project, không chỉ tên: hai Project trùng tên được
    for p in items:
        f = futures[p["ma"]]
        if not f.done():
            reading.append(p)
            continue
        res = f.result() if not f.exception() else None
        if res is None or res["loi"]:
            unread.append(p)
        found += [*res["build"], *res["mr"]] if res else []
    name, code = (lambda ds: [p["ten"] for p in ds]), (lambda ds: [p["ma"] for p in ds])
    return {"ds": found, "dem": len(found), "loi": name(unread), "dang_doc": name(reading), "ma_loi": code(unread), "ma_doc": code(reading)}


def outside_peek(items: list, start: bool = True) -> dict:
    """AC-459: Project ngoài workspace cho /cho/doc, không chờ. Có đệm thì trả theo đệm (kể cả đã hết hạn); chưa có thì «reading…».
    Đệm hết hạn hay chưa có thì đọc ở nhóm luồng riêng (start), không đọc lại theo Refresh; đọc nền khi màn ẩn (start=False) không đọc gì."""
    now, found, unread, reading = time.time(), [], [], []
    with lock:
        for p in items:
            c, f = cache.get(p["ma"]), outside_running.get(p["ma"])
            if start and (not c or c[0] <= now) and (not f or f.done()):
                f = outside_running[p["ma"]] = outside_pool.submit(contextvars.copy_context().run, read_project, p, False)
            if not c:
                if f and not f.done():
                    reading.append(p)
                elif f and f.exception():
                    unread.append(p)
                continue
            if c[2]["loi"]:
                unread.append(p)
            found += [*c[2]["build"], *c[2]["mr"]]
    name, code = (lambda ds: [p["ten"] for p in ds]), (lambda ds: [p["ma"] for p in ds])
    return {"ds": found, "dem": len(found), "loi": name(unread), "dang_doc": name(reading), "ma_loi": code(unread), "ma_doc": code(reading)}


def view(new: bool = False) -> dict:
    """FR-131: danh sách, số đếm, lỗi và mốc giờ chỉ của workspace đang dùng; phần ngoài ở `ngoai`."""
    ws = workspaces.active()
    every = du_an.all_items()
    items, rest = [p for p in every if p["ma"] in ws["du_an"]], [p for p in every if p["ma"] not in ws["du_an"]]
    futures = outside_start(rest, new)
    with ThreadPoolExecutor(max(1, min(4, len(items)))) as tp:
        each = [f.result() for f in [tp.submit(contextvars.copy_context().run, read_project, p, new) for p in items]]
    builds = sorted((b for e in each for b in e["build"]), key=lambda b: b.get("luc") or 0)
    mrs = sorted((m for e in each for m in e["mr"]), key=lambda m: m.get("luc") or "")
    errors = [x for e in each for x in e["loi"]]
    n = len(builds) + len(mrs)
    return {"build": builds, "mr": mrs, "loi": errors, "mot_phan": [x for e in each for x in e["mot_phan"]], "dem": "?" if errors else n,
            "dang": du_an.code(), "ten_dang": du_an.current().get("ten", ""), "so_du_an": len(items), "chu_ky": CYCLE // 60,
            "luc": time.strftime("%H:%M"), "nguon": source_times(items, errors), "ws": {"ma": ws["ma"], "ten": ws["ten"]},
            "ngoai": outside_view(rest, futures)}


def source_times(items: list, errors: list) -> list:
    """PRD 3b FR-50: mốc giờ đọc theo từng nguồn. Giờ của một nguồn là lần đọc được cũ nhất trong các Project (mục mới hơn thì đã có);
    nguồn nào có Project đọc lỗi thì `loi` kèm lần đọc được gần nhất của Project lỗi, không lấy giờ của Project còn lại."""
    out = []
    for src, name in SOURCES:
        bad = [x for x in errors if x["nguon"] == name]
        when = [x.get("doc_luc") or "" for x in bad] if bad else [last_ok.get(p["ma"] + "|" + src, "") for p in items]
        out.append({"nguon": name, "loi": bool(bad), "luc": "" if "" in when else min(when, default="")})
    return out
