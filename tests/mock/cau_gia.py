#!/usr/bin/env python3
"""cau_gia.py — mock server: giao diện thật của Jig, dữ liệu giả, chạy trên Linux không cần Mac, mạng hay token.

    python3 tests/mock/cau_gia.py [--port 8399] [--nghi 120] [--khong-theo-doi]

Trang, CSS, JS, chốt Host/Origin/CSP, phạm vi Project, workspace, mã xác nhận, Activity, Setup, API là mã thật của cầu. Mock chỉ:
- đặt HOME và mọi tệp trạng thái sang thư mục tạm TRƯỚC khi nạp gói cau (không đọc ~/.config/fa-cau, ~/.ssh, ~/.aws);
- thay hàm của các đường đọc và ghi (cong_cu_gia, secret_gia, setup_gia, ssh_gia); đường không thay thì trả «not simulated»;
- chặn tiến trình con và mọi kết nối ra ngoài chính cổng này.
ui/, man/, cau/, shell.html hay mã mock đổi thì tự nạp lại (exec tại chỗ, giữ socket đang nghe nên trình duyệt chỉ chờ, không bị từ chối)."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import pickle
import shutil
import signal
import socket
import sys
import tempfile
import threading
import time
import traceback
from pathlib import Path

GOC = Path(__file__).resolve().parents[2]
DAY = Path(__file__).resolve().parent
CHUA = "Mock server: this action is not simulated"
FD, THU_MUC = "JIG_MOCK_FD", "JIG_MOCK_THU_MUC"  # truyền qua exec: socket đang nghe, thư mục tạm
MA = "1234"  # mã xác nhận của mock


def moi_truong(port: int) -> Path:
    """Môi trường sạch cho cầu. Biến của người chạy (token, AWS_*, GITLAB_*…) bị bỏ hết, chỉ giữ PATH hệ thống."""
    t = Path(os.environ.get(THU_MUC) or tempfile.mkdtemp(prefix="jig-mock-"))
    os.environ.clear()
    nha, cfg = t / "nha", t / "cfg"
    for d in (nha / "Library/Logs", nha / ".aws/sso/cache", nha / ".ssh", cfg, t / "dk", t / "goc/.skills/jenkins/scripts", t / "goc/plans", t / "goc/resources"):
        d.mkdir(parents=True, exist_ok=True)
    (t / "goc/.skills/jenkins/scripts/jenkins.py").touch()  # Setup: «có skill»; không bao giờ chạy
    os.environ.update({
        "HOME": str(nha), "PATH": "/usr/bin:/bin", "LANG": "C.UTF-8", "TMPDIR": str(t), "PYTHONDONTWRITEBYTECODE": "1", THU_MUC: str(t),
        "CAU_PORT": str(port), "CAU_SSH_CONG": str(port + 2), "DEVOPS_TOOL_HOME": str(t / "goc"), "CAU_SSH_DK": str(t / "dk"), "CAU_SSH_CONFIG": str(nha / ".ssh/config"),
        "CAU_MA_TEP": str(cfg / "ma.json"), "CAU_KHOA_APP_TEP": str(cfg / "app.khoa"), "CAU_NHAT_KY": str(nha / "Library/Logs/cau.log"), "CAU_THAO_TAC": str(cfg / "thao-tac.jsonl"),
        "CAU_CONG_CU_TEP": str(cfg / "cong-cu.json"), "CAU_TO_CHUC_TEP": str(cfg / "to-chuc.json"), "CAU_SETUP_TEP": str(cfg / "setup.json"), "CAU_AWS_ENV_TEP": str(cfg / "aws-env.json"),
        "CAU_API_TEP": str(cfg / "api.json"), "CAU_XUAT_TEP": str(cfg / "xuat.json"), "CAU_DEVOPS_RA": str(t / "devops.json"), "CAU_ARGO_TOKEN": str(cfg / "argo.token"), "CAU_NGUON": str(t / "nguon"),
        "AWS_CONFIG_FILE": str(nha / ".aws/config"), "CAU_AWS_SSO_CACHE": str(nha / ".aws/sso/cache"),
        **{k: "/usr/bin/false" for k in ("CAU_TMUX", "CAU_SSH_BIN", "CAU_TTYD", "CAU_PBCOPY", "CAU_CLAUDE_LENH", "CAU_AWS", "CAU_BREW", "CAU_OSASCRIPT")},
    })
    return t


def chan_ra_ngoai(port: int) -> None:
    """Sau khi nạp: cầu giả không mở được tiến trình con, chỉ nối được tới chính nó (màn API gửi request về /gia-api của cổng này)."""
    import subprocess

    noi, tim = socket.socket.connect, socket.getaddrinfo

    def getaddrinfo(host, *a, **k):  # không hỏi DNS tên nào
        if host not in ("127.0.0.1", "localhost"):
            raise socket.gaierror(socket.EAI_NONAME, CHUA + " (network is off)")
        return tim(host, *a, **k)

    def connect(self, addr, *a):
        if self.family == socket.AF_INET and tuple(addr[:2]) == ("127.0.0.1", port):
            return noi(self, addr, *a)
        raise ConnectionRefusedError(CHUA + " (network is off)")

    def popen(self, args=None, *a, **k):
        raise FileNotFoundError(CHUA + " (no child process)")

    def khong_ho_tro(*a, **k):
        raise PermissionError(CHUA + " (no child process)")
    socket.getaddrinfo = getaddrinfo
    socket.socket.connect = connect
    socket.socket.connect_ex = khong_ho_tro
    subprocess.Popen.__init__ = popen
    subprocess.Popen.__del__ = lambda self, *a, **k: None
    for ten in ("system", "popen", "fork", "forkpty", "posix_spawn", "posix_spawnp"):
        setattr(os, ten, khong_ho_tro)


# Đường thật giữ nguyên hàm: chỉ đọc tệp của repo hay của thư mục tạm, hoặc gọi hàm lá đã thay ở *_gia.py
GIU = {
    "GET": ("/", "/ui/mau", "/ui/*", "/phien-ban", "/ma/nho", "/workspace", "/nhat-ky", "/nhat-ky/xuat", "/ket-noi",
            "/cho", "/jenkins", "/git", "/argo", "/secret", "/api", "/cai-dat", "/ssh", "/ssh/sh-lib.js", "/ssh/sh-term.js", "/ssh/cu", "/ssh/tach", "/ssh/cm.js", "/ssh/pty", "/ssh/pty/cookie",
            "/ssh/vendor/xterm.js", "/ssh/vendor/addon-fit.js", "/ssh/vendor/addon-unicode11.js", "/ssh/terminal_ime.js", "/ssh/su-kien", "/ssh/trang-thai", "/ssh/lenh-luu",
            "/git/repos", "/api/trang", "/api/mau", "/api/bien", "/api/prod",
            "/sm/profile", "/sm/ds", "/sm/dang-nhap", "/sm/prod", "/sm/gia-tri", "/sm/tep2", "/sm/tep", "/sm/doi-chieu", "/sm/ma-tran", "/sm/truong", "/sm/sso",
            "/cai-dat/trang-thai", "/setup/m", "/setup/cho", "/setup/prod", "/setup/nghi"),
    "POST": ("/ma/quen", "/workspace/luu", "/workspace/xoa", "/workspace/doi", "/du-an/doi", "/du-an/xoa", "/du-an/repo-dung", "/tac-vu/huy", "/du-an/tim/huy",
             "/api/cai", "/api/prod/kiem", "/api/req/luu", "/api/req/xoa", "/api/nhap", "/api/nhap-mau", "/api/luong", "/api/luong/doc", "/api/bo/xoa", "/api/chay/xoa", "/api/gui", "/api/doc",
             "/sm/dang-nhap", "/sm/dang-nhap/huy", "/sm/fetch-mot", "/sm/day-thu", "/sm/day", "/sm/so", "/sm/so-env", "/sm/xoa", "/sm/them-thieu", "/sm/so-truong", "/sm/dan", "/sm/luu",
             "/sm/bo-qua", "/sm/doi-chieu",
             "/cai-dat/ma", "/cai-dat/cong-cu/do", "/cai-dat/kiem", "/cai-dat/xuat", "/setup/luu", "/setup/ep/thu", "/setup/ket-noi/thu", "/setup/ket-noi/token", "/setup/ket-noi/quen",
             "/setup/kiem-het", "/setup/cong-cu/quet", "/setup/cong-cu/duong", "/setup/chia-se/tat", "/setup/prod/kiem",
             "/ssh/lenh-luu", "/ssh/lenh-luu/xoa"),
}


def gan_duong(rieng: dict) -> list[str]:
    """Bảng đường của cầu: đường của mock thắng, đường trong GIU giữ hàm thật, còn lại trả CHUA. Trả các đường chưa mô phỏng."""
    from cau import routes

    chua = lambda h, x: h._json({"loi": CHUA, **({"cau": CHUA} if h.path.startswith("/argo/") else {})})  # noqa: E731 — màn Argo hiện câu ở «cau», «loi» là mã kiểu lỗi
    con = []
    for k in list(routes.ROUTES):
        if k in rieng:
            routes.ROUTES[k] = rieng[k]
        elif k[1] not in GIU[k[0]]:
            routes.ROUTES[k] = chua
            con.append(" ".join(k))
    for k in rieng:
        if k not in routes.ROUTES and k[1] not in routes.RAW_POST:
            print(f"mock: {k[0]} {k[1]} is not a route of the bridge any more", file=sys.stderr)
    for p in list(routes.RAW_POST):
        routes.RAW_POST[p] = rieng.get(("POST", p)) or (lambda h: (h.rfile.read(int(h.headers.get("Content-Length") or 0)), h._json({"loi": CHUA})))
    routes.GET_PREFIX = tuple((k[1][:-1], fn) for k, fn in routes.ROUTES.items() if k[0] == "GET" and k[1].endswith("*"))
    return con


def dau_vet() -> dict:
    """Giờ sửa của mọi tệp mà trang và cầu dùng."""
    ra = {}
    for d in ("ui", "man", "cau", "nguon", "tests/mock"):
        for goc, thu, tep in os.walk(GOC / d):
            thu[:] = [x for x in thu if x not in ("tests", "__pycache__", "node_modules")]
            for t in tep:
                if t.endswith((".py", ".css", ".js", ".html", ".json", ".svg")):
                    p = os.path.join(goc, t)
                    try:
                        ra[p] = os.stat(p).st_mtime_ns
                    except OSError:
                        pass
    for p in (GOC / "shell.html", GOC / "ssh_cm.js", *GOC.glob("*.py")):
        try:
            ra[str(p)] = p.stat().st_mtime_ns
        except OSError:
            pass
    return ra


class Chay:
    """Đếm yêu cầu đang chạy (luồng SSE, WebSocket, Live tail không tính) để nạp lại lúc rảnh, và giờ của yêu cầu cuối."""
    dang, cuoi, khoa = 0, time.time(), threading.Lock()


# Trạng thái trong bộ nhớ của mock: giữ qua lượt nạp lại, để người đang bấm không mất gì khi agent khác sửa CSS
NHO = {"cong_cu_gia": ("BUILDS", "VIEC", "KE", "KHO_MR", "TAG_MOI", "APPS", "XOA"), "secret_gia": ("AWS",), "ssh_gia": ("KHO", "PHIEN", "CONG")}
ban_mock = lambda: hashlib.sha1(b"".join(p.read_bytes() for p in sorted(DAY.glob("*.py")))).hexdigest()  # noqa: E731 — mã mock đổi thì khuôn có thể đổi: bỏ bản nhớ


def nho_lai() -> None:
    try:
        ban, d = pickle.loads((Path(os.environ[THU_MUC]) / "nho.pickle").read_bytes())  # tệp do chính tiến trình này ghi, trong thư mục 700
    except (OSError, ValueError, EOFError, pickle.UnpicklingError):
        return
    if ban == ban_mock():
        for m, bien in d.items():
            for ten, x in bien.items():
                getattr(sys.modules[m], ten).update(x)


def luu_nho() -> None:
    try:
        for p in sys.modules["ssh_gia"].PHIEN.values():
            for t in p["tabs"]:
                t["xem"] = set()  # khung đang xem là socket: trang tự nối lại
        d = {m: {ten: getattr(sys.modules[m], ten) for ten in bien} for m, bien in NHO.items()}  # một lần dump: /viec và bảng build vẫn chung object
        (Path(os.environ[THU_MUC]) / "nho.pickle").write_bytes(pickle.dumps((BAN, d)))
    except Exception as e:  # noqa: BLE001 — lưu hỏng thì chỉ mất trạng thái, vẫn nạp lại
        print(f"mock: state not kept: {type(e).__name__}: {e}", file=sys.stderr)


BAN = ban_mock()  # bản mock đang chạy, tính trước khi ai sửa


def theo_doi(fd: int, cu: dict, nghi: int, don) -> None:
    while True:
        time.sleep(0.5)
        if nghi and time.time() - Chay.cuoi > nghi * 60:
            print(f"mock: no request for {nghi} min, stopped", file=sys.stderr)
            don()
        moi = dau_vet() if cu is not None else None
        if moi == cu:
            continue
        time.sleep(0.25)  # trình soạn thảo ghi nhiều nhịp: chờ yên rồi mới nạp
        while (sau := dau_vet()) != moi:
            moi = sau
            time.sleep(0.25)
        doi = sorted(os.path.relpath(p, GOC) for p in {*moi, *cu} if moi.get(p) != cu.get(p))
        hong = False
        for p in doi:
            if p.endswith(".py") and (GOC / p).is_file():
                try:
                    compile((GOC / p).read_text(encoding="utf-8"), p, "exec")
                except (SyntaxError, ValueError) as e:
                    print(f"mock: {p} does not compile, still on the old version: {e}", file=sys.stderr)
                    hong = True
        cu = moi
        if hong:
            continue
        het = time.time() + 3
        while Chay.dang > 0 and time.time() < het:
            time.sleep(0.05)
        print("mock: reload, changed " + ", ".join(doi[:5]) + (" …" if len(doi) > 5 else ""), file=sys.stderr, flush=True)
        if "ssh_gia" in sys.modules:
            luu_nho()
        os.set_inheritable(fd, True)
        os.environ[FD] = str(fd)
        os.execv(sys.executable, [sys.executable, str(DAY / "cau_gia.py"), *sys.argv[1:]])


def nghe(port: int) -> socket.socket:
    if os.environ.get(FD):
        return socket.socket(fileno=int(os.environ[FD]))
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try:
        s.bind(("127.0.0.1", port))
    except OSError as e:
        sys.exit(f"mock: cannot listen on 127.0.0.1:{port} ({e.strerror}). Pick another port with --port.")
    s.listen(128)
    return s


def dung_cau(port: int) -> tuple:
    """Nạp cầu thật, gắn dữ liệu giả. Trả (lớp Handler, lớp server, số đường chưa mô phỏng)."""
    sys.path[:0] = [str(DAY), str(GOC)]
    sys.dont_write_bytecode = True
    from cau import config, main, routes, server

    assert config.PORT == port and str(config.ROOT).startswith(os.environ[THU_MUC]) and str(config.CODE_FILE).startswith(os.environ[THU_MUC]), "mock state must stay in the temp folder"
    chan_ra_ngoai(port)
    import api_gia
    import cong_cu_gia
    import secret_gia
    import setup_gia
    import ssh_gia
    import mam

    mam.gieo(port, MA)
    nho_lai()
    rieng: dict = {}
    for m in (setup_gia, secret_gia, cong_cu_gia, ssh_gia):
        m.gan()
        rieng.update(m.DUONG)
    con = gan_duong(rieng)
    routes.PLANS.clear()  # kế hoạch của mock ở KE_HOACH; kế hoạch thật duy nhất còn dùng là Push của Secrets
    routes.PLAN_ENV.clear()
    routes.PLAN_ENV.update(cong_cu_gia.KE_HOACH_ENV)
    secret_gia.ke_hoach(routes)
    from man.setup.cau import midnight
    midnight.apply()

    class CauGia(server.Handler):
        def log_message(self, fmt, *args):
            if str(args[1] if len(args) > 1 else "").startswith(("4", "5")):
                super().log_message(fmt, *args)

        def _dem(self, lam):
            dai = self.path.startswith(("/ssh/su-kien", "/ssh/pty", "/argo/log/song"))
            with Chay.khoa:
                Chay.cuoi = time.time()
                Chay.dang += not dai
            try:
                if self.path.startswith("/gia-api/"):
                    return api_gia.tra(self)
                return lam()
            except (BrokenPipeError, ConnectionResetError):
                raise
            except Exception as e:  # noqa: BLE001 — lỗi của mock phải hiện rõ trên trang, không thành kết nối đứt
                traceback.print_exc()
                return self._json({"loi": f"Mock server error on {self.path.split('?')[0]}: {type(e).__name__}: {e}"}, 500)
            finally:
                with Chay.khoa:
                    Chay.dang -= not dai

        def do_GET(self):
            return self._dem(super().do_GET)

        def do_POST(self):
            return self._dem(super().do_POST)

        def _khac(self):  # PUT, PATCH, DELETE, HEAD: chỉ API giả nhận
            return self._dem(lambda: self._json({"loi": "Not found"}, 404))
        do_PUT = do_PATCH = do_DELETE = do_HEAD = _khac

    return CauGia, main.ThreadingHTTPServer, con


def chinh() -> None:
    a = argparse.ArgumentParser(description="Jig mock server")
    a.add_argument("--port", type=int, default=8399)
    a.add_argument("--nghi", type=int, default=120, help="tự tắt sau số phút không có yêu cầu nào; 0 là không tự tắt")
    a.add_argument("--khong-theo-doi", action="store_true", help="không tự nạp lại khi tệp đổi")
    a.add_argument("--chua", action="store_true", help="in các đường chưa mô phỏng rồi thoát")
    o = a.parse_args()
    if o.port == 8301 or not 1024 <= o.port <= 65000:
        sys.exit("mock: port 8301 belongs to the real bridge; pick 1024 to 65000")
    s = None if o.chua else nghe(o.port)
    os.environ.pop(FD, None) if s else None
    t = moi_truong(o.port)

    def don(*_):
        shutil.rmtree(t, ignore_errors=True)
        os._exit(0)
    for x in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        signal.signal(x, don)
    cu = dau_vet()
    try:
        lop, may, con = dung_cau(o.port)
    except BaseException:  # noqa: BLE001 — mã đang sửa dở: báo rồi chờ lần sửa sau, không chết
        if o.chua or o.khong_theo_doi:
            shutil.rmtree(t, ignore_errors=True)
            raise
        traceback.print_exc()
        print("mock: load failed, waiting for the next change", file=sys.stderr, flush=True)
        return theo_doi(s.fileno(), cu, o.nghi, don)
    if o.chua:
        print(json.dumps(con, indent=1), flush=True)
        return don()
    may.allow_reuse_address = True
    srv = may(("127.0.0.1", o.port), lop, bind_and_activate=False)
    srv.socket.close()
    srv.socket = s
    srv.server_address, srv.server_name, srv.server_port = ("127.0.0.1", o.port), "127.0.0.1", o.port
    threading.Thread(target=theo_doi, args=(s.fileno(), None if o.khong_theo_doi else cu, o.nghi, don), daemon=True).start()
    print(f"Jig mock · http://127.0.0.1:{o.port} · code {MA} · {t}", file=sys.stderr, flush=True)
    srv.serve_forever()


if __name__ == "__main__":
    chinh()
