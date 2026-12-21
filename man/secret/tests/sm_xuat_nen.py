#!/usr/bin/env python3
"""sm_xuat_nen.py — AC-703 (FR-316, B-6): xuất DevOps chạy nền, Fetch / Save / Add missing fields trả ngay.

Falsifier (export.run_export giả chờ tới 3 s, đếm lượt, ghi tác vụ lúc chạy):
  (a) Fetch, Save, Add missing trả khi lượt xuất chưa xong — không thì chúng chờ xuất (t0 tương đối; số giây ghi do.md);
  (b) Fetch thứ hai ngay sau Fetch đầu bị «already running» vì đang xuất;
  (c) Cancel tác vụ của yêu cầu (runner.cancel) làm lượt xuất thấy mình bị huỷ (xuất không chạy trong task(""));
  (d) run_export trả "loi" hay ném lỗi mà nhật ký cầu không có dòng «XUAT loi»;
  (e) Secrets gọi devops_xuat trực tiếp thay vì export.run_export (chống chạy chồng là của AC-715); đường lỗi vẫn xuất.

    python3 man/secret/tests/sm_xuat_nen.py

Không gọi AWS, không mạng: HOME, DEVOPS_TOOL_HOME tạm; sm_ds.get_values, secrets, _profile của midnight được vá.
"""
import ast
import inspect
import contextvars
import json
import os
import sys
import tempfile
import threading
import time
from pathlib import Path

G = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-sm-xuat-nen-"))
(T / "goc").mkdir()
(T / "cfg").mkdir()
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_AWS_ENV_TEP=str(T / "aws-env.json"), JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "k"))
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:600] if not ok else ""))
    sai += not ok


import du_an  # noqa: E402
from cau import config, export, runner  # noqa: E402
from man.secret.cau import midnight as M, sm  # noqa: E402

TEN = "sit/classforme/notification"


class XuatGia:
    """Thay export.run_export: chờ `mo` tới 3 s, ghi tác vụ và cờ huỷ thấy được trong lượt."""
    def __init__(self, tra=""):
        self.tra, self.mo, self.vao, self.xong = tra, threading.Event(), threading.Event(), threading.Event()
        self.dem, self.task, self.huy = 0, None, None

    def __call__(self):
        self.dem += 1
        self.task = runner.task_id()
        self.vao.set()
        self.mo.wait(3)
        self.huy = runner.cancelled()
        self.xong.set()
        if isinstance(self.tra, BaseException):
            raise self.tra
        return self.tra


nen: list = []
_spawn = getattr(sm, "export_later", lambda: None)  # mã trước AC-703 không có: test vẫn chạy để thấy đỏ


def dem_spawn():
    t = _spawn()
    if t:
        nen.append(t)
    return t


def cho_nen():
    for t in nen:
        t.join(10)
    nen.clear()


def du_lieu(env="sit"):
    d = config.ROOT / "resources" / du_an.tag() / env
    d.mkdir(parents=True, exist_ok=True)
    return d


def va_fetch():
    M.confirm.typed = lambda *a, **k: None
    M.secrets = lambda pid, new=False: {"own": [{"name": TEN, "env": "SIT"}]}
    M._profile = lambda pid: {"id": pid, "region": "ap-southeast-1"}

    def get_values(pid, region, names, tmp):
        Path(tmp).write_text(json.dumps([{"secret_key": n, "secret_value": {"A": "1"}} for n in names]), encoding="utf-8")
        return 0, "", []
    M.sm_ds.get_values = get_values


def fetch():
    return M.fetch({"profile": "p", "env": "SIT", "ten": [TEN], "xac_nhan": "SIT"})


goc = (export.run_export, sm.start_compare, sm.codes.check_code, _spawn, M.confirm.typed, M.secrets, M._profile, M.sm_ds.get_values)
sm.start_compare = lambda *a: {"ok": False}
sm.codes.check_code = lambda c: None
sm.export_later = dem_spawn
va_fetch()
try:
    with du_an.scope(du_an.code()):
        # (a)+(b) Fetch trả trước khi xuất xong; Fetch thứ hai không bị «already running»
        x = export.run_export = XuatGia()
        kq: dict = {}

        def fetch1():
            t0 = time.monotonic()
            kq["r"] = fetch()
            kq["t"] = time.monotonic() - t0
        luong1 = threading.Thread(target=contextvars.copy_context().run, args=(fetch1,))  # Fetch đầu ở luồng riêng: mã cũ giữ sm_lock suốt lượt xuất
        luong1.start()
        x.vao.wait(2)
        r2 = fetch()  # ngay khi lượt xuất của Fetch đầu đang chạy
        luong1.join(0.5)
        r1, t1 = kq.get("r") or {}, kq.get("t", 99.0)
        check("AC-703", "Fetch trả khi lượt xuất còn chạy", r1.get("ok") and not x.xong.is_set(), [r1, t1])
        check("AC-703", "Fetch thứ hai ngay sau không bị «already running» vì đang xuất", r2.get("ok") and "already running" not in str(r2.get("loi")), r2)
        x.mo.set()
        luong1.join(5)
        cho_nen()
        check("AC-703", "mỗi Fetch gọi export.run_export đúng một lần, ở nền", x.dem == 2, x.dem)
        print(f"     đo: Fetch trả sau {t1 * 1000:.0f} ms khi xuất giả chờ 3 s")

        # (a) Save, Add missing trả trước khi xuất xong
        d = du_lieu()
        (d / "aws_secrets_sit.json").write_text(json.dumps([{"secret_key": TEN, "secret_value": {"A": "1"}}]), encoding="utf-8")
        x = export.run_export = XuatGia()
        r = sm.sm_save("sit", {TEN: {"A": "2"}}, "1")
        x.vao.wait(2)
        check("AC-703", "Save trả khi lượt xuất còn chạy", "ket_qua" in r and not x.xong.is_set(), r)
        x.mo.set()
        cho_nen()
        x = export.run_export = XuatGia()
        r = sm.sm_save("sit", {"khong/co": {"A": "2"}}, "1")
        check("AC-703", "Save lỗi (key không có trong tệp) không xuất", "loi" in r and x.dem == 0 and not nen, [r, x.dem])

        du_lieu("uat")
        (config.ROOT / "resources" / du_an.tag() / "uat" / "aws_secrets_uat.json").write_text(
            json.dumps([{"secret_key": "uat/classforme/notification", "secret_value": {"A": "u", "B": "v"}}]), encoding="utf-8")
        k = sm.sm_compare_env("uat", "sit")
        x = export.run_export = XuatGia()
        r = sm.sm_add_missing({"env_a": "uat", "env_b": "sit", "dich": "sit", "dau": {"uat": k["tep_a"]["dau"], "sit": k["tep_b"]["dau"]},
                               "them": [{"secret": "notification", "field": "B", "cach": "chep"}]}, "1")
        x.vao.wait(2)
        check("AC-703", "Add missing fields trả khi lượt xuất còn chạy", "ket_qua" in r and not x.xong.is_set(), [r, k.get("loi")])
        x.mo.set()
        cho_nen()

        # (c) Cancel tác vụ của yêu cầu không chạm lượt xuất
        x = export.run_export = XuatGia()
        with runner.task("sm-xuatnen01"):
            r = fetch()
        x.vao.wait(2)
        runner.cancel("sm-xuatnen01")
        x.mo.set()
        cho_nen()
        check("AC-703", "lượt xuất chạy ngoài tác vụ của yêu cầu, Cancel không huỷ nó", r.get("ok") and x.task == "" and x.huy is False and x.xong.is_set(), [r, x.task, x.huy])

        # (d) lỗi xuất ghi nhật ký cầu
        for tra, ten in (("loi", "trả loi"), (RuntimeError("hong"), "ném lỗi")):
            x = export.run_export = XuatGia(tra)
            x.mo.set()
            truoc = (T / "nk.log").read_text(encoding="utf-8") if (T / "nk.log").exists() else ""
            r = fetch()
            cho_nen()
            moi = (T / "nk.log").read_text(encoding="utf-8")[len(truoc):]
            check("AC-703", f"run_export {ten}: nhật ký cầu có dòng XUAT loi, Fetch vẫn ok", r.get("ok") and any(" XUAT loi" in ln for ln in moi.splitlines()), [r, moi[-300:]])

        # đường lỗi của Fetch không xuất
        x = export.run_export = XuatGia()
        M.sm_ds.get_values = lambda *a: (2, "AWS is not reachable.", [])
        r = fetch()
        check("AC-703", "Fetch hỏng không xuất", "loi" in r and x.dem == 0 and not nen, [r, x.dem])
        va_fetch()
finally:
    cho_nen()
    export.run_export, sm.start_compare, sm.codes.check_code, sm.export_later, M.confirm.typed, M.secrets, M._profile, M.sm_ds.get_values = goc

# (e) Secrets chỉ gọi export.run_export, không gọi devops_xuat trực tiếp; không còn lời gọi đồng bộ trong Fetch / Save / Add missing.
# Quét mọi tệp cầu của màn (sm.py, midnight.py, xuat_nen.py nơi _export_bg nằm, và tệp tách sau này), không danh sách cố định.
cau_ds = sorted((G / "man/secret/cau").glob("*.py"))
for p in cau_ds:
    tep = p.relative_to(G).as_posix()
    cay = ast.parse(p.read_text(encoding="utf-8"))
    goi = {(f.name, ast.unparse(n.func)) for f in ast.walk(cay) if isinstance(f, (ast.FunctionDef, ast.AsyncFunctionDef)) for n in ast.walk(f) if isinstance(n, ast.Call)}
    truc = sorted(c for _, c in goi if c.startswith("devops_xuat.") and c != "devops_xuat.is_secret")
    dong_bo = sorted(f for f, c in goi if c == "export.run_export" and f != "_export_bg")
    check("AC-703", f"{tep}: không gọi devops_xuat trực tiếp, run_export chỉ trong _export_bg", not truc and not dong_bo, [truc, dong_bo])
bg = Path(inspect.getsourcefile(sm._export_bg)).resolve()  # tệp đang chạy thật của _export_bg (sm nạp lại tên), không dò chữ
check("AC-703", "tệp định nghĩa sm._export_bg nằm trong tập được quét (không thì ca quét trên xanh vô nghĩa)",
      bg in [p.resolve() for p in cau_ds], [str(bg), [p.name for p in cau_ds]])

print("\nXANH" if not sai else f"\nHONG {sai}")
sys.exit(1 if sai else 0)
