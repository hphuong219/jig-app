#!/usr/bin/env python3
"""dem_the_he.py — FR-318, AC-712: đệm có thế hệ theo khoá (runner.memory, single_flight, _settle, _refresh).

    python3 tests/dem_the_he.py

Mỗi check là một falsifier của PRD giảm gọi (E-L1..E-L6). Cổng bằng số lời gọi và thứ tự sự kiện (threading.Event), không ngưỡng giây (D-124).
Lệnh đọc giả chạy trong tiến trình (hàm chờ Event), không gọi mạng: HOME, DEVOPS_TOOL_HOME trỏ vào thư mục tạm; hai Project «pay» và «tool».
"""
import ast
import atexit
import inspect
import json
import os
import shutil
import sys
import tempfile
import threading
import time
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-thehe-"))
atexit.register(shutil.rmtree, T, True)
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_KHOA_APP_TEP=str(T / "cfg/app.khoa"), CAU_VAI_MAC_DINH="ops")
os.environ.pop("JIG_DU_AN", None)
(T / "goc").mkdir()
(T / "cfg").mkdir()
RP = lambda ma, *ten: {t: {"nhom": "nhom-" + ma, "jenkins": f"{ma}/{{env}}/{t}", "gitlab": f"g/{ma}/{t}"} for t in ten}
PAY = {"ma": "pay", "ten": "Pay", "sm_tag": "tag-pay", "envs": ["SIT", "UAT"], "gitlab_nhom": "g/pay", "repos": RP("pay", "svc")}
TOOL = {"ma": "tool", "ten": "Tool", "sm_tag": "tag-tool", "envs": ["DEV", "QA"], "gitlab_nhom": "g/tool", "repos": RP("tool", "svc")}
(T / "goc/du-an.json").write_text(json.dumps({"dang": "pay", "ds": [PAY, TOOL], "ghi_de": {}}), encoding="utf-8")

import du_an  # noqa: E402
from cau import owner, runner  # noqa: E402

CHO = 10  # trần chờ để test hỏng không treo; không phải cổng
sai = 0
_mo: list = []  # Event của mọi lượt chậm: cuối tệp mở hết để luồng không treo


def check(ten: str, ok, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + "AC-712 " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:400] if not ok else ""), flush=True)
    sai += not ok


class Cham:
    """Lượt đọc chậm: báo `vao` khi bắt đầu, chờ `di` rồi trả `value`. Đếm số lời gọi."""

    def __init__(self, value):
        self.value, self.goi = value, 0
        self.vao, self.di = threading.Event(), threading.Event()
        _mo.append(self.di)

    def __call__(self):
        self.goi += 1
        self.vao.set()
        self.di.wait(CHO)
        return self.value


class Nhanh:
    def __init__(self, value):
        self.value, self.goi = value, 0

    def __call__(self):
        self.goi += 1
        return self.value


def nen(fn, *a, **kw) -> dict:
    """Chạy fn ở luồng khác (như một request của ThreadingHTTPServer); kết quả ở r["ra"] hay r["loi"]."""
    r: dict = {}

    def go():
        try:
            r["ra"] = fn(*a, **kw)
        except BaseException as e:  # noqa: BLE001
            r["loi"] = repr(e)
    r["t"] = t = threading.Thread(target=go, daemon=True)
    t.start()
    return r


def thu(fn, *a, **kw):
    """Gọi thẳng, bắt ngoại lệ (mã cũ không có starts=, _gen…): trả (ok, giá trị hay lỗi)."""
    try:
        return True, fn(*a, **kw)
    except BaseException as e:  # noqa: BLE001
        return False, repr(e)


def gen(k):
    g = getattr(runner, "_gen", None)
    return g(k) if g else None


def lanh_roi_bo(lock: str, bo, ten: str) -> None:
    """Khoá lạnh (chưa có mục đệm) đang có lượt đọc; `bo()` bỏ đệm; lượt đó về sau không được ghi, lần đọc kế gọi func lần 2."""
    k = "pay|" + lock
    c = Cham({"v": "cu"})
    r = nen(runner.memo, lock, 60, c)
    c.vao.wait(CHO)
    ok_bo, loi = thu(bo)
    c.di.set()
    r["t"].join(CHO)
    check(f"{ten}: request đang chờ vẫn nhận kết quả lượt của nó", r.get("ra") == {"v": "cu"}, r)
    check(f"{ten}: lượt đọc bắt đầu trước khi bỏ đệm không ghi bản cũ vào đệm", ok_bo and k not in runner.memory, [loi, runner.memory.get(k)])
    n = Nhanh({"v": "moi"})
    ra = runner.memo(lock, 60, n)
    check(f"{ten}: lần đọc kế gọi lệnh đọc lần nữa, nhận bản mới", n.goi == 1 and ra == {"v": "moi"}, [n.goi, ra])


def am_roi_bo(lock: str, bo, ten: str) -> None:
    """Khoá ấm (đã có mục đệm), Refresh (new=True) đang bay; `bo()` bỏ đệm; lượt Refresh không được ghi lại."""
    k = "pay|" + lock
    runner.memo(lock, 60, Nhanh({"v": "dau"}))
    c = Cham({"v": "cu"})
    r = nen(runner.memo, lock, 60, c, new=True)
    c.vao.wait(CHO)
    ok_bo, loi = thu(bo)
    c.di.set()
    r["t"].join(CHO)
    check(f"{ten}: Refresh đang bay về sau khi bỏ đệm không ghi bản cũ", ok_bo and k not in runner.memory, [loi, runner.memory.get(k)])
    n = Nhanh({"v": "moi"})
    check(f"{ten}: lần đọc kế gọi lệnh đọc lần nữa", runner.memo(lock, 60, n) == {"v": "moi"} and n.goi == 1, n.goi)


# ── 1. delete_buffer thường, khoá lạnh và khoá ấm
lanh_roi_bo("a-lanh", lambda: runner.delete_buffer("a-lanh"), "delete_buffer khoá lạnh")
am_roi_bo("a-am", lambda: runner.delete_buffer("a-am"), "delete_buffer khoá ấm")


# ── 2. pop thẳng theo tiền tố (mẫu drop_details), clear thẳng (Setup), del khi khoá vắng
def pop_tien_to(tien: str):
    for k in list(runner.memory):
        if k.startswith("pay|" + tien):
            runner.memory.pop(k, None)


am_roi_bo("b-pop:1", lambda: pop_tien_to("b-pop:"), "pop thẳng theo tiền tố")
am_roi_bo("b-clear", lambda: runner.memory.clear(), "runner.memory.clear()")
lanh_roi_bo("b-clear-lanh", lambda: runner.memory.clear(), "clear() khoá lạnh")


def del_vang():
    try:
        del runner.memory["pay|b-del"]
    except KeyError:
        pass  # dict trả KeyError khi vắng như cũ; thế hệ vẫn phải tăng (E-L4)


lanh_roi_bo("b-del", del_vang, "del memory[k] khi khoá vắng")
lanh_roi_bo("b-pop-vang", lambda: runner.memory.pop("pay|b-pop-vang", None), "memory.pop(k) khi khoá vắng")


# ── 3. E-L1, E-L4: khoá lạnh đang bay, bỏ theo tiền tố, every, starts+every, drop_memory
lanh_roi_bo("c-tien:x", lambda: runner.delete_buffer("c-tien:", starts=True), "delete_buffer(starts=True) khoá lạnh")
lanh_roi_bo("c-moi", lambda: runner.delete_buffer("c-moi", every=True), "delete_buffer(every=True) khoá lạnh")
lanh_roi_bo("c-cum:y", lambda: runner.delete_buffer("c-cum:", starts=True, every=True), "delete_buffer(starts=True, every=True) khoá lạnh")
lanh_roi_bo("c-drop", lambda: owner.forget("pay"), "owner.forget → drop_memory(Project) khoá lạnh")

runner.memo("c-khac", 60, Nhanh({"v": "khac"}))
c = Cham({"v": "x"})
r = nen(runner.memo, "c-hep:1", 60, c)
c.vao.wait(CHO)
thu(runner.delete_buffer, "c-hep:", starts=True)
check("starts=True không đụng khoá không khớp tiền tố", runner.memory.get("pay|c-khac", (0, None))[1] == {"v": "khac"}, runner.memory.get("pay|c-khac"))
c.di.set()
r["t"].join(CHO)


# ── 4. E-L2: lượt LỖI của thế hệ cũ về sau khi đã có mục thế hệ mới → mục mới còn; new=True sau bỏ đệm không gộp lượt cũ
k = "pay|d-loi"
a = Cham({"loi": "GitLab returned an unexpected error.", "kieu": "loi"})
ra_a = nen(runner.memo, "d-loi", 60, a)
a.vao.wait(CHO)
runner.delete_buffer("d-loi")
b = Nhanh({"v": "the-he-moi"})
ra_b = nen(runner.memo, "d-loi", 60, b, new=True)
ra_b["t"].join(2)  # mã cũ: b gộp vào lượt a, chỉ xong khi a xong
b_xong_truoc = not ra_b["t"].is_alive()
a.di.set()
ra_a["t"].join(CHO)
ra_b["t"].join(CHO)
check("new=True đến sau delete_buffer không gộp lượt cũ: lệnh đọc mới được gọi (2 lời gọi)", b.goi == 1 and a.goi == 1, [a.goi, b.goi])
check("new=True đến sau delete_buffer nhận bản mới, không chờ lượt cũ", b_xong_truoc and ra_b.get("ra") == {"v": "the-he-moi"}, ra_b)
check("lượt lỗi thế hệ cũ vẫn trả lỗi cho request của nó", isinstance(ra_a.get("ra"), dict) and ra_a["ra"].get("loi"), ra_a)
check("lượt lỗi thế hệ cũ về sau không xoá mục của thế hệ mới (E-L2)", runner.memory.get(k, (0, None))[1] == {"v": "the-he-moi"}, runner.memory.get(k))


# ── 5. E-L5: clear/pop tự lấy du_an.guard; _settle so thế hệ và ghi trong cùng một `with du_an.guard`
for ten, goi in (("clear()", lambda: runner.memory.clear()), ("pop(k)", lambda: runner.memory.pop("pay|e-khoa", None))):
    xong = threading.Event()
    with du_an.guard:
        t = threading.Thread(target=lambda: (goi(), xong.set()), daemon=True)
        t.start()
        cho_khoa = not xong.wait(0.3)  # còn giữ guard thì luồng kia phải đứng chờ
    t.join(CHO)
    check(f"{ten} từ luồng không giữ khoá tự lấy du_an.guard (đứng chờ khi guard đang bị giữ)", cho_khoa and xong.is_set(), [cho_khoa, xong.is_set()])


def settle_cung_khoi() -> bool:
    cay = ast.parse((G / "cau/runner.py").read_text(encoding="utf-8"))
    for f in ast.walk(cay):
        if isinstance(f, ast.FunctionDef) and f.name == "_settle":
            for w in ast.walk(f):
                if isinstance(w, ast.With) and any(ast.unparse(i.context_expr) == "du_an.guard" for i in w.items):
                    goi_gen = any(isinstance(n, ast.Call) and ast.unparse(n.func) == "_gen" for n in ast.walk(w))
                    ghi = any(isinstance(n, ast.Assign) and any(ast.unparse(t).startswith("memory[") for t in n.targets) for n in ast.walk(w))
                    if goi_gen and ghi:
                        return True
    return False


check("_settle so thế hệ (_gen) và ghi memory[k] trong cùng một khối du_an.guard (ast)", settle_cung_khoi())


# ── 6. chốt chống lùi: hai request cùng thế hệ, cùng khoá, cùng lúc → 1 lời gọi
c = Cham({"v": "mot"})
r1 = nen(runner.memo, "f-gop", 60, c)
c.vao.wait(CHO)
r2 = nen(runner.memo, "f-gop", 60, c)
time.sleep(0.05)  # chỉ để r2 kịp vào hàng chờ; cổng là số lời gọi
c.di.set()
r1["t"].join(CHO)
r2["t"].join(CHO)
check("hai request cùng thế hệ cùng lúc gộp làm 1 lời gọi", c.goi == 1 and r1.get("ra") == r2.get("ra") == {"v": "mot"}, [c.goi, r1, r2])


# ── 7. lượt nền cu_toi_da về sau delete_buffer không ghi đè
k = "pay|g-nen"
runner.memo("g-nen", 0, Nhanh({"v": "dau"}), cu_toi_da=300)  # hết hạn ngay, còn trong cửa sổ cũ tối đa
c = Cham({"v": "nen-cu"})
ra = runner.memo("g-nen", 60, c, cu_toi_da=300)
check("cu_toi_da trả bản cũ ngay và làm mới ở nền", isinstance(ra, dict) and ra.get("cu") is True, ra)
c.vao.wait(CHO)
runner.delete_buffer("g-nen")
c.di.set()
han = time.monotonic() + CHO
while k in runner._refreshing and time.monotonic() < han:
    time.sleep(0.01)
check("lượt làm mới nền về sau delete_buffer không ghi bản cũ vào đệm", k not in runner.memory and k not in runner._refreshing, runner.memory.get(k))


# ── 8. E-L3: lượt dẫn bị Cancel; người chờ không huỷ đọc lại ở thế hệ hiện tại, ghi được đệm; không treo
k = "pay|h-huy"
dan = Cham(dict(runner.STOPPED_READ))
cho = Nhanh({"v": "doc-lai"})


def voi_tac_vu(id, fn, *a, **kw):
    with runner.task(id):
        return fn(*a, **kw)


r_dan = nen(voi_tac_vu, "dan-aaaaaaaa", runner.memo, "h-huy", 60, dan)
dan.vao.wait(CHO)
r_cho = nen(voi_tac_vu, "cho-bbbbbbbb", runner.memo, "h-huy", 60, cho)
time.sleep(0.15)  # để người chờ kịp gộp vào lượt dẫn; cổng là số lời gọi và mục đệm
runner.delete_buffer("h-huy")
dan.di.set()
r_dan["t"].join(CHO)
r_cho["t"].join(CHO)
check("người chờ lượt bị Cancel không treo, đọc lại và nhận bản của mình", not r_cho["t"].is_alive() and r_cho.get("ra") == {"v": "doc-lai"} and cho.goi == 1, [r_cho, cho.goi])
check("lượt đọc lại sau Cancel lấy thế hệ hiện tại nên được ghi đệm (E-L3)", runner.memory.get(k, (0, None))[1] == {"v": "doc-lai"}, runner.memory.get(k))
check("lượt dẫn bị Cancel nhận huy", isinstance(r_dan.get("ra"), dict) and r_dan["ra"].get("huy"), r_dan)


# ── 9. E-L6: thế hệ không giảm, không bị dọn
k = "pay|i-gen"
g0 = gen(k)
runner.memo("i-gen", 60, Nhanh({"v": 1}))
owner.forget("pay")  # đường thật của drop_memory (@owner.on_change)
g1 = gen(k)
runner.memory.clear()
g2 = gen(k)
runner.delete_buffer("i-gen")
g3 = gen(k)
check("thế hệ tăng sau drop_memory, clear, delete_buffer và không giảm (E-L6)", None not in (g0, g1, g2, g3) and g0 < g1 < g2 < g3, [g0, g1, g2, g3])
check("drop_memory không dọn _the_he", k in getattr(runner, "_the_he", {}), sorted(getattr(runner, "_the_he", {}))[:5])
g4 = gen("tool|i-gen")
runner.memory.clear()
check("clear tăng thế hệ cả khoá chưa từng thấy", g4 is not None and gen("tool|i-gen") > g4, [g4, gen("tool|i-gen")])


# ── 10. hợp đồng với bên dùng (Argo argo.py single_flight, sm_midnight.py và tac_vu.py đọc _flights f[0])
check("chữ ký single_flight vẫn (k, version, func)", list(inspect.signature(runner.single_flight).parameters) == ["k", "version", "func"], str(inspect.signature(runner.single_flight)))
check("runner.memory vẫn là dict", isinstance(runner.memory, dict))
c = Cham({"v": "j"})
r = nen(runner.memo, "j-hd", 60, c)
c.vao.wait(CHO)
with runner._flights_lock:
    khoa = list(runner._flights)
check("khoá của lượt trong _flights giữ khoá đệm ở vị trí 0", any(f[0] == "pay|j-hd" for f in khoa), khoa)
c.di.set()
r["t"].join(CHO)
ok, v = thu(runner.single_flight, "pay|j-sf", 1, lambda: 42)
check("single_flight gọi thẳng như Argo vẫn trả giá trị thô", ok and v == 42, v)
runner.memory["pay|j-set"] = (time.time() + 60, "x")
check("ghi và get của dict như cũ (Argo)", runner.memory.get("pay|j-set", (0, None))[1] == "x" and runner.memory.setdefault("pay|j-set", None)[1] == "x")

for e in _mo:
    e.set()
check("không còn lượt treo", not runner._flights, list(runner._flights))
print(("HONG " if sai else "XANH ") + f"dem_the_he: {sai} check hỏng", flush=True)
sys.exit(1 if sai else 0)
