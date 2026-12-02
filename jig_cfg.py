#!/usr/bin/env python3
"""jig_cfg.py — Jig đặt dữ liệu ở đâu, lấy skill ở đâu. Mọi tệp cần skill đều nhập từ đây, không tự tính đường.

FR-140 (1.21): mọi máy dùng một thư mục dữ liệu, ~/Library/Application Support/Jig/devops, và bản skill đóng trong app (IN_APP).
Máy còn dữ liệu ở ~/Documents/devops-tool-skill thì jig_move chép sang một lần lúc import, trước mọi chỗ đọc ROOT; thư mục cũ
giữ nguyên, Jig thôi đọc. Chép hỏng thì phiên đó dùng thư mục cũ như trước và lần mở sau làm lại (xem jig_move).

DEVOPS_TOOL_HOME do người chạy đặt (test, e2e, người sửa skill) thì thắng: ROOT là thư mục đó, không chuyển gì, skill lấy ở
ROOT/.skills nếu có. Lý do: biến này là cách nói rõ «dùng bộ tool ở đây» (skill cũng đọc nó); các bộ e2e dựng skill giả trong .skills
của thư mục thử; người sửa skill thử được mà không phải dựng lại app. App mở từ Finder không có biến này nên luôn dùng IN_APP.
Skill đọc DEVOPS_TOOL_HOME để biết chỗ ghi devops.env, plans/, resources/, nên đặt biến này cho mọi tiến trình con; JIG_SKILLS
truyền thư mục skill Jig tự chọn xuống tiến trình con, để con không chọn khác cha (con thấy DEVOPS_TOOL_HOME như do người đặt).
"""
from __future__ import annotations

import os
from pathlib import Path

import do_may
import jig_move

IN_APP = Path(__file__).resolve().parent / "skills"
OLD_ROOT = Path("~/Documents/devops-tool-skill").expanduser()
NEW_ROOT = Path("~/Library/Application Support/Jig/devops").expanduser()
PATH_ENV = do_may.path_env()  # thư mục công cụ đã dò (FR-83) trước PATH: app mở từ Finder chỉ có PATH hệ thống
SELF_SET = os.environ.get("DEVOPS_TOOL_HOME", "")


def pick_root() -> Path:
    if SELF_SET:
        return Path(SELF_SET).expanduser()
    return jig_move.run(OLD_ROOT, NEW_ROOT)


def pick_skills(root: Path) -> Path:
    inherited = os.environ.get("JIG_SKILLS")
    if inherited:
        return Path(inherited)
    if SELF_SET and (root / ".skills").is_dir():
        return root / ".skills"
    return IN_APP


ROOT = pick_root()
SKILLS = pick_skills(ROOT)
os.environ["DEVOPS_TOOL_HOME"] = str(ROOT)
if not SELF_SET:  # DEVOPS_TOOL_HOME tự đặt: tiến trình con tự chọn lại theo cùng luật như trước 1.21 (test tạo .skills sau lúc import)
    os.environ["JIG_SKILLS"] = str(SKILLS)


def move_line() -> dict | None:
    """Dòng của Setup về lần chuyển thư mục (FR-140). DEVOPS_TOOL_HOME tự đặt thì không có dòng nào."""
    return None if SELF_SET else jig_move.setup_line(NEW_ROOT)
