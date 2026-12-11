#!/usr/bin/env python3
"""tac_vu.py — D-102, D-104, AC-474: sổ tác vụ theo X-Jig-Task ở cau/runner.py; POST /tac-vu/huy giết cả nhóm tiến trình con, trả {huy: true}.

    python3 tests/tac_vu.py

Mỗi check là một falsifier của AC-474: điều được kiểm sai thì AC sai. Thư viện chuẩn; tiến trình con là sh, sleep, python thật.
Cầu chạy trong tiến trình test (cau.main.ThreadingHTTPServer, cổng trống). Không gọi mạng: HOME, DEVOPS_TOOL_HOME trỏ vào thư mục tạm.
"""
import atexit
import io
import json
import os
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-tv-"))
atexit.register(shutil.rmtree, T, True)
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_KHOA_APP_TEP=str(T / "cfg/app.khoa"), CAU_VAI_MAC_DINH="ops")
os.environ.pop("JIG_DU_AN", None)
with socket.socket() as sk:
    sk.bind(("127.0.0.1", 0))
    PORT = sk.getsockname()[1]
os.environ["CAU_PORT"] = str(PORT)  # trước khi nạp cau.server: HOST_WAIT tính lúc nạp
(T / "goc").mkdir()
(T / "cfg").mkdir()
(T / "goc/.skills/jenkins/scripts").mkdir(parents=True)
(T / "goc/.skills/jenkins/scripts/jenkins.py").write_text("")
GHI = T / "da-ghi"  # jenkins_cfm.py giả: lệnh nào chạy thì ghi tên lệnh vào đây
(T / "jk.py").write_text(f"import sys\nopen({str(GHI)!r}, 'a').write(sys.argv[1] + '\\n')\nprint('ok')\n")
os.environ["CAU_JENKINS_PY"] = str(T / "jk.py")
RP = lambda ma, *ten: {t: {"nhom": "nhom-" + ma, "jenkins": f"{ma}/{{env}}/{t}", "gitlab": f"g/{ma}/{t}"} for t in ten}
PAY = {"ma": "pay", "ten": "Pay", "sm_tag": "tag-pay", "envs": ["SIT", "UAT"], "gitlab_nhom": "g/pay", "repos": RP("pay", "svc")}
(T / "goc/du-an.json").write_text(json.dumps({"dang": "pay", "ds": [PAY], "ghi_de": {}}), encoding="utf-8")

import du_an  # noqa: E402
from cau import main, owner, routes, runner, server  # noqa: E402

sai = 0
SH2 = ["sh", "-c", "sleep 60 & sleep 60 & wait"]


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:600] if not ok else ""), flush=True)
    sai += not ok


def tid(ten: str) -> str:
    return f"{ten}-{uuid.uuid4().hex[:10]}"


def nhom(pgid: int) -> list:
    """Tiến trình còn sống (không tính zombie) trong nhóm pgid. Dùng ps để chạy cả trên Mac."""
    r = subprocess.run(["ps", "-axo", "pid=,pgid=,stat="], capture_output=True, text=True)
    return [int(a) for a, b, c in (x.split()[:3] for x in r.stdout.splitlines() if len(x.split()) >= 3) if int(b) == pgid and not c.startswith("Z")]


def popen_cua(id: str, n: int = 1, cho: float = 3.0) -> list:
    """Popen đang đăng ký cho tác vụ id (chờ tới khi đủ n)."""
    het = time.time() + cho
    while time.time() < het:
        with runner._tasks_lock:
            ds = list(runner._live.get(id, ()))
        if len(ds) >= n:
            return ds
        time.sleep(0.02)
    return ds


def nen(id: str, fn, *a, **kw) -> dict:
    """Chạy fn trong tác vụ id ở một luồng (như một request); trả hộp kết quả {kq, luc, t}."""
    hop = {}

    def go():
        t0 = time.time()
        with du_an.scope("pay"), runner.task(id):
            hop["kq"] = fn(*a, **kw)
        hop["luc"] = time.time() - t0
    hop["t"] = threading.Thread(target=go, daemon=True)
    hop["t"].start()
    return hop


# ── cầu thật trong tiến trình test
class H(server.Handler):
    def log_message(self, *a):
        pass


goi_gia = []
routes.ROUTES[("POST", "/thu/ghi")] = lambda h, d: (goi_gia.append(1), h._json({"ok": True}))[1]
routes.ROUTES[("GET", "/thu/tac-vu")] = lambda h, q: h._json({"tid": runner.task_id()})
routes.ROUTES[("GET", "/thu/cham")] = lambda h, q: (time.sleep(0.4), h._json({"x": "y" * 200000}))[1]
srv = main.ThreadingHTTPServer(("127.0.0.1", PORT), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{PORT}"


def http(path: str, body=None, origin=True, them=()) -> tuple[int, dict, float]:
    r = urllib.request.Request(BASE + path, data=None if body is None else json.dumps(body).encode(), method="GET" if body is None else "POST")
    if body is not None:
        r.add_header("Content-Type", "application/json")
        if origin:
            r.add_header("Origin", BASE)
    for k, v in them:
        r.add_header(k, v)
    t0 = time.time()
    try:
        with urllib.request.urlopen(r, timeout=20) as f:
            return f.status, json.loads(f.read()), time.time() - t0
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}"), time.time() - t0


# ── 1, 2. sh -c 'sleep 60 & sleep 60 & wait' trong tác vụ, huỷ sau 0,3 s
A = tid("git")
hop = nen(A, runner.child_run, SH2, 30)
p = popen_cua(A)
time.sleep(0.3)
pg = p[0].pid if p else -1
runner.cancel(A)
hop["t"].join(2)
time.sleep(max(0.0, 2 - hop.get("luc", 2)))
check("AC-474", "huỷ sau 0,3 s: sau 2 s nhóm tiến trình (sh và hai sleep) không còn ai sống", bool(p) and not nhom(pg), nhom(pg))
rc, out, err = hop.get("kq", (None, "", ""))
check("AC-474", "lời gọi child_run trả trong 2 s, rc 131", "luc" in hop and hop["luc"] < 2 and rc == 131, [hop.get("luc"), rc])
c = runner.classify(rc, "JIG_LOI het_han 401\n" + out, "Jenkins")
check("AC-474", "classify rc 131 (đọc) ra kieu huy, huy true, «Cancelled.», kể cả khi đầu ra có JIG_LOI", c == {"huy": True, "kieu": "huy", "loi": "Cancelled."}, c)
c = runner.classify(131, "HTTP 504 timed out", "GitLab", write=True)
check("AC-474", "classify rc 131 của lệnh ghi có khong_ro và nêu nguồn", c.get("kieu") == "huy" and c.get("khong_ro") is True and "GitLab may already have done it" in c.get("loi", ""), c)
c = runner.classify(130, "", "Jenkins", write=True)
check("AC-474", "classify rc 130 ra kieu huy, chua_gui, «Nothing was sent.»", c.get("kieu") == "huy" and c.get("chua_gui") is True and c.get("loi") == "Cancelled. Nothing was sent." and "khong_ro" not in c, c)
check("AC-474", "classify của rc khác không đổi (124 ghi vẫn khong_ro, 1 vẫn loi)", runner.classify(124, "", write=True)["kieu"] == "khong_ro" and runner.classify(1, "x")["kieu"] == "loi")
check("AC-474", "xong thì sổ không còn Popen của tác vụ", A not in runner._live, list(runner._live))

# ── 3. POST /tac-vu/huy khi tác vụ có 5 tiến trình
B = tid("jenkins")
hops = [nen(B, runner.child_run, ["sleep", "60"], 30) for _ in range(5)]
ps5 = popen_cua(B, 5)
code, kq, luc = http("/tac-vu/huy", {"id": B})
check("AC-474", "POST /tac-vu/huy: 200, {huy: true, id, dung: 5}, không có khoá loi", code == 200 and kq == {"huy": True, "id": B, "dung": 5}, [code, kq])
check("AC-474", "POST /tac-vu/huy trả trong 200 ms khi tác vụ có 5 tiến trình", luc < 0.2, luc)
for h in hops:
    h["t"].join(3)
check("AC-474", "5 lời gọi đều trả rc 131", [h.get("kq", (0,))[0] for h in hops] == [131] * 5, [h.get("kq", (0,))[0] for h in hops])
check("AC-474", "Activity ghi một dòng TAC-VU huy dung=5", "TAC-VU huy dung=5" in (T / "nk.log").read_text(), (T / "nk.log").read_text()[-300:])

# ── 4. huỷ trước: runner.run không mở con; request mang id đã huỷ không tới route
C = tid("cho")
runner.cancel(C)
with du_an.scope("pay"), runner.task(C):
    r = runner.run("trigger")
check("AC-474", "huỷ trước rồi runner.run('trigger') cùng id: rc 130, script ghi không chạy", r[0] == 130 and not GHI.exists(), [r, GHI.exists()])
with du_an.scope("pay"):
    r = runner.run("trigger")
check("AC-474", "ngoài tác vụ runner.run vẫn chạy như cũ (rc 0, đầu ra của con)", r[0] == 0 and r[1].strip() == "ok" and GHI.read_text() == "trigger\n", r)
code, kq, _ = http("/thu/ghi", {"x": 1}, them=(("X-Jig-Project", "pay"), (runner.TASK_HEADER, C)))
check("AC-474", "POST mang X-Jig-Task đã huỷ: route không chạy, thân {huy, kieu huy, chua_gui}", not goi_gia and code == 200 and kq.get("huy") is True and kq.get("chua_gui") is True and kq.get("kieu") == "huy", [goi_gia, code, kq])
code, kq, _ = http("/thu/ghi", {"x": 1}, them=(("X-Jig-Project", "pay"), (runner.TASK_HEADER, tid("cho"))))
check("AC-474", "POST mang id chưa huỷ: route chạy như thường", goi_gia == [1] and kq == {"ok": True}, [goi_gia, kq])
code, kq, _ = http("/thu/tac-vu", them=((runner.TASK_HEADER, A),))
check("AC-474", "GET mang id đã huỷ cũng không tới route", kq.get("chua_gui") is True and "tid" not in kq, kq)

# ── 5. hai tác vụ song song, huỷ một
D, E = tid("argo"), tid("argo")
hd, he = nen(D, runner.child_run, ["sleep", "60"], 30), nen(E, runner.child_run, ["sleep", "60"], 30)
pd, pe = popen_cua(D), popen_cua(E)
runner.cancel(D)
hd["t"].join(2)
time.sleep(0.3)
check("AC-474", "huỷ tác vụ D: tiến trình của tác vụ E vẫn sống", bool(pe) and pe[0].returncode is None and bool(nhom(pe[0].pid)), [hd.get("kq"), pe and pe[0].returncode])
check("AC-474", "tác vụ D trả 131", hd.get("kq", (0,))[0] == 131, hd.get("kq"))
runner.cancel(E)
he["t"].join(3)

# ── 6. single_flight: lượt dẫn bị huỷ, người chờ của tác vụ khác đọc lại; đệm không bị xoá
DOC = [sys.executable, "-c", "import time; time.sleep(1.2); print('doc')"]


def doc():
    rc, out, _ = runner.child_run(DOC, 20)
    return {"mr": out.strip()} if rc == 0 else runner.classify(rc, out, "GitLab")


K = runner.counter_lock("tv-khoa")
runner.memory[K] = (time.time() + 600, {"mr": "cu"})
F, Gt, Hh = tid("git"), tid("git"), tid("git")
hf = nen(F, runner.memo, "tv-khoa", 60, doc, True)
popen_cua(F)
hg = nen(Gt, runner.memo, "tv-khoa", 60, doc, True)
hh = nen(Hh, runner.memo, "tv-khoa", 60, doc, True)
time.sleep(0.3)
runner.cancel(F)
runner.cancel(Hh)
hf["t"].join(2)
hh["t"].join(2)
check("AC-474", "lượt dẫn bị huỷ: nhận kieu huy", hf.get("kq", {}).get("kieu") == "huy", hf.get("kq"))
check("AC-474", "sau huỷ, runner.memory còn khoá đó (bản đệm không bị xoá)", runner.memory.get(K, (0, {}))[1] == {"mr": "cu"}, runner.memory.get(K))
check("AC-474", "người chờ bị huỷ thôi chờ ngay, nhận huy", hh.get("kq", {}).get("huy") is True and hh.get("luc", 9) < 1, [hh.get("kq"), hh.get("luc")])
hg["t"].join(5)
check("AC-474", "người chờ của tác vụ khác (không huỷ) không nhận huy mà tự đọc lại", hg.get("kq") == {"mr": "doc"}, hg.get("kq"))

# ── 7. _refresh mở từ request có tác vụ: huỷ tác vụ không giết lượt làm mới
K2 = runner.counter_lock("tv-nen")
runner.memory[K2] = (time.time() - 5, {"mr": "cu"})
I = tid("git")
with du_an.scope("pay"), runner.task(I):
    kq = runner.memo("tv-nen", 60, doc, cu_toi_da=300)
time.sleep(0.3)
runner.cancel(I)
het = time.time() + 5
while K2 in runner._refreshing and time.time() < het:
    time.sleep(0.05)
check("AC-474", "trả bản cũ ngay, làm mới nền chạy trong task(''): Cancel không giết, đệm có bản mới", kq.get("cu") is True and runner.memory.get(K2, (0, {}))[1] == {"mr": "doc"}, [kq, runner.memory.get(K2)])

# ── 8. POST /tac-vu/huy cần Origin; khuôn id
code, kq, _ = http("/tac-vu/huy", {"id": tid("git")}, origin=False)
check("AC-474", "POST /tac-vu/huy không Origin: 403", code == 403, [code, kq])
xau = ["../x", "ABCDEFGH", "a" * 65, "abc", "-abcdefgh", "abc def gh"]
ra = [http("/thu/tac-vu", them=((runner.TASK_HEADER, x),))[:2] for x in xau]
check("AC-474", "X-Jig-Task sai khuôn (../x, chữ hoa, 65 ký tự, ngắn, gạch đầu): 400 {loi: Bad request: task id}", all(c == 400 and k == {"loi": "Bad request: task id"} for c, k in ra), ra)
ra = [http("/tac-vu/huy", {"id": x})[:2] for x in ("../x", "ABCDEFGH", 5, None)]
check("AC-474", "POST /tac-vu/huy id sai khuôn hay thiếu: 400 {loi: Bad request: task id}", all(c == 400 and k == {"loi": "Bad request: task id"} for c, k in ra), ra)
tot = ["git-m3k9x2a1", str(uuid.uuid4()), "a" * 64]
ra = [http("/thu/tac-vu", them=((runner.TASK_HEADER, x),))[:2] for x in tot]
check("AC-474", "git-m3k9x2a1, crypto.randomUUID(), 64 ký tự: không 400, route thấy đúng id", [k.get("tid") for c, k in ra] == tot and all(c == 200 for c, k in ra), ra)
from http.client import HTTPConnection  # noqa: E402  urllib gộp header trùng tên, http.client gửi đủ hai dòng

hc = HTTPConnection("127.0.0.1", PORT, timeout=10)
hc.putrequest("GET", "/thu/tac-vu")
hc.putheader(runner.TASK_HEADER, "git-m3k9x2a1")
hc.putheader(runner.TASK_HEADER, "git-m3k9x2a2")
hc.endheaders()
c1 = hc.getresponse().status
hc.close()
check("AC-474", "hai X-Jig-Task khác nhau: 400", c1 == 400, c1)

# ── 9. luồng mở từ tác vụ bằng owner.spawn, rời tác vụ bằng task("")
J = tid("setup")
hop9 = {}


def nen_roi():
    with runner.task(""):
        hop9["tid"] = runner.task_id()
        hop9["kq"] = runner.child_run([sys.executable, "-c", "import time; time.sleep(3.5)"], 20)


with du_an.scope("pay"), runner.task(J):
    t9 = owner.spawn(nen_roi)
time.sleep(0.3)
runner.cancel(J)
time.sleep(2)
check("AC-474", "luồng owner.spawn trong task(''): task_id rỗng, con chưa bị giết sau 2 s", hop9.get("tid") == "" and "kq" not in hop9 and t9.is_alive(), hop9)
t9.join(5)
check("AC-474", "con trong task('') chạy xong rc 0", hop9.get("kq", (None,))[0] == 0, hop9.get("kq"))

# ── 10. kill_group trên Popen không có nhóm riêng; watch
p10 = subprocess.Popen(["sleep", "60"])
runner.kill_group(p10)
time.sleep(1)
check("AC-474", "kill_group trên Popen không start_new_session: con chết, tiến trình test còn sống", p10.poll() is not None)
p10b = subprocess.Popen(["sleep", "60"])
try:
    runner.watch(p10b)
    loi10 = ""
except ValueError as e:
    loi10 = str(e)
p10b.kill()
p10b.wait()
check("AC-474", "watch trên Popen không nhóm riêng ném ValueError", "start_new_session" in loi10, loi10)
W = tid("secret")
p10c = subprocess.Popen(["sh", "-c", "sleep 60 & wait"], start_new_session=True)
with runner.task(W):
    runner.watch(p10c)
runner.cancel(W)
time.sleep(0.5)
check("AC-474", "watch trên Popen có nhóm riêng: Cancel giết cả nhóm", p10c.poll() is not None and not nhom(p10c.pid), [p10c.poll(), nhom(p10c.pid)])

# ── 11. pmap, submit mang tác vụ vào pool
L = tid("setup")
with ThreadPoolExecutor(4) as ex, runner.task(L):
    ra = runner.pmap(ex, lambda _: (time.sleep(0.05), runner.task_id())[1], range(8))
    r1 = runner.submit(ex, runner.task_id).result()
    tron = list(ex.map(lambda _: runner.task_id(), range(4)))
check("AC-474", "pmap và submit qua ThreadPoolExecutor: luồng con đọc đúng id của nơi gọi, giữ thứ tự", ra == [L] * 8 and r1 == L, [ra, r1])
check("AC-474", "(đối chứng) ex.map trần không mang id", tron == [""] * 4, tron)

# ── 13. child_run env mặc định, đầu ra đã đọc khi bị huỷ
rc, out, _ = runner.child_run([sys.executable, "-c", "import os; print(os.environ.get('JIG_DU_AN', '-'))"], 20)
check("AC-474", "child_run(env=None): con thấy JIG_DU_AN của Project", rc == 0 and out.strip() == "pay", [rc, out])
rc, out, _ = runner.child_run([sys.executable, "-c", "import sys; print(sys.stdin.read() == '')"], 20)
check("AC-474", "child_run không input: stdin là /dev/null (đọc ra rỗng, không treo)", rc == 0 and out.strip() == "True", [rc, out])
rc, out, _ = runner.child_run([sys.executable, "-c", "import sys; print(sys.stdin.read().upper())"], 20, input="abc")
check("AC-474", "child_run input='abc' tới stdin của con", rc == 0 and out.strip() == "ABC", [rc, out])
M = tid("git")
hop13 = nen(M, runner.child_run, [sys.executable, "-c", "import time\nfor i in range(3): print('[OK]', i)\ntime.sleep(60)"], 30, env=owner.child_env(PYTHONUNBUFFERED="1"))
popen_cua(M)
time.sleep(0.6)
runner.cancel(M)
hop13["t"].join(3)
rc, out, _ = hop13.get("kq", (None, "", ""))
check("AC-474", "con PYTHONUNBUFFERED in 3 dòng rồi treo, huỷ: rc 131, out đủ 3 dòng", rc == 131 and out.splitlines() == ["[OK] 0", "[OK] 1", "[OK] 2"], [rc, out])
rc, out, _ = runner.child_run(["sh", "-c", "echo mot; sleep 60"], 1)
check("AC-474", "hết giờ: rc 124 kèm phần đã đọc", rc == 124 and out.strip() == "mot", [rc, out])


# ── 14. trang đóng socket trước khi cầu ghi: không traceback
def dong_som(port: int) -> str:
    """Gửi GET /thu/cham rồi đóng bằng RST ngay; trả stderr của cầu trong lúc đó."""
    cu, sys.stderr = sys.stderr, io.StringIO()
    try:
        s = socket.create_connection(("127.0.0.1", port))
        s.sendall(f"GET /thu/cham HTTP/1.1\r\nHost: 127.0.0.1:{PORT}\r\n\r\n".encode())
        time.sleep(0.1)
        s.setsockopt(socket.SOL_SOCKET, socket.SO_LINGER, struct.pack("ii", 1, 0))
        s.close()
        time.sleep(1.2)
        return sys.stderr.getvalue()
    finally:
        sys.stderr = cu


from http.server import ThreadingHTTPServer  # noqa: E402

tran = ThreadingHTTPServer(("127.0.0.1", 0), H)  # đối chứng: server trần in traceback, phép đo bắt được
threading.Thread(target=tran.serve_forever, daemon=True).start()
e_tran = dong_som(tran.server_address[1])
tran.shutdown()
e_cau = dong_som(PORT)
check("AC-474", "(đối chứng) ThreadingHTTPServer trần in Traceback khi trang đóng sớm", "Traceback" in e_tran, e_tran[-300:])
check("AC-474", "trang đóng socket trước khi cầu ghi: stderr của cầu không có Traceback", "Traceback" not in e_cau, e_cau[-600:])
check("AC-474", "cầu vẫn phục vụ sau đó", http("/thu/tac-vu")[1] == {"tid": ""})

# ── 15. request không header: như cũ
code, kq, _ = http("/thu/tac-vu")
check("AC-474", "GET không X-Jig-Task: task_id() rỗng", code == 200 and kq == {"tid": ""}, [code, kq])
hop15 = {}
t15 = threading.Thread(target=lambda: hop15.update(kq=runner.child_run([sys.executable, "-c", "import time; time.sleep(0.8); print('xong')"], 20)), daemon=True)
t15.start()
time.sleep(0.2)
runner.cancel(tid("git"))
t15.join(3)
check("AC-474", "ngoài tác vụ: không vào sổ, Cancel của id khác không đụng (rc 0)", hop15.get("kq", (None,))[0] == 0 and "" not in runner._live, [hop15, list(runner._live)])
check("AC-474", "cancelled() ngoài tác vụ là False", runner.cancelled() is False)

# ── 12. bia mộ: 30 phút, tối đa 512 (đồng hồ giả; để cuối vì đẩy id cũ ra)
gio = [1000.0]
runner._now = lambda: gio[0]
runner._huy.clear()
N = tid("api")
runner.cancel(N)
gio[0] += 1799
dang = runner.cancelled(N)
gio[0] += 2
check("AC-474", "bia mộ: 29 phút 59 s còn chặn, qua 30 phút thì id không còn bị chặn", dang is True and runner.cancelled(N) is False, [dang, runner.cancelled(N)])
ids = [f"api-{i:08d}" for i in range(513)]
for x in ids:
    runner.cancel(x)
check("AC-474", "mục thứ 513 đẩy mục cũ nhất ra; sổ không quá 512", len(runner._huy) == 512 and not runner.cancelled(ids[0]) and runner.cancelled(ids[1]) and runner.cancelled(ids[-1]), len(runner._huy))
runner._now = time.monotonic

srv.shutdown()
print(f"\n{'XANH' if not sai else f'ĐỎ: {sai} phép hỏng'}")
sys.exit(1 if sai else 0)
