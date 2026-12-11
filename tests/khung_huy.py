#!/usr/bin/env python3
"""AC-486 (D-104, FR-266): cầu của Khung không ghi sai khi tác vụ bị huỷ.

    python3 tests/khung_huy.py

Sổ tác vụ thật (runner.task, runner.cancel, runner.cancelled); runner.run, run_live, aws.run_sm, scan_code là đồ giả.
HOME, nhật ký, Keychain trong thư mục tạm: không gọi mạng, không chạy skill.
"""
import json
import os
import sys
import tempfile
import threading
import time
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-huy-"))
(T / "goc").mkdir()
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), AWS_CONFIG_FILE=str(T / "aws/config"), CAU_MA_TEP=str(T / "cfg/ma.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))
import du_an  # noqa: E402
from cau import activity, connections as K, project as P, runner  # noqa: E402
from nguon.aws import client as aws  # noqa: E402

sai = 0


def check(ten: str, ok, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + "AC-486 " + ten + ("" if ok else f"  ({json.dumps(them, ensure_ascii=False, default=str)[:400]})"), flush=True)
    sai += not ok


n = [0]


def new_id() -> str:
    n[0] += 1
    return f"khung-huy-{n[0]:04d}"


# 1. write_res: rc xét trước classify
check("write_res(130) là huy", activity.write_res(130, "") == "huy", activity.write_res(130, ""))
check("write_res(131) là khong_ro, kể cả khi đầu ra có JIG_LOI", activity.write_res(131, "") == "khong_ro"
      and activity.write_res(131, 'JIG_LOI {"kieu": "quyen", "ma": 403}\nHTTP 403') == "khong_ro", activity.write_res(131, "JIG_LOI"))
check("write_res(0) vẫn là ok, quá giờ vẫn khong_ro", activity.write_res(0, "") == "ok" and activity.write_res(124, "") == "khong_ro")

# 2. setup_check bị huỷ: không note, state và checked_at giữ nguyên; _check không ra «Token is missing…»
notes = []
real_note = K.note
K.note = lambda *a: (notes.append(a), real_note(*a))
K.note("gitlab", True)
notes.clear()
before = (dict(K.state["gitlab"]), K.checked_at["gitlab"])
runner.run = lambda *a, **k: (131, "")
k = K.setup_check("gitlab")
check("setup_check bị huỷ (rc 131) trả huy, không gọi note", k.get("huy") and notes == [], [k, notes])
check("state và checked_at của dịch vụ giữ nguyên", (K.state["gitlab"], K.checked_at["gitlab"]) == before, K.state)
check("_check bị huỷ không ra «Token is missing…»", "Token" not in K._check("gitlab").get("loi", ""), K._check("gitlab"))
runner.run = lambda *a, **k: (130, "")
check("try_token bị huỷ trước khi gửi trả nguyên kết quả huỷ", K.try_token("gitlab", "GITLAB_TOKEN", "x").get("huy"))
id = new_id()
runner.run = lambda *a, **k: (runner.cancel(id), (0, ""))[1]  # Cancel tới lúc skill vừa thoát: rc 0, đầu ra cụt
with runner.task(id):
    k = K.setup_check("gitlab")
check("tác vụ bị huỷ mà rc 0 (đầu ra cụt): vẫn là huy, không note", k.get("huy") and notes == [], [k, notes])

# 3. Hai luồng cùng setup_check('gitlab'): lượt chính bị huỷ, người chờ ké tự kiểm lại một lần rồi note
calls = []
waiter_in = threading.Event()
main_id = new_id()


def fake_run(*a, **kw):
    calls.append(runner.task_id())
    if len(calls) == 1:
        waiter_in.wait(5)
        time.sleep(0.2)  # người chờ ké đã vào job["xong"].wait()
        runner.cancel(main_id)
        return 131, ""
    return 0, '{"ok": true}'


runner.run = fake_run
res = {}


def main():
    with runner.task(main_id):
        res["main"] = K.setup_check("gitlab")


def waiter():
    while not K.busy.get("gitlab"):
        time.sleep(0.01)
    waiter_in.set()
    res["ke"] = K.setup_check("gitlab")


ts = [threading.Thread(target=main), threading.Thread(target=waiter)]
for t in ts:
    t.start()
for t in ts:
    t.join(10)
check("lượt chính bị huỷ trả huy", (res.get("main") or {}).get("huy"), res)
check("người chờ ké không nhận huy: tự kiểm lần hai và nhận kết quả thường", (res.get("ke") or {}).get("ok") and not res["ke"].get("huy") and len(calls) == 2, [res, calls])
check("người chờ ké note kết quả của mình (một lần, ok)", notes == [("gitlab", True, "")] and K.state["gitlab"]["tt"] == "ok", notes)
check("không còn lượt kiểm treo trong busy", "gitlab" not in K.busy, K.busy)
K.note = real_note

# 4. rescan bị huỷ: quét trả một phần không có loi, không store_khuon, không log_event
stored, logged = [], []
real = {x: getattr(du_an, x) for x in ("current", "store_khuon", "find")}
real_log, real_scan, real_busy, real_store_rows = activity.log_event, P.scan_code, P.busy, P.store_rows
du_an.current = lambda: {"ma": "thu", "ten": "Thu", "repos": {"a": {"gitlab": "g/a"}, "b": {"gitlab": "g/b"}}}
du_an.store_khuon = lambda *a: (stored.append(a), True)[1]
activity.log_event = lambda *a: logged.append(a)
P.busy = lambda code: None
id = new_id()


def scan_cut(paths, line=lambda x: None, started=None):
    runner.cancel(id)  # Cancel giữa lượt quét: repo a đã xong, b chưa
    return {"repos": {"a": {"muc": "co_the", "khuon": "node"}}, "tong": {"dem": {"co_the": 1}}}


P.scan_code = scan_cut
with runner.task(id):
    k = P.rescan()
check("rescan bị huỷ trả huy, «Nothing was changed.»", k.get("huy") and k.get("loi") == "Cancelled. Nothing was changed.", k)
check("rescan bị huỷ không store_khuon, không log_event DU-AN", stored == [] and not [x for x in logged if x[:1] == ("DU-AN",)], [stored, logged])
P.scan_code = lambda paths, line=lambda x: None, started=None: {"repos": {"a": {"muc": "co_the", "khuon": "node"}}, "tong": {"dem": {"co_the": 1}}}
k = P.rescan()
check("đối chứng: rescan không bị huỷ thì ghi khuôn", k.get("ok") and len(stored) == 1, [k, stored])

# 5. sm_done bị huỷ: aws.measured không đổi
P.last_scan.clear()
P.last_scan.update({"a": {"repo": "a"}})
aws.measured["sit"] = {"aeh-sit"}
id = new_id()
aws.run_sm = lambda *a, **kw: (runner.cancel(id), (131, ""))[1]
with runner.task(id):
    k = P.sm_done("sit", "", "thu")
check("sm_done locate bị huỷ trả huy, measured giữ profile đã đo", k.get("huy") and aws.measured["sit"] == {"aeh-sit"}, [k, dict(aws.measured)])
aws.run_sm = lambda *a, **kw: (131, "")
k = P.sm_done("sit", "aeh-sit", "thu")
check("sm_done match bị huỷ (rc 131) trả huy, không đọc tệp kết quả", k.get("huy") and k.get("loi") == "Cancelled.", k)
aws.run_sm = lambda *a, **kw: (1, "")
k = P.sm_done("sit", "", "thu")
check("đối chứng: locate không bị huỷ mà không khớp thì measured thành rỗng", aws.measured["sit"] == set(), dict(aws.measured))

# 6. searched bị huỷ; Find đã keep Project thì quét chạy nốt dù tác vụ bị huỷ
runner.run_live = lambda *a, **kw: (131, "", "")
id = new_id()
with runner.task(id):
    k = P.searched("https://gitlab.example/g", "khunghuy01")
f = P.find_of("khunghuy01")
check("searched rc 131 trả huy:True và dừng lượt Find", k.get("huy") and k.get("loi") == "Cancelled." and f.stopped, [k, f.stopped])
runner.run_live = lambda *a, **kw: (0, '{"hang": []}', "")
id = new_id()
runner.cancel(id)
with runner.task(id):
    k = P.searched("https://gitlab.example/g", "khunghuy02")
check("searched: tác vụ đã huỷ (cancelled) mà rc 0 vẫn trả huy", k.get("huy") and P.find_of("khunghuy02").stopped, k)

rows_saved, seen_task = [], []
P.store_rows = lambda code, rows: rows_saved.append((code, rows))
id = new_id()
go = threading.Event()


def scan_slow(paths, line=lambda x: None, started=None):
    go.wait(5)
    seen_task.append(runner.task_id())
    if runner.cancelled():  # quét chạy trong tác vụ đã huỷ: tiến trình bị giết, chỉ còn phần đã xong
        return {"loi": "Could not scan the code", "repos": {"a": {"muc": "chua_danh_gia"}, "b": {"muc": "chua_danh_gia"}}, "tong": {"dem": {}}}
    return {"repos": {"a": {"muc": "co_the"}, "b": {"muc": "khong"}}, "tong": {"dem": {"co_the": 1}}}


P.scan_code = scan_slow
f = P.Find()
f.keep("thu", {"a", "b"})
with runner.task(id):
    f.scan({"a": "g/a", "b": "g/b"})
runner.cancel(id)
go.set()
f.thread.join(5)
check("Find: quét mã chạy ngoài tác vụ (task(\"\"))", seen_task == [""], seen_task)
check("Find đã keep Project, tác vụ bị huỷ: quét chạy nốt và ghi khuôn đủ, không cụt",
      rows_saved == [("thu", {"a": {"muc": "co_the"}, "b": {"muc": "khong"}})], rows_saved)

for x, v in real.items():
    setattr(du_an, x, v)
activity.log_event, P.scan_code, P.busy, P.store_rows = real_log, real_scan, real_busy, real_store_rows
print(f"\n{'Hỏng ' + str(sai) if sai else 'Đạt hết'}")
sys.exit(1 if sai else 0)
