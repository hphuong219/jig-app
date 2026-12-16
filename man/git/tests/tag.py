#!/usr/bin/env python3
"""tag.py — AC-284 (FR-191) phần cầu: tab Tags giữ kiểm tra và câu lỗi của 1.22 (L2): khuôn version, ref từng repo (M-G6), Commit not found,
commit đã có tag, cảnh báo gate UAT, gõ TAG, không hỏi mã (Q-M2), kế hoạch dùng một lần; /git/repos cho danh sách repo của Project.
Cầu thật trên loopback; jenkins_cfm.py giả (CAU_JENKINS_PY) trả bảng build SIT, tag-xem và tao-tag theo bảng, ghi lại mọi lệnh.

    python3 man/git/tests/tag.py
"""
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gia_gitlab import OLD, PAY, kiem, mo_cau, moi_truong, sai  # noqa: E402

T = moi_truong("tag")
GOI = T / "goi.log"
C1 = "c" * 40
(T / "gia/jk.py").write_text(f'''
import json, os, sys
with open({str(GOI)!r}, "a") as f: f.write(json.dumps(sys.argv[1:]) + "\\n")
C = sys.argv[1]
if C == "bang" and len(sys.argv) < 3: print("JIG_LOI quyen 403"); sys.exit(1)  # đọc mọi env gồm PROD: Jenkins PROD từ chối
elif C == "bang": print(json.dumps({{"svc": {{"SIT": {{"so": 3, "kq": "SUCCESS", "sha": "cccccccc"}}, "PROD": {{"so": 9, "kq": "SUCCESS", "sha": "99999999"}}}}, "web": {{"SIT": {{"so": 2, "kq": "FAILURE", "sha": "dddddddd"}}}}}}))
elif C == "tag-xem":
    want = json.loads(sys.argv[2]); out = {{}}
    for w in want:
        r, ref = w["repo"], w["ref"]
        if ref == "khong-co": out[r] = {{"commit": None, "tag": []}}
        elif r == "svc" and ref == "x": out[r] = {{"commit": {{"id": "f" * 40, "sha": "ffffffff", "tieu_de": "Other"}}, "tag": []}}
        elif r == "svc": out[r] = {{"commit": {{"id": {C1!r}, "sha": "cccccccc", "tieu_de": "Fix"}}, "tag": [{{"ten": "v1.2.0-rc-1", "id": "e" * 40}}, {{"ten": "v1.2.0-rc-2", "id": {C1!r}}}]}}
        else: out[r] = {{"commit": {{"id": "d" * 40, "sha": "dddddddd", "tieu_de": "Web"}}, "tag": []}}
    print(json.dumps(out))
elif C == "tags":
    with open({str(T / "tags.log")!r}, "a") as f: f.write(os.environ.get("JIG_DU_AN", "-") + "\\n")
    if os.environ.get("TAGS_HONG") == "1": print("JIG_LOI khong_toi 0"); sys.exit(1)
    print("v1.2.0-rc-2 " + "c" * 8); print("v1.2.0-rc-1 " + "e" * 8)
elif C == "tao-tag":
    if os.environ.get("TAG_HONG") == sys.argv[2]: print("GitLab 400: Tag already exists"); sys.exit(1)
    print("OK")
else: print("OK")
''')
# AC-424 (D-80): Project chỉ có PROD (env thấp rỗng) và Project cũ có PROD đứng đầu ENV_ORDER
CHI = {**PAY, "ma": "chi", "ten": "Chi", "sm_tag": "tag-chi", "envs": ["PROD"], "gitlab_nhom": ""}
DAU = {**PAY, "ma": "dau", "ten": "Dau", "sm_tag": "tag-dau", "envs": ["PROD", "SIT"], "gitlab_nhom": ""}
(T / "goc/du-an.json").write_text(json.dumps({"dang": "pay", "ds": [PAY, OLD, CHI, DAU], "ghi_de": {}}), encoding="utf-8")
PAY2 = {"ma": "pay2", "ten": "Pay2", "sm_tag": "tag-pay2", "envs": ["SIT"], "gitlab_nhom": "g/pay2",  # AC-508: Project thứ ba trùng tên repo svc
        "repos": {"svc": {"nhom": "svc", "jenkins": "pay2/{env}/svc", "gitlab": "g/pay2/svc"}}}
_dj = json.loads((T / "goc/du-an.json").read_text(encoding="utf-8"))
_dj["ds"].append(PAY2)
(T / "goc/du-an.json").write_text(json.dumps(_dj), encoding="utf-8")
os.environ["CAU_JENKINS_PY"] = str(T / "gia/jk.py")
http, srv = mo_cau(T)
goi = lambda: [json.loads(x) for x in GOI.read_text().splitlines()] if GOI.exists() else []

c, d = http("/git/repos")
kiem("AC-284", "/git/repos: repo của Project theo thứ tự chữ (kèm nhóm repo cho D-19, kiểm ở mr_nhan.py)", c == 200 and d.get("repo") == ["svc", "web"], [c, d])
c, d = http("/tag/ke-hoach", {"phien_ban": "1.2", "dong": [{"repo": "svc"}]})
kiem("AC-284", "ca biên: version sai khuôn: «Version must look like v1.2.3.», không gọi GitLab", d.get("loi") == "Version must look like v1.2.3." and not [g for g in goi() if g[0] == "tag-xem"], d)
c, d = http("/tag/ke-hoach", {"phien_ban": "", "dong": [{"repo": "svc", "ref": "a b"}]})
kiem("AC-284", "ref sai khuôn (M-G6): «Invalid ref.»", d.get("loi") == "Invalid ref.", d)
c, d = http("/tag/ke-hoach", {"phien_ban": "", "dong": [{"repo": "khac"}]})
kiem("AC-284", "repo ngoài Project: từ chối", d.get("loi") == "Select repos of the current project.", d)
GOI.unlink(missing_ok=True)
c, d = http("/tag/ke-hoach", {"phien_ban": "", "dong": [{"repo": "svc", "ref": ""}, {"repo": "web", "ref": "feature/x"}]})
dong = {x["repo"]: x for x in d.get("dong", [])}
xem = [json.loads(g[1]) for g in goi() if g[0] == "tag-xem"]
kiem("AC-284", "ref trống: commit của build SIT mới nhất; ref gõ (M-G6) đi nguyên tới GitLab", xem == [[{"repo": "svc", "ref": "cccccccc"}, {"repo": "web", "ref": "feature/x"}]], xem)
kiem("AC-284", "Build tag chỉ đọc build của env thấp đầu (SIT): Jenkins PROD từ chối không làm hỏng", [g for g in goi() if g[0] == "bang"] == [["bang", "SIT"]] and d.get("ma"), [goi(), d])
kiem("AC-284", "version trống: tag rc kế tiếp theo chuỗi rc mới nhất", dong.get("svc", {}).get("ten") == "v1.2.0-rc-3" and d.get("ma"), d)
kiem("AC-284", "ca biên: commit đã có tag: cảnh báo «Commit already tagged»", "Commit already tagged v1.2.0-rc-2" in dong.get("svc", {}).get("canh_bao", []), dong.get("svc"))
kiem("AC-284", "repo chưa có rc-tag: lỗi hàng «Repo has no rc-tag yet. Enter a version.»", dong.get("web", {}).get("loi") == "Repo has no rc-tag yet. Enter a version.", dong.get("web"))
c, d2 = http("/tag/ke-hoach", {"phien_ban": "v2.0.0", "dong": [{"repo": "web", "ref": "khong-co"}, {"repo": "svc", "ref": "x"}]})
d2r = {x["repo"]: x for x in d2.get("dong", [])}
kiem("AC-284", "commit không có: «Commit not found.»", d2r.get("web", {}).get("loi") == "Commit not found.", d2r)
kiem("AC-284", "ref khác commit của build SIT: cảnh báo «Not the latest SIT build, the UAT gate may block it»", d2r.get("svc", {}).get("canh_bao") == ["Not the latest SIT build, the UAT gate may block it"], d2r.get("svc"))
c, d3 = http("/tag/ke-hoach", {"phien_ban": "v2.0.0", "dong": [{"repo": "web", "ref": "feature/x"}]})
kiem("AC-284", "build SIT hỏng: cảnh báo «the UAT gate will block it»", any("UAT gate will block it" in w for w in (d3.get("dong") or [{}])[0].get("canh_bao", [])), d3)
c, r = http("/tag/chay", {"ma": d["ma"], "xac_nhan": "tag"})
kiem("AC-284", "gõ sai TAG: giữ kế hoạch, «Type TAG to confirm.»", r.get("loi") == "Type TAG to confirm." and r.get("giu") is True, r)
GOI.unlink(missing_ok=True)
c, r = http("/tag/chay", {"ma": d["ma"], "xac_nhan": "TAG"})
kiem("AC-284", "gõ TAG, không mã (Q-M2): tạo đúng repo có tag trong kế hoạch, kết quả từng hàng", c == 200 and r.get("dong") == [{"repo": "svc", "ten": "v1.2.0-rc-3", "sha": "cccccccc", "ok": True, "loi": ""}]
     and [g[:3] for g in goi() if g[0] == "tao-tag"] == [["tao-tag", "svc", "v1.2.0-rc-3"]], [r, goi()])
c, r = http("/tag/chay", {"ma": d["ma"], "xac_nhan": "TAG"})
kiem("AC-284", "kế hoạch dùng một lần", "expired or already used" in r.get("loi", ""), r)
os.environ["TAG_HONG"] = "svc"
c, d4 = http("/tag/ke-hoach", {"phien_ban": "v3.0.0", "dong": [{"repo": "svc"}]})
c, r = http("/tag/chay", {"ma": d4["ma"], "xac_nhan": "TAG"})
kiem("AC-284", "GitLab từ chối tag (400): lỗi hàng «It may already exist.»", (r.get("dong") or [{}])[0].get("loi") == "GitLab refused this tag (HTTP 400). It may already exist.", r)
# ── AC-508: /tags đệm 60 s theo (Project, repo)
TL = T / "tags.log"
tags_goi = lambda: TL.read_text().split() if TL.exists() else []
c, a1 = http("/tags?repo=svc")
c, a2 = http("/tags?repo=svc")
kiem("AC-508", "hai GET /tags?repo=svc trong 60 s: đúng 1 tiến trình con tags, hai kết quả bằng nhau", tags_goi() == ["pay"] and a1 == a2 and [t["ten"] for t in a1.get("tag", [])] == ["v1.2.0-rc-2", "v1.2.0-rc-1"], [tags_goi(), a1, a2])
c, w = http("/tags?repo=khac")
kiem("AC-508", "repo ngoài Project: câu cũ, không tiến trình con", w.get("loi") == "This repo is not in the current project." and tags_goi() == ["pay"], [w, tags_goi()])
c, o = http("/tags?repo=svc", None, "pay2")
kiem("AC-508", "hai Project trùng tên repo không dùng chung đệm: 2 dòng tags với JIG_DU_AN khác nhau", tags_goi() == ["pay", "pay2"] and o.get("tag"), [tags_goi(), o])
os.environ.pop("TAG_HONG", None)
c, tm = http("/tag/ke-hoach", {"phien_ban": "v9.0.0", "dong": [{"repo": "svc"}]})
c, r = http("/tag/chay", {"ma": tm["ma"], "xac_nhan": "TAG"})
c, a3 = http("/tags?repo=svc")
kiem("AC-508", "/tag/chay ok rồi /tags cùng repo đọc lạnh (thêm 1 dòng tags), không trả bản cũ", r.get("dong", [{}])[0].get("ok") is True and tags_goi() == ["pay", "pay2", "pay"], [r, tags_goi()])
c, a4 = http("/tags?repo=svc", None, "pay2")
kiem("AC-508", "/tag/chay ở pay không bỏ đệm của pay2", tags_goi() == ["pay", "pay2", "pay"], tags_goi())
TL.unlink()
os.environ["TAGS_HONG"] = "1"
c, h = http("/tags?repo=web")
kiem("AC-508", "tags rc≠0: có loi, tag rỗng", bool(h.get("loi")) and h.get("tag") == [], h)
del os.environ["TAGS_HONG"]
c, h2 = http("/tags?repo=web")
kiem("AC-508", "bỏ cờ lỗi, GET lại có tag: lỗi không bị đệm (2 dòng tags)", not h2.get("loi") and len(h2.get("tag", [])) == 2 and tags_goi() == ["pay", "pay"], [h2, tags_goi()])
os.environ.pop("TAG_HONG", None)
for ma, ten, ref in (("chi", "Project chỉ có PROD: không ném, ref rơi về «main», trả kế hoạch hợp lệ", "main"),
                     ("pay", "Project có SIT: sha lấy từ cột SIT", "cccccccc"),
                     ("dau", "ENV_ORDER cũ có PROD đứng đầu: không lấy sha từ cột PROD, lấy từ env thấp đầu (SIT)", "cccccccc")):
    GOI.unlink(missing_ok=True)
    c, d5 = http("/tag/ke-hoach", {"phien_ban": "v4.0.0", "dong": [{"repo": "svc", "ref": ""}]}, du_an=ma)
    xem = [json.loads(g[1]) for g in goi() if g[0] == "tag-xem"]
    kiem("AC-424", ten, c == 200 and "loi" not in d5 and d5.get("ma") and (d5.get("dong") or [{}])[0].get("ten") == "v4.0.0-rc-1"
         and xem == [[{"repo": "svc", "ref": ref}]], [c, d5, xem])
srv.shutdown()
sys.exit(1 if sai() else 0)
