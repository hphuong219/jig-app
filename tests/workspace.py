#!/usr/bin/env python3
"""workspace.py — FR-129 đến FR-131 ở cầu: cau/workspaces.py, cau/project.py, man/cho/cau/waiting.py (AC-194 đến AC-196).

    python3 tests/workspace.py

Không gọi mạng: HOME, DEVOPS_TOOL_HOME trỏ vào thư mục tạm, runner.run giả.
"""
import json
import os
import stat
import sys
import tempfile
import threading
import time
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-ws-"))
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"))
(T / "goc").mkdir()
DA = lambda ma, ten: {"ma": ma, "ten": ten, "sm_tag": ma, "envs": ["SIT", "UAT"], "gitlab_nhom": "g/" + ma, "repos": {"svc": {"nhom": "n", "jenkins": ma + "/{env}/svc", "gitlab": "g/" + ma + "/svc"}}}
DS = T / "goc/du-an.json"
DS.write_text(json.dumps({"dang": "classforme", "ds": [DA("pay", "Pay"), DA("tool", "Tool")], "ghi_de": {}}), encoding="utf-8")
WS = T / "goc/workspace.json"

import du_an  # noqa: E402
from cau import project, runner, server, workspaces as w  # noqa: E402
from man.cho.cau import waiting
from man.jenkins.cau import jenkins

assert w.file() == WS, w.file()
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:500] if not ok else ""))
    sai += not ok


moi = lambda ten="CFM", da=("classforme",), cc=("cho", "jenkins"), mau=1, **k: w.store({"ten": ten, "mau": mau, "du_an": list(da), "cong_cu": list(cc), **k})
tep = lambda: json.loads(WS.read_text(encoding="utf-8"))

# ── AC-194: kho
v = w.view()
check("AC-194", "chưa có workspace: All projects, đủ Project, đủ Công cụ; đọc không tạo tệp",
      v["ds"] == [] and v["dang"]["ma"] == "" and v["dang"]["du_an"] == ["classforme", "pay", "tool"] and v["dang"]["cong_cu"] == list(w.TOOLS) and not WS.exists(), v)
check("AC-194", "tên rỗng, dài quá 40, không Project, Project lạ, không Công cụ, màu lạ: từ chối, không ghi gì",
      all("loi" in x for x in (moi(" "), moi("x" * 41), moi(da=[]), moi(da=["la"]), moi(cc=[]), moi(cc=["la"]), moi(mau=0), moi(mau=8), moi(mau=True), moi(mau="1"), w.store({}))) and not WS.exists())
a = moi("  CFM \n team ", da=["classforme", "classforme"], cc=["jenkins", "cho"])
check("AC-194", "tạo: tên gọn khoảng trắng, Project không lặp, Công cụ theo thứ tự thanh bên; tệp 0600",
      a.get("ok") and a["ds"][0]["ten"] == "CFM team" and a["ds"][0]["du_an"] == ["classforme"] and a["ds"][0]["cong_cu"] == ["cho", "jenkins"] and stat.S_IMODE(WS.stat().st_mode) == 0o600, a)
check("AC-194", "tên trùng không phân biệt hoa thường, trùng All projects: từ chối", all("loi" in x for x in (moi("cfm TEAM"), moi("all PROJECTS"))))
b = moi("Hai", da=["pay", "classforme"])
check("AC-194", "một Project nằm được ở nhiều workspace", [x["du_an"] for x in b["ds"]] == [["classforme"], ["classforme", "pay"]], b["ds"])
A, B = a["ma"], b["ma"]
s = w.store({"ma": A, "ten": "CFM team", "mau": 3, "du_an": ["classforme"], "cong_cu": ["git"]})
check("AC-194", "sửa giữ mã và chỗ, giữ được chính tên của nó", s.get("ok") and s["ds"][0]["ma"] == A and s["ds"][0]["mau"] == 3 and s["ds"][0]["cong_cu"] == ["git"], s)
check("AC-194", "sửa hay xoá mã không có: từ chối", "loi" in moi("Z", ma="00000000") and "loi" in w.delete("00000000"))
for i in range(w.WS_MAX - 2):
    moi(f"W{i}", da=["tool"])
check("AC-194", "tối đa 20 workspace", len(w.view()["ds"]) == 20 and "loi" in moi("thừa"))
for x in w.view()["ds"][2:]:
    w.delete(x["ma"])
d = tep()
d["ds"] += [{"ma": "xx"}, "rác", {"ma": "abcdef12", "ten": "Lạ", "mau": 99, "du_an": ["classforme", "la", 5], "cong_cu": ["cho", "la"]}, {"ma": A, "ten": "trùng mã", "du_an": [], "cong_cu": []}]
WS.write_text(json.dumps(d), encoding="utf-8")
v = w.view()
check("AC-194", "mục hỏng bị bỏ, phần còn lại dùng được; Project, Công cụ, màu lạ bị lọc", [x["ten"] for x in v["ds"]] == ["CFM team", "Hai", "Lạ"] and v["ds"][2]["du_an"] == ["classforme"] and v["ds"][2]["mau"] == 1 and v["ds"][2]["cong_cu"] == ["cho"], v["ds"])
moi("Thêm", da=["pay"])
check("AC-194", "Project lạ chỉ lọc khi đọc, tệp vẫn giữ (du-an.json hỏng nhất thời không làm mất Project)", "la" in next(x for x in tep()["ds"] if x["ma"] == "abcdef12")["du_an"], tep())
for x in w.view()["ds"][2:]:
    w.delete(x["ma"])
giu = WS.read_text(encoding="utf-8")
for rac in ("{", "[]", '{"ds": 5}', "null"):
    WS.write_text(rac, encoding="utf-8")
    v = w.view()
    check("AC-194", f"tệp hỏng {rac!r}: về All projects, báo hỏng, đọc không đụng tệp", v["hong"] and v["dang"]["ma"] == "" and WS.read_text(encoding="utf-8") == rac, v)
r = moi("Sau hỏng")
saved = list((T / "goc").glob("workspace.json.loi-*"))
check("AC-194", "ghi sau khi hỏng: bản hỏng được giữ lại", r.get("ok") and len(saved) == 1 and saved[0].read_text(encoding="utf-8") == "null", [str(x) for x in saved])
WS.write_text(giu, encoding="utf-8")

# ── AC-195: đổi workspace
r = w.switch(A)
check("AC-195", "đổi sang workspace có Project đang dùng: không đổi Project", r.get("ok") and not r["doi_du_an"] and r["dang"]["ma"] == A and du_an.code() == "classforme", r)
jenkins.plans["kh"] = {}
check("AC-195", "Project ngoài workspace: /du-an/doi từ chối, nói vì sao; mã lạ vẫn là Unknown", "workspace" in project.changed("pay")["loi"] and project.changed("khong-co")["loi"] == "Unknown project." and du_an.code() == "classforme" and "kh" in jenkins.plans)
w.switch(B)
check("AC-195", "đổi workspace mà Project không đổi thì không xoá kế hoạch", "kh" in jenkins.plans)
r = w.switch(B, "pay")
check("AC-195", "Project trang nhớ được chọn nếu thuộc workspace; đổi Project không xoá kế hoạch của Project kia (FR-133)", r["doi_du_an"] and du_an.code() == "pay" and "kh" in jenkins.plans, r)
r = w.switch(A, "pay")
check("AC-195", "Project trang nhớ không thuộc workspace thì lấy Project của workspace", r.get("ok") and du_an.code() == "classforme" and r["dang"]["ma"] == A, r)
C = moi("Tool", da=["tool"])["ma"]
with du_an.scope_selected():  # Đường ghi luôn chạy trong phạm vi (FR-133)
    jenkins.job_lock.acquire()
r = w.switch(C)
check("AC-204", "đang có job: vẫn đổi được cả workspace lẫn Project, dang_chay nêu Project đang chạy", r.get("ok") and w.active()["ma"] == C and du_an.code() == "tool" and r["dang_chay"] == [{"du_an": "classforme", "ten": "ClassForMe", "viec": "Trigger"}], r)
r = w.switch(B, "classforme")
check("AC-204", "đang có job: đổi về cũng được", r.get("ok") and w.active()["ma"] == B and du_an.code() == "classforme", r)
r = w.store({"ma": B, "ten": "Hai", "mau": 1, "du_an": ["pay"], "cong_cu": ["cho"]})
check("AC-204", "đang có job: bỏ được Project đang dùng khỏi workspace đang dùng, Project đang dùng đổi sang Project còn lại", r.get("ok") and du_an.code() == "pay" and w.active()["du_an"] == ["pay"], r)
w.store({"ma": B, "ten": "Hai", "mau": 1, "du_an": ["pay", "classforme"], "cong_cu": ["cho"]})
w.switch(B, "classforme")
jenkins.job_lock.release()
check("AC-204", "job xong thì dang_chay rỗng", w.view()["dang_chay"] == [])
goc = w.save
w.save = lambda d: (_ for _ in ()).throw(OSError("đầy đĩa"))
r = w.switch(C)
check("AC-195", "ghi tệp hỏng giữa chừng: Project trả về như cũ", "loi" in r and du_an.code() == "classforme" and w.active()["ma"] == B, r)
r = w.store({"ma": B, "ten": "Hai", "mau": 1, "du_an": ["pay"], "cong_cu": ["cho"]})
check("AC-195", "sửa mà ghi tệp hỏng: Project trả về như cũ", "loi" in r and du_an.code() == "classforme", r)
check("AC-195", "xoá mà ghi tệp hỏng: báo lỗi", "loi" in w.delete(C))
w.save = goc
r = w.store({"ma": B, "ten": "Hai", "mau": 1, "du_an": ["pay"], "cong_cu": ["cho"]})
check("AC-195", "bỏ Project đang dùng khỏi workspace đang dùng: đổi sang Project còn lại", r.get("ok") and du_an.code() == "pay" and r["dang"]["ma"] == B, r)
check("AC-195", "mã workspace không có: từ chối, không đổi gì", "loi" in w.switch("ffffffff") and w.active()["ma"] == B)
r = w.delete(B)
check("AC-195", "xoá workspace đang dùng: về All projects, Project không đổi", r["dang"]["ma"] == "" and du_an.code() == "pay", r)
w.switch(A)
d = tep()
du_an.swap("tool")
check("AC-195", "Project đang dùng nằm ngoài workspace (tệp sửa tay): về All projects, không tự đổi Project", w.active()["ma"] == "" and du_an.code() == "tool" and tep() == d)
w.switch(A)
E = w.store({"ten": "Rỗng", "mau": 2, "du_an": ["pay"], "cong_cu": ["cho"]})["ma"]
F = w.store({"ten": "Pay và Tool", "mau": 2, "du_an": ["pay", "tool"], "cong_cu": ["cho"]})["ma"]
w.switch(F)
r = project.deleted("pay")
v = w.view()
check("AC-195", "xoá Project: rời mọi workspace, workspace đang dùng đổi sang Project còn lại", r.get("ok") and du_an.code() == "tool" and v["dang"]["ma"] == F and all("pay" not in x["du_an"] for x in tep()["ds"]), [r, v["dang"], tep()])
r = w.switch(E)
check("AC-195", "workspace hết Project: không chọn được, nói cách sửa", "no projects" in r.get("loi", "") and w.active()["ma"] == F, r)
project.last_scan["svc2"] = {"repo": "svc2", "nhom": "n", "jenkins": "X/{env}/svc2", "gitlab": "g/svc2", "envs": ["SIT"]}
r = project.added("New", "new", "new", ["svc2"])
check("AC-195", "thêm Project khi ở workspace: vào luôn workspace đó, có tên workspace để báo", r.get("workspace") == "Pay và Tool" and w.active()["ma"] == F and w.active()["du_an"] == ["tool", "new"] and du_an.code() == "new", [r, w.active()])
w.switch("", "tool")
project.last_scan["svc3"] = {"repo": "svc3", "nhom": "n", "jenkins": "X/{env}/svc3", "gitlab": "g/svc3", "envs": ["SIT"]}
r = project.added("New2", "new2", "new2", ["svc3"])
check("AC-195", "thêm Project khi ở All projects: không vào workspace nào", r == {"ok": True} and all("new2" not in x["du_an"] for x in tep()["ds"]), [r, tep()])
jenkins.plans["kh"] = {}
project.last_scan["svc3"] = {"repo": "svc3", "nhom": "n", "jenkins": "X/{env}/svc3", "gitlab": "g/svc3", "envs": ["SIT"]}  # bảng quét theo Project đang dùng (AC-203), Project vừa thêm chưa quét
with du_an.scope_selected():  # Đường ghi luôn chạy trong phạm vi (FR-133)
    jenkins.job_lock.acquire()
w.switch(F)
truoc = (du_an.code(), tep())
r = project.added("New3", "new3", "new3", ["svc3"], False)
jenkins.job_lock.release()
check("AC-194", "thêm Project từ form workspace: có trong danh sách, Project và workspace đang dùng không đổi, kế hoạch còn, job chạy không chặn",
      r == {"ok": True, "ma": "new3"} and "new3" in w.known() and (du_an.code(), tep()) == truoc and "kh" in jenkins.plans, [r, truoc, du_an.code()])
check("AC-194", "thêm trùng mã hay không có repo: từ chối như thường", all("loi" in project.added("N", m, "n", rs, False) for m, rs in (("new3", ["svc3"]), ("new4", []), ("new4", ["khong-co"]))))
r = w.store({"ten": "Có new3", "mau": 1, "du_an": ["new3"], "cong_cu": ["cho"]})
check("AC-194", "Project vừa thêm dùng được ngay để tạo workspace", r.get("ok") and r["ds"][-1]["du_an"] == ["new3"], r)
w.delete(r["ma"])
w.switch("", "tool")
jenkins.plans.clear()
project.deleted("new3")
project.deleted("new2")
project.deleted("new")
ks = []
ls = [threading.Thread(target=lambda i=i: ks.append(w.store({"ten": f"Đua {i}", "mau": 1, "du_an": ["tool"], "cong_cu": ["cho"]}))) for i in range(10)]
[x.start() for x in ls]
[x.join() for x in ls]
check("AC-194", "mười lượt tạo cùng lúc: đủ mười, không mất cái nào", sum(x["ten"].startswith("Đua") for x in w.view()["ds"]) == 10 and all(x.get("ok") for x in ks))
src = (G / "cau/core.py").read_text(encoding="utf-8")  # FR-215: đường của khung
check("AC-194", "đường cầu: GET /workspace; POST luu, xoa, doi", all(x in src for x in ('("GET", "/workspace")', '"/workspace/luu"', '"/workspace/xoa"', '"/workspace/doi"')))
from man.setup.cau import setup  # noqa: E402

check("AC-194", "trạng thái Setup kèm workspace cho các trang", setup.setup_status()["ws"]["dang"]["ma"] == "")

# ── AC-196: Waiting
for x in w.view()["ds"]:
    w.delete(x["ma"])
dap, cham = {}, {}


def gia(*a, limit=0, project=""):
    time.sleep(cham.get(project, 0))
    return dap[project]


runner.run = gia
ok = lambda ma, build, mr, loi=None: (0, json.dumps({"du_an": ma, "ten": ma, "build": build, "mr": mr, "loi": loi or {}, "mot_phan": {}}))
viec = lambda n: {"url": f"u{n}", "id": "i", "env": "UAT", "repo": "svc", "so": n, "ai": "x", "cua_toi": False, "luc": n}
dap.update(classforme=ok("classforme", [viec(1)], []), tool=ok("tool", [viec(2)], [{"pid": 1, "iid": 1, "repo": "svc", "luc": "2026"}]))
v = waiting.view()
check("AC-196", "All projects: như trước, không có phần ngoài", v["dem"] == 3 and v["so_du_an"] == 2 and v["ngoai"] == {"ds": [], "dem": 0, "loi": [], "dang_doc": [], "ma_loi": [], "ma_doc": []} and v["ws"]["ma"] == "", v)
W1 = w.store({"ten": "CFM", "mau": 1, "du_an": ["classforme"], "cong_cu": ["cho"]})["ma"]
check("AC-196", "đổi sang workspace", w.switch(W1).get("ok"))
v = waiting.view()
check("AC-196", "workspace CFM: danh sách, số đếm chỉ của CFM; 2 việc ngoài nằm ở ngoai, có Project", v["dem"] == 1 and [x["du_an"] for x in v["build"]] == ["classforme"] and v["mr"] == [] and v["so_du_an"] == 1 and v["ngoai"]["dem"] == 2 and {x["du_an"] for x in v["ngoai"]["ds"]} == {"tool"} and v["ws"]["ten"] == "CFM", v)
waiting.cache.clear()
dap["tool"] = ok("tool", [], [], {"jenkins": "JIG_LOI khong_toi 0"})
v = waiting.view()
check("AC-196", "nguồn ngoài lỗi: nêu tên Project ở ngoai, số của workspace vẫn là 1, không có lỗi", v["dem"] == 1 and v["loi"] == [] and v["ngoai"]["loi"] == ["Tool"] and v["ngoai"]["ma_loi"] == ["tool"] and v["ngoai"]["ma_doc"] == [] and not any(x["loi"] for x in v["nguon"]), v)
waiting.cache.clear()
dap["tool"] = ok("tool", [viec(2)], [])
dap["classforme"] = ok("classforme", [viec(1)], [], {"gitlab": "JIG_LOI khong_toi 0"})
v = waiting.view()
check("AC-196", "nguồn trong workspace lỗi: số là «?», ngoai vẫn đếm được", v["dem"] == "?" and v["ngoai"]["dem"] == 1, v)
waiting.cache.clear()
dap["classforme"] = ok("classforme", [viec(1)], [])
cham["tool"], waiting.OUTSIDE_WAIT = 1.5, 0.2
t0 = time.time()
v = waiting.view()
lau = time.time() - t0
check("AC-196", "Project ngoài trả lời chậm: danh sách của workspace không chờ theo, ghi đang đọc", lau < 1 and v["dem"] == 1 and v["ngoai"]["dang_doc"] == ["Tool"] and v["ngoai"]["ma_doc"] == ["tool"] and v["ngoai"]["ma_loi"] == [], [lau, v["ngoai"]])
so = []
runner.run = lambda *a, limit=0, project="": (so.append(project), gia(*a, project=project))[1]
waiting.view()
check("AC-196", "lượt hỏi sau không mở thêm tiến trình cho Project đang đọc dở", "tool" not in so, so)
time.sleep(1.6)
check("AC-196", "đọc xong thì lượt sau có số", waiting.view()["ngoai"]["dem"] == 1)
cham.clear()
waiting.cache.clear()
waiting.OUTSIDE_WAIT = 3
du_an.add({**DA("tool2", "Tool")}, False)  # trùng tên với tool
dap["tool"], dap["tool2"] = ok("tool", [], []), ok("tool2", [], [], {"jenkins": "JIG_LOI khong_toi 0"})
v = waiting.view()
check("AC-196", "hai Project ngoài workspace trùng tên, một cái lỗi: ma_loi nói đúng cái nào", v["ngoai"]["loi"] == ["Tool"] and v["ngoai"]["ma_loi"] == ["tool2"], v["ngoai"])

# ── L-05 (W20-10): màu chấm của Project lưu ở du-an.json, không theo thứ tự; thêm, xoá Project khác không đổi màu
mau = lambda: {p["ma"]: p["mau"] for p in du_an.all_items()}
DS.write_text(json.dumps({"dang": "classforme", "ds": [DA("pay", "Pay"), DA("tool", "Tool"), {**DA("cu", "Cu"), "mau": True}, {**DA("x", "X"), "mau": 2}], "ghi_de": {}}), encoding="utf-8")
truoc = DS.read_text(encoding="utf-8")
check("L-05", "tệp cũ không có màu: ClassForMe 1, rồi theo thứ tự 2, 4, 5, 6, 3, 7, né màu đã có; màu hỏng coi như chưa có", mau() == {"classforme": 1, "pay": 4, "tool": 5, "cu": 6, "x": 2}, mau())
check("L-05", "đọc không ghi tệp", DS.read_text(encoding="utf-8") == truoc)
du_an.delete("pay")
check("L-05", "xoá Project đầu: Project còn lại giữ màu, và màu đã ghi vào tệp", mau() == {"classforme": 1, "tool": 5, "cu": 6, "x": 2} and [p.get("mau") for p in json.loads(DS.read_text(encoding="utf-8"))["ds"]] == [5, 6, 2], mau())
du_an.add(DA("moi", "Moi"), False)
du_an.add(DA("moi2", "Moi2"), False)
check("L-05", "Project mới lấy màu đầu tiên chưa ai dùng (tím rồi teal… nâu, xám để sau cùng), màu cũ không đổi", mau() == {"classforme": 1, "tool": 5, "cu": 6, "x": 2, "moi": 4, "moi2": 3}, mau())
for i in range(3):
    du_an.add(DA(f"them{i}", f"Them {i}"), False)
check("L-05", "hết bảy màu thì quay vòng theo số Project, không hỏng", [mau()[f"them{i}"] for i in range(3)] == [7, 1, 2], mau())
check("L-05", "/cai-dat/trang-thai gửi mau của từng Project", {p["ma"]: p["mau"] for p in __import__("man.setup.cau.setup", fromlist=["x"]).setup_status()["du_an_ds"]} == mau())
print("XANH" if not sai else f"HONG {sai}")
sys.exit(1 if sai else 0)
