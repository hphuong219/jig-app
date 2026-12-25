"""setup_gia.py — Setup, Connections, PROD access: mã thật của cầu trên tệp ở thư mục tạm; thay phép gọi mạng, công cụ trên máy, đăng nhập Argo."""
from __future__ import annotations

import threading
import time

import mam

DUONG: dict = {}
CONG_CU = [("python3", "/opt/homebrew/bin/python3", "Python 3.12.7"), ("git", "/usr/bin/git", "git version 2.45.1"), ("ssh", "/usr/bin/ssh", "OpenSSH_9.8p1"), ("tmux", "/opt/homebrew/bin/tmux", "tmux 3.5a"),
           ("aws", "/opt/homebrew/bin/aws", "aws-cli/2.22.7"), ("kubectl", "/opt/homebrew/bin/kubectl", "Client Version: v1.31.2"), ("node", "/opt/homebrew/bin/node", "v22.11.0"), ("brew", "/opt/homebrew/bin/brew", "Homebrew 4.4.6"),
           ("claude", "", ""), ("ttyd", "", "")]
TEN = {"gitlab": "GitLab", "jenkins": "Jenkins", "jenkins_prod": "Jenkins", "argo": "Argo CD", "argo_prod": "Argo CD", "aws": "AWS access portal"}


def san_sang(nguon: str):
    return lambda ws: {"nguon": nguon, "trang_thai": "san_sang", "ma": None, "ly_do": "", "danh_tinh": mam.ME}


def kiem(muc: str, env: dict | None = None) -> dict:
    """Thay connections._check: dịch vụ nhận mọi token, trừ token có chữ «bad»."""
    time.sleep(0.3)
    if any("bad" in str(v) for v in (env or {}).values()):
        return {"loi": "Token was rejected (HTTP 401). Create a new one."}
    return {"ok": True, "ten": mam.ME, "pham_vi": ["api", "read_repository"]} if muc == "gitlab" else {"ok": True, "ten": mam.ME, "vao": True}


def kiem_dia_chi(ten: str, url: str = "") -> dict:
    """Thay to_chuc.check (Test của một ô): địa chỉ có «invalid» thì không tới được."""
    import to_chuc
    time.sleep(0.14)
    u = url or to_chuc.url(ten)
    if not u:
        return {"not_set": True}
    return {"loi": "Cannot find this server. Check the address or your VPN."} if "invalid" in u else {"nhan_ra": True, "ket_qua": TEN.get(ten, "")}


def gan() -> None:
    import getpass

    getpass.getuser = lambda: mam.ME  # Activity ghi tên tài khoản máy: không để tên thật của máy này vào ảnh
    import argo_sso
    import cai_dat
    import keychain
    import to_chuc
    from cau import connections, prod_access, tools
    from man.setup.cau import midnight, setup
    from nguon.argo import login

    connections._check = kiem
    connections.aws_row = lambda s: {"tt": "ok", "chu": "Working · SSO signed in"} if s["aws_phien"] else {"tt": "loi", "chu": "Not signed in"}
    to_chuc.check = kiem_dia_chi
    cai_dat.aws_cli, cai_dat.brew, cai_dat.has_boto3 = (lambda: "/opt/homebrew/bin/aws"), (lambda: "/opt/homebrew/bin/brew"), (lambda: True)
    argo_sso.fetch_json = lambda url, token="", **k: {"loggedIn": True, "username": mam.ME}
    tools.scan_tools = lambda new=False: None
    for n in ("jenkins", "argo", "aws"):
        prod_access.register(n, san_sang(n), co=lambda ws: True)
    # nối sẵn: như vừa bấm Check everything
    for m, t in (("gitlab", 4), ("jenkins", 4), ("jenkins_prod", 4)):
        connections.note(m, True)
        connections.checked_at[m] = time.time() - t * 60
        midnight._memo[m] = {k: v for k, v in kiem(m).items() if k != "ok"}
    midnight._memo["argo:np"] = midnight._memo["argo:prod"] = {"ten": mam.ME, "luc": time.time() - 240}

    duong = {n: [p, v] for n, p, v in CONG_CU}

    def tool_rows():
        ds = [{"n": n, "path": duong[n][0], "src": "path" if duong[n][0] else "", "env": "", "for": use, "inst": inst, "optional": n == "ttyd", "v": duong[n][1], "own": n in midnight.EXTRA} for n, use, inst in midnight.TOOLS]
        return {"ds": ds, "v_cho": False}

    def tool_path(ten, p):
        if ten not in duong:
            return {"loi": "Unknown tool."}
        if p and not p.startswith("/"):
            return {"loi": "Enter the full path, starting with /."}
        duong[ten] = [p, "mock 1.0" if p else ""] if p else list(next((x[1], x[2]) for x in CONG_CU if x[0] == ten))
        return {"ok": True, "phien_ban": duong[ten][1]}
    midnight.tool_rows, midnight.tool_path = tool_rows, tool_path
    setup.tool_rows = lambda: [{"ten": n, "duong": p, "nguon": "path" if p else "", "co": bool(p), "cai": "", "dung": "", "bien": "", **({"khong_can": True} if n == "ttyd" else {})} for n, (p, _) in duong.items() if n not in midnight.EXTRA]

    # Đăng nhập Argo: chờ 2 giây rồi có token giả mới trong «Keychain» thử
    def xong(ten, khoa, bao):
        time.sleep(2)
        keychain.put(ten, mam.jwt(24 * 7))
        bao()
        khoa.release()

    def argo_login(rieng=False):
        if not login.argo_lock.acquire(blocking=False):
            return {"loi": "Already waiting for Argo sign-in."}
        login.argo_reports["bao"] = ""
        threading.Thread(target=xong, args=("ARGO_NONPROD_TOKEN", login.argo_lock, lambda: None), daemon=True).start()
        return {"ok": True}

    def argo_prod_login():
        if not midnight._argo_prod_lock.acquire(blocking=False):
            return {"loi": "Already waiting for Argo PROD sign-in."}
        midnight._argo_prod.update(dang=True, bao="", huy=False)
        threading.Thread(target=xong, args=("ARGO_PROD_TOKEN", midnight._argo_prod_lock, lambda: midnight._argo_prod.update(dang=False)), daemon=True).start()
        return {"ok": True}
    login.argo_login, midnight.argo_prod_login = argo_login, argo_prod_login
    nhap = lambda h, d: h._json(argo_login())  # noqa: E731
    DUONG.update({
        ("POST", "/setup/argo/dang-nhap"): nhap, ("POST", "/argo/dang-nhap"): nhap, ("POST", "/setup/argo-prod/dang-nhap"): lambda h, d: h._json(argo_prod_login()),
        ("POST", "/argo/app"): lambda h, d: h._json({"ok": True}), ("GET", "/argo/trang-thai"): lambda h, q: h._json(login.argo_view()),
        ("POST", "/argo/huy"): lambda h, d: h._json({"ok": True}), ("POST", "/setup/argo/huy"): lambda h, d: h._json({"ok": True}), ("POST", "/setup/argo-prod/huy"): lambda h, d: h._json({"ok": True}),
        ("POST", "/cai-dat/aws/dang-nhap"): lambda h, d: h._json((mam.cache_sso("aeh"), {"ok": True})[1]), ("POST", "/cai-dat/aws/huy"): lambda h, d: h._json({"ok": True}),
    })
