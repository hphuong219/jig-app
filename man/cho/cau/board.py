"""Màn Waiting Midnight (FR-174 đến FR-178): dữ liệu của trang (GET /cho/doc) cho workspace đang dùng.

Mỗi Project của workspace một tiến trình con nguon/jenkins/waiting_read.py (JIG_DU_AN): build chờ duyệt ở mọi env có Approval (PT, UAT, PREPROD, PROD
giao với env của Project, Q-M14), đọc cả cụm PROD (FR-172, FR-175), kèm stage và lúc dừng ở Approval (FR-176); MR cần tôi duyệt và MR tôi đã duyệt
(FR-178). Đệm theo Project và theo nguồn (§7 PRD): Jenkins 25 giây (trang đọc lại mỗi 30 giây), GitLab tới chu kỳ nền, Refresh đọc lại cả hai.
Nguồn lỗi: dòng lỗi kèm lần đọc được gần nhất, số đếm là «?» (FR-174, như 1.22). Việc ở Project ngoài workspace lấy từ waiting.py (FR-131, 1.22).
GET /cho-toi (waiting.py) giữ nguyên cho shell (số theo workspace trong menu) và bản 1.22."""

from __future__ import annotations

import contextvars
import threading
import time
from concurrent.futures import ThreadPoolExecutor

import du_an

from cau import owner, runner, workspaces
from man.cho.cau import waiting
from nguon.jenkins import waiting_src

JENKINS_TTL = 25
GITLAB_TTL = waiting.CYCLE
ERROR_HOLD = 20  # nguồn lỗi: đọc lại sau 20 giây, không đợi cả chu kỳ
NEW_MIN = 5  # Refresh bấm liền tay: không gọi lại trong 5 giây
SOURCES = (("jenkins", "Jenkins"), ("gitlab", "GitLab"))
ORDER = ("PT", "UAT", "PREPROD", "PROD")  # thứ tự env có Approval trên thanh env
cache: dict[str, dict] = {}  # mã Project -> nguồn -> (hết hạn, lúc đọc, phần kết quả)
board_lock = threading.Lock()
flight: dict[str, threading.Lock] = {}  # AC-459: mỗi Project một lần đọc cùng lúc; lượt đến sau chờ rồi lấy đệm vừa ghi


@owner.on_change
def drop(code: str) -> None:
    with board_lock:
        cache.pop(code, None)


def forget(code: str, source: str) -> None:
    """Sau một lần ghi (duyệt build, duyệt hay merge MR): lần đọc sau của trang đọc lại nguồn đó."""
    with board_lock:
        (cache.get(code) or {}).pop(source, None)


def split(p: dict, k: dict, src: str) -> dict:
    """Phần của một nguồn trong kết quả của waiting_read.py."""
    err = (k.get("loi") or {}).get(src)
    if err is not None:
        name = dict(SOURCES)[src]
        e = runner.classify(k.get("rc") or 1, str(err), name)
        err = {"du_an": p["ma"], "ten": p["ten"], "nguon": name, **e}
    if src == "jenkins":
        return {"build": [{**b, "du_an": p["ma"], "ten": p["ten"]} for b in k.get("build") or []], "envs": list(k.get("envs") or []),
                "chua_dat": list(k.get("chua_dat") or []), "loi": err}
    return {"mr": [{**m, "du_an": p["ma"], "ten": p["ten"]} for m in k.get("mr") or []], "mr_da": [{**m, "du_an": p["ma"], "ten": p["ten"]} for m in k.get("mr_da") or []],
            "nhom": k.get("nhom") or "", "mot_phan": [{"du_an": p["ma"], "ten": p["ten"], "repo": r} for r in (k.get("mot_phan") or {}).get("gitlab") or []], "loi": err}


def read_project(p: dict, new: bool) -> dict:
    try:
        with du_an.scope(p["ma"]):
            return _read_project(p, new)
    except du_an.ProjectError:  # vừa bị xoá ở Setup
        return {"ma": p["ma"], "ten": p["ten"], "jenkins": split(p, {}, "jenkins"), "gitlab": split(p, {}, "gitlab"), "doc": {}}


def _read_project(p: dict, new: bool) -> dict:
    with board_lock:
        one = flight.setdefault(p["ma"], threading.Lock())
    with one:  # single-flight (AC-459): hai lượt view() cùng lúc khi đệm hết hạn chỉ gọi waiting_src.read một lần
        return _read_once(p, new)


def _read_once(p: dict, new: bool) -> dict:
    at, now = du_an.state(), time.time()
    with board_lock:
        have = dict(cache.get(p["ma"]) or {})
    need = [s for s, _ in SOURCES if s not in have or have[s][0] <= now or new and now - have[s][1] >= NEW_MIN]
    if need:
        k = waiting_src.read(p["ma"], "all" if len(need) == 2 else need[0], new)
        with du_an.guard, board_lock:
            old = cache.get(p["ma"]) or {}
            for s in need:
                part = split(p, k, s)
                if part["loi"]:  # giữ ERROR_HOLD giây; mốc giờ là lần đọc được gần nhất (FR-50 của 1.22)
                    good = old[s][1] if s in old else 0
                    part["loi"]["doc_luc"] = time.strftime("%H:%M", time.localtime(good)) if good else ""
                    have[s] = (now + ERROR_HOLD, good, part)
                else:
                    have[s] = (now + (JENKINS_TTL if s == "jenkins" else GITLAB_TTL), now, part)
            if not at.outdated():  # Project đổi repo hay bị xoá giữa lúc đọc: không giữ kết quả cũ
                cache[p["ma"]] = {**old, **{s: have[s] for s in need}}
    return {"ma": p["ma"], "ten": p["ten"], **{s: have[s][2] for s, _ in SOURCES},
            "doc": {s: time.strftime("%H:%M:%S", time.localtime(have[s][1])) if have[s][1] else "" for s, _ in SOURCES}}


def view(new: bool = False, quiet: bool = False) -> dict:
    """Trang Waiting: build, MR, env có Approval, nhóm GitLab, lỗi theo nguồn, số đếm của workspace đang dùng; phần ngoài ở `ngoai` (1.22).
    AC-459: phần ngoài không chờ (đệm hoặc «reading…»), Refresh không đọc lại nó; đọc nền khi màn ẩn (quiet, ?nen=1) không kéo nó."""
    ws = workspaces.active()
    every = du_an.all_items()
    items, rest = [p for p in every if p["ma"] in ws["du_an"]], [p for p in every if p["ma"] not in ws["du_an"]]
    outside = waiting.outside_peek(rest, not quiet)
    with ThreadPoolExecutor(max(1, min(4, len(items)))) as tp:
        each = [f.result() for f in [tp.submit(contextvars.copy_context().run, read_project, p, new) for p in items]]
    jk, gl = [e["jenkins"] for e in each], [e["gitlab"] for e in each]
    have = {e for x in jk for e in x["envs"]}
    errors = [x["loi"] for x in jk + gl if x["loi"]]
    builds = sorted((b for x in jk for b in x["build"]), key=lambda b: b.get("cho_tu") or 0)
    mrs = sorted((m for x in gl for m in x["mr"]), key=lambda m: m.get("luc") or "")
    return {"ws": {"ma": ws["ma"], "ten": ws["ten"]}, "du_an": [{"ma": p["ma"], "ten": p["ten"]} for p in items], "dang": du_an.code(),
            "envs": [e for e in ORDER if e in have], "chua_dat": sorted({e for x in jk for e in x["chua_dat"]}, key=ORDER.index),
            "build": builds, "mr": mrs, "mr_da": [m for x in gl for m in x["mr_da"]], "nhom": sorted({x["nhom"] for x in gl if x["nhom"]}),
            "loi": errors, "mot_phan": [m for x in gl for m in x["mot_phan"]], "dem": "?" if errors else len(builds) + len(mrs),
            "luc": time.strftime("%H:%M"), "doc": [e["doc"] for e in each], "ngoai": outside}
