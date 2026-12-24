#!/usr/bin/env python3
"""mr_gop.py — AC-281 (FR-188) phần cầu: Merge một và nhiều MR qua cầu thật, jenkins_cfm.py và gl_cmd.py thật, GitLab giả.
Squash và xoá nhánh nguồn được gửi (trang Midnight gửi một bộ cho cả lô, D-04; cầu vẫn nhận giá trị riêng từng mục); gõ nhánh đích; nhiều MR khác nhánh đích; không hỏi mã (Q-M2);
MR chưa merge được thì không gửi. Năm lý do khoá trên nút là luật của trang: man/git/tests/git_midnight.test.cjs.

    python3 man/git/tests/mr_gop.py
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import os  # noqa: E402

from gia_gitlab import SHA, bang_gl, chong_nhau, dat_gitlab, ghi, ghi_luc, kiem, loi_goi, mo_cau, moi_truong, mr, sai  # noqa: E402

T = moi_truong("mr-gop")
http, srv = mo_cau(T)
MERGE = lambda iid, **d: {"m": "PUT", "path": f"projects/5/merge_requests/{iid}/merge", "data": {"sha": [SHA], **{k: [v] for k, v in d.items()}}}

dat_gitlab(T, bang_gl([mr(1), mr(2, target_branch="main", squash=True), mr(3, draft=True, detailed_merge_status="draft_status")]))
c, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "main", "squash": True, "xoa_nhanh": False})
kiem("AC-281", "gõ sai nhánh đích: giữ hộp (giu), không gọi GitLab", d.get("giu") is True and "Type the target branch develop" in d.get("loi", "") and not ghi(T), [d, ghi(T)])
c, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "develop", "squash": True, "xoa_nhanh": False})
kiem("AC-281", "Merge một MR không hỏi mã: PUT …/merge kèm sha, squash=true, should_remove_source_branch=false", d.get("ok") is True and ghi(T) == [MERGE(1, squash="true", should_remove_source_branch="false")], [d, ghi(T)])
tt = [json.loads(x) for x in (T / "tt.jsonl").read_text().splitlines()]
kiem("AC-281", "Activity: merge-mr ghi nhánh và squash, delete-branch đã chọn", tt[-1]["thao_tac"] == "merge-mr" and tt[-1]["ghi_chu"] == "f/1 -> develop squash", tt[-1])
dat_gitlab(T, bang_gl([mr(1), mr(2, target_branch="main", squash=True), mr(3, draft=True, detailed_merge_status="draft_status")]))
c, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "develop"})
kiem("AC-281", "không gửi công tắc (trang 1.22): đường cũ, chỉ sha, giữ cài đặt của MR", d.get("ok") is True and ghi(T) == [{"m": "PUT", "path": "projects/5/merge_requests/1/merge", "data": {"sha": [SHA]}}], [d, ghi(T)])
dat_gitlab(T, bang_gl([mr(1), mr(2, target_branch="main", squash=True), mr(3, draft=True, detailed_merge_status="draft_status")]))
c, d = http("/mr/gop", {"pid": 5, "iid": 3, "sha": SHA, "dich": "develop", "squash": False, "xoa_nhanh": True})
kiem("AC-281", "MR nháp: không gửi, câu nháp", "draft" in d.get("loi", "") and not ghi(T), [d, ghi(T)])

# Nhiều MR khác nhánh đích (ca biên): gõ «develop, main»; cầu gửi đúng giá trị của từng mục (hợp đồng /mr/gop-nhieu)
c, d = http("/mr/gop-nhieu", {"muc": [{"pid": 5, "iid": 1, "sha": SHA}, {"pid": 5, "iid": 2, "sha": SHA}], "dich": "develop"})
kiem("AC-281", "ca biên: nhiều MR khác nhánh đích, gõ một nhánh: giữ hộp, đòi «develop, main»", d.get("giu") is True and d.get("loi") == "Type develop, main to merge." and not ghi(T), [d, ghi(T)])
c, d = http("/mr/gop-nhieu", {"muc": [{"pid": 5, "iid": 1, "sha": SHA, "squash": False, "xoa_nhanh": True}, {"pid": 5, "iid": 2, "sha": SHA, "squash": True, "xoa_nhanh": True}], "dich": "develop, main"})
kiem("AC-281", "mỗi mục gửi đúng squash, xoá nhánh của mục đó", [x.get("ok") for x in d.get("kq", [])] == [True, True]
     and ghi(T) == [MERGE(1, squash="false", should_remove_source_branch="true"), MERGE(2, squash="true", should_remove_source_branch="true")], [d, ghi(T)])
dat_gitlab(T, bang_gl([mr(1), mr(3, draft=True, detailed_merge_status="draft_status"), mr(4)]))
c, d = http("/mr/gop-nhieu", {"muc": [{"pid": 5, "iid": i, "sha": SHA, "squash": True, "xoa_nhanh": False} for i in (1, 3, 4)], "dich": "develop"})
kq = d.get("kq", [])
kiem("AC-281", "lần lượt theo thứ tự; dừng ở MR đầu tiên hỏng, MR sau không gửi", [bool(x.get("ok")) for x in kq] == [True, False, False] and kq[2].get("bo") is True
     and ghi(T) == [MERGE(1, squash="true", should_remove_source_branch="false")], [d, ghi(T)])
dat_gitlab(T, bang_gl([mr(1)]), http={"PUT projects/5/merge_requests/1/merge": [409, {"message": "SHA does not match HEAD"}]})
c, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "develop", "squash": False, "xoa_nhanh": True})
kiem("AC-281", "GitLab 409 lúc gửi: «New commits arrived, so nothing was merged.»", d.get("loi") == "New commits arrived, so nothing was merged. Review it again.", d)
dat_gitlab(T, bang_gl([mr(1, detailed_merge_status="mergeable", user={"can_merge": False})]))
c, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "develop", "squash": False, "xoa_nhanh": True})
kiem("AC-281", "tài khoản không có quyền merge: câu 1.22, không gửi", d.get("loi") == "GitLab does not let your account merge this merge request." and not ghi(T), [d, ghi(T)])
dat_gitlab(T, bang_gl([mr(1, detailed_merge_status="ci_still_running", head_pipeline={"status": "running"})]))
c, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "develop", "squash": False, "xoa_nhanh": True})
kiem("AC-281", "pipeline đang chạy: GitLab chưa cho merge, câu theo detailed_merge_status, không gửi", "pipeline is still running" in d.get("loi", "") and not ghi(T), [d, ghi(T)])
# AC-504 (FR-272): Merge, Merge nhiều kiểm trước chỉ các MR đã tick (gl_cmd.py mr-mot --kiem), không đọc danh sách nhóm, không đọc lại sau merge
NHOM = "groups/g%2Fpay/merge_requests"
dat_gitlab(T, bang_gl([mr(i) for i in range(1, 31)]))
c, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "develop", "squash": False, "xoa_nhanh": False})
g = loi_goi(T)
kiem("AC-504", f"merge 1 (30 MR mở): {len(g)} lời gọi ≤ 4 (chi tiết, approvals, PUT merge); không danh sách nhóm, không discussions",
     d.get("ok") is True and len(g) <= 4 and not [x for x in g if x.get("get", "").startswith(NHOM) or "discussions" in x.get("get", "")], [d, g])
dat_gitlab(T, bang_gl([mr(i) for i in range(1, 31)]))
c, d = http("/mr/gop-nhieu", {"muc": [{"pid": 5, "iid": i, "sha": SHA, "squash": False, "xoa_nhanh": False} for i in (1, 2, 3)], "dich": "develop"})
g = loi_goi(T)
kiem("AC-504", "merge nhiều 3 MR: một lượt kiểm trước (2 lời gọi mỗi MR), 3 PUT, MR thứ 2 và 3 đọc lại ngay trước khi gửi (2 lời gọi mỗi MR, AC-787); không danh sách nhóm",
     [x.get("ok") for x in d.get("kq", [])] == [True, True, True] and len(g) == 6 + 3 + 4 and not [x for x in g if x.get("get", "").startswith(NHOM)], [d, g])
dat_gitlab(T, bang_gl([mr(1), mr(2, draft=True, detailed_merge_status="draft_status"), mr(3)]))
c, d = http("/mr/gop-nhieu", {"muc": [{"pid": 5, "iid": i, "sha": SHA, "squash": False, "xoa_nhanh": False} for i in (1, 2, 3)], "dich": "develop"})
kq = d.get("kq", [])
kiem("AC-504", "merge nhiều, MR thứ 2 nháp: dừng ở MR 2, MR 3 không gửi «Not sent, because an earlier merge failed.»",
     [bool(x.get("ok")) for x in kq] == [True, False, False] and "draft" in kq[1].get("loi", "") and kq[2].get("loi") == "Not sent, because an earlier merge failed."
     and ghi(T) == [MERGE(1, squash="false", should_remove_source_branch="false")], [d, ghi(T)])
dat_gitlab(T, bang_gl([], merged=[mr(1, state="merged")]))
c, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "develop", "squash": False, "xoa_nhanh": False})
kiem("AC-504", "MR đã merge giữa lúc xem và lúc bấm: «This merge request is no longer open.», không gửi", d.get("loi") == "This merge request is no longer open." and not ghi(T), [d, ghi(T)])
b500 = bang_gl([mr(1)])
b500["projects/5/merge_requests/1"] = [500, None]
dat_gitlab(T, b500)
c, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "develop", "squash": False, "xoa_nhanh": False})
kiem("AC-504", "đọc chi tiết 500: «Jig could not read … nothing was merged.», không gửi",
     d.get("loi") == "Jig could not read this merge request from GitLab, so nothing was merged." and not ghi(T), [d, ghi(T)])
# AC-519: Approve gửi song song, Merge nhiều vẫn lần lượt (Q1-4b): PUT …/merge sau bắt đầu khi PUT trước đã trả
for cong_tac in ({"squash": False, "xoa_nhanh": False}, {}):
    dat_gitlab(T, bang_gl([mr(i) for i in range(1, 4)]))
    os.environ["GL_TRE"] = "0.2"
    c, d = http("/mr/gop-nhieu", {"muc": [{"pid": 5, "iid": i, "sha": SHA, **cong_tac} for i in (1, 2, 3)], "dich": "develop"})
    os.environ.pop("GL_TRE")
    w = ghi_luc(T)
    kiem("AC-519", f"merge nhiều 3 MR ({'gl_cmd mr-gop' if cong_tac else 'jenkins_cfm mr-gop'}): 3 PUT …/merge nối tiếp, không hai PUT chồng nhau, đúng thứ tự trang",
         [x.get("ok") for x in d.get("kq", [])] == [True, True, True] and len(w) == 3 and chong_nhau(w) == 1 and all(w[n + 1]["t0"] >= w[n]["t1"] for n in range(2))
         and [x["path"].split("/")[-2] for x in w] == ["1", "2", "3"], [d, w])
# AC-787: MR khác cái người dùng đang nhìn thì không gửi. GL_DOI: {đường GET: [n, thân]}, từ lần đọc thứ n của đường đó trả thân mới (n đếm trong HTTP_LOG).
ky = T / "goc/.skills/jenkins/scripts/jenkins.py"
ky.write_text(ky.read_text() + """
_get_goc = GitLab.get
def _get_doi(self, path):
    doi, tra = json.loads(os.environ.get("GL_DOI") or "{}"), _get_goc(self, path)
    if path not in doi: return tra
    lan = sum(1 for x in open(os.environ["HTTP_LOG"]) if json.loads(x).get("get") == path)
    return doi[path][1] if lan >= doi[path][0] else tra
GitLab.get = _get_doi
""")
CT = "projects/5/merge_requests/{}".format


def merge_doi(muc: list, doi: dict, dich: str = "develop") -> tuple[dict, list]:
    """Merge lô muc khi GitLab đổi theo doi giữa chừng. vd ([1, 2], {CT(2): [2, mr(2, sha="b")]}) → (câu trả lời, các iid đã gửi PUT)"""
    dat_gitlab(T, bang_gl([mr(i) for i in range(1, 5)]))
    os.environ["GL_DOI"] = json.dumps(doi)
    _, d = http("/mr/gop-nhieu", {"muc": [{"pid": 5, "iid": i, "sha": SHA, "squash": False, "xoa_nhanh": False, "pipeline": "success"} for i in muc], "dich": dich})
    os.environ.pop("GL_DOI")
    return d, [int(x["path"].split("/")[-2]) for x in ghi(T)]


for ten, moi, cau in (("commit", mr(3, sha="b" * 40), "New commits arrived"), ("pipeline", mr(3, head_pipeline={"id": 9, "status": "failed"}), "Pipeline is now failed (was passed)"),
                      ("nhánh đích", mr(3, target_branch="main"), "The target branch is now main")):
    d, da_gui = merge_doi([1, 2, 3, 4], {CT(3): [2, moi]})
    kq = d.get("kq", [])
    kiem("AC-787", f"lô: MR thứ 3 đổi {ten} sau lượt kiểm trước: hai MR đầu merge, MR 3 không gửi kèm lý do và hàng mới, MR 4 không gửi",
         da_gui == [1, 2] and kq[2].get("loi", "").startswith(cau) and (kq[2].get("mr") or {}).get("iid") == 3 and kq[3].get("bo") is True, [d, da_gui])
for hien, luc_gui, gui in (("success", "failed", False), ("success", "running", False), ("", "failed", False), ("running", "failed", False), ("failed", "failed", True), ("running", "success", True), ("", "", True), ("failed", None, True)):
    dat_gitlab(T, bang_gl([mr(1, head_pipeline={"id": 9, "status": luc_gui} if luc_gui else None)]))
    c, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "develop", "squash": False, "xoa_nhanh": False, "pipeline": hien})
    kiem("AC-787", f"đang hiện {hien or 'none'}, lúc gửi {luc_gui or 'none'}, GitLab cho merge: {'gửi' if gui else 'không gửi'}", bool(d.get("ok")) is gui and len(ghi(T)) == int(gui), [d, ghi(T)])
# AC-787: Lô chờ GitLab tính lại trạng thái merge, luôn so với điều người dùng đã xác nhận, có trần thời gian, dừng khi trang đã đi. Đồng hồ giả, trừ ca cuối
import socket  # noqa: E402
import threading  # noqa: E402
import time  # noqa: E402
import types  # noqa: E402

from man.git.cau import mr as cau_mr  # noqa: E402

TAM = {"detailed_merge_status": "checking"}
bo_truong = lambda iid, *ten, **k: {x: v for x, v in mr(iid, **k).items() if x not in ten}


def lo(bang: list, doi: dict | None = None, go: str = "develop", gui: float = 0, **muc) -> tuple[dict, list, float]:
    """Merge lô mọi MR của bang bằng đồng hồ giả. doi như merge_doi; go: chuỗi người dùng gõ; gui: có thì lệnh merge là giả, mỗi lệnh tốn chừng đó giây; muc: {iid: trường ghi đè của mục}.
    vd lo([mr(1), mr(2, **TAM)], {CT(2): [3, mr(2)]}) → (câu trả lời, [1, 2] là các MR đã gửi, số giây lô đã chạy)"""
    dat_gitlab(T, bang_gl(bang))
    os.environ["GL_DOI"] = json.dumps(doi or {})
    gio, that, accept = [0.0], cau_mr.time, cau_mr.gl.accept_mr  # chỉ thay đồng hồ của module này: vòng chờ tiến trình con cũng dùng time.sleep
    cau_mr.time = types.SimpleNamespace(time=time.time, sleep=lambda n: gio.__setitem__(0, gio[0] + n), monotonic=lambda: gio[0])
    da_gui = []
    if gui:
        cau_mr.gl.accept_mr = lambda pid, iid, *a: (da_gui.append(iid), gio.__setitem__(0, gio[0] + gui), (0, "OK {}"))[2]
    try:
        ds = [{"pid": 5, "iid": m["iid"], "sha": SHA, "squash": False, "xoa_nhanh": False, "pipeline": "success", "dich": "develop", **muc.get(f"m{m['iid']}", {})} for m in bang]
        _, d = http("/mr/gop-nhieu", {"muc": ds, "dich": go})
    finally:
        cau_mr.time = that
        cau_mr.gl.accept_mr = accept
        os.environ.pop("GL_DOI")
    return d, da_gui or [int(x["path"].split("/")[-2]) for x in ghi(T)], gio[0]


hong = {}
for tt in ("checking", "unchecked", "preparing", "approvals_syncing"):
    d, gui, _ = lo([mr(1), mr(2, detailed_merge_status=tt), mr(3)][tt != "checking":], {CT(2): [4, mr(2)]})
    if gui != [1, 2, 3][tt != "checking":] or not all(x.get("ok") for x in d.get("kq", [{}])):
        hong[tt] = [d, gui]
kiem("AC-787", "lô: GitLab đang tính lại MR 2 vài lượt rồi cho merge: merge đủ ba, đúng thứ tự, mỗi MR một lần", not hong, hong)
d, gui, giay = lo([mr(1), mr(2, **TAM), mr(3)])
kiem("AC-787", "lô: GitLab đang tính mãi ở MR 2: dừng trong khoảng 10 giây, nói đang chờ GitLab ở MR 2, MR 3 chưa gửi",
     gui == [1] and 5 <= giay <= 12 and "checking" in d["kq"][1]["loi"] and d["kq"][2].get("bo") is True and not d.get("het_gio"), [d, gui, giay])
hong = {}
for ten, moi in {"commit": mr(2, sha="b" * 40), "nhánh đích": mr(2, target_branch="main"), "pipeline": mr(2, head_pipeline={"id": 9, "status": "failed"}), "pipeline không đọc được": bo_truong(2, "head_pipeline"), "quyền": mr(2, user={"can_merge": False}),
                 "nháp": mr(2, draft=True), "đã đóng": mr(2, state="closed"), "thiếu commit": bo_truong(2, "sha"), "thiếu nhánh đích": bo_truong(2, "target_branch")}.items():
    d, gui, _ = lo([mr(2, **TAM), mr(3)], {CT(2): [2, moi]})
    if gui or not d["kq"][0].get("loi") or not d["kq"][1].get("bo"):
        hong[ten] = [d, gui]
kiem("AC-787", "lô: trong lúc chờ mà commit, nhánh đích, pipeline, quyền hay trạng thái của MR 2 đổi: không gửi MR đó và các MR sau, có lý do", not hong, hong)
d1, g1, _ = lo([mr(1, target_branch="main"), mr(2, target_branch="main"), mr(3)], None, "develop, main", m2={"dich": "main"})
d2, g2, _ = lo([mr(1, target_branch="main"), mr(2)], None, "develop, main", m2={"dich": "main"})
kiem("AC-787", "lô nhiều nhánh đích: chuỗi gõ còn khớp nhưng một MR đã sang nhánh khác nhánh hộp đã hiện cho nó, kể cả khi hai MR đổi nhánh cho nhau: không gửi MR đó", g1 == g2 == [] and "target branch is now main" in d1["kq"][0]["loi"], [d1, d2])
hong = {}
for ten, bang, go, muc in (("commit", [mr(1, sha=None)], "develop", {"sha": ""}), ("commit thiếu trường", [bo_truong(1, "sha")], "develop", {"sha": ""}), ("nhánh đích", [mr(1, target_branch=None)], "", {"dich": ""}), ("pipeline đang passed", [bo_truong(1, "head_pipeline")], "develop", {})):
    d, gui, _ = lo(bang, None, go, m1=muc)
    c, e = http("/mr/gop", {"pid": 5, "iid": 1, "sha": muc.get("sha", SHA), "dich": go, "squash": False, "xoa_nhanh": False, "pipeline": "success"})
    if gui or ghi(T) or not d["kq"][0].get("loi") or not e.get("loi"):
        hong[ten] = [d, e, gui, ghi(T)]
kiem("AC-787", "GitLab không cho biết commit, nhánh đích hay pipeline để so với điều đã xem: không gửi, ở cả lô lẫn một MR", not hong, hong)
d, gui, giay = lo([mr(i) for i in range(1, 21)], gui=1)
kiem("AC-787", "lô 20 MR bình thường merge đủ trong một lần bấm", gui == list(range(1, 21)) and not d.get("het_gio"), [gui, giay])
d, gui, giay = lo([mr(i) for i in range(1, 11)], gui=6)
con = d["kq"][len(gui):]
kiem("AC-787", "lô chậm: sau 40 giây không bắt đầu MR mới, trả het_gio, các MR còn lại ghi là chưa gửi, không phải hỏng",
     gui == list(range(1, 8)) and d.get("het_gio") is True and giay < 50 and all(x.get("bo") and "fail" not in x["loi"] for x in con), [gui, giay, con[:1]])

dat_gitlab(T, bang_gl([mr(1)]), {"PUT projects/5/merge_requests/1/merge": [405, {"message": "405 Method Not Allowed"}]})
c, d = http("/mr/gop", {"pid": 5, "iid": 1, "sha": SHA, "dich": "develop", "squash": False, "xoa_nhanh": False, "pipeline": "success"})
kiem("AC-787", "GitLab từ chối lệnh merge: nói lệnh này không merge và bảo xem lại trên GitLab, không khẳng định MR chưa được merge",
     "This request did not merge it" in d.get("loi", "") and "Nothing was merged" not in d["loi"] and len(ghi(T)) == 1, [d, ghi(T)])

def lo_that(dong: bool) -> list:
    """Lô năm MR qua kết nối thật; dong: trang đóng kết nối ngay sau lệnh merge đầu. → các MR đã gửi lúc cầu xử lý xong lô"""
    xong, goc = threading.Event(), cau_mr.merge_many

    def boc(*a, **k):
        try:
            return goc(*a, **k)
        finally:
            xong.set()
    cau_mr.merge_many = boc
    dat_gitlab(T, bang_gl([mr(i) for i in range(1, 6)]))
    cong = os.environ["CAU_PORT"]
    than = json.dumps({"muc": [{"pid": 5, "iid": i, "sha": SHA, "squash": False, "xoa_nhanh": False, "pipeline": "success", "dich": "develop"} for i in range(1, 6)], "dich": "develop"}).encode()
    c = socket.create_connection(("127.0.0.1", int(cong)))
    c.sendall(f"POST /mr/gop-nhieu HTTP/1.1\r\nHost: 127.0.0.1:{cong}\r\nOrigin: http://127.0.0.1:{cong}\r\nContent-Type: application/json\r\nX-Jig-Project: pay\r\nContent-Length: {len(than)}\r\n\r\n".encode() + than)
    while dong and not ghi(T) and not xong.is_set():
        time.sleep(0.01)
    if dong:
        c.close()
    xong.wait(30)
    cau_mr.merge_many = goc
    c.close()
    return [int(x["path"].split("/")[-2]) for x in ghi(T)]


di, con_do = lo_that(True), lo_that(False)
kiem("AC-787", "trang đóng kết nối giữa lô: cầu không bắt đầu thêm MR; trang còn chờ thì merge đủ", 1 <= len(di) <= 2 and con_do == [1, 2, 3, 4, 5], [di, con_do])
# AC-790: /git/mr/pipeline đọc chi tiết đúng các MR được hỏi; phân biệt không có pipeline với không đọc được; chỉ đọc, tham số lạ thì không gọi GitLab
def mr_pl(iid: int, **k) -> dict:
    """MR giả bỏ trường head_pipeline khi không truyền. vd mr_pl(1) → chi tiết không có head_pipeline"""
    return {x: v for x, v in mr(iid, **k).items() if x != "head_pipeline" or "head_pipeline" in k}


dat_gitlab(T, bang_gl([mr_pl(1), mr_pl(2, head_pipeline=None), mr_pl(3, head_pipeline={"id": 9}), mr_pl(4, head_pipeline={"id": 9, "status": "skipped"}), mr_pl(5, head_pipeline={"id": 9, "status": "xyz"}), mr_pl(6, head_pipeline={"id": 9, "status": "canceling"})]))
c, d = http("/git/mr/pipeline?mr=" + ",".join(f"5:{i}" for i in range(1, 7)))
kiem("AC-790", "/git/mr/pipeline: thiếu trường hay thiếu trạng thái → unread, trường rỗng → không có pipeline, skipped, trạng thái lạ → unknown, canceling → pending; kèm commit",
     [(x["iid"], x["pipeline"], x.get("pipeline_vi", "")) for x in d.get("mr", [])] == [(1, "", "unread"), (2, "", ""), (3, "", "unread"), (4, "", "skipped"), (5, "", "unknown"), (6, "pending", "")]
     and all(x["sha"] == SHA for x in d["mr"]) and not ghi(T), d)
hong = []
for q in ("", "mr=", "mr=5:1;x", "mr=a:b", "mr=-5:1", "mr=" + ",".join(f"5:{i}" for i in range(1, 22))):
    dat_gitlab(T, bang_gl([mr(1)]))
    c, d = http("/git/mr/pipeline?" + q)
    if d.get("mr") != [] or not d.get("loi") or loi_goi(T):
        hong.append([q, d, loi_goi(T)])
kiem("AC-790", "/git/mr/pipeline: tham số sai khuôn hay quá 20 MR thì từ chối, không gọi GitLab", not hong, hong)
srv.shutdown()
sys.exit(1 if sai() else 0)
