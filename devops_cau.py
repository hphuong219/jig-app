#!/usr/bin/env python3
"""devops_cau.py — cầu nối trigger Jenkins cho màn «Trigger Jenkins» của web-client. Chạy TRÊN MAC, ngoài Docker.

web-client mở ra LAN và không đăng nhập, nên container KHÔNG giữ token và không gọi Jenkins. Trigger đi qua tiến trình
này, chỉ nghe 127.0.0.1: máy khác trong LAN không tới được. Trang điều khiển do chính tiến trình này phục vụ và được
nhúng bằng iframe, nên script của :8300 (báo cáo HTML cùng origin) cũng không gọi được API ở đây.

Đi đúng quy trình skill jenkins: gate → kế hoạch (`trigger` không --yes) → người gõ tên env → `trigger --yes`
→ autoapprove → watch. Gate có ❌ thì chặn cả lô, không có đường bỏ gate. Token do jenkins.py tự đọc.
Lệnh ghi Jenkins cần mã xác nhận riêng (`devops_cau.py dat-ma`, chỉ lưu băm scrypt), vì Origin chỉ chặn được trình duyệt,
tiến trình khác trên Mac giả được header. Chưa đặt mã thì không trigger được. Sai 5 lần khoá 15 phút. Param chỉ nhận tag,
và ở env có gate chỉ nhận đúng giá trị gate đã kiểm. Gate chạy lại ngay trước khi POST.

Trang `/secret` điều khiển fetch Secrets Manager theo skill aws-sm: `locate` → người chọn profile → `match` → duyệt key
→ gõ tên env → `fetch`. Value không đi qua tiến trình này. Không dùng --force: bản cũ đổi tên `.truoc-<lúc>` thay vì mất;
PROD ghi tệp làm việc như env khác (FR-139, 26/11); bản dựng tay cho golive được giữ riêng ở .tay- (cau/tep_tay.py).
Repo, env, đường job đến từ project đang chọn (du_an.py), ClassForMe là project có sẵn. Production chưa biết bố cục job.
SIT là nơi pipeline bắt đầu: không có env nguồn nên không gate, job build HEAD main theo mặc định, không có Approval.

Mã ở gói cau/ (ADR-2). Tệp này là vỏ: app và launchd vẫn chạy `devops_cau.py`, test vẫn `import devops_cau as C`.
`C.x` đọc và `C.x = …` ghi thẳng vào module chủ của x, nên gán đè trong test tác động đúng chỗ mọi module đọc.
"""
from __future__ import annotations

import importlib as _importlib
import sys as _sys
import types as _types

import cau as _cau


def _owners() -> dict[str, _types.ModuleType]:
    """Tên → module chủ. Tên import (os, du_an, Path, …) có ở nhiều module: lấy module nạp trước. Module của gói thì không."""
    ra: dict[str, _types.ModuleType] = {}
    for m in _cau.MODULES:
        mod = _importlib.import_module(_cau.module_name(m))
        for k, v in vars(mod).items():
            if not k.startswith("__") and not (isinstance(v, _types.ModuleType) and v.__name__.startswith(("cau.", "man.", "nguon."))):
                ra.setdefault(k, mod)
    return ra


_OWNER = _owners()


class _Shell(_types.ModuleType):
    def __getattr__(self, name):
        try:
            return getattr(_OWNER[name], name)
        except KeyError:
            raise AttributeError(f"module devops_cau has no attribute {name!r}") from None

    def __setattr__(self, name, value):
        mod = _OWNER.get(name)
        if mod is None:
            super().__setattr__(name, value)
        else:
            setattr(mod, name, value)

    def __delattr__(self, name):
        mod = _OWNER.get(name)
        if mod is None:
            super().__delattr__(name)
        else:
            delattr(mod, name)


_sys.modules[__name__].__class__ = _Shell

if __name__ == "__main__":
    _cau.main.main()
