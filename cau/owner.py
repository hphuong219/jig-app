"""FR-133, FR-134, AD-W5: thứ gì trong cầu thuộc về một Project thì mang mã Project ở đây. Luồng nền giữ Project của nơi mở nó.
Không import module nào của gói trừ config: jenkins, sm, argo, runner đều dùng tệp này lúc nạp."""

from __future__ import annotations

import contextvars
import os
import threading
from collections.abc import MutableMapping

import du_an

from cau import config

_drops: list = []  # hàm bỏ phần của một Project, mỗi bộ nhớ theo Project đăng ký một hàm


def on_change(drop) -> None:
    _drops.append(drop)


def forget(code: str) -> None:
    """Bỏ mọi thứ cầu đang nhớ của Project `code`; của Project khác không đụng."""
    for drop in _drops:
        drop(code)


NO_SCOPE = "Jig could not tell which project this is for, so nothing was sent. Refresh this page."


def child_env(project: str = "", **extra) -> dict:
    """Môi trường của mọi tiến trình con: Project của phạm vi (hay Project nêu đích danh) ở JIG_DU_AN."""
    return {**os.environ, **extra, "JIG_DU_AN": project or du_an.code()}


def need_scope() -> None:
    """AD-W4: khi trang đã gửi header, Đường ghi chạy ngoài phạm vi (luồng mở sai cách) thì dừng, không lấy Project đang dùng."""
    if config.REQUIRE_PROJECT_HEADER and not du_an.scoped():
        raise du_an.ProjectError(NO_SCOPE)


def spawn(func, *args) -> threading.Thread:
    """Luồng nền trong bản sao ngữ cảnh của nơi gọi, và giữ đúng Project đó tới khi xong dù người dùng đã đổi Project."""
    def go():
        du_an.pin()
        func(*args)
    t = threading.Thread(target=contextvars.copy_context().run, args=(go,), daemon=True)
    t.start()
    return t


WRONG = "This was prepared in {cu}, but you are in {nay}. Nothing was sent. Go back to {cu}, or prepare it again here."


def name_of(code: str) -> str:
    return (du_an.find(code) or {}).get("ten") or code or "another project"


def wrong_project(code: str) -> dict:
    """Câu từ chối, server trả 409. Không gọi ra ngoài, không làm mất kế hoạch của Project kia."""
    return {"loi": WRONG.format(cu=name_of(code), nay=du_an.current().get("ten") or du_an.code()), "sai_du_an": True}


def wrong_job(code: str) -> dict:
    return {"loi": f"This job belongs to {name_of(code)}.", "sai_du_an": True}


plan_stores: list = []  # mọi kho kế hoạch: đặt lại mã xác nhận thì bỏ hết


class Plans(dict):
    """Kế hoạch chờ gửi, mã ngẫu nhiên -> dict. Kế hoạch nào cũng mang `du_an` (gắn lúc đặt vào). Mã ngẫu nhiên không phải là chốt duy nhất:
    chỗ gửi hỏi refusal() trước khi đụng tới kế hoạch."""

    def __init__(self):
        super().__init__()
        plan_stores.append(self)
        on_change(self.drop)

    def __setitem__(self, k, plan):
        if isinstance(plan, dict):
            plan.setdefault("du_an", du_an.code())
        super().__setitem__(k, plan)

    def refusal(self, k: str) -> dict | None:
        """Kế hoạch của Project khác, hay không biết của ai: từ chối."""
        plan = self.get(k)
        return wrong_project(plan.get("du_an") or "") if isinstance(plan, dict) and plan.get("du_an") != du_an.code() else None

    def drop(self, code: str) -> None:
        for k, plan in list(self.items()):
            if not isinstance(plan, dict) or plan.get("du_an") == code:
                self.pop(k, None)


_jobs: list = []  # mọi JobLock, theo thứ tự nạp module


class JobLock:
    """Khoá một-việc-mỗi-lúc của cả Mac, nhớ Project đang giữ (FR-134): câu báo nêu tên, trang hiện running, xoá hay sửa Project đang có việc thì từ chối.
    Giữ khoá khi Project vừa bị xoá hay đổi repo thì ProjectError: việc chưa gửi gì."""

    def __init__(self, what: str):
        self.what, self._lock, self.who = what, threading.Lock(), None
        _jobs.append(self)

    def acquire(self, blocking: bool = True, timeout: float = -1) -> bool:
        need_scope()
        if not self._lock.acquire(blocking, timeout):
            return False
        s = du_an.state()
        with du_an.guard:  # cùng khoá với xoá, sửa Project: hoặc bên kia thấy việc này, hoặc việc này thấy Project đã đổi
            if not s.outdated():
                self.who = {"du_an": s.code, "ten": s.p.get("ten") or s.code, "viec": self.what}
                return True
        self._lock.release()
        raise du_an.ProjectError(du_an.CHANGED.format(ten=s.p.get("ten") or s.code) if du_an.find(s.code) else du_an.GONE)

    def release(self) -> None:
        self.who = None
        self._lock.release()

    def locked(self) -> bool:
        return self._lock.locked()

    def __enter__(self):
        return self.acquire()

    def __exit__(self, *a):
        self.release()

    def busy(self, text: str) -> str:
        """Câu «đang chạy»; Project khác đang giữ thì nêu tên nó."""
        w = self.who
        return f"{text}." if not w or w["du_an"] == du_an.code() else f"{text} in {w['ten']}. Wait for it to finish."


def running() -> list[dict]:
    """Project nào đang chạy việc gì: [{du_an, ten, viec}]."""
    return [dict(w) for j in _jobs if (w := j.who)]


def busy_in(code: str) -> dict | None:
    """Việc đang chạy của Project `code`. Khoá đã giữ mà chưa kịp ghi Project thì JobLock.acquire tự thấy Project đổi."""
    return next((w for w in running() if w["du_an"] == code), None)


class PerProject(MutableMapping):
    """dict tách theo Project của phạm vi: Project này không đọc, không sửa, không xoá được phần của Project kia."""

    def __init__(self, keep_on_change: bool = False):
        self._by: dict[str, dict] = {}
        if not keep_on_change:
            on_change(self.drop)

    @property
    def _d(self) -> dict:
        return self._by.setdefault(du_an.code(), {})

    def __getitem__(self, k):
        return self._d[k]

    def __setitem__(self, k, v):
        self._d[k] = v

    def __delitem__(self, k):
        del self._d[k]

    def __iter__(self):
        return iter(list(self._d))

    def __len__(self):
        return len(self._d)

    def __repr__(self):
        return repr(self._d)

    def clear(self):
        self._d.clear()

    def drop(self, code: str) -> None:
        self._by.pop(code, None)

    def only_elsewhere(self) -> bool:
        """Project của phạm vi chưa có gì, nhưng Project khác có."""
        return not self._d and any(list(self._by.values()))
