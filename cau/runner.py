"""Gọi skill, phân loại lỗi, bộ đệm đọc theo Project (FR-133)."""

from __future__ import annotations

import contextlib
import contextvars
import copy
import http.client
import itertools
import json
import os
import re
import signal
import socket
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

import cai_dat
import du_an

from cau import config, owner


JK = os.environ.get("CAU_JENKINS_PY", str(Path(config.BRIDGE_FILE).resolve().parent / "jenkins_cfm.py"))
# ── Thế hệ của khoá đệm (FR-318, AC-712): mọi đường xoá khỏi memory gán khoá một số mới từ bộ đếm chỉ tăng (E-L6).
# Lượt đọc chụp thế hệ lúc bắt đầu; về sau mà thế hệ đã đổi thì không ghi, không pop (_settle, _refresh), vẫn trả kết quả cho người chờ.
# Một bộ đếm chung cho «bỏ một khoá» (_the_he), «bỏ theo mẫu» (_tien_to) và «clear» (_xoa_het) nên so được bằng max. Tăng dưới du_an.guard.
# AC-730: bỏ theo mẫu (delete_buffer starts/every, drop_memory) ghi số cho chính mẫu, không cho từng khoá đang thấy: lượt đã rời _flights
# mà chưa _settle cũng thấy thế hệ đổi. clear() dọn _the_he và _tien_to (R-2): _xoa_het mới lớn hơn mọi số cũ nên _gen không giảm.
_dem = itertools.count(1)
_the_he: dict[str, int] = {}
_tien_to: dict[tuple[str, str], int] = {}  # (kiểu, mẫu) -> thế hệ; kiểu theo _khop. Chép rồi gán lại cả dict: _gen đọc không cần guard
_xoa_het = 0


def _bump(k: str) -> None:
    """Gọi khi giữ du_an.guard."""
    _the_he[k] = next(_dem)


def _khop(kieu: str, mau: str, k: str) -> bool:
    """«s»: khoá bắt đầu bằng mẫu (mẫu có mã Project). «es»: phần sau mã Project bắt đầu bằng mẫu. «e»: phần sau mã Project đúng bằng mẫu."""
    if kieu == "s":
        return k.startswith(mau)
    if kieu == "es":
        return k.partition("|")[2].startswith(mau)
    return k.endswith("|" + mau)


def _bump_mau(kieu: str, mau: str) -> None:
    """Gọi khi giữ du_an.guard. Số mục cố định theo chỗ gọi × Project."""
    global _tien_to
    _tien_to = {**_tien_to, (kieu, mau): next(_dem)}


def _gen(k: str) -> int:
    g = max(_the_he.get(k, 0), _xoa_het)
    for (kieu, mau), n in _tien_to.items():  # _tien_to không bị sửa tại chỗ, chỉ bị thay
        if n > g and _khop(kieu, mau, k):
            g = n
    return g


class _Memory(dict):
    """dict của đệm đọc. pop, del, popitem, clear tự lấy du_an.guard và tăng thế hệ, cả khi khoá vắng (E-L4, E-L5):
    drop_details của Git và clear của Setup gọi thẳng mà không giữ khoá nào. get, [], ghi, setdefault giữ của dict (Argo dùng)."""

    def pop(self, k, *default):
        with du_an.guard:
            _bump(k)
            return dict.pop(self, k, *default)

    def __delitem__(self, k):
        with du_an.guard:
            _bump(k)
            dict.__delitem__(self, k)

    def popitem(self):
        with du_an.guard:
            k, v = dict.popitem(self)
            _bump(k)
            return k, v

    def clear(self):
        global _xoa_het, _tien_to
        with du_an.guard:
            _xoa_het = next(_dem)
            _the_he.clear()  # R-2 (AC-730): mọi số cũ nhỏ hơn _xoa_het mới, bỏ đi _gen không đổi
            _tien_to = {}
            dict.clear(self)


memory: dict[str, tuple[float, object]] = _Memory()  # khoá có mã Project ở đầu, xem counter_lock
read_ok: dict[str, str] = {}  # lần đọc được gần nhất của từng nguồn, để màn lỗi nói dữ liệu cũ tới đâu
WRITES = {"answer", "trigger", "autoapprove", "mr-gop", "tao-tag"}  # lệnh ghi của jenkins_cfm.py


# ── Sổ tác vụ (D-102, D-104, AC-474): trang gửi X-Jig-Task, Cancel (POST /tac-vu/huy) giết mọi tiến trình con đang chạy cho id đó.
TASK_HEADER = "X-Jig-Task"
TASK_ID = re.compile(r"^[a-z0-9][a-z0-9-]{7,63}$")  # `${man}-${base36}` hay crypto.randomUUID(); sai khuôn là 400
HUY_TRUOC, HUY_DO = 130, 131  # rc: huỷ trước khi mở tiến trình con (chưa gửi gì) / giết lúc đang chạy
HUY_GIU, HUY_TOI_DA = 1800, 512  # bia mộ: id đã huỷ bị chặn 30 phút, nhớ tối đa 512 id (bỏ id cũ nhất)
BAD_TASK = "task id"  # server._post trả 400 {"loi": "Bad request: task id"}
NOT_SENT = {"huy": True, "kieu": "huy", "chua_gui": True, "loi": "Cancelled. Nothing was sent."}
STOPPED_READ = {"huy": True, "kieu": "huy", "loi": "Cancelled."}


class Cancelled(Exception):
    """Tác vụ đã bị huỷ. Không kế thừa OSError: người gọi bắt Cancelled trước OSError, HTTPException."""


_task: contextvars.ContextVar = contextvars.ContextVar("jig_task", default="")  # id tác vụ của yêu cầu (routes.open_scope); owner.spawn mang theo
_live: dict[str, set] = {}  # id → Popen, socket HTTP của open_url (AC-475) đang mở cho tác vụ đó (cả Mac: Cancel dừng được tác vụ của Project đã đổi đi)
_huy: dict[str, float] = {}  # bia mộ: id → lúc huỷ (đồng hồ đơn điệu), theo thứ tự huỷ
_tasks_lock = threading.Lock()
_now = time.monotonic  # test thay bằng đồng hồ giả


@contextlib.contextmanager
def task(id: str):
    """Chạy khối trong tác vụ `id`. task("") = rời tác vụ (luồng nền, đệm dùng chung): Cancel không giết gì mở trong khối. Mở và đóng trong cùng một luồng."""
    if id and not TASK_ID.fullmatch(id):
        raise ValueError(BAD_TASK)
    token = _task.set(id)
    try:
        yield
    finally:
        _task.reset(token)


def task_id() -> str:
    return _task.get()


def _dead(id: str) -> bool:
    """id đã bị huỷ và bia mộ còn hạn. Gọi khi giữ _tasks_lock."""
    cut = _now() - HUY_GIU
    while _huy:
        k = next(iter(_huy))
        if _huy[k] >= cut:
            break
        del _huy[k]
    return id in _huy


def cancelled(id: str | None = None) -> bool:
    """Tác vụ của yêu cầu (hay `id`) đã bị huỷ. False ngoài tác vụ."""
    id = _task.get() if id is None else id
    if not id:
        return False
    with _tasks_lock:
        return _dead(id)


def cancel(id) -> dict:
    """Cancel: đặt bia mộ rồi giết cả nhóm của mọi tiến trình con và ngắt mọi socket HTTP (open_url) đang mở cho `id`. Không chờ con chết."""
    if not isinstance(id, str) or not TASK_ID.fullmatch(id):
        raise ValueError(BAD_TASK)
    with _tasks_lock:
        _dead(id)
        _huy.pop(id, None)
        _huy[id] = _now()
        while len(_huy) > HUY_TOI_DA:
            del _huy[next(iter(_huy))]
        items = [x for x in _live.get(id, ()) if _alive(x)]
        for x in items:
            _stop(x)
    from cau import activity  # activity nạp runner lúc nạp module
    activity.log_event("TAC-VU", "huy", f"dung={len(items)}")
    return {"huy": True, "id": id, "dung": len(items)}


def _register(p: subprocess.Popen) -> str:
    """Ghi Popen vào sổ của tác vụ đang chạy; tác vụ đã bị huỷ thì giết ngay (như Find.started). Trả id ("" ngoài tác vụ)."""
    id = _task.get()
    if not id:
        return ""
    with _tasks_lock:
        bag = _live.setdefault(id, set())
        bag.difference_update([x for x in bag if not _alive(x)])
        bag.add(p)
        dead = _dead(id)
    if dead:
        kill_group(p)
    return id


def _unregister(id: str, p: subprocess.Popen) -> None:
    if not id:
        return
    with _tasks_lock:
        bag = _live.get(id)
        if bag is not None:
            bag.discard(p)
            if not bag:
                del _live[id]


def watch(p: subprocess.Popen) -> None:
    """Màn tự mở Popen (start_new_session=True) mà muốn Cancel giết được: ghi vào sổ của tác vụ. Không có nhóm riêng thì ValueError."""
    try:
        own = os.getpgid(p.pid) == p.pid
    except ProcessLookupError:
        return
    if not own:
        raise ValueError("watch() needs a process started with start_new_session=True")
    p._jig_nhom = True
    _register(p)


def submit(ex, fn, *a, **kw):
    """ex.submit mang Project và tác vụ của nơi gọi: mỗi lần một bản chép ngữ cảnh."""
    return ex.submit(contextvars.copy_context().run, fn, *a, **kw)


def pmap(ex, fn, items) -> list:
    """Như list(ex.map(fn, items)), mang ngữ cảnh của nơi gọi vào từng việc."""
    return [f.result() for f in [submit(ex, fn, x) for x in items]]


def child_run(cmd: list, limit: int, *, input: str | None = None, cwd=None, env: dict | None = None) -> tuple[int, str, str]:
    """Tiến trình con trong nhóm riêng, ghi vào sổ của tác vụ. `env` là môi trường đầy đủ; None → owner.child_env() (FR-133). stdin: `input` hay /dev/null.
    Trả (rc, stdout, stderr): 124 hết giờ, 130 tác vụ đã huỷ trước khi mở (out, err rỗng), 131 bị Cancel giết; 124, 131 kèm phần đã đọc (con phải flush)."""
    if env is None:
        env = owner.child_env()
    if cancelled():
        return HUY_TRUOC, "", ""
    p = subprocess.Popen(cmd, stdin=subprocess.DEVNULL if input is None else subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                         text=True, encoding="utf-8", errors="replace", cwd=cwd, env=env, start_new_session=True)
    p._jig_nhom = True
    id = _register(p)
    try:
        try:
            out, err = p.communicate(input, timeout=limit)
            rc = p.returncode
        except subprocess.TimeoutExpired:
            kill_group(p)
            out, err = p.communicate()
            rc = 124
        if rc not in (0, 124) and id and cancelled(id):
            rc = HUY_DO
        return rc, out or "", err or ""
    finally:
        if p.returncode is None:
            kill_group(p)
            p.wait()
        _unregister(id, p)


def run(*params_of: str, limit: int = 300, project: str = "", env: dict | None = None) -> tuple[int, str]:
    """`env`: biến thêm cho riêng tiến trình con này (token đang thử, chưa lưu). Tiến trình con chạy ở Project của phạm vi qua JIG_DU_AN (FR-133). `project` (FR-50): nêu đích danh, Project đang dùng không đổi.
    Qua child_run (AC-474): nhóm riêng, Cancel của tác vụ giết cả nhóm; rc 130/131 giữ đầu ra để classify ra kiểu huy."""
    if params_of[0] in WRITES:
        owner.need_scope()
    if not (config.SKILLS / "jenkins/scripts/jenkins.py").is_file():
        return 127, config.MISSING_SKILL
    rc, out, err = child_run([sys.executable, JK, *params_of], limit, cwd=str(config.ROOT), env=owner.child_env(project, **(env or {})))
    if rc == 124:
        return 124, f"Not finished after {limit} s: {' '.join(params_of[:3])}\n"
    if rc in (HUY_TRUOC, HUY_DO):
        return rc, out + err
    return rc, cai_dat.trim_guide(out + err, "Jenkins or GitLab token is missing or rejected. Open Setup.")


def kill_group(p: subprocess.Popen) -> None:
    """Giết cả nhóm tiến trình của p (con và cháu) khi p có nhóm riêng (start_new_session=True); không thì chỉ p. Không bao giờ đụng nhóm của cầu."""
    own = getattr(p, "_jig_nhom", None)
    if own is None:
        try:
            own = p.returncode is None and os.getpgid(p.pid) == p.pid
        except ProcessLookupError:
            own = False
    if own and p.pid != os.getpgrp():
        try:
            os.killpg(p.pid, signal.SIGKILL)
        except (ProcessLookupError, PermissionError):
            pass
    elif p.returncode is None:
        try:
            p.kill()
        except OSError:
            pass


def live(cmd: list, limit: int, line, started=None, stdin: str = "", **kw) -> tuple[int, str, str]:
    """Chạy tiến trình con trong nhóm riêng, đọc stdout từng dòng: `JIG_TIEN {json}` đưa vào line(dict), dòng khác gom lại. started(p) nhận tiến trình để huỷ được.
    Hết giờ thì giết cả nhóm và trả 124; tác vụ bị Cancel thì 131 (đã huỷ trước khi mở: 130). Trả (rc, stdout, stderr)."""
    if cancelled():
        return HUY_TRUOC, "", ""
    with tempfile.TemporaryFile("w+", encoding="utf-8", errors="replace") as err:
        p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=err, text=True, encoding="utf-8", errors="replace", start_new_session=True, **kw)
        p._jig_nhom = True
        id = _register(p)
        late = threading.Event()
        timer = threading.Timer(limit, lambda: (late.set(), kill_group(p)))
        timer.daemon = True
        timer.start()
        out = []
        try:
            if started:
                started(p)
            try:
                p.stdin.write(stdin)
                p.stdin.close()
            except OSError:  # con chết trước khi đọc hết stdin: mã thoát nói lý do
                pass
            for raw in p.stdout:
                if raw.startswith("JIG_TIEN "):
                    try:
                        line(json.loads(raw[9:]))
                    except ValueError:
                        pass
                else:
                    out.append(raw)
            p.wait()
        finally:
            timer.cancel()
            if p.poll() is None:
                kill_group(p)
                p.wait()
            p.stdout.close()
            _unregister(id, p)
        err.seek(0)
        rc = 124 if late.is_set() else p.returncode
        if rc not in (0, 124) and id and cancelled(id):
            rc = HUY_DO
        return rc, "".join(out), err.read()


def run_live(*params_of: str, limit: int, line, started=None) -> tuple[int, str, str]:
    """Như run() cho lệnh đọc của jenkins_cfm.py, có tiến độ và huỷ được."""
    if not (config.SKILLS / "jenkins/scripts/jenkins.py").is_file():
        return 127, config.MISSING_SKILL, ""
    return live([sys.executable, JK, *params_of], limit, line, started, cwd=str(config.ROOT), env=owner.child_env())



# ── HTTP trong cầu ngắt được theo id (AC-475): socket của open_url vào _live như Popen; Cancel = shutdown, mọi lỗi sau đó thành Cancelled.
def _alive(x) -> bool:
    return x.fileno() != -1 if isinstance(x, socket.socket) else x.returncode is None


def _stop(x) -> None:
    """Ngắt một mục của sổ: socket thì shutdown (hàm của lớp gốc, không SSLSocket.shutdown: nó bỏ _sslobj dưới chân luồng đang đọc), Popen thì giết nhóm."""
    if isinstance(x, socket.socket):
        try:
            socket.socket.shutdown(x, socket.SHUT_RDWR)
        except OSError:
            pass
    else:
        kill_group(x)


def _hold(id: str, sock) -> None:
    """Ghi socket vào sổ của tác vụ; tác vụ đã bị huỷ thì ngắt ngay và ném Cancelled."""
    with _tasks_lock:
        bag = _live.setdefault(id, set())
        bag.difference_update([x for x in bag if not _alive(x)])
        bag.add(sock)
        dead = _dead(id)
    if dead:
        _stop(sock)
        raise Cancelled()


def _drop(id: str, *socks) -> None:
    with _tasks_lock:
        bag = _live.get(id)
        if bag is not None:
            bag.difference_update(socks)
            if not bag:
                del _live[id]


class _Response(http.client.HTTPResponse):
    """Thân trả lời của open_url: tác vụ đã huỷ thì mọi lỗi và EOF sớm (IncompleteRead, bytes cụt) thành Cancelled; đọc trọn trước khi huỷ thì giữ kết quả thật."""
    _jig_id = ""
    _jig_socks: tuple = ()

    def _jig(self, f, *a):
        if self.isclosed():
            return f(*a)
        id = self._jig_id
        if cancelled(id):
            self.close()
            raise Cancelled()
        try:
            v = f(*a)
        except Cancelled:
            raise
        except Exception as e:
            if cancelled(id):
                self.close()
                raise Cancelled() from e
            raise
        if cancelled(id) and not self._jig_full():
            self.close()
            raise Cancelled()
        return v

    def _jig_full(self) -> bool:
        """Thân đã đọc trọn, biết chắc: chunked đã tới khúc 0 (EOF sớm thì thư viện ném IncompleteRead), Content-Length đã đủ.
        Không Content-Length thì EOF do shutdown không phân biệt được với server đóng: không bao giờ chắc. read1 EOF sớm vẫn đóng mà length > 0."""
        return self.isclosed() and (self.chunked or self.length == 0)

    def read(self, *a):
        return self._jig(super().read, *a)

    def read1(self, *a):
        return self._jig(super().read1, *a)

    def readinto(self, *a):
        return self._jig(super().readinto, *a)

    def readline(self, *a):
        return self._jig(super().readline, *a)

    def peek(self, *a):
        return self._jig(super().peek, *a)

    def _close_conn(self):
        super()._close_conn()
        _drop(self._jig_id, *self._jig_socks)

    def close(self):
        super().close()
        _drop(self._jig_id, *self._jig_socks)


class _Conn:
    """Trộn vào HTTPConnection/HTTPSConnection: kiểm huỷ trước khi nối, ghi socket vào sổ ngay khi có, trả lời là _Response."""
    def _jig_init(self, id: str) -> None:
        self._jig_id = id
        self._jig_socks = []
        self._create_connection = self._jig_create

    def _jig_create(self, *a, **kw):
        if cancelled(self._jig_id):
            raise Cancelled()
        s = socket.create_connection(*a, **kw)
        self._jig_socks.append(s)
        try:
            _hold(self._jig_id, s)
        except Cancelled:
            s.close()
            raise
        return s

    def getresponse(self):
        r = super().getresponse()
        r._jig_id, r._jig_socks = self._jig_id, tuple(self._jig_socks)
        if r.isclosed():
            _drop(self._jig_id, *self._jig_socks)
        return r


class _HTTPConnection(_Conn, http.client.HTTPConnection):
    response_class = _Response

    def __init__(self, *a, jig_id: str, **kw):
        super().__init__(*a, **kw)
        self._jig_init(jig_id)


class _HTTPSConnection(_Conn, http.client.HTTPSConnection):
    response_class = _Response

    def __init__(self, *a, jig_id: str, **kw):
        super().__init__(*a, **kw)
        self._jig_init(jig_id)

    def connect(self):
        """Như HTTPSConnection.connect, nhưng bắt tay TLS sau khi SSLSocket đã vào sổ: Cancel ngắt được cả lúc bắt tay."""
        http.client.HTTPConnection.connect(self)
        s = self._context.wrap_socket(self.sock, server_hostname=self._tunnel_host or self.host, do_handshake_on_connect=False)
        self.sock = s
        self._jig_socks.append(s)
        _hold(self._jig_id, s)
        s.do_handshake()


class _HTTPHandler(urllib.request.HTTPHandler):
    def __init__(self, id: str, made: list):
        super().__init__()
        self._jig = (id, made)

    def http_open(self, req):
        return self.do_open(self._conn, req)

    def _conn(self, *a, **kw):
        c = _HTTPConnection(*a, jig_id=self._jig[0], **kw)
        self._jig[1].append(c)
        return c


class _HTTPSHandler(urllib.request.HTTPSHandler):
    def __init__(self, id: str, made: list, context=None):
        super().__init__(context=context)
        self._jig = (id, made)

    def https_open(self, req):
        return self.do_open(self._conn, req, context=self._context)

    def _conn(self, *a, **kw):
        c = _HTTPSConnection(*a, jig_id=self._jig[0], **kw)
        self._jig[1].append(c)
        return c


def open_url(req, timeout: float, context=None):
    """urllib.request.urlopen ngắt được theo tác vụ (AC-475). Ngoài tác vụ: y như urlopen. Trong tác vụ: Cancel shutdown socket; huỷ trước thì không nối;
    mọi lỗi khi tác vụ đã huỷ (URLError, RemoteDisconnected, IncompleteRead, SSL, thân cụt) thành Cancelled (gốc ở __cause__). Cancelled không phải OSError."""
    id = _task.get()
    if not id:
        return urllib.request.urlopen(req, timeout=timeout, context=context)
    if cancelled(id):
        raise Cancelled()
    made: list = []
    opener = urllib.request.build_opener(_HTTPHandler(id, made), _HTTPSHandler(id, made, context))
    try:
        return opener.open(req, timeout=timeout)
    except Cancelled:
        for c in made:
            c.close()
        _drop(id, *[s for c in made for s in c._jig_socks])
        raise
    except (OSError, http.client.HTTPException) as e:
        if isinstance(e, urllib.error.HTTPError) and not cancelled(id):
            raise  # thân lỗi còn đọc được qua e.read(): gỡ khỏi sổ khi đóng
        _drop(id, *[s for c in made for s in c._jig_socks])
        if cancelled(id):
            raise Cancelled() from e
        raise

JIG_ERROR = re.compile(r"^JIG_LOI (\w+) (\d+)\s*$", re.M)  # jenkins_cfm.py in dòng này khi lệnh đọc lỗi
HTTP_NUM = re.compile(r"(?:HTTP|GitLab) (\d{3}|-|0)(?=[\s:]|$)")
NETWORK_DOWN = re.compile(r"URLError|Connection refused|nodename nor servname|Name or service not known|Network is unreachable|No route to host")
BRIDGE_ERROR = {
    "thieu": config.MISSING_SKILL.strip(),
    "het_han": "The {n} token is missing, expired or rejected. Open Setup.",
    "quyen": "{n} refused: your account does not have permission for this. {ai}",  # FR-110: nêu hệ thống từ chối và ai cấp quyền
    "khong_toi": "Cannot reach {n}. Check your VPN or network.",
    "qua_gio": "{n} did not answer in time.",
    "khong_ro": "No answer from {n}, so the result is unknown: it may have gone through. Check it in {n} before trying again.",
    "tu_choi": "{n} refused the request (HTTP {ma}).",
    "loi": "{n} returned an unexpected error.",
    "khong_du_an": du_an.GONE,  # tiến trình con không thấy Project trong JIG_DU_AN: thoát, không chạy ở Project khác
    "sai_cum": "Jig stopped before sending a {n} token to the other cluster's address. Nothing was sent. Check Jenkins URL and Jenkins PROD URL in Setup.",  # FR-122
    "chua_dat": "{n} PROD: Not set. Add its address in Setup › General. Nothing was sent.",  # FR-172: env của cụm prod, ô PROD trống
}
# FR-110: ai cấp được quyền, theo hệ thống từ chối
GRANT = {"Jenkins": "Ask your DevOps to add you as an approver or give your account access to this job.",
         "GitLab": "Ask a Maintainer of the project to give you the right role."}


def classify(rc: int, out: str, source: str = "Jenkins", write: bool = False) -> dict:
    """Lỗi của công cụ thành một kiểu và một câu. Chuỗi thô không lên giao diện (FR-36).
    Lệnh ghi quá giờ là Không rõ kết quả: lệnh có thể đã tới nơi, nên không được báo như chưa làm.
    rc 130/131 (Cancel, AC-474) là kiểu huy trước mọi luật khác: 130 chưa gửi gì; 131 của lệnh ghi là Không rõ kết quả."""
    if rc == HUY_TRUOC:
        return dict(NOT_SENT)
    if rc == HUY_DO:
        if write:
            return {"huy": True, "kieu": "huy", "khong_ro": True, "loi": f"Cancelled. Jig stopped waiting, but {source} may already have done it. Check {source} before trying again."}
        return dict(STOPPED_READ)
    m = JIG_ERROR.search(out)
    kind, code = (m.group(1), int(m.group(2))) if m and m.group(1) in BRIDGE_ERROR else ("", 0)
    if not kind:
        h = HTTP_NUM.search(out)
        number = h.group(1) if h else ""
        if rc == 127 and out == config.MISSING_SKILL:
            kind = "thieu"
        elif rc == 124:
            kind = "qua_gio"
        elif "token is missing or rejected" in out or number == "401":
            kind, code = "het_han", 401
        elif number == "403":
            kind, code = "quyen", 403
        elif number in ("-", "0") or NETWORK_DOWN.search(out):
            kind = "qua_gio" if re.search(r"timed out|TimeoutError", out) else "khong_toi"
        elif number.isdigit():
            kind, code = "tu_choi", int(number)
        else:
            kind = "loi"
    if write and kind == "qua_gio":
        kind = "khong_ro"
    return {"kieu": kind, "loi": BRIDGE_ERROR[kind].format(n=source, ma=code, ai=GRANT.get(source, "Ask your DevOps to grant access."))}


def counter_lock(lock: str) -> str:
    return f"{du_an.code()}|{lock}"


class _Flight:
    """Một lượt đọc đang chạy của một khoá: request đến sau chờ `done` rồi lấy `value` (hay `error`) thô của lượt đó."""

    __slots__ = ("done", "value", "error")

    def __init__(self):
        self.done, self.value, self.error = threading.Event(), None, None


_flights: dict[tuple, _Flight] = {}  # (khoá, phiên bản Project, thế hệ) -> lượt đọc đang chạy (FR-226, AC-712); khoá đệm ở vị trí 0
_flights_lock = threading.Lock()


def _waiter_error(e: BaseException) -> BaseException:
    """AC-745 (R-3): mỗi người chờ ném bản chép riêng của lỗi lượt dẫn: cùng kiểu, cùng `args`, traceback riêng,
    không nối khung của luồng mình vào `__traceback__` của lỗi gốc. Chép không được (kiểu có `__init__` lạ) thì trả bản gốc."""
    try:
        c = copy.copy(e)
        if type(c) is not type(e) or c is e or c.args != e.args:
            return e
    except Exception:
        return e
    c.__traceback__ = None
    return c


def single_flight(k: str, version: int, func):
    """Gộp lượt đọc trùng khoá (FR-226, AC-348): khoá đang có lượt đọc thì chờ lượt đó, không mở tiến trình con thứ hai.
    Trả giá trị thô của func, chưa qua kiểm Project hay ghi đệm: mỗi request tự kiểm theo phạm vi của nó.
    Phiên bản Project nằm trong khoá: lượt đọc bắt đầu trước khi Project đổi repo không được gộp với request sau đó.
    AC-349 (làm mới nền) gọi hàm này từ luồng nền để lượt nền và lượt người dùng cũng gộp với nhau.
    AC-474: lượt dẫn bị Cancel (kết quả `huy`) thì người chờ chưa bị huỷ tự đọc lại; người chờ bị huỷ thì thôi chờ, nhận `huy`.
    AC-712: thế hệ của khoá cũng nằm trong khoá lượt: request đến sau khi bỏ đệm không gộp vào lượt bắt đầu trước đó."""
    return _single_flight(k, version, _gen(k), func)[0]


def _single_flight(k: str, version: int, g: int, func):
    """Như single_flight, với thế hệ `g` chụp sẵn (memo, _refresh). Trả (giá trị, thế hệ của lượt đã cho giá trị) để _settle so."""
    while True:
        fk = (k, version, g)
        with _flights_lock:
            f = _flights.get(fk)
            lead = f is None
            if lead:
                f = _flights[fk] = _Flight()
        if lead:
            break
        if not task_id():
            f.done.wait()
        else:
            while not f.done.wait(0.1):
                if cancelled():
                    return dict(STOPPED_READ), g
        if isinstance(f.error, Cancelled) or isinstance(f.value, dict) and f.value.get("huy"):
            if cancelled():
                return dict(STOPPED_READ), g
            g = _gen(k)  # E-L3: đọc lại ở thế hệ hiện tại
            continue  # Cancel của người khác: mình chưa huỷ, đọc lại
        if f.error is not None:
            err = _waiter_error(f.error)
            if err is f.error:
                raise err
            raise err from f.error
        return f.value, g
    try:
        f.value = func()
    except BaseException as e:
        f.error = e
        raise
    finally:
        with _flights_lock:
            _flights.pop(fk, None)
        f.done.set()
    return f.value, g


def memo(lock: str, seconds: int, func, new: bool = False, cu_toi_da: int = 0):
    """Đệm ngắn theo Project: tải lại trang không phải gọi Jenkins/AWS mỗi lần (FR-34). Lỗi không đệm, để lần mở sau đọc lại ngay.
    Request trùng khoá đến lúc đang đọc thì chờ lượt đó (FR-226); `new` (Refresh) bỏ qua đệm nhưng vẫn gộp với lượt đang chạy.
    `cu_toi_da` (AC-349, khoá tự khai): đệm hết hạn chưa quá chừng ấy giây thì trả ngay bản cũ kèm `doc_luc`, `cu` và làm mới ở nền.
    Khoá không khai giữ hành vi cũ. Đọc xong mà Project đã bị xoá hay đổi repo thì bỏ kết quả. Yêu cầu không nêu Project thì Project đang dùng đổi giữa chừng cũng bỏ."""
    k, at = counter_lock(lock), du_an.state()
    g0 = _gen(k)  # AC-712: thế hệ chụp cùng lúc với phạm vi, trước khi đọc đệm
    hit = memory.get(k)
    if not new and hit:
        now = time.time()
        if hit[0] > now:
            return hit[1]
        if cu_toi_da and hit[0] + cu_toi_da > now and isinstance(hit[1], dict):
            _refresh(k, seconds, func, g0)
            return {**hit[1], "doc_luc": read_ok.get(k, ""), "cu": True}
    value, g = _single_flight(k, at.version, g0, func)
    return _settle(k, at, seconds, value, g)


_refreshing: set = set()  # khoá đang làm mới nền: không mở luồng thứ hai (AC-349)


def _refresh(k: str, seconds: int, func, g0: int) -> None:
    """Làm mới nền một khoá (AC-349): gộp với lượt người dùng qua single_flight, giữ Project của request (owner.spawn).
    Lỗi hay ngoại lệ thì bỏ bản cũ khỏi đệm: lần đọc sau đọc đồng bộ và báo lỗi như cũ, không che lỗi (FR-34, FR-135).
    `g0`: thế hệ lúc memo quyết định làm mới (AC-712); đã bỏ đệm từ đó thì lượt này không ghi, không pop."""
    with _flights_lock:
        if k in _refreshing:
            return
        _refreshing.add(k)

    def go():
        with task(""):  # AC-474: lượt làm mới dùng chung, Cancel của request mở nó không giết
            try:
                at = du_an.state()
                try:
                    value, g = _single_flight(k, at.version, g0, func)
                except Exception:
                    with du_an.guard:
                        if _gen(k) == g0:  # E-L2: không pop mục của thế hệ mới; dict.pop vì thế hệ vẫn khớp, khỏi tăng
                            dict.pop(memory, k, None)
                    return
                _settle(k, at, seconds, value, g)
            finally:
                with _flights_lock:
                    _refreshing.discard(k)
    try:
        owner.spawn(go)
    except BaseException:
        with _flights_lock:
            _refreshing.discard(k)
        raise


def _settle(k: str, at, seconds: int, value, g0: int):
    """Kiểm Project của request rồi ghi đệm (hay bỏ đệm khi lỗi). Mỗi request gộp tự gọi với phạm vi của nó.
    AC-712: thế hệ của khoá đã đổi kể từ `g0` (lượt bắt đầu) thì không ghi, không pop; vẫn trả kết quả cho request."""
    with du_an.guard:  # xoá đệm của Project (after_project_switch) không chen vào giữa lúc kiểm và lúc ghi
        if at.outdated() or at.moved():
            return {"loi": "The project changed while Jig was reading. Refresh to see the current project.", "doi_du_an": True}
        if isinstance(value, dict) and value.get("huy"):  # AC-474: Cancel không phải lỗi của nguồn, bản đệm còn đúng
            return dict(value)
        cu = _gen(k) != g0  # E-L5: so và ghi trong cùng khối guard; pop hay clear tự lấy guard nên không chen giữa
        if isinstance(value, dict) and value.get("loi"):
            if not cu:  # E-L2
                dict.pop(memory, k, None)  # Refresh vừa lỗi: bản cũ còn hạn không được trả lại như đang đúng ở lượt đọc sau (FR-34, FR-135)
            return {**value, "doc_luc": read_ok.get(k, "")}
        if cu:
            return value
        memory[k] = (time.time() + seconds, value)
        read_ok[k] = time.strftime("%H:%M:%S")
    return value


@owner.on_change
def drop_memory(code: str) -> None:
    """Tăng thế hệ cho mẫu «mã|»: mọi khoá của Project, cả khoá lạnh đang có lượt đọc hay vừa rời _flights (AC-712, E-L4, AC-730)."""
    with du_an.guard:
        _bump_mau("s", code + "|")
        for k in [k for k in list(memory) if k.startswith(code + "|")]:
            dict.pop(memory, k, None)  # thế hệ đã đổi theo mẫu, khỏi ghi _the_he từng khoá (R-2)
        for k in [k for k in list(read_ok) if k.startswith(code + "|")]:
            read_ok.pop(k, None)


def delete_buffer(lock: str, every: bool = False, starts: bool = False) -> None:
    """`every`: việc của cả Mac (đăng nhập Argo) bỏ đệm đó ở mọi Project. `starts`: bỏ mọi khoá bắt đầu bằng `lock` (AC-712).
    Khoá thường tăng thế hệ của chính nó, cả khi vắng (E-L1). starts/every tăng thế hệ của mẫu (AC-730): mọi khoá khớp, cả khoá
    chỉ có lượt đọc đang chạy (E-L4) hay lượt đã xong func mà chưa _settle, đều thấy thế hệ đổi. Không cần _flights_lock."""
    if not every and not starts:
        memory.pop(counter_lock(lock), None)  # _Memory.pop tự lấy guard và tăng thế hệ
        return
    kieu, mau = ("es" if starts else "e", lock) if every else ("s", counter_lock(lock))
    with du_an.guard:
        _bump_mau(kieu, mau)
        for k in [k for k in list(memory) if _khop(kieu, mau, k)]:
            dict.pop(memory, k, None)  # thế hệ đã đổi theo mẫu, khỏi ghi _the_he từng khoá (R-2)


def after_project_switch(code: str = "") -> None:
    """Project `code` (mặc định: của phạm vi) vừa đổi repo, bị xoá hay vừa tạo lại: kế hoạch, bộ đệm, bảng quét, profile đã chứng minh của nó không còn đúng.
    Của Project khác không bị đụng (FR-133). Chuyển sang Project khác thì không xoá gì. Lệnh đọc đang chạy của nó không ghi đệm nữa (touch)."""
    code = code or du_an.code()
    with du_an.guard:
        du_an.touch(code)
        owner.forget(code)
