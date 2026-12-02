"""Add host của màn SSH (FR-205, AC-298; Q-M1 theo prototype).

Jig ghi khối `Host` vào tệp riêng `~/.ssh/jig_hosts`, không sửa các khối người dùng tự viết trong `~/.ssh/config`. Tệp riêng chỉ có tác dụng khi
`~/.ssh/config` có dòng `Include`: thiếu thì trang hỏi, người dùng đồng ý thì Jig thêm dòng đó một lần ở đầu tệp (Include phải đứng trước mọi khối Host).
Mỗi khối mang dòng chú thích `# jig env=<ENV>` để trang biết env của host (hộp gõ PROD, Q-M13) và `ProxyJump` là bastion của env đó.
[ASSUMPTION] của PRD: mỗi env có một bastion; Jig chưa có cấu hình nào cho bastion nên nhớ bastion người dùng nhập lần đầu cho từng env
(`bastion.json` cạnh các tệp SSH khác của cầu); chưa có thì trang hỏi.
"""

from __future__ import annotations

import json
import os
import re
from pathlib import Path

from cau import activity, config
from man.ssh.cau import machines

ENV_TAG = re.compile(r"^\s*#\s*jig\s+env=([A-Za-z]+)\s*$")
HOST_LINE = re.compile(r"^\s*Host\s+(.+?)\s*$", re.I)
INCLUDE_LINE = re.compile(r"^\s*Include\s+.*\bjig_hosts\b", re.I | re.M)
BASTION = re.compile(r"[A-Za-z0-9_][\w.-]*(@[A-Za-z0-9_][\w.-]*)?(:\d{1,5})?")
ENV = re.compile(r"[A-Z][A-Z0-9]{0,15}")


def config_file() -> Path:
    return Path(os.environ.get("CAU_SSH_CONFIG", "~/.ssh/config")).expanduser()


def hosts_file() -> Path:
    """Tệp riêng của Jig, nằm cạnh ~/.ssh/config."""
    return config_file().parent / "jig_hosts"


def bastion_file() -> Path:
    return config.SSH_CONTROL_DIR / "bastion.json"


def include_text() -> str:
    """Đường trong dòng Include: ~/… khi tệp nằm dưới home (dễ đọc), không thì đường tuyệt đối. machines.ssh_machine hiểu cả hai."""
    p = hosts_file()
    try:
        return "~/" + str(p.relative_to(Path.home()))
    except ValueError:
        return str(p)


def read_text(p: Path) -> str:
    try:
        return p.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return ""


def env_tags() -> dict[str, str]:
    """{host: ENV} từ các khối Jig đã ghi (dòng # jig env=… ngay trước dòng Host)."""
    out, env = {}, ""
    for line in read_text(hosts_file()).splitlines():
        m = ENV_TAG.match(line)
        if m:
            env = m[1].upper()
            continue
        h = HOST_LINE.match(line)
        if h:
            for t in h[1].split():
                if env and config.HOST_NAME.fullmatch(t):
                    out[t] = env
            env = ""
    return out


def bastions() -> dict[str, str]:
    try:
        d = json.loads(bastion_file().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return {str(k).upper(): str(v) for k, v in d.items() if isinstance(v, str) and BASTION.fullmatch(v)} if isinstance(d, dict) else {}


def has_include() -> bool:
    return bool(INCLUDE_LINE.search(read_text(config_file())))


GUESS_ORDER = ("PREPROD", "PROD", "UAT", "SIT", "PT")  # «preprod», «nonprod» là đoạn riêng, không khớp «prod»


def guess_env(host: str) -> str:
    """Env đoán theo một đoạn tên đúng bằng tên env (cfm-prod-app-01 → PROD). Không đoán được thì rỗng."""
    parts = re.split(r"[^a-z0-9]+", str(host or "").lower())
    return next((e for e in GUESS_ORDER if e.lower() in parts), "")


def host_env(host: str, tags: dict | None = None) -> str:
    """Env của một host (FR-171, Q-M13): khối Jig đã thêm ghi `# jig env=`; host khác đoán theo tên. Cầu (chốt gõ env khi ghi) và trang
    (hộp gõ PROD khi nối, gõ env khi ghi ở PREPROD, PROD) dùng chung kết quả này qua GET /ssh/them-host."""
    tags = env_tags() if tags is None else tags
    return tags.get(host) or guess_env(host)


def ssh_hosts_info() -> dict:
    """GET /ssh/them-host: env của host Jig đã thêm (dòng `# jig env=`), env của mọi host (host_env, trang dùng cho hộp gõ env), bastion đã nhớ
    theo env, ~/.ssh/config đã có dòng Include chưa."""
    tags = env_tags()
    every = {m["ten"]: e for m in machines.ssh_machine() if (e := host_env(m["ten"], tags))}
    return {"env": tags, "env_host": {**every, **tags}, "bastion": bastions(), "include": has_include(), "tep": include_text()}


def write_private(p: Path, text: str) -> None:
    p.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    fd = os.open(p, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(text)


def ssh_add_host(host: str, env: str, bastion: str = "", include: bool = False) -> dict:
    """POST /ssh/them-host. Trả {"ok", "ten"}; {"can_bastion": True} khi env chưa có bastion; {"can_include": True, "tep"} khi
    ~/.ssh/config chưa Include tệp riêng và người dùng chưa đồng ý thêm; {"loi"} khi tên sai hay trùng."""
    host, env, bastion = str(host or "").strip(), str(env or "").strip().upper(), str(bastion or "").strip()
    if not host or not config.HOST_NAME.fullmatch(host) or len(host) > 253:
        return {"loi": "Type a host name or an IP address."}
    if not ENV.fullmatch(env):
        return {"loi": "Choose an environment."}
    if host.casefold() in {m["ten"].casefold() for m in machines.ssh_machine()} or host in env_tags():
        return {"loi": f"{host} is already in ~/.ssh/config."}
    known = bastions()
    bastion = bastion or known.get(env, "")
    if not bastion:
        return {"can_bastion": True}
    if not BASTION.fullmatch(bastion):
        return {"loi": "The bastion must be a host name, optionally with user@ and :port."}
    if not has_include() and not include:
        return {"can_include": True, "tep": include_text()}
    block = f"\n# jig env={env}\nHost {host}\n  HostName {host}\n  ProxyJump {bastion}\n"
    try:
        old = read_text(hosts_file())
        write_private(hosts_file(), (old.rstrip("\n") + "\n" if old.strip() else "# Hosts added by Jig (SSH › Add host). Jig only appends here.\n") + block)
        if not has_include():
            cfg = read_text(config_file())
            write_private(config_file(), f"Include {include_text()}\n" + cfg)
        if known.get(env) != bastion:
            write_private(bastion_file(), json.dumps({**known, env: bastion}, indent=1) + "\n")
    except OSError as e:
        return {"loi": f"Could not write {include_text()}: {type(e).__name__}."}
    activity.log_event("SSH-THEM-HOST", f"{host} {env}")
    return {"ok": True, "ten": host}
