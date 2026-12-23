#!/usr/bin/env python3
"""ghi_bo_dem_bang.py — AC-744 (P5 tech-debt): ghi Jenkins xong (trigger trong run_batch, auto-approve, Replay, Restart from Stage) thì
Refresh bảng Status (client.status_table(new=True)) mở lượt `bang` MỚI, không gộp vào lượt `bang` đã chạy từ trước POST.

    python3 man/jenkins/tests/ghi_bo_dem_bang.py

Đảm bảo: Refresh ngay sau Trigger / Rebuild (đi qua run_batch) / Replay / Retrigger Helm / auto-approve thấy build mới; lượt đọc cũ
xong muộn không ghi đè đệm. Lỗi rõ (401, 403) không bỏ đệm; Không rõ kết quả (quá giờ, Cancel 131) có bỏ.
Mất nếu không chạy: Refresh sau ghi trả lại bảng trước POST mà không ai thấy (chỉ lộ khi Jenkins chậm).

Falsifier (đỏ trên mã trước AC-744): lượt `bang` A giữ ở Event; ghi xảy ra; Refresh B phải xong trong 2 s với bảng lượt 2 và
status_table(False) sau khi A xong vẫn trả lượt 2. Mã cũ: B gộp vào A (chờ hết trần 2 s, nhận lượt 1).
Không trễ thật để chứng minh: Event + đếm lượt `bang`; trần 2 s chỉ tốn khi đỏ.
In-process: runner.run và wf.run thay bằng giả theo tên lệnh; mã màn, runner.memo, delete_buffer thật. HOME tạm, không mạng.
"""
import json
import os
import sys
import tempfile
import threading
from pathlib import Path

T = Path(tempfile.mkdtemp(prefix="jig-ac744-"))
GOC = T / "goc"
GOC.mkdir()
(GOC / "du-an.json").write_text(json.dumps({"dang": "pay", "ds": [{"ma": "pay", "ten": "Pay", "sm_tag": "pay", "doi_chieu": False, "gitlab_nhom": "aeh/pay",
                                                                    "envs": ["SIT", "PT", "UAT"], "repos": {"api": {"nhom": "svc", "jenkins": "AEH/pay/{env}/api", "gitlab": "aeh/pay/api"}}}]}),
                               encoding="utf-8")
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(GOC), CAU_PORT="8744", CAU_MA_TEP=str(T / "ma.json"), CAU_NHAT_KY=str(T / "n.log"),
                  CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_TO_CHUC_TEP=str(T / "to-chuc.json"))
for k in ("JENKINS_PROD_URL", "JIG_DU_AN"):
    os.environ.pop(k, None)
sys.path.insert(0, str(Path(__file__).resolve().parents[3]))

import du_an  # noqa: E402
from cau import runner  # noqa: E402
from man.jenkins.cau import jenkins as JK  # noqa: E402
from nguon.jenkins import client as CJ, wf  # noqa: E402

P = "pay"
TRAN = 2.0  # giây: chỉ tốn khi đỏ (B gộp vào A)
OK_TRIGGER = (0, "✅ api  ref=x  sha=y  →  RC_TAG=v1  |  SIT: OK\nbuild: https://jk.np.x/job/AEH/job/pay/job/SIT/job/api/8/\n")
bad = 0


def check(ten: str, ok: bool, them=None) -> None:
    global bad
    print(("ok   " if ok else "HONG ") + "AC-744 " + ten + ("" if ok else "  " + json.dumps(them, ensure_ascii=False, default=str)[:600]))
    bad += not ok


class Gia:
    """Đáp giả theo lệnh. `bang`: trả số lượt; lượt số `giu_lan` dừng ở `giu` (Event) và báo `vao`."""
    lock = threading.Lock()
    bang = 0
    giu_lan = 0
    giu = threading.Event()
    vao = threading.Event()
    trigger = OK_TRIGGER
    approve = (0, "approved")
    trong_approve = None  # hàm gọi bên trong autoapprove giả (đọc bảng giữa chừng lệnh ghi)
    wf = (0, '{"http": 200, "truoc": 7}')


def run_gia(*a, **kw):
    cmd = a[0]
    if cmd == "bang":
        with Gia.lock:
            Gia.bang += 1
            n = Gia.bang
        if n == Gia.giu_lan:
            Gia.vao.set()
            Gia.giu.wait(10)
        return 0, json.dumps({"lan": n})
    if cmd == "gate":
        return 0, "✅ api  ref=x  sha=y  →  RC_TAG=v1  |  OK\n"
    if cmd == "trigger":
        return Gia.trigger
    if cmd == "autoapprove":
        if Gia.trong_approve:
            Gia.trong_approve()
        return Gia.approve
    if cmd == "watch":
        return 0, "done\n"
    raise AssertionError("lệnh lạ " + cmd)


runner.run = run_gia
wf.run = lambda *a, **kw: Gia.wf
JK.save_jobs = lambda *a: None


def lan(k) -> int:
    return k.get("bang", {}).get("lan", -1) if isinstance(k, dict) else -1


def batch(env: str) -> None:
    with du_an.scope(P):
        JK.job_lock.acquire()
        JK.jobs["v"] = {"log": "", "trang_thai": "dang_chay", "du_an": P}
        JK.run_batch("v", {"env": env, "specs": ["api:v1"], "muc": [{"ten": "api", "params": ["RC_TAG=v1"], "gate": ["RC_TAG=v1"], "dich": "v1"}]})


def in_scope(f):
    def g():
        with du_an.scope(P):
            return f()
    return g


def dua(ten: str, ghi, env: str = "") -> None:
    """Lượt bang A treo từ trước ghi; sau ghi Refresh B phải mở lượt mới (không gộp A) và A xong muộn không vào đệm."""
    with du_an.scope(P):
        runner.delete_buffer("bang", starts=True)  # dọn đệm của ca trước
    Gia.giu = threading.Event()
    Gia.vao = threading.Event()
    Gia.giu_lan = Gia.bang + 1
    n0 = Gia.bang
    ra: dict = {}
    ta = threading.Thread(target=lambda: ra.__setitem__("a", in_scope(lambda: CJ.status_table(False, env))()), daemon=True)
    ta.start()
    vao = Gia.vao.wait(5)
    ghi()
    tb = threading.Thread(target=lambda: ra.__setitem__("b", in_scope(lambda: CJ.status_table(True, env))()), daemon=True)
    tb.start()
    tb.join(TRAN)
    b_rieng = not tb.is_alive()
    Gia.giu.set()
    ta.join(5)
    tb.join(5)
    sau = in_scope(lambda: CJ.status_table(False, env))()
    k = "bang:" + env if env else "bang"
    check(f"{ten} [{k}]: Refresh sau ghi mở lượt mới, không chờ lượt trước POST", vao and b_rieng and lan(ra.get("b")) == n0 + 2,
          {"vao": vao, "b_xong_truoc_A": b_rieng, "b": lan(ra.get("b")), "mong": n0 + 2})
    check(f"{ten} [{k}]: lượt trước POST vẫn trả cho người chờ nó, không vào đệm", lan(ra.get("a")) == n0 + 1 and lan(sau) == n0 + 2 and Gia.bang == n0 + 2,
          {"a": lan(ra.get("a")), "sau": lan(sau), "so_luot": Gia.bang - n0})


def con_dem(ten: str, ghi, mong_bo: bool, env: str = "") -> None:
    """Đệm bang có sẵn; sau ghi, lượt đọc thường đọc lại (mong_bo) hay vẫn lấy đệm."""
    with du_an.scope(P):
        runner.delete_buffer("bang", starts=True)
        CJ.status_table(False, env)
        n0 = Gia.bang
    ghi()
    with du_an.scope(P):
        k = CJ.status_table(False, env)
    doc_lai = Gia.bang - n0
    check(f"{ten}: {'bỏ đệm bảng' if mong_bo else 'giữ đệm bảng'}", doc_lai == (1 if mong_bo else 0) and lan(k) == Gia.bang,
          {"doc_lai": doc_lai, "lan": lan(k)})


def dat(trigger=OK_TRIGGER, approve=(0, "approved"), wf_out=(0, '{"http": 200, "truoc": 7}'), trong=None):
    Gia.trigger, Gia.approve, Gia.wf, Gia.trong_approve = trigger, approve, wf_out, trong


# tiền đề: env của ca
check("tiền đề: SIT không gate, không chờ duyệt tay; UAT chờ duyệt tay; PT tự approve",
      "SIT" in du_an.NOT_APPROVABLE and "UAT" in du_an.MANUAL_APPROVE and "PT" in JK.AUTO_APPROVE and "PT" not in du_an.MANUAL_APPROVE,
      {"auto": sorted(JK.AUTO_APPROVE)})

# 1. Trigger (run_batch; Rebuild đi cùng đường): khoá mọi env và khoá một env
dat()
dua("trigger UAT", lambda: batch("UAT"))
dua("trigger UAT", lambda: batch("UAT"), env="SIT")
dua("trigger SIT (không gate)", lambda: batch("SIT"), env="SIT")
# 2. Replay, Retrigger Helm (Restart from Stage)
dua("replay_run rc=0", in_scope(lambda: wf.replay_run("https://jk.np.x/job/a/7/", "node {}")))
dua("restart_run rc=0", in_scope(lambda: wf.restart_run("https://jk.np.x/job/a/7/", "Helm Deploy")), env="UAT")

# 3. Không rõ kết quả: có thể đã POST → bỏ đệm
dat(trigger=(124, "Not finished after 90 s: trigger UAT\n"))
con_dem("trigger quá giờ (Không rõ kết quả)", lambda: batch("UAT"), True)
dat(trigger=(runner.HUY_DO, "cancelled\n"))
con_dem("trigger Cancel 131 (Không rõ kết quả)", lambda: batch("UAT"), True)
dat(wf_out=(124, "Not finished after 90 s: replay-chay x\n"))
con_dem("replay_run quá giờ", in_scope(lambda: wf.replay_run("https://jk.np.x/job/a/7/", "node {}")), True)
con_dem("restart_run quá giờ", in_scope(lambda: wf.restart_run("https://jk.np.x/job/a/7/", "Helm Deploy")), True, env="SIT")

# 4. Lỗi rõ: chưa POST được → đệm còn nguyên
for rc_out, ten in (((1, "ERROR: HTTP 403 Forbidden: /job/AEH/job/pay/job/UAT/job/api/buildWithParameters\n"), "403"),
                    ((1, "ERROR: HTTP 401 Unauthorized\n"), "401"), ((1, "ERROR: HTTP 500 Server Error\n"), "500")):
    dat(trigger=rc_out, wf_out=rc_out)
    con_dem(f"trigger lỗi rõ {ten}", lambda: batch("UAT"), False)
    con_dem(f"replay_run lỗi rõ {ten}", in_scope(lambda: wf.replay_run("https://jk.np.x/job/a/7/", "node {}")), False)
    con_dem(f"restart_run lỗi rõ {ten}", in_scope(lambda: wf.restart_run("https://jk.np.x/job/a/7/", "Helm Deploy")), False, env="UAT")
dat(wf_out=(0, "not json\n"))
con_dem("replay_run rc=0 không JSON (lỗi rõ)", in_scope(lambda: wf.replay_run("https://jk.np.x/job/a/7/", "node {}")), False)


# 5. Auto-approve (PT): trigger đã bỏ đệm; bảng đọc lại trong lúc approve chạy phải bị bỏ sau approve, rc 0 hay rc≠0
def trong_approve():
    with du_an.scope(P):
        CJ.status_table(False)
        trong_approve.n = Gia.bang


for rc in (0, 1):
    dat(approve=(rc, "approved\n" if rc == 0 else "ERROR: HTTP 500 at approve\n"), trong=trong_approve)
    batch("PT")
    with du_an.scope(P):
        k = CJ.status_table(False)
    check(f"autoapprove rc={rc}: bảng đọc giữa lúc approve bị bỏ sau approve", Gia.bang == trong_approve.n + 1 and lan(k) == Gia.bang,
          {"trong": trong_approve.n, "sau": lan(k), "trang_thai": JK.jobs["v"]["trang_thai"]})
dat()

print("\n" + ("XANH" if not bad else f"ĐỎ: {bad} mục hỏng"))
sys.exit(1 if bad else 0)
