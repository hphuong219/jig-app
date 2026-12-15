#!/usr/bin/env python3
"""tac_vu_http.py — D-102, D-104, AC-475: runner.open_url (HTTP trong cầu) ngắt được theo id tác vụ; mọi ca huỷ thành runner.Cancelled.

    python3 tests/tac_vu_http.py

Mỗi check là một falsifier của AC-475. Server giả trên 127.0.0.1 (socket thô, mỗi kết nối một luồng) theo đường:
treo trước dòng trạng thái; Content-Length 100 mà gửi 5 byte rồi treo; chunked một khúc rồi treo; không Content-Length, 5 byte rồi treo;
thân đủ; server đóng ngang. Có `openssl` thì thêm bản TLS tự ký (context không kiểm chứng chỉ); không có thì in «bỏ qua TLS».
Thư viện chuẩn, không gọi mạng: HOME, DEVOPS_TOOL_HOME trỏ vào thư mục tạm.
"""
import atexit
import json
import os
import shutil
import socket
import ssl
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-tvh-"))
atexit.register(shutil.rmtree, T, True)
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_KHOA_APP_TEP=str(T / "cfg/app.khoa"), CAU_VAI_MAC_DINH="ops")
os.environ.pop("JIG_DU_AN", None)
(T / "goc").mkdir()
(T / "cfg").mkdir()
PAY = {"ma": "pay", "ten": "Pay", "sm_tag": "tag-pay", "envs": ["SIT"], "gitlab_nhom": "g/pay", "repos": {}}
(T / "goc/du-an.json").write_text(json.dumps({"dang": "pay", "ds": [PAY], "ghi_de": {}}), encoding="utf-8")

from cau import runner  # noqa: E402

sai = 0
STOP = threading.Event()  # tắt mọi luồng treo của server khi xong


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:600] if not ok else ""), flush=True)
    sai += not ok


def tid(ten: str) -> str:
    return f"{ten}-{uuid.uuid4().hex[:10]}"


HEAD = "HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\n"
MODES = {
    "/treo": None,  # không gửi gì
    "/cl": HEAD + "Content-Length: 100\r\n\r\nhello",
    "/chunk": HEAD + "Transfer-Encoding: chunked\r\n\r\n5\r\nhello\r\n",
    "/mo": HEAD + "Connection: close\r\n\r\nhello\nworld\n",
    "/du-cl": HEAD + "Content-Length: 5\r\n\r\nhello",
    "/du-mo": HEAD + "Connection: close\r\n\r\nhello",
    "/dong-cl": HEAD + "Content-Length: 100\r\n\r\nhello",
    "/dong-truoc": "",
    "/404": "HTTP/1.1 404 Not Found\r\nContent-Length: 4\r\n\r\nnope",
}
CLOSE = {"/du-mo", "/dong-cl", "/dong-truoc"}  # gửi xong thì đóng; còn lại treo tới khi client ngắt (tối đa 60 s)


class Server:
    def __init__(self, tls: ssl.SSLContext | None = None):
        self.tls = tls
        self.accepts = 0
        self.sk = socket.socket()
        self.sk.bind(("127.0.0.1", 0))
        self.sk.listen(32)
        self.port = self.sk.getsockname()[1]
        threading.Thread(target=self.loop, daemon=True).start()

    def loop(self):
        while not STOP.is_set():
            try:
                c, _ = self.sk.accept()
            except OSError:
                return
            self.accepts += 1
            threading.Thread(target=self.one, args=(c,), daemon=True).start()

    def one(self, c):
        try:
            if self.tls:
                c = self.tls.wrap_socket(c, server_side=True)
            c.settimeout(60)
            buf = b""
            while b"\r\n\r\n" not in buf:
                b = c.recv(4096)
                if not b:
                    return
                buf += b
            path = buf.split(b" ", 2)[1].decode()
            if path == "/cham":  # trả đủ sau 1 s: tác vụ khác không bị ngắt
                time.sleep(1.0)
                c.sendall((HEAD + "Content-Length: 5\r\n\r\nhello").encode())
            elif MODES.get(path):
                c.sendall(MODES[path].encode())
            if path in CLOSE:
                return
            het = time.time() + 60
            while time.time() < het and not STOP.is_set():  # treo: đợi client ngắt
                if not c.recv(4096):
                    return
        except (OSError, ValueError):
            pass
        finally:
            try:
                c.close()
            except OSError:
                pass


def goi(id: str, url: str, ctx=None, doc=lambda r: r.read()):
    """Chạy open_url trong tác vụ id ở luồng riêng. Trả (luồng, kết quả: {'tra': bytes} hay {'loi': ngoại lệ})."""
    kq: dict = {}

    def chay():
        with runner.task(id):
            try:
                r = runner.open_url(url, timeout=60, context=ctx)
                kq["mo"] = True
                kq["tra"] = doc(r)
                r.close()
            except BaseException as e:  # noqa: BLE001
                kq["loi"] = e
    t = threading.Thread(target=chay, daemon=True)
    t.start()
    return t, kq


def huy_giua(ten: str, url: str, ctx=None, doc=lambda r: r.read(), cho=0.3):
    """Gọi rồi huỷ sau `cho` giây; trả (giây từ lúc huỷ tới khi lời gọi trả, kết quả, id)."""
    id = tid(ten)
    t, kq = goi(id, url, ctx, doc)
    time.sleep(cho)
    t0 = time.time()
    runner.cancel(id)
    t.join(2.0)
    return (time.time() - t0) if not t.is_alive() else None, kq, id


def ten_loi(kq) -> str:
    e = kq.get("loi")
    return type(e).__name__ if e is not None else ("tra " + repr(kq.get("tra"))[:40])


def sach(id: str) -> bool:
    with runner._tasks_lock:
        return not runner._live.get(id)


def bo(srv: Server, ctx, nhan: str):
    base = f"{'https' if ctx else 'http'}://127.0.0.1:{srv.port}"

    # 1, 5: treo trước dòng trạng thái
    dt, kq, id = huy_giua("http-treo", base + "/treo", ctx)
    check("AC-475", f"{nhan} huỷ sau 0,3 s khi server treo trước dòng trạng thái: lời gọi trả trong 2 s", dt is not None and dt < 2.0, dt)
    check("AC-475", f"{nhan} huỷ lúc chờ dòng trạng thái: nhận Cancelled (không URLError, RemoteDisconnected)", isinstance(kq.get("loi"), runner.Cancelled), ten_loi(kq))
    check("AC-475", f"{nhan} socket đã gỡ khỏi runner._live sau khi huỷ", sach(id), id)

    # 6, 7, 8: huỷ giữa thân
    for duong, kieu in (("/cl", "Content-Length"), ("/chunk", "chunked"), ("/mo", "không Content-Length")):
        dt, kq, id = huy_giua("http-than", base + duong, ctx)
        e = kq.get("loi")
        check("AC-475", f"{nhan} huỷ giữa thân {kieu}: trả trong 2 s, nhận Cancelled (không IncompleteRead, không bytes cụt)",
              dt is not None and dt < 2.0 and kq.get("mo") and isinstance(e, runner.Cancelled) and "tra" not in kq, [dt, ten_loi(kq)])
        check("AC-475", f"{nhan} huỷ giữa thân {kieu}: lỗi gốc giữ ở __cause__ hay huỷ được bắt trước khi đọc", e is not None and (e.__cause__ is not None or isinstance(e, runner.Cancelled)), repr(e))
        check("AC-475", f"{nhan} huỷ giữa thân {kieu}: socket gỡ khỏi runner._live", sach(id), id)

    # đọc theo dòng, theo khúc: cũng thành Cancelled
    for nhan2, doc in (("for dòng in r", lambda r: [x for x in r]), ("read(3) lặp", lambda r: [r.read(3) for _ in range(40)]), ("read1", lambda r: [r.read1(64) for _ in range(40)])):
        dt, kq, id = huy_giua("http-dong", base + "/cl", ctx, doc)
        check("AC-475", f"{nhan} huỷ giữa thân khi đọc kiểu {nhan2}: Cancelled trong 2 s", dt is not None and dt < 2.0 and isinstance(kq.get("loi"), runner.Cancelled), [dt, ten_loi(kq)])

    # 9: đọc trọn rồi mới huỷ
    for duong in ("/du-cl", "/du-mo"):
        id = tid("http-du")
        with runner.task(id):
            r = runner.open_url(base + duong, timeout=10, context=ctx)
            data = r.read()
            runner.cancel(id)
            try:
                sau = r.read()
                r.close()
                loi = None
            except BaseException as e:  # noqa: BLE001
                loi = e
        check("AC-475", f"{nhan} đọc trọn thân {duong} rồi mới huỷ: giữ b'hello', đọc tiếp, đóng không ném Cancelled",
              data == b"hello" and loi is None and sau == b"", [data, repr(loi)])
        check("AC-475", f"{nhan} thân {duong} đọc trọn: socket gỡ khỏi runner._live", sach(id), id)

    # 3: tác vụ khác tới cùng server không bị ngắt
    a, b = tid("http-a"), tid("http-b")
    ta, ka = goi(a, base + "/treo", ctx)
    tb, kb = goi(b, base + "/cham", ctx)
    time.sleep(0.3)
    runner.cancel(a)
    ta.join(2.0)
    tb.join(5.0)
    check("AC-475", f"{nhan} huỷ tác vụ A không ngắt tác vụ B tới cùng server: B nhận đủ b'hello'",
          not ta.is_alive() and isinstance(ka.get("loi"), runner.Cancelled) and kb.get("tra") == b"hello" and "loi" not in kb, [ten_loi(ka), ten_loi(kb)])

    # 4: huỷ trước rồi gọi
    id = tid("http-truoc")
    runner.cancel(id)
    n0 = srv.accepts
    with runner.task(id):
        try:
            runner.open_url(base + "/du-cl", timeout=5, context=ctx)
            loi = None
        except BaseException as e:  # noqa: BLE001
            loi = e
    time.sleep(0.3)
    check("AC-475", f"{nhan} huỷ trước rồi gọi: Cancelled, server không accept kết nối nào", isinstance(loi, runner.Cancelled) and srv.accepts == n0, [repr(loi), srv.accepts - n0])

    # HTTP 404 trong tác vụ chưa huỷ: vẫn là HTTPError, thân đọc được, gỡ khỏi sổ khi đóng
    id = tid("http-404")
    with runner.task(id):
        try:
            runner.open_url(base + "/404", timeout=5, context=ctx)
            loi, body = None, None
        except urllib.error.HTTPError as e:
            loi, body = e, e.read()
            e.close()
    check("AC-475", f"{nhan} 404 trong tác vụ chưa huỷ: HTTPError như urlopen, thân đọc được, socket gỡ khỏi sổ",
          loi is not None and loi.code == 404 and body == b"nope" and sach(id), [repr(loi), body])


def kieu_loi(f) -> list:
    """Tên kiểu lỗi ở bước mở và bước đọc."""
    try:
        r = f()
    except Exception as e:  # noqa: BLE001
        return [type(e).__name__, type(getattr(e, "reason", None)).__name__]
    try:
        r.read()
        return ["mo", "doc ok"]
    except Exception as e:  # noqa: BLE001
        return ["mo", type(e).__name__]
    finally:
        r.close()


srv = Server()
bo(srv, None, "HTTP:")

# 10: ngoài tác vụ y như urllib.request.urlopen
for duong in ("/dong-cl", "/dong-truoc"):
    url = f"http://127.0.0.1:{srv.port}{duong}"
    goc = kieu_loi(lambda: urllib.request.urlopen(url, timeout=5))
    moi = kieu_loi(lambda: runner.open_url(url, timeout=5))
    check("AC-475", f"ngoài tác vụ, server đóng ngang {duong}: open_url ném cùng kiểu lỗi như urlopen", goc == moi and runner.task_id() == "", [goc, moi])
r = runner.open_url(f"http://127.0.0.1:{srv.port}/du-cl", timeout=5)
check("AC-475", "ngoài tác vụ: open_url là urlopen trần (không đi qua lớp ngắt được)", not isinstance(r, runner._Response) and r.read() == b"hello", type(r).__name__)
r.close()

# 11
check("AC-475", "Cancelled không phải OSError (người gọi bắt Cancelled trước OSError, HTTPException)", not isinstance(runner.Cancelled(), OSError))

# TLS
if shutil.which("openssl"):
    key, crt = T / "k.pem", T / "c.pem"
    p = subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", str(key), "-out", str(crt), "-days", "1", "-subj", "/CN=127.0.0.1"],
                       capture_output=True, timeout=60)
    if p.returncode == 0:
        sctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        sctx.load_cert_chain(str(crt), str(key))
        cctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
        cctx.check_hostname = False
        cctx.verify_mode = ssl.CERT_NONE
        bo(Server(sctx), cctx, "TLS:")
        # server TCP trần không bao giờ bắt tay TLS: huỷ lúc đang bắt tay
        dt, kq, id = huy_giua("tls-bat-tay", f"https://127.0.0.1:{srv.port}/treo", cctx)
        check("AC-475", "TLS: huỷ lúc đang bắt tay (server không trả ServerHello): Cancelled trong 2 s, gỡ khỏi sổ",
              dt is not None and dt < 2.0 and isinstance(kq.get("loi"), runner.Cancelled) and sach(id), [dt, ten_loi(kq)])
    else:
        print("bỏ qua TLS: openssl không tạo được chứng chỉ", flush=True)
else:
    print("bỏ qua TLS: không có openssl", flush=True)

STOP.set()
print(f"{'XANH' if not sai else 'DO'}: tac_vu_http.py, {sai} hỏng", flush=True)
sys.exit(1 if sai else 0)
