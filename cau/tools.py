"""Công cụ trên máy đang chạy Jig (FR-83, AC-170): dò, đổi đường cầu đang dùng, báo thiếu. Dùng chung cho Setup, SSH, Argo (FR-215).
Chỗ giữ đường của từng công cụ do module chủ ghi vào slots bằng register, nên cau/ lõi không nạp mã của màn nào."""

from __future__ import annotations

import cai_dat
import do_may

from cau import config



slots: list[tuple] = [("tmux", config, "TMUX"), ("ssh", config, "SSH_BIN")]  # màn và nguồn tự ghi thêm chỗ của mình bằng register (ttyd: man/ssh, node: nguon/argo)


def register(name: str, mod, attr: str) -> None:
    """Công cụ name nằm ở mod.attr. Gọi lúc module của màn hay nguồn được nạp; ghi lại thì thay chỗ cũ."""
    slots[:] = [x for x in slots if x[0] != name] + [(name, mod, attr)]


def _slots():
    order = {"tmux": 0, "ssh": 1, "ttyd": 2, "node": 3}  # thứ tự như 1.22: tmux, ssh, ttyd, node
    return tuple(sorted(slots, key=lambda x: order.get(x[0], 9)))


def apply_tools(force: tuple = (), deep: bool = False) -> None:
    """Đổi đường cầu đang dùng theo bộ dò. Chỉ thay đường không chạy được, trừ công cụ người dùng vừa đặt (force), nên gán của test vẫn giữ."""
    for name, mod, attr in _slots():
        p = do_may.find(name, deep)
        if p and (name in force or not do_may.runs(getattr(mod, attr))):
            setattr(mod, attr, p)
    config.PATH_ENV = cai_dat.PATH_ENV = do_may.path_env()


def scan_tools(new: bool = False) -> None:
    """Lúc cầu khởi động (luồng nền) và khi Setup bấm Check again: dò sâu, ghi cache, đổi đường đang dùng."""
    do_may.scan(new)
    apply_tools()


def need_tools(names: tuple) -> list[str]:
    """Công cụ còn thiếu cho một việc. Đường đang dùng không chạy được thì dò sâu một lần trước khi báo thiếu."""
    slots = {n: (m, a) for n, m, a in _slots()}
    lack = lambda: [n for n in names if not do_may.runs(getattr(*slots[n]))]
    if lack():
        apply_tools(deep=True)
    return lack()


def missing_text(lack: list[str]) -> str:
    brew = [n for n in lack if do_may.TOOLS[n]["install"].startswith("brew install ")]
    how = "; ".join(([f"brew install {' '.join(brew)}"] if brew else []) + [do_may.TOOLS[n]["install"] for n in lack if n not in brew])
    many = len(lack) > 1
    return f"Jig cannot find {' and '.join(lack)} on this Mac. Install {'them' if many else 'it'} with {how}, or set {'their paths' if many else 'its path'} in Setup."
