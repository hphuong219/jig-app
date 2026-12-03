#!/usr/bin/env python3
"""memo_gop.py — FR-226: runner.memo gộp lượt đọc trùng khoá đang chạy (single-flight, AC-348); khoá khai cu_toi_da trả bản cũ ≤ 5 phút rồi làm mới nền (AC-349).

    python3 tests/memo_gop.py

Lệnh đọc là một tiến trình con thật (python3 ghi một dòng vào nhật ký rồi ngủ), để đếm đúng số tiến trình như nhật ký cầu.
Không gọi mạng: HOME, DEVOPS_TOOL_HOME trỏ vào thư mục tạm; hai Project «pay» và «tool».
"""
import atexit
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-gop-"))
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
from cau import runner  # noqa: E402

LOG = T / "con.log"
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:600] if not ok else ""), flush=True)
    sai += not ok


def con(ten: str, ngu: float = 0.5, loi: bool = False):
    """Lệnh đọc giả: một tiến trình con ghi tên vào nhật ký (như dòng `mr-ds` của cầu) rồi ngủ."""
    def f():
        subprocess.run([sys.executable, "-c", f"open({str(LOG)!r}, 'a').write({ten!r} + '\\n'); import time; time.sleep({ngu})"], check=True)
        return {"loi": "GitLab returned an unexpected error.", "kieu": "loi"} if loi else {"mr": [ten], "luc": time.time()}
    return f


def dem(ten: str) -> int:
    return LOG.read_text().splitlines().count(ten) if LOG.is_file() else 0


def song_song(n: int, goi, cach: float = 0.0) -> list:
    """n request cùng lúc (mỗi request một luồng như ThreadingHTTPServer); `goi(i)` trả kết quả của request i."""
    ra = [None] * n

    def chay(i):
        ra[i] = goi(i)
    ts = [threading.Thread(target=chay, args=(i,)) for i in range(n)]
    for t in ts:
        t.start()
        time.sleep(cach)
    for t in ts:
        t.join(10)
    return ra


# ── 1. hai request cùng khoá lúc đệm trống → một tiến trình con, cùng kết quả (falsifier của AC-348)
ra = song_song(2, lambda i: runner.memo("mr-ds", 60, con("mr-ds")))
check("AC-348", "2 request /git/mr/ds song song lúc đệm trống: nhật ký có đúng 1 tiến trình mr-ds", dem("mr-ds") == 1, dem("mr-ds"))
check("AC-348", "request gộp nhận đúng kết quả của lượt đang chạy", ra[0] is ra[1] and ra[0]["mr"] == ["mr-ds"], ra)
check("AC-348", "kết quả vào đệm như trước", runner.memory["pay|mr-ds"][1] is ra[0])
check("AC-348", "xong lượt thì không còn lượt treo", runner._flights == {}, list(runner._flights))
ra2 = song_song(8, lambda i: runner.memo("mr-ds", 60, con("mr-ds")))
check("AC-348", "đệm còn hạn: 8 request không mở thêm tiến trình nào", dem("mr-ds") == 1 and all(r is ra[0] for r in ra2), dem("mr-ds"))

# ── 2. moi=1 (Refresh) bỏ đệm nhưng gộp với lượt đang chạy; request thường đến sau cũng gộp
ra = song_song(3, lambda i: runner.memo("mr-ds", 60, con("mr-ds"), new=True), cach=0.1)
check("AC-348", "3 Refresh cùng lúc: đọc lại đúng 1 lần (gộp)", dem("mr-ds") == 2 and ra[0] is ra[1] is ra[2] and ra[0]["luc"] > runner.time.time() - 5, dem("mr-ds"))
runner.memory.pop("pay|mr-ds", None)
ra = song_song(2, lambda i: runner.memo("mr-ds", 60, con("mr-ds"), new=(i == 1)), cach=0.1)
check("AC-348", "lượt thường đang chạy, Refresh đến sau: gộp, không mở tiến trình thứ hai", dem("mr-ds") == 3 and ra[0] is ra[1], dem("mr-ds"))
ra = runner.memo("mr-ds", 60, con("mr-ds"), new=True)
check("AC-348", "Refresh lúc không có lượt nào đang chạy vẫn đọc đồng bộ, bỏ đệm còn hạn", dem("mr-ds") == 4 and ra["mr"] == ["mr-ds"], dem("mr-ds"))

# ── 3. khoá khác, Project khác không bị gộp
ra = song_song(2, lambda i: runner.memo(("mr-opened", "mr-merged")[i], 60, con(("mr-opened", "mr-merged")[i])))
check("AC-348", "hai khoá khác nhau chạy song song, mỗi khoá một tiến trình", dem("mr-opened") == 1 and dem("mr-merged") == 1, [dem("mr-opened"), dem("mr-merged")])


def theo_du_an(i):
    with du_an.scope(("pay", "tool")[i]):
        return runner.memo("mr-x", 60, con("mr-x"))


ra = song_song(2, theo_du_an)
check("AC-348", "cùng khoá ở hai Project: không gộp (đệm theo Project, FR-133)", dem("mr-x") == 2 and "pay|mr-x" in runner.memory and "tool|mr-x" in runner.memory, dem("mr-x"))

# ── 4. lỗi không đệm (FR-34, FR-135): mọi request gộp nhận lỗi, lần sau đọc lại
runner.memory["pay|mr-loi"] = (time.time() - 1, {"mr": ["cu"]})
runner.read_ok["pay|mr-loi"] = "09:00:00"
ra = song_song(3, lambda i: runner.memo("mr-loi", 60, con("mr-loi", loi=True)), cach=0.05)
check("AC-348", "lỗi: 3 request gộp vào 1 tiến trình, cả 3 nhận lỗi kèm doc_luc", dem("mr-loi") == 1 and all(r.get("kieu") == "loi" and r.get("doc_luc") == "09:00:00" for r in ra), [dem("mr-loi"), ra])
check("AC-348", "lỗi không vào đệm", "pay|mr-loi" not in runner.memory)
runner.memo("mr-loi", 60, con("mr-loi", loi=True))
check("AC-348", "lần mở sau lỗi đọc lại ngay", dem("mr-loi") == 2, dem("mr-loi"))


def no(i):
    def f():
        time.sleep(0.3)
        raise RuntimeError("hỏng giữa chừng")
    try:
        return runner.memo("mr-no", 60, f)
    except RuntimeError as e:
        return "no:" + str(e)


ra = song_song(2, no, cach=0.05)
check("AC-348", "lệnh đọc ném ngoại lệ: request gộp cũng nhận ngoại lệ, không treo, không đệm", ra == ["no:hỏng giữa chừng"] * 2 and runner._flights == {} and "pay|mr-no" not in runner.memory, ra)

# ── 5. Project đổi repo giữa lúc đọc: lượt cũ bị bỏ, request đến sau không gộp vào lượt cũ
ra = [None, None]


def cu():
    ra[0] = runner.memo("mr-doi", 60, con("mr-doi", 0.6))


t = threading.Thread(target=cu)
t.start()
time.sleep(0.2)
runner.after_project_switch("pay")
ra[1] = runner.memo("mr-doi", 60, con("mr-doi", 0.1))
t.join(10)
check("AC-348", "đổi repo giữa lúc đọc: lượt cũ trả doi_du_an, request sau đọc riêng và vào đệm", (ra[0] or {}).get("doi_du_an") and ra[1].get("mr") == ["mr-doi"] and dem("mr-doi") == 2
      and runner.memory["pay|mr-doi"][1] is ra[1], [ra, dem("mr-doi")])
check("AC-348", "không còn lượt treo sau mọi phép thử", runner._flights == {}, list(runner._flights))

# ── 6. AC-349: khoá khai cu_toi_da — đệm hết hạn ≤ 5 phút trả ngay bản cũ kèm doc_luc, làm mới nền đúng 1 lượt


def cho_nen(k: str, han: float = 5.0) -> None:
    """Chờ lượt làm mới nền của khoá xong (không vòng chờ tiến trình: hỏi thẳng runner)."""
    het = time.time() + han
    while (k in runner._refreshing or any(f[0] == k for f in runner._flights)) and time.time() < het:
        time.sleep(0.02)


CU = {"mr": ["cu"], "luc": "09:00:00"}
runner.memory["pay|mr-opened"] = (time.time() - 25, CU)  # hết hạn 25 s trước, như mở lại màn Git sau 45 s
runner.read_ok["pay|mr-opened"] = "09:00:00"
n0 = dem("mr-opened")
t0 = time.time()
ra = song_song(3, lambda i: runner.memo("mr-opened", 20, con("mr-opened", 0.4), cu_toi_da=300))
ms = (time.time() - t0) * 1000
check("AC-349", "đệm hết hạn 25 s: 3 request trả ngay bản cũ (< 50 ms tính cả luồng), kèm doc_luc và cu", ms < 50 and all(r["mr"] == ["cu"] and r["doc_luc"] == "09:00:00" and r["cu"] for r in ra), [ms, ra])
check("AC-349", "bản cũ trả ra là bản chép: đệm không bị gắn doc_luc", "doc_luc" not in CU and runner.memory["pay|mr-opened"][1] is CU)
lai = runner.memo("mr-opened", 20, con("mr-opened", 0.4), new=True)
cho_nen("pay|mr-opened")
check("AC-349", "đúng 1 lượt làm mới nền, Refresh đến lúc đó gộp vào lượt nền (moi=1 vẫn đọc đồng bộ)", dem("mr-opened") == n0 + 1 and lai["mr"] == ["mr-opened"] and "cu" not in lai, [dem("mr-opened"), lai])
moi = runner.memory["pay|mr-opened"]
check("AC-349", "làm mới nền xong thì đệm có bản mới còn hạn, giờ đọc mới", moi[1]["mr"] == ["mr-opened"] and moi[0] > time.time() and runner.read_ok["pay|mr-opened"] != "09:00:00", moi)
ra = runner.memo("mr-opened", 20, con("mr-opened"), cu_toi_da=300)
check("AC-349", "lần đọc sau nhận bản mới từ đệm, không đọc thêm, không gắn cu", dem("mr-opened") == n0 + 1 and ra is moi[1], dem("mr-opened"))

runner.memory["pay|mr-opened"] = (time.time() - 301, CU)
ra = runner.memo("mr-opened", 20, con("mr-opened", 0.1), cu_toi_da=300)
check("AC-349", "đệm hết hạn quá 5 phút: đọc đồng bộ như cũ, không trả bản cũ", ra["mr"] == ["mr-opened"] and "cu" not in ra and dem("mr-opened") == n0 + 2, ra)

# lỗi nền: bản cũ đã trả kèm báo; lỗi không đệm, lần đọc sau đọc đồng bộ và báo lỗi (không che lỗi tới 5 phút)
runner.memory["pay|mr-closed"] = (time.time() - 5, CU)
runner.read_ok["pay|mr-closed"] = "09:00:00"
ra = runner.memo("mr-closed", 60, con("mr-closed", 0.2, loi=True), cu_toi_da=300)
check("AC-349", "lỗi GitLab lúc nền: lượt đó vẫn trả bản cũ kèm doc_luc, cu", ra["mr"] == ["cu"] and ra["cu"] and ra["doc_luc"] == "09:00:00", ra)
cho_nen("pay|mr-closed")
check("AC-349", "làm mới nền lỗi: bản cũ bị bỏ khỏi đệm, lỗi không vào đệm", "pay|mr-closed" not in runner.memory and dem("mr-closed") == 1)
ra = runner.memo("mr-closed", 60, con("mr-closed", 0.1, loi=True), cu_toi_da=300)
check("AC-349", "lần đọc sau báo lỗi kèm doc_luc, không trả bản cũ", ra.get("kieu") == "loi" and ra.get("doc_luc") == "09:00:00" and ra.get("mr") != ["cu"] and dem("mr-closed") == 2, ra)


def no_nen():
    raise RuntimeError("hỏng ở nền")


runner.memory["pay|mr-merged"] = (time.time() - 5, CU)
ra = runner.memo("mr-merged", 60, no_nen, cu_toi_da=300)
cho_nen("pay|mr-merged")
check("AC-349", "làm mới nền ném ngoại lệ: không treo, bỏ bản cũ, không còn lượt nền", ra["cu"] and "pay|mr-merged" not in runner.memory and runner._refreshing == set(), runner._refreshing)

# đổi repo lúc đang làm mới nền: kết quả nền bị bỏ, không ghi đệm
runner.memory["pay|mr-doi2"] = (time.time() - 5, CU)
runner.memo("mr-doi2", 60, con("mr-doi2", 0.4), cu_toi_da=300)
time.sleep(0.15)
runner.after_project_switch("pay")
cho_nen("pay|mr-doi2")
check("AC-349", "đổi repo giữa lúc làm mới nền: kết quả nền không vào đệm", "pay|mr-doi2" not in runner.memory, runner.memory.get("pay|mr-doi2"))

# khoá không khai cu_toi_da (vd Jenkins, mr của Waiting): giữ hành vi cũ — hết hạn là đọc đồng bộ
runner.memory["pay|bang"] = (time.time() - 5, CU)
ra = runner.memo("bang", 60, con("bang", 0.2))
check("AC-349", "khoá không khai cu_toi_da: hết hạn đọc đồng bộ, không trả bản cũ, không mở luồng nền", ra["mr"] == ["bang"] and "cu" not in ra and dem("bang") == 1 and runner._refreshing == set(), ra)
check("AC-349", "không còn lượt treo, lượt nền", runner._flights == {} and runner._refreshing == set(), [list(runner._flights), runner._refreshing])

print("sai", sai)
sys.exit(1 if sai else 0)
