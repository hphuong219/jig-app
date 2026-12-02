#!/usr/bin/env python3
"""JG-TIMEOUT-1 — lệnh ngoài hay lời gọi mạng không có hạn giờ trong mã của Jig.

Cầu (`devops_cau.py`) phục vụ mọi trang bằng một tiến trình: một lệnh ssh, tmux, aws, git hay một urlopen treo là nút bấm
treo theo, và luồng nền (nhịp cwd, nhịp mạng) đứng luôn. Quy ước đã viết trong mã: «mạng im lặng: lệnh trên Host tự dừng,
phía Mac không được chờ mãi» (devops_cau.py, ssh_xa), «Lệnh tìm huỷ được và tự dừng sau 30 giây» (FR-12).
Ứng viên (warn): chưa có lỗi lọt ghi lại; mục này giữ quy ước đó không bị quên ở chỗ mới.

Được phép: `.communicate()` / `.wait()` ngay trong nhánh `except TimeoutExpired` sau khi đã `.kill()` — đó là gom xác tiến trình;
và `.wait()` / `.communicate()` của `p` khi cùng hàm có đồng hồ canh `threading.Timer(…, p.kill)` (ssh_tim, chay_doi_chieu).
"""
from __future__ import annotations

import ast
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from _jig import Finding, chay, tep_py  # noqa: E402

META = {"id": "JG-TIMEOUT-1", "title": "subprocess/urlopen không có timeout (cầu treo theo lệnh ngoài)"}
HAM = {"subprocess.run", "subprocess.check_output", "subprocess.check_call", "subprocess.call"}
DUOI = ("communicate", "wait")


def gom_xac(cha: dict, n: ast.AST) -> bool:
    """n nằm trong except TimeoutExpired mà nhánh đó đã gọi .kill()."""
    while n in cha:
        n = cha[n]
        if isinstance(n, ast.ExceptHandler):
            ten = ast.unparse(n.type) if n.type else ""
            return "TimeoutExpired" in ten and any(isinstance(x, ast.Call) and ast.unparse(x.func).endswith(".kill") for x in ast.walk(n))
    return False


def co_dong_ho(cha: dict, n: ast.Call) -> bool:
    """Cùng hàm có threading.Timer(hạn, <biến>.kill) cho đúng biến đang chờ."""
    bien = ast.unparse(n.func.value)
    ham = n
    while ham in cha and not isinstance(ham, (ast.FunctionDef, ast.AsyncFunctionDef)):
        ham = cha[ham]
    return any(isinstance(x, ast.Call) and ast.unparse(x.func) in ("threading.Timer", "Timer") and len(x.args) >= 2
               and ast.unparse(x.args[1]) == bien + ".kill" for x in ast.walk(ham))


def scan(root: Path) -> list[Finding]:
    ra = []
    for path, cay in tep_py(root):
        cha = {c: p for p in ast.walk(cay) for c in ast.iter_child_nodes(p)}
        for n in ast.walk(cay):
            if not isinstance(n, ast.Call):
                continue
            ten = ast.unparse(n.func)
            co_han = any(k.arg == "timeout" for k in n.keywords)
            if ten in HAM or ten.endswith((".urlopen",)) or ten == "urlopen":
                if ten.endswith("urlopen") and len(n.args) >= 3:
                    co_han = True
            elif isinstance(n.func, ast.Attribute) and n.func.attr in DUOI and not n.args:
                if gom_xac(cha, n) or co_dong_ho(cha, n):
                    continue
            else:
                continue
            if not co_han:
                ra.append(Finding(path, n.lineno, ast.unparse(n)[:100], "thêm timeout=… và bắt TimeoutExpired/TimeoutError thành một câu dễ đọc"))
    return ra


if __name__ == "__main__":
    sys.exit(chay(scan, META))
