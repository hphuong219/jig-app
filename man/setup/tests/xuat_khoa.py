#!/usr/bin/env python3
"""xuat_khoa.py — AC-715 (PRD giảm gọi, Q1-2 = c): một khoá xuất DevOps cho mọi đường (cau/export.py, devops_xuat.py).

    python3 man/setup/tests/xuat_khoa.py

Lượt nền của Secrets giả lập bằng luồng gọi export.run_export() (test Setup không nhập man.secret, AC-313).
subprocess.run giả có Event giữ từng lượt, đếm số lượt và số lượt chạy đồng thời. Đếm trạng thái, không ngưỡng giây (D-124);
mỗi wait có hạn 5 s để test không treo. Ca 6 chạy thật hai tiến trình devops_xuat.py song song.
Mỗi dòng in «ok» hay «SAI» kèm mã AC; thoát 1 khi có dòng SAI."""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import types
from pathlib import Path

G = Path(__file__).resolve().parents[3]
T = Path(tempfile.mkdtemp(prefix="jig-xuat-khoa-"))
OUT = T / "lan/web-client/devops/devops.json"
os.environ.pop("JIG_DU_AN", None)
os.environ.update(HOME=str(T / "nha"), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_DEVOPS_RA=str(OUT), CAU_XUAT_TEP=str(T / "cfg/xuat.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_MA_TEP=str(T / "cfg/ma.json"))
for d in ("nha", "goc", "cfg"):
    (T / d).mkdir()
(T / "goc/du-an.json").write_text(json.dumps({"dang": "pay", "ds": [{"ma": "pay", "ten": "Pay", "sm_tag": "tag-pay", "envs": ["SIT"], "gitlab_nhom": "g/pay",
                                                                     "repos": {"svc": {"nhom": "n", "jenkins": "pay/{env}/svc", "gitlab": "g/pay/svc"}}}], "ghi_de": {}}))
for env in ("dev", "sit", "uat", "pt", "preprod"):  # tệp ra đủ lớn để hai tiến trình ghi chồng nhau thật (ca 6)
    e = T / "goc/resources/tag-pay" / env
    e.mkdir(parents=True)
    (e / f"aws_secrets_{env}.json").write_text(json.dumps([{"secret_key": f"{env}/pay/svc{i}", "secret_value": {f"K{j}": "v" for j in range(40)}} for i in range(30)]))
sys.path.insert(0, str(G))

import devops_xuat as X  # noqa: E402
from cau import export as E  # noqa: E402

bad = 0
LOI = "Saved, but writing the shared file failed. It will be written again after the next Fetch or Save."


def check(code: str, what: str, ok: bool, extra: object = "") -> None:
    global bad
    bad += not ok
    print(("ok   " if ok else "SAI  ") + f"{code} {what}" + ("" if ok else f"  → {extra}"), flush=True)


def until(f, han: float = 5.0) -> bool:
    end = time.monotonic() + han
    while time.monotonic() < end:
        if f():
            return True
        time.sleep(0.005)
    return bool(f())


class Gia:
    """subprocess.run giả: lượt i (đếm từ 1) bị giữ nếu i trong giu, rồi đáp rc hay ném theo kich[i]; viết thì ghi OUT đúng khuôn."""

    def __init__(self, giu=(), kich=None, viet=False):
        self.giu = {i: threading.Event() for i in giu}
        self.vao: dict = {}
        self.kich = kich or {}
        self.viet = viet
        self.dem = self.dong = self.max_dong = 0
        self.k = threading.Lock()

    def vao_luot(self, i: int) -> threading.Event:
        with self.k:
            return self.vao.setdefault(i, threading.Event())

    def __call__(self, *a, **kw):
        with self.k:
            self.dem += 1
            i = self.dem
            self.dong += 1
            self.max_dong = max(self.max_dong, self.dong)
        self.vao_luot(i).set()
        try:
            if i in self.giu:
                self.giu[i].wait(5)
            act = self.kich.get(i, 0)
            if isinstance(act, BaseException):
                raise act
            if self.viet:
                OUT.parent.mkdir(parents=True, exist_ok=True)
                OUT.write_text(json.dumps({"sinh_luc": "x", "skill": [], "moi_truong": []}))
            return types.SimpleNamespace(returncode=act, stdout="", stderr="")
        finally:
            with self.k:
                self.dong -= 1


class Luong(threading.Thread):
    def __init__(self, f, *a):
        super().__init__(daemon=True)
        self.f, self.a, self.kq, self.loi = f, a, None, None

    def run(self):
        try:
            self.kq = self.f(*self.a)
        except BaseException as e:  # noqa: BLE001
            self.loi = e


goc_run, goc_read, goc_delete = subprocess.run, X.read_settings, X.delete_out


def lam_moi(gia: Gia) -> None:
    subprocess.run = gia
    X.read_settings, X.delete_out = goc_read, goc_delete
    X.write_settings(True, ["pay"])
    E.CHO = 5
    with E._dk:
        E._dang = E._them = False


def nen_dang_chay(gia: Gia) -> Luong:
    """Lượt nền (Secrets) đang chạy, bị giữ ở lượt 1."""
    b = Luong(E.run_export)
    b.start()
    until(gia.vao_luot(1).is_set)
    return b


def setup_dang_cho(on: bool) -> Luong:
    s = Luong(E.setup_export, on, ["pay"])
    s.start()
    return s


try:
    # 1. Nền đang chạy, Setup bật chia sẻ: Setup chờ, lượt 2 chạy, Setup ok, không lượt nào chồng
    g = Gia(giu=[1])
    lam_moi(g)
    b = nen_dang_chay(g)
    s = setup_dang_cho(True)
    da_xin = until(lambda: E._them)
    cho = s.is_alive() and g.dem == 1
    g.giu[1].set()
    s.join(5), b.join(5)
    check("AC-715", "ca 1: Setup bật lúc lượt nền đang chạy thì xin chạy thêm và chờ (chưa trả khi lượt 1 còn giữ)", da_xin and cho, (da_xin, cho, g.dem))
    check("AC-715", "ca 1: thả lượt 1 thì lượt 2 chạy, Setup trả {'ok': True}, nền trả ''", s.kq == {"ok": True} and b.kq == "" and g.dem == 2, (s.kq, b.kq, g.dem, s.loi))
    check("AC-715", f"ca 1 (đo AC-711): số devops_xuat chạy đồng thời tối đa = {g.max_dong} (trước AC-715: 2)", g.max_dong == 1, g.max_dong)

    # 2. Như 1, lượt chạy thêm hỏng: Setup báo đúng câu lỗi, không ok oan
    g = Gia(giu=[1], kich={2: 1})
    lam_moi(g)
    b = nen_dang_chay(g)
    s = setup_dang_cho(True)
    until(lambda: E._them)
    g.giu[1].set()
    s.join(5), b.join(5)
    check("AC-715", "ca 2: lượt chạy thêm rc 1 thì Setup trả câu «Saved, but writing the shared file failed…»", s.kq == {"loi": LOI} and b.kq == "", (s.kq, b.kq))

    # 3. Lượt 1 ném RuntimeError khi đã có «chạy thêm»: lượt 2 vẫn chạy, cờ không kẹt, có dòng nhật ký cầu
    g = Gia(giu=[1], kich={1: RuntimeError("gia")})
    lam_moi(g)
    b = nen_dang_chay(g)
    E.run_export()
    g.giu[1].set()
    b.join(5)
    nk = (T / "nk.log").read_text() if (T / "nk.log").exists() else ""
    check("AC-715", "ca 3: lượt 1 ném RuntimeError → nền nhận 'loi', lượt 2 vẫn chạy, _dang về False",
          b.kq == "loi" and b.loi is None and g.dem == 2 and E._dang is False and E._them is False, (b.kq, b.loi, g.dem, E._dang, E._them))
    check("AC-715", "ca 3: lỗi lượt nền có dòng «XUAT loi RuntimeError» ở nhật ký cầu (Q1-2 = c)", "XUAT loi RuntimeError" in nk, nk[-300:])
    r = E.run_export()
    check("AC-715", "ca 3: run_export mới sau lỗi vẫn chạy thật", r == "" and g.dem == 3, (r, g.dem))

    # 4. read_settings ném: Exception thành 'loi'; BaseException thì finally trả cờ và đánh thức Setup đang chờ
    g = Gia()
    lam_moi(g)

    def nem(*a):
        raise ValueError("gia")
    X.read_settings = nem
    r = E.run_export()
    check("AC-715", "ca 4: read_settings ném ValueError → 'loi', _dang về False", r == "loi" and E._dang is False, (r, E._dang))

    class Gay(BaseException):
        pass
    vao, tha = threading.Event(), threading.Event()

    def gay(*a):
        vao.set()
        tha.wait(5)
        raise Gay()
    X.read_settings = gay
    b = Luong(E.run_export)
    b.start()
    until(vao.is_set)
    X.read_settings = goc_read  # Setup đọc/ghi cài đặt thật; lượt đang chạy vẫn giữ hàm gay
    E.CHO = 30  # hạn chờ dài hơn join(5): Setup về được chỉ khi được đánh thức
    w = Luong(E._xuat_cho)
    w.start()
    until(lambda: E._them)
    tha.set()
    b.join(5), w.join(5)
    check("AC-715", "ca 4: BaseException trong lượt → finally: _dang và _them về False, người gọi thấy lỗi",
          isinstance(b.loi, Gay) and E._dang is False and E._them is False, (b.loi, E._dang, E._them))
    check("AC-715", "ca 4: Setup đang chờ được đánh thức ngay và nhận 'loi' (không chờ hết CHO)", not w.is_alive() and w.kq == "loi", (w.is_alive(), w.kq))
    r = E.run_export()
    check("AC-715", "ca 4: sau BaseException run_export vẫn chạy thật", r == "" and g.dem == 1, (r, g.dem))

    # 5. Tắt giữa lượt: chưa gỡ tệp khi lượt còn chạy; thả lượt thì tệp bị gỡ và không hiện lại
    g = Gia(giu=[1], viet=True)
    lam_moi(g)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"sinh_luc": "cu", "skill": [], "moi_truong": []}))
    luc_xoa = []

    def xoa():
        luc_xoa.append(E._dang)
        return goc_delete()
    X.delete_out = xoa
    b = nen_dang_chay(g)
    s = setup_dang_cho(False)
    until(lambda: not X.read_settings()["bat"])
    chua_xoa = OUT.exists() and not luc_xoa
    g.giu[1].set()
    s.join(5), b.join(5)
    check("AC-715", "ca 5: tắt lúc lượt đang chạy thì chờ, chưa gỡ tệp", chua_xoa and s.kq == {"ok": True, "da_xoa": True}, (chua_xoa, s.kq, s.loi))
    check("AC-715", "ca 5: delete_out chạy khi không còn lượt nào, tệp không hiện lại", luc_xoa == [False] and not OUT.exists() and g.dem == 1, (luc_xoa, OUT.exists(), g.dem))
    subprocess.run = goc_run
    X.delete_out = goc_delete

    # 6. Hai tiến trình devops_xuat.py thật chạy song song 10 vòng: JSON luôn đọc được, rc 0, không còn *.tmp
    X.write_settings(True, ["pay"])
    OUT.unlink(missing_ok=True)
    hong, rc, doc = [], [], 0
    for _ in range(10):
        ps = [subprocess.Popen([sys.executable, str(G / "devops_xuat.py")], cwd=G, env=dict(os.environ), stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True) for _ in range(2)]
        while any(p.poll() is None for p in ps):
            if OUT.exists():
                try:
                    json.loads(OUT.read_text())
                    doc += 1
                except ValueError as e:
                    hong.append(str(e))
                except OSError:
                    pass
        for p in ps:
            p.wait(60)
            rc.append((p.returncode, (p.stderr.read() or "")[-200:]))
        try:
            json.loads(OUT.read_text())
        except (OSError, ValueError) as e:
            hong.append(str(e))
    tmp = sorted(p.name for p in OUT.parent.glob("*.tmp"))
    check("AC-715", f"ca 6: 2 tiến trình devops_xuat song song × 10: JSON luôn đọc được ({doc} lần đọc giữa chừng), cả hai rc 0, không còn *.tmp",
          not hong and all(c == 0 for c, _ in rc) and not tmp, (hong[:3], [x for x in rc if x[0]][:2], tmp))

    # 7. devops_xuat.main: bat đổi sang False ngay trước replace thì OUT không được tạo
    OUT.unlink(missing_ok=True)
    X.read_settings = lambda: {"bat": False, "du_an": []}
    try:
        X.main({"tag-pay"})
    finally:
        X.read_settings = goc_read
    tmp = sorted(p.name for p in OUT.parent.glob("*.tmp"))
    check("AC-715", "ca 7: main đọc lại bat trước replace: tắt giữa chừng thì không tạo OUT, không còn tệp tạm", not OUT.exists() and not tmp, (OUT.exists(), tmp))

    # 8. Nhiều lượt nền gọi dồn trong lúc một lượt chạy: chỉ thêm đúng một lượt
    g = Gia(giu=[1])
    lam_moi(g)
    b = nen_dang_chay(g)
    tra = [E.run_export() for _ in range(5)]
    g.giu[1].set()
    b.join(5)
    until(lambda: not E._dang)
    check("AC-715", "ca 8: 5 lượt nền gọi dồn → trả '' ngay, gộp thành đúng 1 lượt chạy thêm", tra == [""] * 5 and g.dem == 2 and g.max_dong == 1, (tra, g.dem, g.max_dong))
finally:
    subprocess.run = goc_run
    X.read_settings, X.delete_out = goc_read, goc_delete
    shutil.rmtree(T, ignore_errors=True)
print(("✓" if not bad else "✗") + f" xuat_khoa: {bad} sai")
sys.exit(1 if bad else 0)
