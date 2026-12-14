"""M-SM12, M-SM13: value hiện ở trang Compare envs và value gợi ý khi thêm field sang env khác.
Chữ trên trang là chuỗi: field không phải chuỗi (số, boolean, JSON) hiện dạng JSON, và lúc lưu trả về đúng kiểu cũ."""

from __future__ import annotations

import json
import re


def is_prod(env) -> bool:
    return str(env or "").lower() == "prod"


def text(v) -> str:
    return "" if v is None else v if isinstance(v, str) else json.dumps(v, ensure_ascii=False)


def swap_env(s: str, src: str, dst: str) -> str:
    """Tên env nguồn đứng thành một từ thì thay bằng env đích, giữ kiểu chữ: sit-db → uat-db, SIT → UAT. `prod` không khớp trong preprod, pre-prod, nonprod, non-prod. Sau mã %2F của URL cũng là đầu từ."""
    def new(m):
        w = m.group(0)
        return dst.upper() if w.isupper() else dst.capitalize() if w[0].isupper() else dst.lower()
    return re.sub(rf"(?:(?<![a-z0-9])|(?<=%[0-9a-f]{{2}}))(?<!pre-)(?<!non-){re.escape(src)}(?![a-z0-9])", new, s, flags=re.I)


def same_kind(new: str, old):
    """Value gõ trên trang → đúng kiểu của value nguồn. Không đọc được thành kiểu đó thì giữ chuỗi người dùng gõ."""
    if old is None or isinstance(old, str):
        return new
    try:
        v = json.loads(new)
    except ValueError:
        return new
    number = isinstance(v, (int, float)) and isinstance(old, (int, float)) and isinstance(v, bool) == isinstance(old, bool)
    return v if number or type(v) is type(old) else new


def show(row: dict, sides: dict) -> dict:
    """Thêm value hai bên vào một hàng so env. sides: {"a": (env, có field không, value), "b": ...}.
    AC-384 (D-79): value PROD không đi cùng hàng (`an_a`/`an_b`), trang bấm Show từng field qua /sm/gia-tri; gợi ý của nguồn PROD đến cùng Show (`dich`, AC-385), mọi field."""
    for side, (env, has, v) in sides.items():
        if has and is_prod(env):
            row["an_" + side] = True
        elif has:
            row["v" + side] = text(v)
    if "nhac_chep" in row:  # field chỉ có một bên: gợi ý value cho bên kia
        src, dst = ("a", "b") if sides["a"][1] else ("b", "a")
        if "v" + src in row:
            row["goi_y"] = swap_env(row["v" + src], sides[src][0], sides[dst][0])
    return row
