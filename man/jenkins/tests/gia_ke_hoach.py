"""gia_ke_hoach.py — AC-690: đáp giả cho lệnh `ke-hoach-doc` (một tiến trình con đọc phần của mọi repo) dựng lại từ đáp giả từng lệnh cũ
(`tham-so`, `trigger` chạy thử, `state`) của runner giả trong test. Lời gọi vẫn ghi vào runner giả theo thứ tự cũ, nên assert cũ trên danh sách
lệnh (ran, seen…) giữ nguyên. Luật như jenkins_cfm.plan_read: swap thì bỏ tham-so; trigger rc ≠ 0 thì dừng, repo sau là null.

    JK.runner.run = gia_ke_hoach.boc(fake_run)
"""

from __future__ import annotations

import json


def _target(params: list) -> str:
    return next((p.split("=", 1)[1] for k in ("RC_TAG", "IMAGE_TAG") for p in params if p.startswith(k + "=") and p.split("=", 1)[1]), "")


def ke_hoach(fake, env: str, muc: list) -> tuple[int, str]:
    kq: list = []
    for m in muc:
        params = list(m["params"])
        if not m.get("swap"):
            rc, out = fake("tham-so", env, m["ten"], limit=30)
            try:
                names = set(json.loads(out.strip().splitlines()[-1])) if rc == 0 else None
            except (IndexError, ValueError, TypeError):
                names = None
            params = ([p for p in params if p.split("=", 1)[0] in names] if names else params) or params
        rc, out = fake("trigger", env, m["ten"], *params)
        dich = _target(params)
        r = {"ten": m["ten"], "params": params, "dich": dich, "trigger": {"rc": rc, "out": out, "err": ""}, "state": None}
        kq.append(r)
        if rc != 0:
            break
        rc, out = fake("state", env, m["ten"], *([dich] if dich else []))
        r["state"] = {"rc": rc, "out": out, "err": ""}
    return 0, json.dumps({"muc": kq + [None] * (len(muc) - len(kq))})


def boc(fake):
    """runner.run giả nhận thêm ke-hoach-doc; lệnh khác đi thẳng vào fake."""
    def run(*a, **k):
        if a and a[0] == "ke-hoach-doc":
            return ke_hoach(fake, a[1], json.loads(a[2])["muc"])
        return fake(*a, **k)
    return run
