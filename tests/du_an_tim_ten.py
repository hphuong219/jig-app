#!/usr/bin/env python3
"""du_an_tim_ten.py — AC-554 (FR-291): /du-an/tim nhận tên repo trần, chuyển nhieu/ung_vien/con, khong-ten, env_moi ra trang;
/du-an/cap-nhat thêm repo nhóm GitLab khác mà không đổi gitlab_nhom của Project (Q1-9).

    python3 tests/du_an_tim_ten.py

Không chạy tiến trình nào: runner.run_live và scan_code là bản giả có đếm lời gọi. Mọi tệp trong thư mục tạm.
Hai Project: PAY (gitlab_nhom g/pay) và OLD (gitlab_nhom rỗng, repo g/a/x — Project cũ).
"""
import atexit
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
T = Path(tempfile.mkdtemp(prefix="jig-tim-ten-"))
atexit.register(shutil.rmtree, T, True)
(T / "goc/.skills/jenkins/scripts").mkdir(parents=True)
(T / "goc/.skills/jenkins/scripts/jenkins.py").write_text("")
(T / "cfg").mkdir()
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_PORT="8398", CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_TO_CHUC_TEP=str(T / "cfg/tc.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_AWS_ENV_TEP=str(T / "cfg/aws.json"))
os.environ.pop("JIG_DU_AN", None)
RP = lambda nhom, *ten: {t: {"nhom": "n", "jenkins": f"x/{{env}}/{t}", "gitlab": f"{nhom}/{t}"} for t in ten}
PAY = {"ma": "pay", "ten": "Pay", "sm_tag": "tag-pay", "envs": ["SIT"], "gitlab_nhom": "g/pay", "repos": RP("g/pay", "svc", "lib")}
OLD = {"ma": "old", "ten": "Old", "sm_tag": "tag-old", "envs": ["SIT"], "gitlab_nhom": "", "repos": RP("g/a", "x")}
DS = T / "goc/du-an.json"
DS.write_text(json.dumps({"dang": "pay", "ds": [PAY, OLD], "ghi_de": {}}), encoding="utf-8")
sys.path.insert(0, str(G))

import du_an  # noqa: E402
from cau import project, runner  # noqa: E402

sai = so = 0


def check(ten: str, ok: bool, them=None) -> None:
    global sai, so
    so += 1
    print(("ok   " if ok else "HONG ") + "AC-554 " + ten + ("" if ok else "  " + json.dumps(them, ensure_ascii=False, default=str)[:600]), flush=True)
    sai += not ok


calls: list = []
OUT = {"v": ""}


def fake_run_live(*params, limit, line, started=None):
    calls.append(params)
    return 0, OUT["v"], ""


runner.run_live = fake_run_live
project.scan_code = lambda paths, line=None, started=None: {"repos": {}, "tong": {"dem": {}, "doi_chieu_goi_y": False, "khuon_goi_y": []}}
LINK_BAD = "Paste a link from your GitLab, for a repo or a group."


def hang(repo, gitlab, envs, jenkins="x/{env}/" + "r"):
    return {"repo": repo, "nhom": "n", "jenkins": jenkins.replace("/r", "/" + repo), "gitlab": gitlab, "envs": envs, "link": "https://gl.x/" + gitlab}


def tim(link, out, ma="", target=""):
    OUT["v"] = json.dumps(out)
    calls.clear()
    return project.searched(link, ma, target)


# 1. tên sai: không chạy tiến trình, câu cũ
for i, ten in enumerate(("a/b", "..x", "a..b", "a b", "x" * 101, "-x", "", "  ")):
    r = tim(ten, {"hang": []}, "luotsai%02d" % i)
    check(f"tên sai {ten[:12]!r}: tiến trình tim-du-an không chạy, câu link cũ", not calls and r == {"loi": LINK_BAD} and project.find_view("luotsai%02d" % i)["huy"], [calls, r])
r = tim("x" * 100, {"loi": "khong-ten"})
check("tên dài đúng 100 ký tự vẫn đi tới tiến trình", calls == [("tim-du-an", "x" * 100)], calls)

# 2. link URL của Setup: đi nguyên chuỗi, hành vi như cũ
for u in ("https://gl.x/aeh/team", " http://gl.x/aeh/team/x.git "):
    r = tim(u, {"loi": "link"})
    check(f"link URL {u.strip()}: run_live nhận đúng chuỗi, mã link cũ giữ chữ", calls == [("tim-du-an", u.strip())] and r == {"loi": LINK_BAD}, [calls, r])
r = tim("https://gl.x/aeh/team", {"loi": "khong-thay"})
check("link URL: khong-thay giữ chữ cũ", r == {"loi": "GitLab cannot find this link, or your token cannot see it."}, r)
r = tim("order-api", {"loi": "token"})
check("tên trần: token giữ chữ cũ", calls == [("tim-du-an", "order-api")] and r == {"loi": "Token was rejected."}, r)
r = tim("order-api", {"loi": "mang"})
check("tên trần: mang giữ chữ cũ", r == {"loi": "Cannot reach the server. Check your VPN or network."}, r)

# 3. nhieu: ứng viên lọc, ≤ 10, con
uv = [{"gitlab": f"g/l{i}/dup", "link": f"https://gl.x/g/l{i}/dup"} for i in range(12)]
uv.insert(3, {"gitlab": "g/xau/dup", "link": "javascript:alert(1)"})
uv.insert(5, {"gitlab": "g/dai/dup", "link": "https://gl.x/" + "a" * 600})
uv.insert(6, {"gitlab": 7, "link": "https://gl.x/so"})
uv.insert(7, "chuoi")
r = tim("dup", {"loi": "nhieu", "ung_vien": uv, "con": False}, "luotnhieu1")
u = r.get("ung_vien") or []
check("nhieu: trả nhieu=True kèm loi và ung_vien", r.get("nhieu") is True and "dup" in r.get("loi", "") and isinstance(r.get("ung_vien"), list) and u, r)
check("nhieu: ung_vien ≤ 10, mọi link là https:// ≤ 500, gitlab là chuỗi", 0 < len(u) <= 10 and all(isinstance(c["gitlab"], str) and c["link"].startswith("https://") and len(c["link"]) <= 500 for c in u)
      and [c["gitlab"] for c in u] == [f"g/l{i}/dup" for i in range(10)], u)
check("nhieu: còn hơn 10 ứng viên hợp lệ thì con = true dù tiến trình báo false", r.get("con") is True, r.get("con"))
r = tim("dup", {"loi": "nhieu", "ung_vien": uv[:2], "con": True})
check("nhieu: tiến trình báo con thì giữ con", r.get("con") is True and len(r["ung_vien"]) == 2, r)
r = tim("dup", {"loi": "nhieu", "ung_vien": "hong"})
check("nhieu: ung_vien hỏng thì danh sách rỗng, không lỗi", r.get("nhieu") is True and r.get("ung_vien") == [] and r.get("con") is False, r)
check("nhieu: không ghi bảng quét", not project.last_scan, dict(project.last_scan))

# 4. khong-ten
r = tim("order-api", {"loi": "khong-ten"})
check("khong-ten: câu có tên repo, không có ung_vien", "order-api" in r.get("loi", "") and "ung_vien" not in r and "nhieu" not in r, r)

# 5. env_moi theo Project đích
K = {"gitlab_nhom": "g/other", "hang": [hang("y", "g/other/y", ["SIT", "UAT", "PROD"])]}
r = tim("y", K, "", "pay")
check("env_moi: dòng SIT, UAT, PROD với Project chỉ có SIT thì env_moi == [UAT]", r["hang"][0]["env_moi"] == ["UAT"], r.get("hang"))
with du_an.scope("old"):
    r = tim("y", {"hang": [hang("y", "g/b/y", ["QA", "SIT"])]})
check("env_moi: không có target thì theo Project của phạm vi", r["hang"][0]["env_moi"] == ["QA"], r.get("hang"))

# 6. Q1-9: Project có nhóm thêm repo nhóm khác
with du_an.scope("pay"):
    tim("y", K, "", "pay")
    w = project.updated(["y"], "pay")
p = du_an.find("pay")
check("Q1-9 PAY thêm g/other/y: gitlab_nhom vẫn g/pay", w.get("ok") and p["gitlab_nhom"] == "g/pay", [w, p.get("gitlab_nhom")])
check("Q1-9 PAY: repo cũ ngoài lượt quét còn đủ, repo mới vào, env UAT thêm", set(p["repos"]) == {"svc", "lib", "y"} and p["repos"]["y"]["gitlab"] == "g/other/y" and p["envs"] == ["SIT", "UAT"], p)

# 7. Q1-9: Project nhóm rỗng
with du_an.scope("old"):
    tim("y", {"gitlab_nhom": "g/b", "hang": [hang("y", "g/b/y", ["SIT"])]})
    w = project.updated(["y"])
p = du_an.find("old")
check("Q1-9 OLD (nhóm rỗng) thêm g/b/y: gitlab_nhom vẫn rỗng", w.get("ok") and p["gitlab_nhom"] == "" and set(p["repos"]) == {"x", "y"}, [w, p])
DS.write_text(json.dumps({**json.loads(DS.read_text()), "ds": [du_an.find("pay"), {**OLD}]}), encoding="utf-8")
du_an.touch("old")
with du_an.scope("old"):
    tim("z", {"gitlab_nhom": "g/a", "hang": [hang("z", "g/a/z", ["SIT"])]})
    w = project.updated(["z"])
p = du_an.find("old")
check("Q1-9 OLD thêm g/a/z, mọi repo dưới g/a: nhận g/a như trước", w.get("ok") and p["gitlab_nhom"] == "g/a" and set(p["repos"]) == {"x", "z"}, [w, p])
check("group_of: nhóm rỗng của lượt quét thì rỗng; tiền tố không khớp nửa tên", project.group_of(RP("g/a", "x"), "") == "" and project.group_of(RP("g/ab", "x"), "g/a") == ""
      and project.group_of({**RP("g/a", "x"), "co": {"jenkins": "x/{env}/co"}}, "g/a") == "g/a", None)

# 8. Thêm một repo không làm mất repo cũ ngoài lượt quét (đã xét ở 6, thêm lần hai với Project nhiều repo)
with du_an.scope("pay"):
    tim("w", {"gitlab_nhom": "g/pay", "hang": [hang("w", "g/pay/w", ["SIT"])]}, "", "pay")
    w = project.updated(["w"], "pay")
p = du_an.find("pay")
check("thêm repo thứ hai: mọi repo cũ còn, gitlab_nhom không đổi", w.get("ok") and set(p["repos"]) == {"svc", "lib", "y", "w"} and p["gitlab_nhom"] == "g/pay", p)

print(f"{so - sai}/{so} ok")
sys.exit(1 if sai else 0)
