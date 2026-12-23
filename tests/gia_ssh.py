"""gia_ssh.py — ssh giả chạy lệnh TẠI CHỖ, dùng chung cho test cầu SSH (FR-319 trở đi). Không phải test.

    from gia_ssh import GiaSsh
    g = GiaSsh(thu_muc_tam, shell="sh")   # dựng tệp thực thi; đặt config.SSH_BIN = str(g.bin)
    ... gọi mã cầu (remote_run.ssh_remote, files.ssh_upload: Popen + stdin) ...
    g.so_lan()        # số lần ssh được gọi (không tính `ssh -O`)
    g.env(i)          # env của lần gọi thứ i (1-based), dict

Đối số như remote_run.ssh_commands: bỏ mọi cặp `-o X`, đối số kế là host, đối số cuối là lệnh. Lệnh chạy bằng `<shell> -c` trong thư mục
`nha` (HOME giả của Host), stdin, stdout, stderr, mã thoát đi thẳng như ssh thật: script Host của cầu chạy y như trên Host, với
sh, bash, dash, zsh tuỳ `shell`. Mỗi lần gọi ghi một dòng `host` vào tệp đếm và env vào env.<n>, để test đếm lệnh ssh và kiểm biến (AC-747).
Khác ssh thật: không kênh mạng, không SIGHUP khi trình duyệt đứt (đóng stdin là EOF), shell đăng nhập không đọc rc.
"""
from __future__ import annotations

import shlex
import shutil
from pathlib import Path


def co_shell(shell: str) -> str:
    """Đường tuyệt đối của shell nếu máy có, rỗng nếu không."""
    return shell if shell.startswith("/") and Path(shell).exists() else (shutil.which(shell) or "")


class GiaSsh:
    def __init__(self, thu_muc: Path, shell: str = "sh"):
        self.dir = Path(thu_muc)
        self.dir.mkdir(parents=True, exist_ok=True)
        self.nha = self.dir / "nha"
        self.nha.mkdir(exist_ok=True)
        self.dem = self.dir / "dem"
        self.dem.write_text("")
        sh = co_shell(shell)
        if not sh:
            raise FileNotFoundError(shell)
        self.shell = sh
        q = shlex.quote
        self.bin = self.dir / "ssh"
        self.bin.write_text(
            "#!/bin/sh\n"
            "while [ $# -gt 0 ]; do case $1 in -O) exit 0;; -o) shift 2;; *) break;; esac; done\n"
            "h=$1; shift\n"
            "while [ $# -gt 1 ]; do shift; done\n"
            f"printf '%s\\n' \"$h\" >> {q(str(self.dem))}\n"
            f"n=$(wc -l < {q(str(self.dem))} | tr -d ' ')\n"
            f"env > {q(str(self.dir))}/env.$n\n"
            f"cd {q(str(self.nha))} || exit 255\n"
            f"exec {q(sh)} -c \"$1\"\n")
        self.bin.chmod(0o755)

    def so_lan(self) -> int:
        return len(self.dem.read_text().splitlines())

    def env(self, i: int) -> dict:
        p = self.dir / f"env.{i}"
        if not p.exists():
            return {}
        return dict(x.split("=", 1) for x in p.read_text(errors="replace").splitlines() if "=" in x)
