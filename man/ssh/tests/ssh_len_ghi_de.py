#!/usr/bin/env python3
"""ssh_len_ghi_de.py — AC-776: Upload Files và Upload Folder không đổi thứ gì đang có trên Host khi người dùng chưa chọn ghi đè.

    python3 man/ssh/tests/ssh_len_ghi_de.py [gốc mã]

Route thật (RAW_POST /ssh/len, ROUTES /ssh/len-thu-muc), script Host chạy tại chỗ qua ssh giả tests/gia_ssh.py với từng shell có trên máy.
Thứ xuất hiện giữa lúc tải: thân yêu cầu gửi hai nửa, giữa hai nửa đợi tệp tạm có trên «Host» rồi mới đặt; không dùng trễ thật.
Host không có hard link, ghi hỏng, đứt lúc đang chép: thay `ln`, `cat` trong PATH của Host giả.
Thiếu test này thì mất: tệp của người khác trên Host còn nguyên khi chưa chọn Overwrite; chọn Overwrite mà hỏng giữa chừng thì tệp cũ không mất, không cụt.
Mỗi dòng in «ok» hay «SAI» kèm mã AC; thoát 1 khi có dòng SAI. Tầng: check (vài giây, không mạng, không Host thật)."""
from __future__ import annotations

import io
import os
import shutil
import sys
import tempfile
import time
from pathlib import Path
from urllib.parse import quote

G = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[3]
sys.path.insert(0, str(G))
sys.path.append(str(G / "tests"))  # cuối: tests/ có tệp trùng tên module gốc
import co_lap  # noqa: E402,F401  nhật ký, ~/.config, socket tmux ở chỗ tạm; trước khi nạp cầu
from gia_ssh import GiaSsh, co_shell  # noqa: E402

Path(os.environ["CAU_SSH_CONFIG"]).write_text("Host dev-1\n  User u\n")
from cau import config  # noqa: E402
from man.ssh.cau import RAW_POST, ROUTES, files, sessions  # noqa: E402

TMP = Path(tempfile.mkdtemp(prefix="jlgd")).resolve()
GIA = TMP / "lenh"  # lệnh thay thế của Host giả, đứng đầu PATH
GIA.mkdir()
G_PATH = f"'{os.environ['PATH']}'"  # PATH thật, cho lệnh giả tự gọi lệnh thật
os.environ["PATH"] = f"{GIA}:{os.environ['PATH']}"
LOG: list = []
files.activity.log_event = lambda kind, text="", *a, **k: LOG.append((kind, text))
sessions.ssh_sessions["dev-1"] = {"phien": "p", "ma": "m", "het": time.time() + 3600, "han": 3600, "thay": True, "luc": time.time(), "p": None}
MOI, CU = b"moi-" * 200, b"cua nguoi khac " * 40
CO, TRUNG = {"ok": True}, {"ton_tai": True}
bad = 0
nhan = ""


def check(what: str, ok: object, extra: object = "") -> None:
    global bad
    bad += not ok
    print(("ok   " if ok else "SAI  ") + f"AC-776 {nhan}{what}" + ("" if ok else f"  → {extra}"), flush=True)


def thay_lenh(**lenh: str) -> None:
    """Đặt lệnh giả cho Host. vd: ln="exit 1" → mọi `ln` trên Host hỏng; không đối số → bỏ hết lệnh giả"""
    for f in GIA.iterdir():
        f.unlink()
    for ten, than in lenh.items():
        (GIA / ten).write_text(f"#!/bin/sh\nthat={shutil.which(ten)}\n{than}\n")
        (GIA / ten).chmod(0o755)


# `cat` chép từ tệp tạm sang đích thì ghi được 100 byte rồi gặp chuyện; mọi lần `cat` khác chạy như thường
CAT_DO = 'case "$1" in *.fa-len.*{duoi}) head -c 100 "$1"; {viec};; esac; exec "$that" "$@"'


class Than(io.RawIOBase):
    """Thân yêu cầu gửi hai nửa; trước nửa sau thì đợi tệp tạm có trên Host (hạn 5 s) rồi gọi chen(). dut=True thì nửa sau không bao giờ tới."""

    def __init__(self, d: Path, chen=None, dut: bool = False):
        self.p, self.d, self.chen, self.dut, self.hen = [MOI[:300], MOI[300:]], d, chen, dut, chen is None

    def read(self, n: int = -1) -> bytes:
        if len(self.p) == 1 and self.chen:
            han = time.monotonic() + 5
            while not self.hen and time.monotonic() < han:
                self.hen = any(self.d.glob(".fa-len.*"))
                time.sleep(0.002)
            self.chen()
            self.chen = None
        if len(self.p) == 1 and self.dut:
            return b""
        return self.p.pop(0) if self.p else b""


class H:
    def __init__(self, headers=None, body=None):
        self.headers, self.rfile, self.out = headers or {}, body, None

    def _json(self, v, code=200):
        self.out = v
        return v


def gui(p: Path, chen=None, de: bool = False, lo: str = "", dut: bool = False) -> dict:
    """Tải MOI lên p như trang gửi. vd: gui(d / "a") → {"ok": True}; tên đã có mà không chọn ghi đè → {"ton_tai": True}"""
    than = Than(p.parent, chen, dut)
    h = H({"X-Fa-Host": "dev-1", "X-Fa-Duong": quote(str(p)), "X-Fa-De": "1" if de else "0", "X-Fa-Lo": lo, "Content-Length": str(len(MOI))}, than)
    RAW_POST["/ssh/len"](h)
    return h.out if than.hen else {"loi": "không gặp điểm hẹn"}


def lo_moi(cha: Path, ten: str, co_san: tuple = (), moi: tuple = ()) -> tuple:
    """Mở một lô Upload Folder, chọn ghi đè cho tệp có sẵn. Trả (mã lô, thư mục của lô)."""
    def goi(**d):
        h = H()
        ROUTES[("POST", "/ssh/len-thu-muc")](h, {"host": "dev-1", **d})
        return h.out
    for x in co_san:
        (cha / ten).mkdir(exist_ok=True)
        (cha / ten / x).write_bytes(CU)
    k = goi(buoc="kiem", dich=str(cha), ten=ten, dirs=[], files=[{"rel": x, "co": len(MOI)} for x in (*co_san, *moi)])
    goi(buoc="tao", ma=k["ma"], de="ghi_de" if co_san else "")
    return k["ma"], Path(k["duong"])


def doc(p: Path) -> bytes | None:
    return p.read_bytes() if p.is_file() else None


def con_tam(g: GiaSsh) -> list:
    return [str(p.relative_to(g.nha)) for p in g.nha.rglob("*.fa-len*")]


TEN_LA = ("co dau cach.txt", "nhay ' don.txt", 'nhay " kep.txt', "-rf", "$(touch HONG) `id`.txt", "sao * hoi ?.txt", "tiếng Việt ổ.txt", "cheo \\n nguoc.txt", " dau cach dau")
try:
    for sh in [s for s in ("sh", "/bin/bash", "dash", "zsh") if co_shell(s)]:
        for co_ln in (True, False):
            nhan = f"[{sh}{'' if co_ln else ', Host không có hard link'}] "
            thay_lenh(**({} if co_ln else {"ln": "exit 1"}))
            LOG.clear()
            g = GiaSsh(TMP / (sh.strip("/").replace("/", "_") + str(co_ln)), shell=sh)
            config.SSH_BIN = str(g.bin)
            ngoai = g.nha / "ngoai"
            ngoai.mkdir()

            def tep(p):
                return lambda: p.write_bytes(CU)

            def link(p):
                def lam():
                    (ngoai / p.name).write_bytes(CU)
                    p.unlink(missing_ok=True)
                    p.symlink_to(ngoai / p.name)
                return lam

            for kieu in ("Upload Files", "Upload Folder"):
                d = g.nha / kieu.split()[1]
                d.mkdir()
                lo = ""
                if kieu == "Upload Folder":
                    lo, d = lo_moi(d, "bo", moi=("tep", "link", "treo", "thu-muc", "link-thu-muc", "sach", "dut"))
                r = gui(d / "tep", tep(d / "tep"), lo=lo)
                check(f"{kieu}: tệp xuất hiện giữa lúc tải thì còn nguyên, báo trùng tên", r == TRUNG and doc(d / "tep") == CU, r)
                r = gui(d / "link", link(d / "link"), lo=lo)
                check(f"{kieu}: link xuất hiện giữa lúc tải thì không ghi xuyên, link còn, không báo xong", r != CO and doc(ngoai / "link") == CU and (d / "link").is_symlink(), r)
                r = gui(d / "treo", lambda: (d / "treo").symlink_to(ngoai / "treo"), lo=lo)  # noqa: B023 — gọi ngay trong vòng
                check(f"{kieu}: link treo xuất hiện giữa lúc tải thì link còn, không tạo tệp ở chỗ nó trỏ tới", r != CO and (d / "treo").is_symlink() and not (ngoai / "treo").exists(), r)
                r = gui(d / "thu-muc", (d / "thu-muc").mkdir, lo=lo)
                check(f"{kieu}: thư mục cùng tên xuất hiện giữa lúc tải thì không có gì chui vào trong", "loi" in r and not list((d / "thu-muc").iterdir()), r)
                (ngoai / "dich").mkdir(exist_ok=True)
                r = gui(d / "link-thu-muc", lambda: (d / "link-thu-muc").symlink_to(ngoai / "dich"), lo=lo)  # noqa: B023
                check(f"{kieu}: link tới thư mục xuất hiện giữa lúc tải thì không có gì chui vào thư mục đó", r != CO and not list((ngoai / "dich").iterdir()), r)
                r = gui(d / "sach", lo=lo)
                check(f"{kieu}: không vướng gì thì lên đủ", r == CO and doc(d / "sach") == MOI, r)
                r = gui(d / "dut", lo=lo, dut=True)
                check(f"{kieu}: tải đứt thì không có tệp dở", "loi" in r and not (d / "dut").exists(), r)
                # Thứ xuất hiện sau lượt kiểm cuối, ngay trước lệnh đặt tệp vào chỗ (ln hay mv). Mã đặt tệp bằng lệnh khác thì không chen được: bỏ qua, không tính đỏ
                lo, dd = (lo, d) if kieu == "Upload Files" else lo_moi(g.nha / "Folder", "sat", moi=("s-tep", "s-treo", "s-tm", "s-ltm"))
                (ngoai / "sat-tm").mkdir(exist_ok=True)
                xa = ngoai / "sat"
                for x, ten, dat, con_nguyen in (
                        ("s-tep", "tệp", 'printf "cua nguoi khac" > "$dich"', lambda f: doc(f) == b"cua nguoi khac"),
                        ("s-treo", "link treo", f'ln -s "{xa}" "$dich"', lambda f: f.is_symlink() and not xa.exists()),  # noqa: B023
                        ("s-tm", "thư mục", 'mkdir "$dich"', lambda f: f.is_dir() and not list(f.iterdir())),
                        ("s-ltm", "link tới thư mục", f'ln -s "{xa}-tm" "$dich"', lambda f: f.is_symlink() and not list(f.iterdir()))):
                    chen = f'for dich; do :; done; [ -e "$dich" ] || [ -L "$dich" ] || {{ PATH={G_PATH}; {dat}; : > "{TMP}/da-chen"; }}\n'
                    thay_lenh(ln=chen + ('exec "$that" "$@"' if co_ln else "exit 1"), mv=chen + 'exec "$that" "$@"')
                    r = gui(dd / x, lo=lo)
                    if (TMP / "da-chen").exists():
                        (TMP / "da-chen").unlink()
                        check(f"{kieu}: {ten} xuất hiện ngay trước lúc đặt tệp thì còn nguyên, không báo xong", r != CO and con_nguyen(dd / x), r)
                thay_lenh(**({} if co_ln else {"ln": "exit 1"}))
            nhat_ky = [t for k, t in LOG if k == "SSH-LEN" and "/s-" not in t]
            check("nhật ký chỉ ghi tệp đã lên", len(nhat_ky) == 1 and "sach" in nhat_ky[0], nhat_ky)

            d = g.nha / "ten"
            d.mkdir()
            sai = []
            for x in TEN_LA:
                r1 = gui(d / x)
                (d / x).write_bytes(CU)
                r2, giu = gui(d / x), doc(d / x) == CU
                (d / x).unlink()
                r3 = gui(d / x, tep(d / x))
                r4, r5 = doc(d / x) == CU, gui(d / x, de=True)
                if (r1, r2, giu, r3, r4, r5, doc(d / x)) != (CO, TRUNG, True, TRUNG, True, CO, MOI):
                    sai.append((x, r1, r2, r3, r5))
            check("tên có dấu cách, dấu nháy, ký tự của shell, gạch đầu tên: tạo, giữ, ghi đè đều đúng tệp đó", not sai and sorted(os.listdir(d)) == sorted(TEN_LA), sai or os.listdir(d))
            n = g.so_lan()
            check("tên có xuống dòng: từ chối, không gửi gì tới Host", "loi" in gui(d / "a\nb") and g.so_lan() == n)

            # ── Người dùng đã chọn Overwrite ──
            d = g.nha / "de"
            d.mkdir()
            (d / "treo").symlink_to(ngoai / "chua-co")
            r = gui(d / "treo")
            check("Upload Files: link treo có sẵn thì hỏi như tệp có sẵn", r == TRUNG and (d / "treo").is_symlink(), r)
            r = gui(d / "treo", de=True)
            check("Upload Files, Overwrite một link treo: thay chính cái link, không tạo tệp ở chỗ nó trỏ tới", r == CO and not (d / "treo").is_symlink() and doc(d / "treo") == MOI and not (ngoai / "chua-co").exists(), r)
            (d / "quyen").write_bytes(CU)
            (d / "quyen").chmod(0o640)
            os.link(d / "quyen", d / "ten-hai")
            r = gui(d / "quyen", de=True)
            check("Overwrite: nội dung mới, giữ quyền và giữ tên thứ hai của tệp", r == CO and doc(d / "quyen") == doc(d / "ten-hai") == MOI and (d / "quyen").stat().st_mode & 0o777 == 0o640, r)
            link(d / "qua-link")()
            r = gui(d / "qua-link", de=True)
            check("Upload Files, Overwrite một link: ghi vào tệp đích, link còn", r == CO and (d / "qua-link").is_symlink() and doc(ngoai / "qua-link") == MOI, r)
            lo, l = lo_moi(d, "lo", co_san=("co", "doi"))
            r = gui(l / "doi", link(l / "doi"), de=True, lo=lo)
            check("Upload Folder, Overwrite mà tệp cũ đổi thành link giữa lúc tải: không ghi ra ngoài thư mục đang tải", r != CO and doc(ngoai / "doi") == CU, r)
            r = gui(l / "co", de=True, lo=lo)
            check("Upload Folder, Overwrite: nội dung mới", r == CO and doc(l / "co") == MOI, r)

            lo, l = lo_moi(d, "lo-hong", co_san=("dut", "HUP", "TERM", "PIPE", "INT", "ghi-hong"))
            for kieu, noi, ma in (("Upload Files", d, ""), ("Upload Folder", l, lo)):
                for x in ("dut", "HUP", "TERM", "PIPE", "INT", "ghi-hong"):
                    (noi / x).write_bytes(CU)
                r = gui(noi / "dut", de=True, lo=ma, dut=True)
                check(f"{kieu}, Overwrite mà tải đứt: tệp cũ còn nguyên, có báo", "loi" in r and doc(noi / "dut") == CU, r)
                xau = []
                for tin in ("HUP", "TERM", "PIPE", "INT"):
                    thay_lenh(cat=CAT_DO.format(duoi="", viec=f"kill -{tin} $PPID $$; exec tail -c +101 \"$1\""), **({} if co_ln else {"ln": "exit 1"}))
                    r = gui(noi / tin, de=True, lo=ma)
                    nd = doc(noi / tin)
                    if nd not in (CU, MOI) or (r == CO) != (nd == MOI):
                        xau.append((tin, r, len(nd or b"")))
                check(f"{kieu}, Overwrite mà bị ngắt đúng lúc đang chép: tệp là bản cũ hay bản mới trọn vẹn, câu báo khớp", not xau, xau)
                thay_lenh(cat=CAT_DO.format(duoi="[0-9]", viec="exit 1"), **({} if co_ln else {"ln": "exit 1"}))
                r = gui(noi / "ghi-hong", de=True, lo=ma)
                check(f"{kieu}, Overwrite mà ghi hỏng: bản cũ được trả lại, có báo", "restored" in r.get("loi", "") and doc(noi / "ghi-hong") == CU, r)
                thay_lenh(**({} if co_ln else {"ln": "exit 1"}))
            check("không sót tệp tạm nào trên Host", not con_tam(g), con_tam(g))

            thay_lenh(cat=CAT_DO.format(duoi="", viec="exit 1"))
            (d / "hong-hai-lan").write_bytes(CU)
            r = gui(d / "hong-hai-lan", de=True)
            luu = [p for p in d.iterdir() if doc(p) == CU and p.name in r.get("loi", "")]
            check("Overwrite mà ghi hỏng, trả bản cũ cũng hỏng: bản cũ còn trong một tệp cùng thư mục, câu báo nêu tên tệp đó", luu, (r, sorted(os.listdir(d))))
            thay_lenh()
finally:
    shutil.rmtree(TMP, ignore_errors=True)
print(("✓" if not bad else "✗") + f" ssh_len_ghi_de: {bad} sai")
sys.exit(1 if bad else 0)
