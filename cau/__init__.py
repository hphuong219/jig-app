"""Gói cầu của Jig (ADR-2), phần lõi (FR-215): server, bộ định tuyến, runner, config, mã xác nhận, Activity, phiên PROD, workspace.
Mã của từng màn ở man/<màn>/cau, client theo nguồn ở nguon/<nguồn>. Vỏ devops_cau.py nạp mọi module theo MODULES và chuyển `C.x` tới module chủ của x.
Tên ngắn là module của cau/; tên có dấu chấm đầy đủ (man.…, nguon.…) là module ngoài cau/."""

MODULES = (
    "config",
    "activity",
    "codes",
    "runner",
    "tools",
    "claude",
    "connections",
    "nguon.jenkins.client",
    "nguon.gitlab.client",
    "man.jenkins.cau.jenkins",
    "man.cho.cau.approve",
    "man.git.cau.mr",
    "nguon.aws.client",
    "man.secret.cau.sm",
    "export",
    "man.argo.cau.argo",
    "nguon.argo.login",
    "project",
    "man.setup.cau.setup",
    "man.api.cau.api",
    "man.ssh.cau.machines",
    "man.ssh.cau.mac_tmux",
    "man.ssh.cau.host_tmux",
    "man.ssh.cau.terminal",
    "man.ssh.cau.sessions",
    "man.ssh.cau.remote_run",
    "man.ssh.cau.files",
    "man.ssh.cau.finder",
    "man.ssh.cau.preview",
    "man.ssh.cau.workdir",
    "man.ssh.cau.copy_paste",
    "man.ssh.cau.network",
    "man.ssh.cau.ports",
    "man.ssh.cau.workspace",
    "man.ssh.cau.events",
    "pages",
    "man.jenkins.cau",
    "man.cho.cau",
    "man.git.cau",
    "man.argo.cau",
    "man.secret.cau",
    "man.ssh.cau",
    "man.api.cau",
    "man.setup.cau",
    "core",
    "routes",
    "server",
    "main",
)


def module_name(m: str) -> str:
    """Tên import đầy đủ của một mục trong MODULES."""
    return m if "." in m and m.split(".", 1)[0] in ("man", "nguon") else "cau." + m
