"""FR-129 đến FR-131: workspace là tên, màu, danh sách Project và Công cụ để hiện. Không phải phân quyền: chỉ lọc, không mở thêm quyền nào.
`workspace.json` cạnh `du-an.json`, không có token hay value. Mã rỗng là «All projects»: có sẵn, không sửa, không xoá.
Đọc thì bỏ Project, Công cụ lạ khỏi ảnh trả ra nhưng giữ trong tệp: `du-an.json` hỏng nhất thời không được làm workspace mất Project."""

from __future__ import annotations

import json
import re
import secrets
import threading
import time
import unicodedata
from contextlib import contextmanager
from contextvars import ContextVar
from pathlib import Path

import du_an

from cau import activity, config, owner, project
from nguon.aws import env_profile

TOOLS = ("cho", "jenkins", "git", "argo", "secret", "ssh", "api")  # Công cụ của shell (FR-126); Setup luôn có. FR-173: trước ở cau/role.py

ALL_NAME = "All projects"
NAME_MAX, WS_MAX, COLORS = 40, 20, 7  # bảy màu trong ui/token.css, không có đỏ (đỏ là PROD)
CODE_RE = re.compile(r"^[0-9a-f]{8}$")
lock = threading.RLock()


def file() -> Path:
    return Path(config.ROOT) / "workspace.json"


def clean_name(s: object) -> str:
    s = unicodedata.normalize("NFC", s) if isinstance(s, str) else ""
    return re.sub(r"\s+", " ", re.sub(r"[\x00-\x1f\x7f]", " ", s)).strip()


def texts(x: object) -> list[str]:
    return list(dict.fromkeys(i for i in x if isinstance(i, str))) if isinstance(x, list) else []


def valid(w: object) -> dict | None:
    if not isinstance(w, dict) or not CODE_RE.match(str(w.get("ma") or "")):
        return None
    name = clean_name(w.get("ten"))
    if not name or len(name) > NAME_MAX:
        return None
    color = w.get("mau")
    return {"ma": w["ma"], "ten": name, "mau": color if type(color) is int and 1 <= color <= COLORS else 1, "du_an": texts(w.get("du_an")), "cong_cu": texts(w.get("cong_cu"))}


def load() -> tuple[dict, bool]:
    """(dữ liệu, tệp hỏng). Một mục hỏng thì bỏ mục đó, phần còn lại dùng được."""
    try:
        d = json.loads(file().read_text(encoding="utf-8"))
        items = d["ds"]
        if not isinstance(items, list):
            raise ValueError
    except FileNotFoundError:
        return {"ds": [], "dang": ""}, False
    except (OSError, ValueError, KeyError, TypeError):
        return {"ds": [], "dang": ""}, True
    found: dict[str, dict] = {}
    for w in map(valid, items[:WS_MAX]):
        if w and w["ma"] not in found:
            found[w["ma"]] = w
    current = d.get("dang")
    return {"ds": list(found.values()), "dang": current if isinstance(current, str) and current in found else ""}, False


def save(d: dict) -> None:
    f, broken = file(), load()[1]
    f.parent.mkdir(parents=True, exist_ok=True)
    if broken:  # không ghi đè im lặng lên tệp không đọc được
        f.replace(f.with_name(f"workspace.json.loi-{time.strftime('%Y%m%d-%H%M%S')}"))
    tmp = f.with_name(".workspace.tam")
    tmp.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.chmod(0o600)
    tmp.replace(f)


def known() -> list[str]:
    return [p["ma"] for p in du_an.all_items()]


def shown(w: dict, codes: list[str]) -> dict:
    return {**w, "du_an": [c for c in codes if c in w["du_an"]], "cong_cu": [t for t in TOOLS if t in w["cong_cu"]]}


_asked: ContextVar = ContextVar("jig_workspace", default=None)  # FR-137: workspace của cửa sổ gửi yêu cầu; rỗng là All projects, None là yêu cầu không nêu


@contextmanager
def asked(code: str | None):
    t = _asked.set(code)
    try:
        yield
    finally:
        _asked.reset(t)


def named() -> bool:
    """Yêu cầu có nêu workspace, kể cả rỗng (All projects)."""
    return _asked.get() is not None


def everything() -> dict:
    return {"ma": "", "ten": ALL_NAME, "mau": 0, "du_an": known(), "cong_cu": list(TOOLS)}


def find(code: str) -> dict | None:
    """Workspace theo mã, rỗng là All projects, mã lạ là None."""
    if not code:
        return everything()
    codes = known()
    return next((shown(x, codes) for x in load()[0]["ds"] if x["ma"] == code), None)


def active() -> dict:
    """Workspace của yêu cầu (cửa sổ nêu bằng header hay ?ws=); không nêu thì workspace đang dùng của app. Mã vừa bị xoá thì All projects."""
    code = _asked.get()
    return saved() if code is None else find(code) or everything()


def saved() -> dict:
    """Workspace đang dùng của app, hay All projects. Project đang dùng nằm ngoài workspace (tệp sửa tay, Project vừa mất) thì về All projects, không tự đổi Project."""
    d, codes = load()[0], known()
    w = next((shown(x, codes) for x in d["ds"] if x["ma"] == d["dang"]), None)
    if w and du_an.selected()["ma"] in w["du_an"]:
        return w
    return everything()


def view() -> dict:
    d, broken = load()
    codes = known()
    return {"ds": [shown(w, codes) for w in d["ds"]], "dang": active(), "toi_da": WS_MAX, "ten_dai": NAME_MAX, "so_mau": COLORS, "hong": broken, "dang_chay": owner.running()}


def store(d: dict) -> dict:
    """Tạo (không có mã) hay sửa. Sửa workspace đang dùng mà Project đang dùng bị bỏ ra thì đổi sang Project đầu của nó; job đang chạy không chặn (FR-134)."""
    code, name = str(d.get("ma") or ""), clean_name(d.get("ten"))
    codes = known()
    want, tools = [c for c in codes if c in texts(d.get("du_an"))], [t for t in TOOLS if t in texts(d.get("cong_cu"))]
    color = d.get("mau")
    if not name or len(name) > NAME_MAX:
        return {"loi": f"Name the workspace, up to {NAME_MAX} characters."}
    if not want:
        return {"loi": "Pick at least one project."}
    if not tools:
        return {"loi": "Pick at least one tool."}
    if type(color) is not int or not 1 <= color <= COLORS:
        return {"loi": "Pick a color."}
    with lock:
        data = load()[0]
        old = next((w for w in data["ds"] if w["ma"] == code), None)
        if code and not old:
            return {"loi": "This workspace no longer exists."}
        if name.casefold() == ALL_NAME.casefold() or any(w["ten"].casefold() == name.casefold() and w["ma"] != code for w in data["ds"]):
            return {"loi": "Another workspace has this name."}
        if not old and len(data["ds"]) >= WS_MAX:
            return {"loi": f"Jig keeps up to {WS_MAX} workspaces. Delete one first."}
        new = {"ma": code or secrets.token_hex(4), "ten": name, "mau": color, "du_an": want, "cong_cu": tools}
        before = du_an.selected()["ma"]
        if old and saved()["ma"] == code and before not in want:
            r = project.changed(want[0], any_workspace=True)
            if r.get("loi"):
                return {"loi": r["loi"]}
        try:
            save({**data, "ds": [new if w["ma"] == code else w for w in data["ds"]] if old else [*data["ds"], new]})
        except OSError:
            if du_an.selected()["ma"] != before:
                project.changed(before, any_workspace=True)
            return {"loi": "Could not save the workspace on this Mac. Nothing changed."}
    activity.log_event("WORKSPACE", "sua" if old else "tao", new["ma"], "du_an=%d" % len(want))
    return {"ok": True, "ma": new["ma"], **view()}


def delete(code: str) -> dict:
    with lock:
        data = load()[0]
        left = [w for w in data["ds"] if w["ma"] != code]
        if len(left) == len(data["ds"]):
            return {"loi": "This workspace no longer exists."}
        try:
            save({"ds": left, "dang": "" if data["dang"] == code else data["dang"]})
        except OSError:
            return {"loi": "Could not save on this Mac. Nothing changed."}
    env_profile.drop(code)  # profile AWS theo env là thuộc tính của workspace
    activity.log_event("WORKSPACE", "xoa", code)
    return {"ok": True, **view()}


def switch(code: str, prefer: str = "") -> dict:
    """AD-W2: đổi Project, ghi workspace. Hỏng bước nào thì trả nguyên trạng. Job đang chạy không chặn (FR-134). `prefer` là Project trang nhớ của workspace đó."""
    with lock:
        data, codes = load()[0], known()
        if code:
            w = next((shown(x, codes) for x in data["ds"] if x["ma"] == code), None)
            if not w:
                return {"loi": "This workspace no longer exists."}
            if not w["du_an"]:
                return {"loi": f"{w['ten']} has no projects. Add one in Setup › Workspaces."}
            allowed = w["du_an"]
        else:
            allowed = codes
        before = du_an.selected()["ma"]
        # chọn Project: cái trang nhớ, rồi cái đang dùng nếu vẫn thuộc workspace, rồi cái đầu tiên
        target = next((c for c in (prefer, before) if c in allowed), allowed[0])
        if target != before:
            r = project.changed(target, any_workspace=True)
            if r.get("loi"):
                return {"loi": r["loi"]}
        try:
            save({**data, "dang": code})
        except OSError:
            if target != before:
                project.changed(before, any_workspace=True)
            return {"loi": "Could not save on this Mac. You are still in the same workspace."}
    activity.log_event("WORKSPACE", "doi", code or "all", target)
    return {"ok": True, "doi_du_an": target != before, **view(), "dang": saved()}


def joined(code: str, ws: str) -> str:
    """Project vừa thêm vào luôn workspace `ws`: workspace đang dùng trước lúc thêm, vì thêm xong thì Project đang dùng đã là Project mới.
    Trả tên workspace, rỗng là All projects."""
    with lock:
        data = load()[0]
        w = next((x for x in data["ds"] if x["ma"] == ws), None)
        if not w:
            return ""
        if code not in w["du_an"]:
            try:
                save({**data, "ds": [{**x, "du_an": [*x["du_an"], code]} if x is w else x for x in data["ds"]]})
            except OSError:
                return ""
        return w["ten"]


def left(code: str) -> None:
    """Project bị xoá ở Setup rời mọi workspace. Workspace đang dùng còn Project khác thì đổi sang đó, hết Project thì về All projects."""
    with lock:
        data = load()[0]
        items = [{**w, "du_an": [c for c in w["du_an"] if c != code]} for w in data["ds"]]
        now = next((w for w in items if w["ma"] == data["dang"]), None)
        current, rest = data["dang"], [c for c in known() if now and c in now["du_an"]]
        if now and du_an.selected()["ma"] not in rest:
            if rest:
                du_an.swap(rest[0])
            else:
                current = ""
        if items != data["ds"] or current != data["dang"]:
            try:
                save({"ds": items, "dang": current})
            except OSError:
                pass  # đọc vẫn bỏ Project không còn; lần ghi sau dọn
