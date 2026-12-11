"""Nhật ký cầu (log_event) và nhật ký thao tác: đọc, lọc, xuất CSV (AC-90)."""

from __future__ import annotations

import getpass
import json
import os
import re
import threading
import time
from pathlib import Path

import du_an

from cau import runner


LOG_FILE = Path(os.environ.get("CAU_NHAT_KY", "~/Library/Logs/fa-cau-jenkins.log")).expanduser()
memory_mark = threading.local()  # FR-88: thao tác ghi của luồng này qua bằng mã nhớ (codes.check_code đặt), Nhật ký thao tác ghi cờ ma_nho
LOOKS_LIKE_TOKEN = re.compile(r"[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}")  # phòng hờ: chuỗi dạng JWT không bao giờ vào nhật ký


def log_text(t: object, n: int = 160) -> str:
    return LOOKS_LIKE_TOKEN.sub("[removed]", re.sub(r"[\x00-\x1f\x7f]+", " ", str(t or "")))[:n]


def log_event(*part) -> None:
    fd = os.open(LOG_FILE, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
    os.fchmod(fd, 0o600)
    with os.fdopen(fd, "a", encoding="utf-8") as f:
        f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + " ".join(str(p) for p in part) + "\n")


ACTIONS_FILE = Path(os.environ.get("CAU_THAO_TAC", str(LOG_FILE.with_name("jig-thao-tac.jsonl")))).expanduser()
STATUS_FIELDS = ("env", "repo", "doi_tuong", "ref", "gate", "ghi_chu")
STATUS_KIND = ("approve", "reject", "approve-mr", "merge-mr", "trigger", "auto-approve", "tag", "argo-sync", "fetch", "push", "save", "add-missing", "delete-file", "ignore", "request", "prod-sign-in", "prod-sign-out", "argo-delete", "argo-log-download", "api-call")
LOG_SHOWN = 500
STAMP = re.compile(r"\d{4}-\d\d-\d\d \d\d:\d\d:\d\d ")  # AC-460: dòng có giờ của log_event
OLD_LINES = re.compile(r"^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d) (DUYET|DUYET-MR|TRIGGER|AUTOAPPROVE|TAG|FETCH|UPLOAD|LUU|XOA) (.*)$")


def log_action(action_name: str, result: str, **f) -> None:
    """Nhật ký thao tác (FR-38): mỗi Đường ghi một dòng JSON, chỉ ghi nối tiếp, không có đường sửa hay xoá.
    Chỉ nhận các trường đã định, toàn là tên, mã, tag, URL: không bao giờ có value secret, token hay mã xác nhận."""
    line = {"luc": time.strftime("%Y-%m-%d %H:%M:%S"), "du_an": du_an.code(), "thao_tac": action_name, "ket_qua": result,
            **{k: str(f.get(k) or "")[:300] for k in STATUS_FIELDS}}
    try:
        line["nguoi"] = getpass.getuser()[:64]  # prototype Activity: «giờ · env · người: việc»; người là tài khoản macOS chạy Jig
    except (KeyError, OSError):
        pass
    if getattr(memory_mark, "on", False):
        line["ma_nho"] = True  # chỉ là cờ: mã không bao giờ vào nhật ký
    ACTIONS_FILE.parent.mkdir(parents=True, exist_ok=True)
    fd = os.open(ACTIONS_FILE, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
    os.fchmod(fd, 0o600)
    with os.fdopen(fd, "a", encoding="utf-8") as file:
        file.write(json.dumps(line, ensure_ascii=False) + "\n")


def write_res(rc: int, out: str, source: str = "Jenkins") -> str:
    return "ok" if rc == 0 else "khong_ro" if runner.classify(rc, out, source, write=True)["kieu"] == "khong_ro" else "loi"


def old_line(at: str, kind_of: str, part: list[str]) -> dict | None:
    """Dòng nhật ký chữ của bản trước 1.7.5 thành dòng của Nhật ký thao tác. Bản cũ không ghi Project."""
    rc = next((x[3:] for x in part if x.startswith("rc=")), None)
    d = {"luc": at, "du_an": "", "ket_qua": "ok" if rc in (None, "0") else "loi", "cu": True, **{k: "" for k in STATUS_FIELDS}}
    try:
        if kind_of == "DUYET":
            d.update(thao_tac="approve" if part[2] == "proceed" else "reject", env=part[0], repo=part[1], doi_tuong=part[3])
        elif kind_of == "DUYET-MR":
            d.update(thao_tac="approve-mr", repo=part[0], doi_tuong=part[1], ref=part[2])
        elif kind_of == "TRIGGER":
            i = next(i for i, x in enumerate(part) if x.startswith("rc="))
            d.update(thao_tac="trigger", env=part[0], repo=part[1], ref=" ".join(part[2:i]), doi_tuong=" ".join(part[i + 1:]))
        elif kind_of == "AUTOAPPROVE":
            d.update(thao_tac="auto-approve", env=part[0], doi_tuong=" ".join(x for x in part[1:] if not x.startswith("rc=")))
        elif kind_of == "TAG":
            d.update(thao_tac="tag", repo=part[0], ref=f"{part[1]} {part[2]}")
        elif kind_of == "FETCH":
            d.update(thao_tac="fetch", env=part[0], doi_tuong=part[1].removeprefix("account="), ghi_chu=part[2].removeprefix("key=") + " keys")
        elif kind_of == "UPLOAD":
            d.update(thao_tac="push", env=part[0], doi_tuong=part[1].removeprefix("account="), ghi_chu=part[2].removeprefix("ok=") + " pushed")
        elif kind_of == "LUU":
            d.update(thao_tac="save", env=part[0], ghi_chu=part[1].removeprefix("field=") + " fields")
        else:
            d.update(thao_tac="delete-file", env=part[0], doi_tuong=part[1])
    except (IndexError, StopIteration):
        return None
    return d


def all_actions() -> list:
    """AC-460: đọc mỗi tệp MỘT lần, cũ nhất trước, chưa lọc. Dòng chữ cũ chỉ lấy phần trước dòng JSON đầu tiên, để không đếm hai lần một thao tác.
    Nhật ký cầu ghi nối tiếp theo giờ nên đọc theo dòng và dừng ở dòng đầu tiên có giờ ≥ dòng JSON đầu: phần sau (lớn dần theo tuổi máy) không cần đọc."""
    new = []
    if ACTIONS_FILE.is_file():
        keys = ("luc", "du_an", "thao_tac", "ket_qua", "nguoi", *STATUS_FIELDS)
        kinds = set(STATUS_KIND)
        lines = [s for s in ACTIONS_FILE.read_text(encoding="utf-8", errors="replace").splitlines() if s.strip()]
        try:  # một lần parse cả tệp; có dòng hỏng (ghi dở) thì parse từng dòng và bỏ dòng hỏng
            rows = json.loads("[" + ",".join(lines) + "]")
            if len(rows) != len(lines):  # có dòng không phải một giá trị JSON trọn: đi đường từng dòng như cũ
                raise ValueError
        except ValueError:
            rows = []
            for s in lines:
                try:
                    rows.append(json.loads(s))
                except ValueError:
                    continue
        for d in rows:
            if isinstance(d, dict) and d.get("thao_tac") in kinds:
                get = d.get
                new.append({k: v if type(v) is str else str(v or "") for k in keys for v in (get(k),)})
    head = new[0]["luc"] if new else "9999"
    old = []
    if LOG_FILE.is_file():
        with LOG_FILE.open(encoding="utf-8", errors="replace") as f:
            for s in f:
                if s[:19] >= head and STAMP.match(s):
                    break
                m = OLD_LINES.match(s.rstrip("\r\n"))
                if m and m.group(1) < head:
                    d = old_line(m.group(1), m.group(2), m.group(3).split(" "))
                    if d:
                        old.append(d)
    return old + new


def pick(items: list, filter_by: dict) -> list:
    """Lọc theo Project, env, repo, thao tác; mới nhất trước."""
    for k in ("du_an", "env", "repo", "thao_tac"):
        if filter_by.get(k):
            items = [d for d in items if d.get(k) == filter_by[k]]
    return items[::-1]


def read_actions(filter_by: dict) -> list:
    """Mới nhất trước, đã lọc."""
    return pick(all_actions(), filter_by)


def log_view(filter_by: dict) -> dict:
    off = all_actions()
    items = pick(off, filter_by)
    return {"dong": items[:LOG_SHOWN], "tong": len(items), "du_an": [{"ma": p["ma"], "ten": p["ten"]} for p in du_an.all_items()],
            "env": sorted({d["env"] for d in off if d["env"]}), "repo": sorted({d["repo"] for d in off if d["repo"]})}


def log_csv(filter_by: dict) -> bytes:
    """Xuất đúng các dòng đang lọc. Ô bắt đầu bằng = + - @ được thêm dấu nháy để bảng tính không chạy công thức."""
    import csv
    import io
    found = io.StringIO()
    w = csv.writer(found)
    column = ("luc", "du_an", "thao_tac", "env", "repo", "doi_tuong", "ref", "gate", "ket_qua", "ghi_chu")
    w.writerow(["Time", "Project", "Action", "Env", "Repo", "Target", "Tag or sha", "Gate", "Result", "Note"])
    for d in read_actions(filter_by):
        w.writerow(["'" + v if v[:1] in ("=", "+", "-", "@") else v for v in (str(d.get(c, "")) for c in column)])
    return found.getvalue().encode("utf-8")
