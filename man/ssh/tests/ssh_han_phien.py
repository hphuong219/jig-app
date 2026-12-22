#!/usr/bin/env python3
"""FR-324 phần cầu: AC-765 vì sao Phiên đóng (dong_vi), AC-767 nhật ký gia hạn, mốc het của ảnh trạng thái (AC-764),
AC-768 cầu nhận lại Phiên mà chưa đọc được mốc (dong_ho đẩy nhịp đọc lại, tmux bọc cho show-options hỏng đúng số lần).

tmux thật ở socket riêng, bộ hẹn thật, Phiên mở bằng đúng ssh_open (đường pty); chỉ ssh là giả: đứng chờ một dòng rồi thoát như shell gõ exit.
Hạn Phiên rút còn vài giây (config.SSH_TIMEOUT). Mọi chỗ chờ là chờ điều kiện; «đã qua mốc cũ» lấy theo đồng hồ của chính tmux server.
Nhật ký, ~/.config, socket đều tạm (tests/co_lap.py): không chạm Jig đang chạy. Tầng: check."""
import re
import shlex
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path

G = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(G))
sys.path.append(str(G / "tests"))
import co_lap  # noqa: E402  trước khi nạp cầu
from cau import activity, config  # noqa: E402
from man.ssh.cau import ROUTES, host_tmux, mac_tmux, machines, remote_run, sessions, terminal  # noqa: E402

if not shutil.which("tmux"):
    print("HONG AC-765 AC-767 không có tmux trên máy này")
    sys.exit(1)
TMUX = shutil.which("tmux")
config.TMUX, config.SSH_SOCK = TMUX, "jig-han-thu"
fake = co_lap.TMP / "ssh"
fake.write_text("#!/bin/sh\nfor a; do [ \"$a\" = -O ] && exit 0; done\ncase \"$*\" in *ControlMaster=auto*) read -r x; exit 0;; esac\n"
                f"printf '\\n%s\\n' {shlex.quote(config.SSH_HOOK)}\n")
fake.chmod(0o755)
config.SSH_BIN = str(fake)
config.SSH_MAX = 40
config.SSH_CONTROL_DIR.mkdir(parents=True)
HOSTS = ["nen", *"abcdefghijkm", *(f"q{i}" for i in range(20)), *(f"r{i}" for i in range(12))]
machines.ssh_machine = lambda: [{"ten": h, "dia_chi": "127.0.0.1"} for h in HOSTS]
assert str(activity.LOG_FILE).startswith(str(co_lap.TMP)) and str(config.SSH_CONTROL_DIR).startswith(str(co_lap.TMP)), "chưa cô lập"

hong = 0


def check(ma: str, ten: str, dung: bool, them=None) -> None:
    global hong
    print(("ok   " if dung else "HONG ") + f"{ma} {ten}" + ("" if dung or them is None else f"  ({them})"))
    hong += not dung


def tm(*a) -> subprocess.CompletedProcess:
    return subprocess.run([config.TMUX, "-L", config.SSH_SOCK, *a], capture_output=True, text=True, timeout=10)


def cho(dk, giay=15.0):
    het = time.time() + giay
    while time.time() < het:
        v = dk()
        if v:
            return v
        time.sleep(0.05)
    return dk()


ten = machines.session_name
song = lambda h: tm("has-session", "-t", "=" + ten(h)).returncode == 0
anh = mac_tmux.ssh_view
vi = lambda h: next((d for d in anh().get("dong_vi", []) if d["host"] == h), None)
nhat_ky = lambda: [x.split(" ", 2)[2] for x in activity.LOG_FILE.read_text().splitlines()] if activity.LOG_FILE.exists() else []
gia_han_log = lambda h: [x for x in nhat_ky() if x.startswith(f"SSH-GIA-HAN {h} ")]


class H:
    def _json(self, v, *_):
        self.out = v
        return v


def gia_han(h, gio=None):
    """Đúng đường của trang: POST /ssh/gia-han. Cửa sổ tách gửi không có gio; Extend và Set Session Timeout gửi gio."""
    return ROUTES[("POST", "/ssh/gia-han")](H(), {"host": h, **({} if gio is None else {"gio": gio})})


def mo(h, han=600) -> int:
    """Mở Phiên như người dùng; trả mốc đang hẹn trong tmux (giây epoch)."""
    config.SSH_TIMEOUT = han
    r = sessions.ssh_open(h)
    assert r == {"ok": True}, r
    assert cho(lambda: mac_tmux.session_hook(h)), "bộ hẹn chưa đặt mốc"
    assert h in anh()["phien"]  # cầu đã thấy Phiên
    return mac_tmux.session_hook(h)[0]


def go_exit(h):
    """Người dùng gõ exit ở tab cuối: ssh thoát 0, tmux đóng cửa sổ và Phiên."""
    tm("send-keys", "-t", f"={ten(h)}:", "Enter")
    assert cho(lambda: not song(h)), "Phiên chưa mất"


def qua_moc(moc):
    """Đồng hồ của tmux server đã qua moc 2 giây: lần hẹn đặt trước đó, nếu còn hiệu lực, đã chạy."""
    f = co_lap.TMP / f"qua{time.time_ns()}"
    tm("run-shell", "-b", "-d", str(max(1, int(moc - time.time()) + 2)), f"touch {shlex.quote(str(f))}")
    assert cho(f.exists, 30), "tmux không chạy lệnh hẹn"


def moc_tab(h, moc):
    """Host báo lại tab chạy trong tmux hay shell thường (móc của tmux ghi @jig_host)."""
    pane = tm("list-panes", "-s", "-t", "=" + ten(h), "-F", "#{pane_id}").stdout.strip()
    tm("set", "-p", "-t", pane, "@jig_host", host_tmux.HOST_MARK + moc)
    anh()


def main() -> None:
    mo("nen", 36000)  # giữ server tmux sống suốt tệp

    # ── AC-764: mốc trong ảnh trạng thái ──
    het_a = mo("a", 4)
    p = anh()["phien"]["a"]
    check("AC-764", "ảnh trạng thái có het là đúng mốc tmux sẽ đóng (giây epoch)", p.get("het") == het_a, p)

    # ── AC-765: hết hạn; giu True, False, None ──
    mo("b", 4), mo("c", 4)
    moc_tab("a", "tmux"), moc_tab("b", "shell")
    ds = cho(lambda: all(vi(h) for h in "abc") and {h: vi(h) for h in "abc"}) or {}
    luc = time.time()
    check("AC-765", "tới mốc: Phiên đóng, dong_vi ghi het_han", len(ds) == 3 and all(d["ly"] == "het_han" for d in ds.values()), anh().get("dong_vi"))
    check("AC-765", "giu theo lần thấy cuối: tab trong tmux trên Host → true, shell thường → false, chưa biết → null", [ds.get(h, {}).get("giu", "-") for h in "abc"] == [True, False, None], ds)
    check("AC-765", "luc là mili giây, không sớm hơn mốc", all(isinstance(d.get("luc"), int) and het_a - 1 <= d["luc"] / 1000 <= luc + 1 for d in ds.values()) and bool(ds), [het_a, ds])
    check("AC-765", "nhật ký cầu ghi đóng vì hết hạn", "SSH-TAT a hết hạn" in nhat_ky())
    lan = [vi("a"), vi("a")]
    check("AC-765", "các ảnh sau giữ nguyên lần đóng (cùng luc), trang không vẽ lại", lan[0] is not None and lan[0] == lan[1])
    mo("a", 600)
    check("AC-765", "mở lại Host thì bỏ, Phiên mới có hạn mới", vi("a") is None and mac_tmux.session_hook("a")[0] > time.time() + 500)

    # ── AC-765: thoát shell ──
    mo("d")
    go_exit("d")
    check("AC-765", "gõ exit ở tab cuối → thoat, không phải het_han", (vi("d") or {}).get("ly") == "thoat", vi("d"))
    het = mo("e", 3)
    go_exit("e")
    qua_moc(het)  # không ai hỏi trạng thái cho tới lúc đồng hồ đã qua mốc
    check("AC-765", "exit trước mốc mà cầu chỉ hỏi sau mốc: vẫn là thoat", (vi("e") or {}).get("ly") == "thoat", vi("e"))
    # Phiên trước hết hạn lúc cầu tắt để lại dấu trên đĩa; Phiên sau của cùng Host thoát vì exit
    mo("f", 3)
    sessions.ssh_sessions.pop("f")  # cầu tắt
    assert cho(lambda: not song("f") and not mac_tmux.timer_file("f").exists()), "bộ hẹn chưa chạy xong"
    mo("f")
    go_exit("f")
    check("AC-765", "dấu hết hạn của Phiên trước không tính cho Phiên mới", (vi("f") or {}).get("ly") == "thoat", vi("f"))

    # ── AC-765: người dùng tự tắt thì im ──
    mo("g")
    sessions.ssh_close("g")
    check("AC-765", "Disconnect: không có dong_vi", "g" not in anh()["phien"] and vi("g") is None, vi("g"))
    mo("g")
    goc, giua = remote_run.ssh_remote, []

    def kill_tren_host(host, command, *a, **k):  # lệnh kill trên Host làm ssh của tab thoát, và một nhịp hỏi trạng thái chen vào trước ssh_close
        go_exit(host)
        giua.append(vi(host))
        return b"", ""
    host_logout, host_tmux.host_gitlab_logout = host_tmux.host_gitlab_logout, lambda h: ""
    remote_run.ssh_remote = kill_tren_host
    r = sessions.ssh_end_on_host("g")
    check("AC-765", "End on Host, nhịp hỏi thấy Phiên mất giữa chừng: vẫn không có dong_vi", r.get("ok") and giua == [None] and vi("g") is None, [r, giua, vi("g")])
    mo("h")
    remote_run.ssh_remote = lambda *a, **k: (None, "no route")
    r = sessions.ssh_end_on_host("h")
    remote_run.ssh_remote, host_tmux.host_gitlab_logout = goc, host_logout
    con = "h" in anh()["phien"]
    go_exit("h")
    check("AC-765", "End on Host hỏng: Phiên còn; sau đó shell thoát thì vẫn báo thoat", "loi" in r and con and (vi("h") or {}).get("ly") == "thoat", [r, con, vi("h")])

    # ── AC-767 và nghi vấn gốc: gia hạn dài hơn thì không đóng theo mốc cũ ──
    cu = mo("i", 4)
    truoc = time.time()
    r = gia_han("i", 1)
    moi = anh()["phien"]["i"].get("het", 0)
    dong = gia_han_log("i")
    gio = lambda t: time.strftime("%Y-%m-%dT%H:%M:%S", time.localtime(t))
    check("AC-767", "gia hạn xong: đúng một dòng SSH-GIA-HAN host mốc-cũ mốc-mới", r == {"ok": True} and dong == [f"SSH-GIA-HAN i {gio(cu)} {gio(moi)}"], [r, dong, gio(cu), gio(moi)])
    check("AC-767", "mốc mới trong log, ảnh và tmux là một", moi == mac_tmux.session_hook("i")[0] and abs(moi - truoc - 3600) < 3, [moi, mac_tmux.session_hook("i")])
    qua_moc(cu)
    check("AC-764", "gia hạn dài hơn: qua mốc cũ Phiên vẫn sống, không có dong_vi", song("i") and "i" in anh()["phien"] and vi("i") is None, vi("i"))
    gia_han("i")
    check("AC-767", "Extend của cửa sổ tách (không gửi số giờ) dùng hạn của Phiên, cũng ghi một dòng", len(gia_han_log("i")) == 2 and mac_tmux.session_hook("i")[1] == 3600, gia_han_log("i"))
    gia_han("i", 0.25)
    d = (gia_han_log("i") or ["- - - -"])[-1].split()
    check("AC-767", "rút ngắn (Set Session Timeout nhỏ hơn) cũng ghi, mốc mới sớm hơn mốc cũ", len(gia_han_log("i")) == 3 and d[3] < d[2], d)

    # gia hạn hỏng: không ghi
    mo("j")
    so = len(gia_han_log("j"))
    for sai in (0, 25, "2", True):
        gia_han("j", sai)
    tm("kill-session", "-t", "=" + ten("j"))  # tmux không còn Phiên, cầu chưa biết
    het_j = sessions.ssh_sessions["j"]["het"]
    r = gia_han("j", 2)
    check("AC-767", "tmux không nhận mốc mới: trả lỗi, giữ mốc cũ, không ghi dòng nào", "loi" in r and sessions.ssh_sessions["j"]["het"] == het_j and len(gia_han_log("j")) == so == 0, [r, gia_han_log("j")])
    anh()
    r = gia_han("j", 2)
    check("AC-767", "Phiên đã đóng: trả lỗi, không ghi", "loi" in r and not gia_han_log("j"), r)

    # ── Phiên mở từ bản cũ: bộ hẹn trên đĩa chưa biết ghi dấu ──
    goc_script = mac_tmux.script_timer
    dau = str(config.SSH_CONTROL_DIR / "hethan-")
    mac_tmux.script_timer = lambda h, code: "".join(x + "\n" for x in goc_script(h, code).splitlines() if dau not in x)
    cu = mo("k", 5)
    mo("m", 4)
    mac_tmux.script_timer = goc_script
    for h in "km":
        sessions.ssh_sessions.pop(h)  # Jig cập nhật, cầu mới khởi động; tmux còn
    config.SSH_TIMEOUT = 36000
    ok = [sessions.ssh_open(h) for h in "km"]
    check("AC-765", "Phiên của bản cũ: nhận lại giữ nguyên mốc cũ", ok == [{"ok": True}] * 2 and sessions.ssh_sessions["k"]["het"] == cu, sessions.ssh_sessions["k"]["het"] - cu)
    r = gia_han("k", 1)
    d = cho(lambda: vi("m"), 12)
    check("AC-765", "Phiên của bản cũ: tới mốc vẫn đóng và báo het_han", (d or {}).get("ly") == "het_han", d)
    qua_moc(cu)
    check("AC-767", "Phiên của bản cũ: gia hạn được, ghi log, qua mốc cũ vẫn sống", r == {"ok": True} and len(gia_han_log("k")) == 1 and song("k") and "k" in anh()["phien"], [r, gia_han_log("k")])
    check("AC-767", "không có dòng SSH-GIA-HAN nào ngoài các lần thành công ở trên", len([x for x in nhat_ky() if re.match("SSH-GIA-HAN", x)]) == 4, nhat_ky())


# ── AC-768: chưa đọc được mốc ──
class DongHo:
    """time của hai mô-đun cầu, chỉ monotonic là của test: nhịp đọc lại đẩy bằng tay, không chờ thật."""
    luc = 1000.0

    def __getattr__(self, k):
        return getattr(time, k)

    def monotonic(self):
        return self.luc


def nhan_lai(h):
    """Cầu khởi động lại: quên Phiên, tmux còn; mở lại với hạn mặc định 4 giờ."""
    sessions.ssh_sessions.pop(h)
    config.SSH_TIMEOUT = 14400
    r = sessions.ssh_open(h)
    assert r == {"ok": True}, r


def tmux_hong(h, so):
    """Lần gọi show-options thứ 1..so trong bộ hẹn của h thoát 1; còn lại là tmux thật. Trả (đường tmux bọc, hàm đếm lần gọi)."""
    dem, f = co_lap.TMP / f"dem-{h}", co_lap.TMP / f"tmux-{h}"
    dem.write_text("")
    f.write_text(f"#!/bin/sh\ncase \"$*\" in *show-options*) echo x >> {dem}; [ $(wc -l < {dem}) -le {so} ] && exit 1;; esac\nexec {shlex.quote(TMUX)} \"$@\"\n")
    f.chmod(0o755)
    return str(f), lambda: len(dem.read_text().split())


def hen_mo(h, moc):
    """Chạy lại lệnh «mo» của bộ hẹn, đúng lệnh cầu giao cho tmux, và chờ nó xong."""
    subprocess.run(["/bin/sh", "-c", mac_tmux.timer_command(h, "mo", moc, 14400)], timeout=20)


def ca_768() -> None:
    kt = lambda ten_ca, dung, them=None: check("AC-768", ten_ca, dung, them)
    that, dh = mac_tmux.session_hook, DongHo()
    mac_tmux.time = sessions.time = dh
    doc = []  # Host của từng lần cầu đọc mốc

    def hook(tra):
        """tra: hàm (host) → kết quả giả, hay None để đọc thật."""
        def f(h):
            doc.append(h)
            return that(h) if tra is None else tra(h)
        mac_tmux.session_hook = f
        doc.clear()
    p = lambda h: anh()["phien"][h]
    chua = lambda v: v.get("het", 0) is None and "con_phut" not in v and v.get("han_phut") == 240

    # Phiên mới: biết mốc ngay, tmux giữ đúng mốc đó, tự đóng khi không còn cầu
    hook(None)
    config.SSH_TIMEOUT = 4
    r, k = sessions.ssh_open("q0"), sessions.ssh_sessions["q0"]
    moc = (cho(lambda: that("q0")) or [None])[0]
    kt("Phiên mới: có @jig_het trong tmux, cầu biết ngay đúng mốc đó", r == {"ok": True} and moc is not None and k["het"] == moc and k.get("doc") is None, [r, k["het"], moc])
    sessions.ssh_sessions.pop("q0")  # cầu tắt: chỉ còn bộ hẹn trong tmux
    luc = cho(lambda: not song("q0") and time.time(), 20)
    kt("Phiên mới tự đóng đúng hạn, không cần cầu", bool(luc) and moc is not None and moc <= luc <= moc + 4 and mac_tmux.expired_mark("q0").exists(), [luc, moc])

    # Nhận lại: chưa đọc được thì null, đọc được thì đúng mốc tmux
    het = mo("q1", 599)
    hook(lambda h: ())
    nhan_lai("q1")
    v = p("q1")
    kt("nhận lại, chưa đọc được mốc: het null, không có con_phut, han_phut 240; vẫn mở được", chua(v), v)
    hook(None)
    dh.luc += 3.1
    v = p("q1")
    kt("đọc lại được: ảnh đúng mốc trong tmux, còn dưới 15 phút, hạn cũ", v["het"] == het == that("q1")[0] and v["con_phut"] < 15 and v["han_phut"] == 9, [v, het])
    so = len(doc)
    dh.luc += 60
    anh(), anh()
    kt("biết mốc rồi thì thôi đọc", so == len(doc) == 1, doc)
    lan = []
    hook(lambda h: lan.append(h) or (() if len(lan) == 1 else that(h)))
    nhan_lai("q1")
    v = p("q1")
    kt("đọc hỏng đúng một lần lúc mở: ảnh đầu tiên đã đúng mốc tmux", v["het"] == het, [v, het])

    # Nhịp đọc lại
    mo("q2", 599)
    hook(lambda h: ())
    nhan_lai("q1"), nhan_lai("q2")
    doc.clear()
    moi_anh = []
    for _ in range(10):
        n = len(doc)
        anh()
        moi_anh.append(len(doc) - n)
    kt("10 ảnh liền nhau, đọc luôn hỏng: mỗi Phiên đọc một lần, mỗi ảnh nhiều nhất một lần chờ tmux", sorted(doc) == ["q1", "q2"] and max(moi_anh) == 1, [doc, moi_anh])
    dh.luc += 2.9
    anh(), anh()
    n = len(doc)
    dh.luc += 0.2
    anh(), anh(), anh()
    kt("chưa đủ 3 giây thì không đọc, đủ thì mỗi Phiên thêm một lần", n == 2 and sorted(doc) == ["q1", "q1", "q2", "q2"], [n, doc])
    hook(None)

    # Bộ hẹn đọc hỏng không được coi là chưa có mốc
    mo("q3")
    gia_han("q3", 8)
    tam = that("q3")
    config.TMUX, dem = tmux_hong("q3", 99)
    nhan_lai("q3")
    cho(lambda: dem() >= 1)
    hen_mo("q3", int(time.time()) + 14400)
    config.TMUX = TMUX
    kt("đã gia hạn 8 giờ, bộ hẹn đọc hỏng lúc nhận lại: mốc trong tmux giữ 8 giờ, không về 4 giờ", dem() >= 2 and that("q3") == tam and tam[1] == 28800 and p("q3")["het"] == tam[0], [dem(), tam, that("q3")])
    config.TMUX, dem = tmux_hong("q4", 1)
    config.SSH_TIMEOUT = 600
    sessions.ssh_open("q4")
    config.TMUX = TMUX
    v = cho(lambda: that("q4"), 8)
    kt("Phiên mới, bộ hẹn đọc hỏng một lần: thử lại, mốc vẫn được đặt", bool(v) and v[0] == sessions.ssh_sessions["q4"]["het"], [dem(), v])

    # Phiên rất cũ: có trong tmux, không có @jig_het
    tm("new-session", "-d", "-s", ten("q5"), "sleep 600")
    config.SSH_TIMEOUT = 14400
    truoc = time.time()
    r = sessions.ssh_open("q5")
    v = getattr(mac_tmux, "time_left", dict)(sessions.ssh_sessions["q5"])
    moc = (cho(lambda: that("q5")) or [0])[0]
    dh.luc += 3.1
    w = p("q5")
    kt("Phiên rất cũ không có @jig_het: lúc đầu chưa biết; bộ hẹn đặt 4 giờ, ảnh theo đúng tmux", r == {"ok": True} and chua(v) and w["het"] == moc and abs(moc - truoc - 14400) < 5, [r, v, w, moc])
    # Phiên mới nhưng tmux không trả lời câu hỏi mốc: không khẳng định 4 giờ
    hook(lambda h: ())
    config.SSH_TIMEOUT = 600
    sessions.ssh_open("q6")
    v = p("q6")
    hook(None)
    moc = (cho(lambda: that("q6")) or [0])[0]
    dh.luc += 3.1
    kt("Phiên mới mà tmux không trả lời: chưa biết, rồi đúng mốc tmux", v["het"] is None and p("q6")["het"] == moc > 0, [v, moc])

    # Extend lúc chưa biết mốc
    gio = lambda t: time.strftime("%Y-%m-%dT%H:%M:%S", time.localtime(t))
    for h, ra in (("q7", True), ("q8", False)):
        het = mo(h)
        hook(lambda x: ())
        nhan_lai(h)
        anh()
        if ra:
            hook(None)
        r = gia_han(h, 2)
        hook(None)
        dh.luc += 60
        v = p(h)
        kt("Extend lúc chưa biết, " + ("hỏi lại được: log ghi mốc cũ thật" if ra else "vẫn không đọc được: gia hạn, log ghi unknown") + "; một dòng, ảnh và tmux là mốc mới, thôi đọc lại",
           r == {"ok": True} and gia_han_log(h) == [f"SSH-GIA-HAN {h} {gio(het) if ra else 'unknown'} {gio(v['het'] or 0)}"] and that(h) == (v["het"], 7200) and not doc, [r, gia_han_log(h), v, that(h), doc])
    mo("q9")
    hook(lambda x: ())
    nhan_lai("q9")
    r = gia_han("q9")
    hook(None)
    kt("Extend của cửa sổ tách lúc chưa biết (không gửi số giờ): 4 giờ, không lỗi", r == {"ok": True} and that("q9")[1] == 14400, [r, that("q9")])

    # Gia hạn chen vào giữa lúc cầu đang hỏi tmux
    cu = mo("q10")
    hook(lambda x: ())
    nhan_lai("q10")
    chen = []

    def xen(h):
        v = that(h)
        if not chen:
            chen.append(1)
            chen.append(gia_han(h, 8))
        return v
    hook(xen)
    anh()
    hook(None)
    v = p("q10")
    kt("gia hạn chen giữa lúc đọc lại: mốc cũ đọc muộn không đè mốc mới", chen[1:] == [{"ok": True}] and v["het"] == that("q10")[0] > cu + 20000, [chen, v, cu])

    # tmux nhận mốc mới nhưng trả lời quá hạn chờ
    mo("q11")
    chay = subprocess.run

    def qua_gio(cmd, *a, **k):
        r = chay(cmd, *a, **k)
        if "set-option" in cmd and "@jig_het" in cmd:
            raise subprocess.TimeoutExpired(cmd, k.get("timeout"))
        return r
    subprocess.run = qua_gio
    try:
        r = gia_han("q11", 8)
    finally:
        subprocess.run = chay
    v = p("q11")
    kt("gia hạn quá hạn chờ mà tmux đã nhận: báo lỗi, không ghi log, ảnh sau theo mốc thật", "loi" in r and not gia_han_log("q11") and v["het"] == that("q11")[0] > time.time() + 28000, [r, v, that("q11")])

    # session_hook: ba loại câu trả lời
    kt("Phiên không có trong tmux: không có mốc (None), không phải đọc lỗi", that("khong-co") is None, that("khong-co"))
    kq = {}

    def gia(ra):
        def f(cmd, *a, **k):
            if isinstance(ra, BaseException):
                raise ra
            return subprocess.CompletedProcess(cmd, *ra)
        return f
    for t, ra in {"treo": subprocess.TimeoutExpired("tmux", 2), "không chạy được": OSError(), "mã lỗi lạ": (1, "", "lost server"), "chữ lạ": (0, "abc 1\n", ""), "thiếu hạn": (0, "123 \n", ""),
                  "không server": (1, "", "no server running on /x"), "chưa có socket": (1, "", "error connecting to /x"), "không mốc": (0, " \n", ""), "có mốc": (0, "123 60\n", "")}.items():
        subprocess.run = gia(ra)
        try:
            kq[t] = that("a")
        finally:
            subprocess.run = chay
    kt("đọc lỗi → (), tmux nói không có → None, có mốc → số", kq == {"treo": (), "không chạy được": (), "mã lỗi lạ": (), "chữ lạ": (), "thiếu hạn": (), "không server": None, "chưa có socket": None, "không mốc": None, "có mốc": (123, 60)}, kq)
    mac_tmux.session_hook, mac_tmux.time, sessions.time = that, time, time


# ── AC-768 vòng 3: Phiên mới mà bộ hẹn không đặt được mốc, cầu đặt lại đúng mốc lúc mở ──
def tmux_boc(h, than):
    """tmux bọc của riêng một ca: than là các nhánh case của sh, xét trên "$*"; không nhánh nào thoát thì chạy tmux thật."""
    f = co_lap.TMP / f"boc-{h}"
    f.write_text(f"#!/bin/sh\ncase \"$*\" in {than} esac\nexec {shlex.quote(TMUX)} \"$@\"\n")
    f.chmod(0o755)
    return str(f)


def dong_dung(h, moc):
    """Không còn cầu, Phiên tự đóng trong 4 giây sau moc và ghi dấu hết hạn."""
    luc = cho(lambda: not song(h) and time.time(), 25)
    return bool(luc) and moc <= luc <= moc + 4 and mac_tmux.expired_mark(h).exists()


def ca_dat_lai() -> None:
    kt = lambda ten_ca, dung, them=None: check("AC-768", ten_ca, dung, them)
    that, dh = mac_tmux.session_hook, DongHo()
    mac_tmux.time = sessions.time = dh
    p = lambda h: anh()["phien"][h]
    chan = "*show-options*) exit 1;;"  # bộ hẹn không bao giờ đọc được, cầu (display-message) vẫn đọc được

    def mo_hong(h, han, boc):
        config.TMUX, config.SSH_TIMEOUT = boc, han
        t = time.time()
        r = sessions.ssh_open(h)
        config.TMUX = TMUX
        assert r == {"ok": True}, r
        return t

    # Bộ hẹn đọc hỏng đúng hai lần
    boc, dem = tmux_hong("r0", 2)
    t = mo_hong("r0", 6, boc)
    k0, moc0 = dict(sessions.ssh_sessions["r0"]), (that("r0") or (0, 0))
    kt("bộ hẹn đọc hỏng hai lần: mở xong đã có mốc lúc mở, cầu biết ngay", int(t) + 6 <= moc0[0] <= t + 8 and moc0[1] == 6 and k0["het"] == moc0[0], [k0, moc0, t])
    sessions.ssh_sessions.pop("r0")

    # tmux không trả lời câu nào về mốc suốt lúc mở, rồi trở lại sau đó vài giây
    co, dem = co_lap.TMP / "r1-lanh", co_lap.TMP / "r1-dem"
    dem.write_text("")
    boc = tmux_boc("r1", f"*show-options*) echo x >> {dem}; [ -e {co} ] || exit 1;; *display-message*) [ -e {co} ] || exit 1;;")
    t = mo_hong("r1", 9, boc)
    config.TMUX = boc
    v = p("r1")
    dh.luc += 3.1
    v2 = p("r1")
    cho(lambda: len(dem.read_text().split()) >= 2)  # «mo» đã thôi
    config.TMUX = TMUX
    dat = tm("show-options", "-qv", "-t", f"={ten('r1')}:", "@jig_het").stdout.strip()
    kt("đọc lỗi thì không đặt gì: ảnh chưa biết, tmux chưa có mốc", v["het"] is None and v2["het"] is None and dat == "", [v, v2, dat])
    cho(lambda: time.time() > t + 3, 5)  # đủ xa lúc mở để phân biệt mốc lúc mở với mốc tính lại
    co.touch()
    dh.luc += 3.1
    v, moc1 = p("r1"), that("r1") or (0, 0)
    kt("đọc được trở lại: đặt đúng mốc lúc mở, không tính lại từ lúc đặt; ảnh và tmux là một", int(t) + 9 <= moc1[0] <= t + 11 and v["het"] == moc1[0] and moc1[1] == 9, [v, moc1, t])
    sessions.ssh_sessions.pop("r1")

    # Đường ttyd: Phiên chỉ có khi trang nối vào
    gia_ttyd = co_lap.TMP / "ttyd"
    noi = co_lap.TMP / "noi"
    gia_ttyd.write_text(f"""#!{sys.executable}
import os, pty, socket, sys, time
a = sys.argv[1:]
s = socket.socket(); s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1); s.bind(("127.0.0.1", int(a[a.index("-p") + 1]))); s.listen(5)
while not os.path.exists({str(noi)!r}): time.sleep(0.05)
os.environ["TERM"] = "xterm"
pty.spawn(a[a.index("-u") - 1:], lambda fd: os.read(fd, 1024), lambda fd: b"")
time.sleep(60)
""")
    gia_ttyd.chmod(0o755)
    goc = (terminal.TTYD, config.TERM_MODE, config.SSH_PORTS)
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        cong = s.getsockname()[1]
    terminal.TTYD, config.TERM_MODE, config.SSH_PORTS = str(gia_ttyd), "ttyd", [cong]
    ttyd = None
    try:
        t = mo_hong("r2", 9, tmux_boc("r2", f"*show-options*) [ -e {co}2 ] || exit 1;;"))
        ttyd = sessions.ssh_sessions["r2"]["p"]
        v = p("r2")
        noi.touch()
        cho(lambda: song("r2"))
        time.sleep(1.5)  # «mo» đọc hỏng hai lần, cách nhau 1 giây, rồi thôi
        Path(f"{co}2").touch()
        dh.luc += 3.1
        w, moc2 = p("r2"), that("r2") or (0, 0)
        kt("đường ttyd: chưa biết tới khi trang nối; bộ hẹn hỏng thì cầu đặt mốc lúc mở", v["het"] is None and int(t) + 9 <= moc2[0] <= t + 11 and w["het"] == moc2[0], [v, w, moc2, t])
        sessions.ssh_sessions.pop("r2")
        for h, m in (("r0", moc0), ("r1", moc1), ("r2", moc2)):
            kt(f"mốc do cầu đặt có bộ hẹn: Phiên tự đóng đúng mốc, không cần cầu ({h})", dong_dung(h, m[0]), [time.time(), m])
    finally:
        terminal.TTYD, config.TERM_MODE, config.SSH_PORTS = goc
        if ttyd:
            ttyd.kill()

    # Đã có mốc thì place_hook không đổi gì, không thêm bộ hẹn (bộ hẹn thay bằng tệp chỉ ghi lại lời gọi)
    mo("r3")
    goi = co_lap.TMP / "r3-goi"
    goi.write_text("")
    mac_tmux.timer_file("r3").write_text(f'echo "$@" >> {goi}\n')
    gia_han("r3", 8)
    cu = that("r3")
    cho(goi.read_text)
    mac_tmux.place_hook("r3", int(time.time()) + 1, 600)
    f = co_lap.TMP / "r3-sau"
    tm("run-shell", "-b", "-d", "1", f"touch {f}")
    cho(f.exists)
    kt("đặt lần hai lên mốc đang có: mốc, hạn giữ nguyên, không thêm bộ hẹn", that("r3") == cu and goi.read_text() == f"hen {cu[0]}\n", [cu, that("r3"), goi.read_text()])

    # Extend chen vào
    t = int(time.time()) + 28800
    mo_hong("r4", 3, tmux_boc("r4", f"*set-option*@jig_het*@jig_han*) [ -e {co}4 ] || {{ : > {co}4; {shlex.quote(TMUX)} -L {config.SSH_SOCK} set-option -t ={ten('r4')}: @jig_het {t} \\; set-option -t ={ten('r4')}: @jig_han 28800; }};;"))
    chen = []

    def xen(h):
        if h == "r5" and song(h) and not chen:
            chen.append(that(h))  # ghi trước: gia_han cũng gọi vào đây
            chen.append(gia_han(h, 8))
            return chen[0]
        return that(h)
    mac_tmux.session_hook = xen
    mo_hong("r5", 3, tmux_boc("r5", chan))
    mac_tmux.session_hook = that
    qua_moc(time.time() + 3)
    dh.luc += 3.1
    a = anh()["phien"]
    kt("Extend chen giữa lúc bộ hẹn đọc và đặt: mốc Extend còn nguyên, qua mốc cũ vẫn sống", song("r4") and that("r4") == (t, 28800) and a["r4"]["het"] == t, [that("r4"), t])
    kt("Extend chen giữa lúc cầu đọc chưa có mốc và đặt: mốc Extend còn nguyên, qua mốc cũ vẫn sống",
       chen == [None, {"ok": True}] and song("r5") and that("r5")[1] == 28800 and a["r5"]["het"] == that("r5")[0] and len(gia_han_log("r5")) == 1, [chen, that("r5"), a.get("r5")])

    # Đóng rồi mở lại giữa lúc cầu đang hỏi
    lan = []

    def mo_lai(h):
        if song(h) and not lan:
            lan.append(1)
            sessions.ssh_close(h)
            config.SSH_TIMEOUT = 7200
            lan.append(sessions.ssh_open(h))
            return None
        return that(h)
    mac_tmux.session_hook = mo_lai
    mo_hong("r6", 600, tmux_boc("r6", chan))
    mac_tmux.session_hook = that
    k = sessions.ssh_sessions["r6"]
    kt("đóng rồi mở lại giữa lúc cầu đang hỏi: Phiên sau có mốc của chính nó", lan == [1, {"ok": True}] and that("r6") == (k["het"], 7200) and k["het"] > time.time() + 7000, [lan, that("r6"), k])

    # Phiên rất cũ, bộ hẹn hỏng luôn: cầu chỉ đọc
    tm("new-session", "-d", "-s", ten("r7"), "sleep 600")
    mo_hong("r7", 14400, tmux_boc("r7", chan))
    ds = []
    for _ in range(3):
        dh.luc += 3.1
        ds.append(p("r7")["het"])
    kt("Phiên rất cũ, bộ hẹn không đặt được: cầu không tự đặt mốc, ảnh vẫn chưa biết", ds == [None] * 3 and that("r7") is None, [ds, that("r7")])

    # tmux treo lúc mở: cộng hạn chờ của các lệnh về mốc, không chờ thật
    chay, cho_het = subprocess.run, {}

    def treo(h, loai):  # loai: các việc về mốc bị treo
        def f(cmd, *a, **kw):
            la = "đọc" if "display-message" in cmd else "đặt" if "set-option" in cmd and "@jig_het" in cmd else ""
            if la in loai:
                cho_het[h].append(kw["timeout"])
                raise subprocess.TimeoutExpired(cmd, kw["timeout"])
            return chay(cmd, *a, **kw)
        return f
    for h, loai in (("r8", ("đọc",)), ("r9", ("đặt",))):
        cho_het[h] = []
        boc = tmux_boc(h, chan)
        subprocess.run = treo(h, loai)
        try:
            mo_hong(h, 600, boc)
        finally:
            subprocess.run = chay
    kt("tmux treo lúc mở: vẫn mở được, chờ thêm đúng một lần đọc hoặc một lần đặt, mỗi lần 2 giây", cho_het == {"r8": [2], "r9": [2]}, cho_het)
    dh.luc += 3.1
    a = anh()["phien"]
    kt("sau khi tmux hết treo: mốc được đặt, ảnh khớp tmux", all(that(h) and a[h]["het"] == that(h)[0] for h in ("r8", "r9")), [that("r8"), that("r9")])
    mac_tmux.session_hook, mac_tmux.time, sessions.time = that, time, time


try:
    main()
    ca_768()
    ca_dat_lai()
finally:
    tm("kill-server")
print(f"{'HONG' if hong else 'ok'}   tổng: {hong} hỏng")
sys.exit(1 if hong else 0)
