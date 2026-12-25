"""ssh_gia.py — màn SSH: host trong ~/.ssh/config giả, cây thư mục và tệp trong bộ nhớ, terminal là một shell đồ chơi (không chạy lệnh nào trên máy).

Máy chạy mock dùng chung cho nhiều người, cổng loopback ai cũng nối được, nên ở đây KHÔNG có ssh, tmux, PTY hay tệp thật: mọi đường /ssh/* đọc, ghi FS dưới đây.
Mã thật còn dùng: trang, WebSocket /ssh/pty (cookie, Origin, khung RFC 6455), SSE trạng thái, chốt gõ env khi ghi ở PREPROD, PROD, Add host, Saved commands."""
from __future__ import annotations

import json
import secrets
import shlex
import threading
import time
import unicodedata
from pathlib import Path
from urllib.parse import quote, unquote

import mam
from mam import ME

NHA = f"/home/{ME}"
SVC = ["bff-workshop", "classroom-session", "eaw-payment", "lesson-authoring"]
MANG = {"SIT": 21, "PT": 31, "UAT": 41, "PREPROD": 51, "PROD": 61}
HOST = [(f"eaw-{e.lower()}-{n}", f"10.20.{b}.{ip}") for e, b in MANG.items() for n, ip in (("app-01", 11), ("app-02", 12), ("worker-01", 21), ("bastion", 5))]
DAU = HOST[0][0]
KHO: dict = {}  # host → {đường: {"d": bool, "chu": bytes, "luc": epoch}}
PHIEN: dict = {}  # host → {"tabs": [...], "han": giây, "het": epoch}
CONG: dict = {}  # host → [cổng chuyển tiếp]
VE: dict = {}  # vé tải về, xoá
LO: dict = {}  # lô upload thư mục
khoa = threading.RLock()
DUONG: dict = {}
CO_PHIEN = {"loi": "The Session has closed."}


def log_dong(svc: str, n: int, luc: float) -> str:
    ra = []
    for k in range(n):
        lv = "WARN " if k % 9 == 5 else "ERROR" if "payment" in svc and k % 9 == 7 else "INFO "
        tin = {"WARN ": "slow query 812ms on lesson_drafts", "ERROR": "VNPAY callback rejected: hash mismatch"}.get(lv, ["GET /health 200 3ms", "POST /graphql 200 41ms", "consumer: 12 messages acked", "GET /v1/sessions/active 200 18ms"][k % 4])
        ra.append(f"{time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(luc - (n - k) * 7))} {lv} {svc}  {tin}")
    return "\n".join(ra) + "\n"


def fs(host: str) -> dict:
    with khoa:
        if host not in KHO:
            t = time.time() - 3600
            tep = {"notes.md": "# Notes\n\n- Check disk before deploy\n- Ping **Cong** after rollback\n", ".bash_history": "docker compose ps\ndf -h\n", ".ssh/authorized_keys": "ssh-ed25519 AAAA…mock khoalv\n", ".ssh/config": "Host *\n  ServerAliveInterval 30\n",
                   "app/README.md": f"# {SVC[0]} on {host}\n\nThis host runs the **EduAI** services in Docker.\n\n## Useful commands\n\n- `docker compose ps` — what is running\n- `docker compose logs -f {SVC[0]}` — follow the log\n- `./scripts/deploy.sh <tag>` — deploy a tag\n\n> Logs rotate every night at 00:00.\n",
                   "app/.env": "LOG_LEVEL=debug\nNODE_ENV=sit\n", "app/docker-compose.yml": "services:\n" + "".join(f"  {s}:\n    image: registry.example/{s}:v1.12.4\n    restart: unless-stopped\n    ports: [\"{3000 + i}:3000\"]\n" for i, s in enumerate(SVC)),
                   "app/config/app.yaml": "server:\n  port: 3000\n  logLevel: debug\nfeatures:\n  streaming: true\n", "app/public/index.html": "<!doctype html>\n<html><head><title>EduAI</title></head>\n<body><h1>EduAI workshop</h1><p>Static page served by nginx.</p></body></html>\n",
                   "scripts/deploy.sh": "#!/bin/sh\nset -eu\ntag=${1:?usage: deploy.sh <tag>}\ndocker compose pull && docker compose up -d\necho \"deployed $tag\"\n", "scripts/rollback.sh": "#!/bin/sh\nset -eu\ndocker compose down && docker compose up -d --no-build\n",
                   **{f"app/logs/{s}.log": log_dong(s, 40, t + 3500) for s in SVC}, f"app/logs/{SVC[0]}.log.1": log_dong(SVC[0], 12, t - 80000)}
            k = {NHA: {"d": True, "chu": b"", "luc": t}, NHA + "/tmp": {"d": True, "chu": b"", "luc": t}}
            for p, c in tep.items():
                q = NHA
                for doan in p.split("/")[:-1]:
                    q += "/" + doan
                    k.setdefault(q, {"d": True, "chu": b"", "luc": t})
                k[f"{NHA}/{p}"] = {"d": False, "chu": c.encode(), "luc": t}
            KHO[host] = k
        return KHO[host]


def that(p: str, cwd: str = NHA) -> str:
    p = str(p or "~").strip()
    p = NHA + p[1:] if p == "~" or p.startswith("~/") else p if p.startswith("/") else f"{cwd}/{p}"
    ra: list[str] = []
    for x in p.split("/"):
        if x == "..":
            ra[-1:] = []
        elif x not in ("", "."):
            ra.append(x)
    return "/" + "/".join(ra)


def con(k: dict, d: str) -> list[str]:
    goc = d.rstrip("/") + "/"
    return sorted({p[len(goc):] for p in k if p.startswith(goc) and "/" not in p[len(goc):]}, key=lambda t: (not k[goc + t]["d"], t.lower()))


def muc(k: dict, d: str, t: str) -> dict:
    x = k[d.rstrip("/") + "/" + t]
    return {"ten": t, "thu_muc": x["d"], "co": 4096 if x["d"] else len(x["chu"]), "luc": int(x["luc"]), **({"so": len(con(k, d.rstrip("/") + "/" + t))} if x["d"] else {})}


def ban(b: bytes) -> str:
    return f"{mam.bam(b.decode('utf-8', 'replace'))} {len(b)}"


# ── Terminal: shell đồ chơi ──
X, D_, L, V, DO, MO = "\x1b[38;5;78m", "\x1b[38;5;75m", "\x1b[38;5;141m", "\x1b[33m", "\x1b[31m", "\x1b[2m"
HET = "\x1b[0m"


def dau_nhac(host: str, cwd: str) -> str:
    return f"{X}{ME}@{host}{HET}:{D_}{cwd.replace(NHA, '~', 1)}{HET}$ "


CLAUDE = (f"{MO}+ ./scripts/deploy.sh v1.12.5{HET}\n{MO}+ docker compose ps --format json{HET}\n\n{X}●{HET} Background command \"Rebuild cluster with the new images\" completed (exit code 0)\n\n  {MO}Ran 1 shell command{HET}\n\n"
          f"{X}●{HET} Lần build lại của {L}eaw-notification{HET} qua, xác nhận segfault chỉ là lỗi nhất thời.\n  Chạy lại {D_}up.sh{HET} cho cả cụm; các service đã build sẽ dùng cache.\n\n{V}✻ Waiting for remaining builds · 5m 43s{HET}\n\n"
          f"{MO}{'─' * 72}{HET}\n> \n{MO}{'─' * 72}{HET}\n  {DO}bypass permissions on{HET} {MO}(shift+tab to cycle) · esc to interrupt{HET}\n")


def lenh(host: str, tab: dict, dong: str) -> str:
    """Kết quả của một lệnh đồ chơi, chữ đã xuống dòng bằng \\n."""
    try:
        a = shlex.split(dong)
    except ValueError:
        return "sh: unmatched quote\n"
    if not a:
        return ""
    k, c, p = fs(host), a[0], [x for x in a[1:] if not x.startswith("-")]
    d = that(p[0], tab["cwd"]) if p else tab["cwd"]
    if c in ("ls", "ll"):
        if d not in k:
            return f"ls: cannot access '{p[0]}': No such file or directory\n"
        ds = [t for t in con(k, d) if "-a" in dong or not t.startswith(".")]
        if c == "ll" or "l" in "".join(x for x in a[1:] if x.startswith("-")):
            return "".join(f"{'drwxr-xr-x' if m['thu_muc'] else '-rw-r--r--'} 1 {ME} {ME} {m['co']:>7} {time.strftime('%b %d %H:%M', time.localtime(m['luc']))} {D_ + t + HET if m['thu_muc'] else t}\n" for t in ds for m in [muc(k, d, t)])
        return "  ".join(f"{D_}{t}{HET}" if k[d.rstrip('/') + '/' + t]["d"] else t for t in ds) + ("\n" if ds else "")
    if c == "cd":
        d = that(p[0] if p else "~", tab["cwd"])
        if not k.get(d, {}).get("d"):
            return f"cd: {p[0]}: No such file or directory\n"
        tab["cwd"] = d
        return ""
    if c in ("cat", "tail", "head"):
        if not p or d not in k or k[d]["d"]:
            return f"{c}: {p[0] if p else ''}: No such file\n"
        ds = k[d]["chu"].decode("utf-8", "replace").splitlines()
        return "\n".join(ds if c == "cat" else ds[-10:] if c == "tail" else ds[:10]) + "\n"
    if c == "docker":
        return f"{MO}NAME                 IMAGE                                   STATUS{HET}\n" + "".join(f"{s:<20} registry.example/{s + ':v1.12.4':<22} {X}Up 3 hours (healthy){HET}\n" for s in SVC)
    if c == "clear":
        return "\x1b[2J\x1b[H"
    if c == "claude":
        return CLAUDE
    co = {"pwd": tab["cwd"], "whoami": ME, "hostname": host, "date": time.strftime("%a %b %d %H:%M:%S %Z %Y"), "echo": " ".join(a[1:]), "uptime": " 09:14:02 up 41 days,  3:12,  1 user,  load average: 0.42, 0.38, 0.35",
          "help": "Mock shell. Try: ls, ll, cd, cat, tail, pwd, docker compose ps, claude, clear"}
    return co[c] + "\n" if c in co else f"{c}: this mock shell does not run commands. Type help.\n"


def tab_moi(host: str, ten: str = "", cwd: str = NHA, claude: str | None = None) -> dict:
    p = PHIEN[host]
    p["so"] = p.get("so", 0) + 1
    t = {"id": f"@{p['so']}", "ten": ten, "cwd": cwd, "dong": "", "xem": set(), "luc": time.time()}
    t["man"] = f"Last login: {time.strftime('%a %b %d %H:%M:%S %Y')} from 10.8.0.14\n{MO}EduAI · {host} · Ubuntu 24.04 LTS{HET}\n\n" if claude is None else CLAUDE + claude
    if claude is None:
        t["man"] += dau_nhac(host, cwd)
    for x in p["tabs"]:
        x["dang"] = False
    t["dang"] = True
    p["tabs"].append(t)
    return t


def go(host: str, t: dict, chu: str) -> str:
    """Phím người dùng gõ → chữ hiện lại. Có sửa dòng bằng Backspace, Ctrl+C, Ctrl+L, Ctrl+U."""
    ra, i = "", 0
    while i < len(chu):
        c = chu[i]
        i += 1
        if c == "\x1b":  # phím mũi tên, chuột, dán có ngoặc: bỏ qua cả chuỗi
            while i < len(chu) and not (chu[i].isalpha() or chu[i] == "~"):
                i += 1
            i += 1
        elif c in "\r\n":
            kq = lenh(host, t, t["dong"])
            t["dong"] = ""
            ra += ("" if kq.startswith("\x1b[2J") else "\n") + kq + dau_nhac(host, t["cwd"])
        elif c in "\x7f\b":
            if t["dong"]:
                rong = 2 if unicodedata.east_asian_width(t["dong"][-1]) in "WF" else 1
                t["dong"] = t["dong"][:-1]
                ra += "\b \b" * rong
        elif c == "\x03":
            t["dong"] = ""
            ra += "^C\n" + dau_nhac(host, t["cwd"])
        elif c == "\x15":
            ra += "\b \b" * len(t["dong"])
            t["dong"] = ""
        elif c == "\x0c":
            ra += "\x1b[2J\x1b[H" + dau_nhac(host, t["cwd"]) + t["dong"]
        elif c >= " ":
            t["dong"] += c
            ra += c
    return ra


def phat(t: dict, chu: str) -> None:
    """Ghi vào màn của tab và gửi tới mọi khung đang xem nó."""
    t["man"] = (chu.rsplit("\x1b[2J\x1b[H", 1)[1] if "\x1b[2J" in chu else t["man"] + chu)[-40000:]
    for v in list(t["xem"]):
        v.gui(chu)


class Khung:
    """Thay pty.View: một WebSocket xem một tab. Nối hay đổi tab thì vẽ lại cả màn, như tmux."""

    def __init__(self, ws, host, base, window, cols, rows, tach=False):
        self.ws, self.host, self.name = ws, host, secrets.token_hex(4)
        self.tab = None
        self.xem(window)

    def gui(self, chu: str) -> None:
        try:
            self.ws.send(2, chu.replace("\n", "\r\n").encode("utf-8"))
        except OSError:
            pass

    def xem(self, ma: str) -> None:
        with khoa:
            if self.tab:
                self.tab["xem"].discard(self)
            ds = PHIEN.get(self.host, {}).get("tabs", [])
            self.tab = next((t for t in ds if t["id"] == ma), None) or next((t for t in ds if t["dang"]), None)
            if self.tab:
                self.tab["xem"].add(self)
                self.gui("\x1b[2J\x1b[3J\x1b[H" + self.tab["man"])

    def run(self) -> None:
        try:
            while (m := self.ws.recv()) is not None:
                if m[0] == 1:
                    try:
                        c = json.loads(m[1])
                    except ValueError:
                        continue
                    if c.get("t") == "w":
                        self.xem(str(c.get("w")))
                elif self.tab:
                    with khoa:
                        phat(self.tab, go(self.host, self.tab, m[1].decode("utf-8", "replace")))
        finally:
            with khoa:
                if self.tab:
                    self.tab["xem"].discard(self)
            self.ws.close(1000)


# ── Trạng thái Phiên ──
def anh() -> dict:
    """Thay mac_tmux.ssh_view: ảnh của /ssh/trang-thai và SSE."""
    from cau import config
    from man.ssh.cau import machines
    with khoa:
        for h in [h for h, p in PHIEN.items() if p["het"] < time.time()]:
            dong(h)
        ph = {h: {"url": "", "con_phut": int((p["het"] - time.time()) // 60), "het": int(p["het"]), "han_phut": p["han"] // 60, "tabs": [{"id": t["id"], "dang": t["dang"], "dut": False, "ten": t["ten"], "host": "tmux"} for t in p["tabs"]], "dut": False,
                  "cong": len(CONG.get(h, [])), "tu_noi": False, "ket_noi": "xong", "giu_tren_host": True, "lan_noi": 0, "toi_da_noi": 8, "tach": []} for h, p in PHIEN.items()}
    return {"may": machines.ssh_machine(), "phien": ph, "giu": [], "giu_so": {}, "toi_da": config.SSH_MAX, "han_phut": config.SSH_TIMEOUT // 60, "giu_host": True, "dong_vi": []}


def mo(host: str) -> dict:
    from cau import config
    from man.ssh.cau import machines, pty, sessions
    if host not in {m["ten"] for m in machines.ssh_machine()}:
        return {"loi": "This Host is not in ~/.ssh/config."}
    with khoa:
        if host in PHIEN:
            return {"ok": True}
        if len(PHIEN) >= config.SSH_MAX:
            return {"loi": f"{config.SSH_MAX} Sessions are already open. Disconnect one first."}
        PHIEN[host] = {"tabs": [], "han": config.SSH_TIMEOUT, "het": time.time() + config.SSH_TIMEOUT}
        tab_moi(host)
        sessions.ssh_sessions[host] = {"p": pty.Session(host), "phien": host}  # pty.serve tìm Phiên ở đây
    return {"ok": True}


def dong(host: str) -> dict:
    from man.ssh.cau import sessions
    with khoa:
        p = PHIEN.pop(host, None)
        CONG.pop(host, None)
        sessions.ssh_sessions.pop(host, None)
        for t in (p or {}).get("tabs", []):
            for v in list(t["xem"]):
                v.ws.close(1000)
    return {"ok": True}


def tab(d: dict) -> dict:
    h, lam, ma = str(d["host"]), str(d.get("lam") or ""), str(d.get("id") or "")
    with khoa:
        p = PHIEN.get(h)
        if not p:
            return dict(CO_PHIEN)
        t = next((x for x in p["tabs"] if x["id"] == ma), None)
        if lam in ("moi", "claude", "claude-nguy"):
            if len(p["tabs"]) >= 6:
                return {"loi": "A Host can have 6 terminals at most. Close one first."}
            cwd = that(d.get("thu_muc") or "~")
            tab_moi(h, "" if lam == "moi" else ("claude ⚠ " if lam == "claude-nguy" else "claude ") + cwd.rsplit("/", 1)[-1], cwd, None if lam == "moi" else "")
            return {"ok": True}
        if not t:
            return {"loi": "This terminal no longer exists."}
        if lam == "chon":
            for x in p["tabs"]:
                x["dang"] = x is t
        elif lam == "doi-ten":
            t["ten"] = str(d.get("ten") or "").strip()[:40]
            return {"ok": True, "ten": t["ten"]}
        elif lam == "chay":
            return {"ranh": True, "cuoi": len(p["tabs"]) < 2}
        elif lam in ("dong", "tach"):
            if len(p["tabs"]) < 2:
                return {"loi": "This is the last terminal. Use Session ▾ to disconnect."}
            p["tabs"].remove(t)
            for x in p["tabs"]:
                x["dang"] = False
            p["tabs"][-1]["dang"] = True
        else:
            return {"loi": "Mock server: this action is not simulated"}
    return {"ok": True}


# ── Tệp ──
def ghi_tep(k: dict, p: str, b: bytes) -> None:
    k[p] = {"d": False, "chu": b, "luc": time.time()}


def cac_thu_muc(d: dict) -> dict:
    k, ra = fs(str(d["host"])), []
    for x in list(d.get("ds") or [])[:20]:
        p = that(x)
        ra.append({"duong": x, "that": p, "ds": [muc(k, p, t) for t in con(k, p)], "cat": False, "tran": 2000} if k.get(p, {}).get("d") else {"duong": x, "mat": True})
    return {"nha": NHA, "ds": ra}


def thu_muc(d: dict) -> dict:
    k, p = fs(str(d["host"])), that(d.get("duong") or "~")
    if p not in k:
        return {"loi": "No such file or folder on the Host."}
    if not k[p]["d"]:
        return {"tep": p, "thu_muc": p.rsplit("/", 1)[0]}
    return {"duong": p, "ds": [muc(k, p, t) for t in con(k, p)], "cat": False, "tran": 2000}


def tep(d: dict) -> dict:
    x = fs(str(d["host"])).get(that(d.get("duong")))
    if not x or x["d"]:
        return {"loi": "No such file on the Host."}
    try:
        chu = x["chu"].decode("utf-8")
    except UnicodeDecodeError:
        return {"kieu": "nhi_phan", "co": len(x["chu"])}
    return {"kieu": "chu", "co": len(x["chu"]), "chu": chu, "cat": False, "ban": ban(x["chu"]), "sua": True, "ly_do": "", "crlf": "\r\n" in chu}


def luu(d: dict) -> dict:
    k, p, b = fs(str(d["host"])), that(d["duong"]), str(d["chu"]).encode("utf-8")
    if p not in k and not d.get("tao"):
        return {"mat": True}
    if p in k and d.get("ban") and not d.get("de") and ban(k[p]["chu"]) != d["ban"]:
        return {"doi": True}
    ghi_tep(k, p, b)
    return {"ok": True, "ban": ban(b)}


def ten_hong(t: str) -> bool:
    return not t or "/" in t or t in (".", "..") or any(ord(c) < 32 for c in t)


def tao(d: dict) -> dict:
    k, cha, t = fs(str(d["host"])), that(d.get("cha")), str(d.get("ten") or "")
    if ten_hong(t):
        return {"loi": "This name cannot be used. Avoid /, line breaks and names over 255 bytes."}
    p = f"{cha}/{t}"
    if p in k:
        return {"ton_tai": True}
    k[p] = {"d": d.get("kieu") == "thu_muc", "chu": b"", "luc": time.time()}
    return {"ok": True, "duong": p}


def doi_ten(d: dict) -> dict:
    k, p, t = fs(str(d["host"])), that(d.get("duong")), str(d.get("ten") or "")
    if ten_hong(t) or p not in k:
        return {"loi": "This name cannot be used. Avoid /, line breaks and names over 255 bytes."}
    moi = f"{p.rsplit('/', 1)[0]}/{t}"
    if moi in k and moi != p:
        return {"ton_tai": True}
    for x in [x for x in k if x == p or x.startswith(p + "/")]:
        k[moi + x[len(p):]] = k.pop(x)
    return {"ok": True, "duong": moi}


def xoa_hoi(d: dict) -> dict:
    k, p = fs(str(d["host"])), that(d.get("duong"))
    if p not in k or p == NHA:
        return {"loi": "This folder is protected. Delete it in the terminal if you must."}
    ma = secrets.token_hex(8)
    VE[ma] = p
    return {"ma": ma, "kieu": "thu_muc" if k[p]["d"] else "tep", "so": sum(1 for x in k if x.startswith(p + "/")), "cat": False}


def xoa(d: dict) -> dict:
    k, p = fs(str(d["host"])), VE.pop(str(d.get("ma")), None)
    if not p:
        return {"loi": "This confirmation has expired. Nothing was deleted. Try again."}
    for x in [x for x in k if x == p or x.startswith(p + "/")]:
        del k[x]
    return {"ok": True}


def tim(d: dict) -> dict:
    k, goc, kieu, q = fs(str(d["host"])), that(d.get("duong") or "~"), d.get("kieu"), str(d.get("q") or "")
    trong = sorted(p[len(goc) + 1:] for p in k if p.startswith(goc + "/") and k[p]["d"] == (kieu == "thu_muc"))
    if kieu in ("ten", "thu_muc"):
        return {"ds": trong, "cat": False, "het": False}
    ds = [{"tep": t, "dong": i, "chu": s.strip()[:300]} for t in trong for i, s in enumerate(k[f"{goc}/{t}"]["chu"].decode("utf-8", "replace").splitlines(), 1) if q and q.lower() in s.lower()]
    return {"ds": ds[:500], "cat": len(ds) > 500, "het": False}


def len_tep(h) -> dict:
    """Thay files.ssh_upload: nhận thân thô, giữ trong bộ nhớ (tối đa 5 MB mỗi tệp)."""
    n, host, p = int(h.headers.get("Content-Length") or 0), h.headers.get("X-Fa-Host", ""), that(unquote(h.headers.get("X-Fa-Duong", "")))
    b, con_lai = bytearray(), n
    while con_lai > 0:
        x = h.rfile.read(min(65536, con_lai))
        if not x:
            break
        con_lai -= len(x)
        if len(b) < 5 << 20:
            b += x
    if host not in PHIEN:
        return dict(CO_PHIEN)
    k = fs(host)
    if p in k and h.headers.get("X-Fa-De") != "1":
        return {"ton_tai": True}
    ghi_tep(k, p, bytes(b))
    return {"ok": True}


def len_thu_muc(d: dict) -> dict:
    k, buoc = fs(str(d["host"])), d.get("buoc")
    if buoc == "kiem":
        goc = f"{that(d.get('dich'))}/{d.get('ten')}"
        tep_ = [str(x["rel"]) for x in d.get("files") or []]
        trung, ma = [t for t in tep_ if f"{goc}/{t}" in k], secrets.token_hex(8)
        LO[ma] = {"goc": goc, "dirs": [str(x) for x in d.get("dirs") or []], "n": len(tep_)}
        return {"ma": ma, "duong": goc, "co": goc in k, "trung": trung, "so_trung": len(trung), "so_tep": len(tep_), "so_thu_muc": len(LO[ma]["dirs"])}
    v = LO.get(str(d.get("ma")))
    if not v:
        return {"loi": "This upload has expired. Nothing more was sent. Try again.", "het_han": True}
    if buoc == "tao":
        for x in [v["goc"], *(f"{v['goc']}/{r}" for r in v["dirs"])]:
            k.setdefault(x, {"d": True, "chu": b"", "luc": time.time()})
        return {"ok": True, "duong": v["goc"], "goc": v["goc"], "de": d.get("de") or "bo_qua"}
    return {"ok": True, "so": v["n"]}


def tai_ve(d: dict) -> dict:
    p = that(d["duong"])
    if p not in fs(str(d["host"])) or d.get("thu_muc"):
        return {"loi": "Mock server: only single files can be downloaded"}
    ma = secrets.token_hex(8)
    VE[ma] = (str(d["host"]), p)
    return {"ma": ma}


def tai(h, q) -> None:
    x = VE.pop((q.get("ma") or [""])[0], None)
    if not isinstance(x, tuple):
        return h._json({"loi": "This download link has expired."}, 404)
    b = fs(x[0])[x[1]]["chu"]
    h.send_response(200)
    for a, v in (("Content-Type", "application/octet-stream"), ("Content-Disposition", "attachment; filename*=UTF-8''" + quote(x[1].rsplit("/", 1)[-1])), ("Content-Length", str(len(b))), ("X-Content-Type-Options", "nosniff")):
        h.send_header(a, v)
    h.end_headers()
    h.wfile.write(b)


# ── Cổng, hỏi Claude ──
def xem_cong(host: str, **x) -> dict:
    return {**x, "cong": CONG.get(host, []), "luu": [], "bao": ""}


def mo_cong(d: dict) -> dict:
    h = str(d["host"])
    try:
        mac, xa = int(d.get("mac")), int(d.get("xa"))
    except (TypeError, ValueError):
        return {"loi": "Ports are numbers from 1024 to 65535."}
    if h not in PHIEN:
        return {"loi": "Open a Session on this Host first."}
    if any(c["mac"] == mac for c in CONG.get(h, [])):
        return {"loi": "This port is already forwarded."}
    CONG.setdefault(h, []).append({"id": secrets.token_hex(4), "kieu": d.get("kieu") or "L", "mac": mac, "xa": xa, "dich": str(d.get("dich") or "localhost"), "luu": False, "dut": False})
    return xem_cong(h, ok=True)


def sua_cong(d: dict, viec: str) -> dict:
    h = str(d["host"])
    c = next((x for x in CONG.get(h, []) if x["id"] == str(d.get("id"))), None)
    if c and viec == "dong":
        CONG[h].remove(c)
    elif c and viec == "luu":
        c["luu"] = d.get("luu") is True
    return xem_cong(h, ok=True) if c else {"loi": "This forward no longer exists.", **xem_cong(h)}


def hoi_claude(d: dict) -> dict:
    h, chu = str(d["host"]), str(d.get("chu") or "").strip()
    if h not in PHIEN:
        return {"loi": "Open the Host first."}
    with khoa:
        tab_moi(h, "claude", that(d.get("thu_muc") or "~"), f"\n> {chu}\n")
    return {"ok": True, "dong": chu.count("\n") + 1}


def gia_han(d: dict) -> dict:
    p = PHIEN.get(str(d["host"]))
    if not p:
        return dict(CO_PHIEN)
    g = d.get("gio")
    if isinstance(g, (int, float)) and 0.25 <= g <= 24:
        p["han"] = int(g * 3600)
    p["het"] = time.time() + p["han"]
    return {"ok": True}


def go_vao(h: str, chu: str) -> dict:
    t = next((t for t in PHIEN.get(h, {}).get("tabs", []) if t["dang"]), None)
    if not t:
        return dict(CO_PHIEN)
    with khoa:
        phat(t, go(h, t, chu))
    return {"ok": True}


def mo_san() -> None:
    """Một Phiên mở sẵn: Explorer và hai terminal có chữ ngay."""
    mo(DAU)
    with khoa:
        t = PHIEN[DAU]["tabs"][0]
        for x in ("docker compose ps", "tail app/logs/bff-workshop.log"):
            t["man"] += x + "\n" + lenh(DAU, t, x) + dau_nhac(DAU, NHA)
        tab_moi(DAU, "claude app", NHA + "/app", "")
        for y in PHIEN[DAU]["tabs"]:
            y["dang"] = y is t


def gan() -> None:
    from cau import config
    from man.ssh import cau as man_ssh
    from man.ssh.cau import events, files, mac_tmux, pty, sessions, workspace

    mam.ghi(Path(mam.os.environ["CAU_SSH_CONFIG"]), "".join(f"Host {t}\n  HostName {ip}\n  User {ME}\n\n" for t, ip in HOST) + "Host *\n  ServerAliveInterval 30\n") if not Path(mam.os.environ["CAU_SSH_CONFIG"]).exists() else None
    if not workspace.SAVED_COMMANDS_FILE.exists():
        workspace.write_json_locked(workspace.SAVED_COMMANDS_FILE, {DAU: [{"id": "c1", "ten": "Containers", "lenh": "docker compose ps"}, {"id": "c2", "ten": "Follow log", "lenh": f"tail -f app/logs/{SVC[0]}.log"}]})
    mac_tmux.ssh_view, files.ssh_upload, pty.View = anh, len_tep, Khung
    events.STATUS_STREAM_MAX = 64  # nhiều người chụp cùng lúc: mỗi trang SSH giữ một luồng
    for h in PHIEN:  # nạp lại: các Phiên đang mở còn nguyên
        sessions.ssh_sessions[h] = {"p": pty.Session(h), "phien": h}
    if not PHIEN:
        mo_san()
    assert config.TERM_MODE == "pty"

    w = lambda f: man_ssh.typed_write(lambda h, d: h._json(f(d)))  # noqa: E731
    p = lambda f: lambda h, d: h._json(f(d))  # noqa: E731
    lenh_go = lambda d: next((go_vao(str(d["host"]), c["lenh"]) for c in workspace.saved_commands(str(d["host"])) if c["id"] == d.get("id")), {"loi": "This command no longer exists."})  # noqa: E731
    DUONG.update({("POST", f"/ssh/{k}"): v for k, v in {
        "mo": p(lambda d: mo(str(d["host"]))), "tat": p(lambda d: dong(str(d["host"]))), "tab": p(tab), "noi-lai": p(lambda d: {"ok": True}), "gia-han": p(gia_han), "thu-muc": p(thu_muc), "thu-muc-nhieu": p(cac_thu_muc), "tep": p(tep), "luu": w(luu),
        "tao": w(tao), "doi-ten": w(doi_ten), "xoa-hoi": p(xoa_hoi), "xoa": w(xoa), "len-thu-muc": w(len_thu_muc), "tim": p(tim), "huy-tim": p(lambda d: {"ok": True}), "tai-ve": p(tai_ve), "xem-phu": p(lambda d: {"tep": {}, "chu": "", "bo": 0}),
        "cwd": p(lambda d: {"duong": next((t["cwd"] for t in PHIEN.get(str(d["host"]), {}).get("tabs", []) if t["dang"]), NHA)}), "go": p(lambda d: go_vao(str(d["host"]), str(d.get("chu") or ""))), "hoi-claude": p(hoi_claude),
        "cong": p(mo_cong), "cong/dong": p(lambda d: sua_cong(d, "dong")), "cong/lai": p(lambda d: sua_cong(d, "lai")), "cong/luu": p(lambda d: sua_cong(d, "luu")), "khong-gian": p(lambda d: {"ok": True}), "khong-gian/bo": p(lambda d: {"ok": True}),
        "lenh-luu/go": p(lenh_go)}.items()})
    DUONG.update({("POST", "/ssh/len"): man_ssh.upload, ("GET", "/ssh/khong-gian"): lambda h, q: h._json({"host": [], "co_luu": False}), ("GET", "/ssh/cong"): lambda h, q: h._json(xem_cong((q.get("host") or [""])[0])), ("GET", "/ssh/tai"): tai,
                  ("GET", "/ssh/cong/nghe"): lambda h, q: h._json({"nghe": [{"xa": 3000 + i, "dich": "localhost", "ten": s, "mac": 3000 + i, "da": False} for i, s in enumerate(SVC)]})})
    from man.ssh.cau import add_host
    DUONG[("GET", "/ssh/them-host")] = lambda h, q: h._json(add_host.ssh_hosts_info())
    DUONG[("POST", "/ssh/them-host")] = lambda h, d: h._json(add_host.ssh_add_host(str(d.get("host") or d.get("ten") or ""), str(d.get("env") or ""), str(d.get("bastion") or ""), d.get("include") is True))
