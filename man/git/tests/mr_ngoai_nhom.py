#!/usr/bin/env python3
"""mr_ngoai_nhom.py — AC-558 (FR-291): màn Git đọc MR của repo có link nằm NGOÀI nhóm GitLab của Project (Q1-9).
gl_cmd.py THẬT trong tiến trình con, skill jenkins giả (gia_gitlab). Nguồn đọc lấy từ jenkins_cfm.mr_sources (AC-557).

    python3 man/git/tests/mr_ngoai_nhom.py

Project «ext»: nhóm g/pay; svc = g/pay/svc (trong nhóm), y = g/other/y (ngoài nhóm), z không link.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gia_gitlab import OLD, PAY, chay_gl, kiem, moi_truong, mr, sai  # noqa: E402

T = moi_truong("mr-ngoai-nhom")
EXT = {"ma": "ext", "ten": "Ext", "sm_tag": "tag-ext", "envs": ["SIT"], "gitlab_nhom": "g/pay",
       "repos": {"svc": {"nhom": "svc", "jenkins": "ext/{env}/svc", "gitlab": "g/pay/svc"}, "y": {"nhom": "svc", "jenkins": "ext/{env}/y", "gitlab": "g/other/y"},
                 "z": {"nhom": "web", "jenkins": "ext/{env}/z", "gitlab": ""}}}
# Hai repo cùng trỏ một project GitLab ngoài nhóm: hai nguồn, cùng MR — chỉ được hiện một lần
DOI = {**EXT, "ma": "doi", "repos": {**EXT["repos"], "y2": {"nhom": "svc", "jenkins": "ext/{env}/y2", "gitlab": "g/other/y"}}}
# Link và nhóm ghi khác hoa thường với references.full của GitLab
HOA = {**EXT, "ma": "hoa", "gitlab_nhom": "G/Pay", "repos": {"svc": {"nhom": "svc", "jenkins": "x/{env}/svc", "gitlab": "G/Pay/svc"},
                                                            "y": {"nhom": "svc", "jenkins": "x/{env}/y", "gitlab": "G/Other/Y"}}}
(T / "goc/du-an.json").write_text(json.dumps({"dang": "ext", "ds": [PAY, OLD, EXT, DOI, HOA], "ghi_de": {}}), encoding="utf-8")

Q = "state={s}&scope=all&order_by=updated_at&sort=desc&per_page={n}"
GRP = "groups/g%2Fpay/merge_requests?" + Q
GRP_HOA = "groups/G%2FPay/merge_requests?" + Q
YP = "projects/g%2Fother%2Fy/merge_requests?" + Q
YP_HOA = "projects/G%2FOther%2FY/merge_requests?" + Q
SVCP = "projects/g%2Fpay%2Fsvc/merge_requests?"


def my(iid: int, **k) -> dict:
    """MR của g/other/y (project 7)."""
    return mr(iid, pid=7, web_url=f"https://gitlab.gia.invalid/g/other/y/-/merge_requests/{iid}", references={"full": f"g/other/y!{iid}"}, **k)


def bang(opened: dict, merged: dict | None = None, extra: list | None = None) -> dict:
    """opened/merged: {đường danh sách: [MR]}; thêm chi tiết, approvals, discussions cho mọi MR."""
    out = {"user": [200, {"username": "khoalv", "name": "Khoa Le Van"}]}
    for path, ds in {**opened, **(merged or {})}.items():
        out[path] = [200, ds]
    for ds in [*opened.values(), *(merged or {}).values(), extra or []]:
        for m in ds:
            p = f"projects/{m['project_id']}/merge_requests/{m['iid']}"
            out[p] = [200, m]
            out[p + "/approvals"] = [200, {"approved_by": [{"user": {"name": "Thu Tran", "username": "thutt"}}], "approvals_required": 1, "user_has_approved": False, "user_can_approve": True}]
            out[p + "/discussions?per_page=100"] = [200, []]
            out[p + "/diffs?per_page=100"] = [200, []]
    return out


def ds_of(rc: int, out: str) -> dict:
    return json.loads(out.strip().splitlines()[-1]) if rc == 0 and out.strip() else {}


def lists(calls: list) -> list:
    return sorted(c["get"] for c in calls if "/merge_requests?" in c.get("get", ""))


OPEN = {GRP.format(s="opened", n=100): [mr(1), mr(2)], YP.format(s="opened", n=100): [my(3)]}

# 1, 2: Open có MR của y, lời gọi danh sách đúng nguồn
rc, out, err, calls = chay_gl(T, "mr-ds", "opened", gl=bang(OPEN), du_an="ext")
k = ds_of(rc, out)
keys = [(m["pid"], m["iid"]) for m in k.get("mr", [])] if k else []
by = {m["iid"]: m for m in k.get("mr", [])}
kiem("AC-558", "mr-ds opened: có MR của repo ngoài nhóm (y, project 7) cạnh MR của nhóm; không MR nào hai lần",
     rc == 0 and sorted(keys) == [(5, 1), (5, 2), (7, 3)] and by.get(3, {}).get("repo") == "y" and len(set(keys)) == len(keys), [rc, err[-300:], keys, by.get(3)])
kiem("AC-558", "lời gọi danh sách: đúng nhóm g/pay và project g/other/y; không đọc riêng repo trong nhóm (svc)",
     lists(calls) == sorted([GRP.format(s="opened", n=100), YP.format(s="opened", n=100)]) and not [c for c in calls if c.get("get", "").startswith(SVCP)], lists(calls))
kiem("AC-558", "khong_link rỗng khi có nhóm (z không link), loi_repo rỗng, nhom_url vẫn là link nhóm",
     k.get("khong_link") == [] and k.get("loi_repo") == {} and k.get("nhom_url") == "https://gitlab.gia.invalid/groups/g/pay/-/merge_requests", k)

# 3: Project mọi repo trong nhóm — đúng 1 lời gọi danh sách
rc, out, err, calls = chay_gl(T, "mr-ds", "opened", gl=bang({GRP.format(s="opened", n=100): [mr(1)]}), du_an="pay")
kiem("AC-558", "Project pay (mọi repo có link trong nhóm): đúng 1 lời gọi danh sách, như trước", rc == 0 and lists(calls) == [GRP.format(s="opened", n=100)], [rc, lists(calls)])

# 4: nguồn y 403
g = bang(OPEN)
g[YP.format(s="opened", n=100)] = [403, None]
rc, out, err, calls = chay_gl(T, "mr-ds", "opened", gl=g, du_an="ext")
k = ds_of(rc, out)
kiem("AC-558", "nguồn y 403: loi_repo == {y: 403}, MR của nhóm vẫn đủ", rc == 0 and k.get("loi_repo") == {"y": 403} and sorted(m["iid"] for m in k["mr"]) == [1, 2], [rc, err[-300:], k.get("loi_repo")])

# 5: Merged — y có updated_after, MR merged của y có pipeline, người duyệt qua GraphQL
MG = {GRP.format(s="merged", n=20): [mr(9, state="merged")], YP.format(s="merged", n=20): [my(8, state="merged")]}
rc, out, err, calls = chay_gl(T, "mr-ds", "merged", gl=bang({}, MG), du_an="ext")
k = ds_of(rc, out)
r8 = next((m for m in k.get("mr", []) if m["pid"] == 7 and m["iid"] == 8), {})
gq = [c["gql"] for c in calls if "gql" in c]
kiem("AC-558", "mr-ds merged: nguồn y được đọc với state=merged, per_page=20 (updated_after: đồ giả cắt khỏi nhật ký)",
     rc == 0 and any(c.get("get") == YP.format(s="merged", n=20) for c in calls), [rc, err[-300:], lists(calls)])
kiem("AC-558", "MR merged của y có ở Merged, pipeline và người duyệt đọc qua GraphQL (đường g/other/y)",
     r8.get("repo") == "y" and r8.get("trang_thai") == "merged" and r8.get("nguoi_duyet") == ["Thu Tran"] and r8.get("pipeline")
     and any("g/other/y" in v.values() for v in gq), [r8, gq])

# 6: y có 20 MR merged — day có "y"
MG20 = {GRP.format(s="merged", n=20): [], YP.format(s="merged", n=20): [my(i, state="merged") for i in range(20, 40)]}
rc, out, err, _ = chay_gl(T, "mr-ds", "merged", gl=bang({}, MG20), du_an="ext")
kiem("AC-558", "y đạt 20 MR merged: day chứa «y»", ds_of(rc, out).get("day") == ["y"], [rc, err[-300:], ds_of(rc, out).get("day")])

# 7: mr-mot, mr-xem MR của y trả hàng; MR của project không thuộc Project vẫn 404
q = mr(4, pid=9, references={"full": "g/third/q!4"})
g = bang(OPEN, extra=[q])
rc, out, err, _ = chay_gl(T, "mr-mot", "7", "3", gl=g, du_an="ext")
kiem("AC-558", "mr-mot MR của y: trả hàng (repo ngoài nhóm có link thuộc Project)", rc == 0 and ds_of(rc, out).get("mr", {}).get("iid") == 3, [rc, err[-300:]])
rc, out, err, _ = chay_gl(T, "mr-xem", "7", "3", gl=g, du_an="ext")
kiem("AC-558", "mr-xem MR của y: trả chi tiết, không 404", rc == 0 and ds_of(rc, out).get("mr", {}).get("iid") == 3, [rc, err[-300:], out[-300:]])
rc, out, err, _ = chay_gl(T, "mr-mot", "9", "4", gl=g, du_an="ext")
rc2, out2, err2, _ = chay_gl(T, "mr-xem", "9", "4", gl=g, du_an="ext")
kiem("AC-558", "MR của g/third/q (không thuộc Project): mr-mot, mr-xem vẫn 404", rc != 0 and "404" in err and rc2 != 0 and "404" in err2, [rc, err[-200:], rc2, err2[-200:]])
rc, out, err, _ = chay_gl(T, "mr-mot", "--kiem", "7:3", "9:4", gl=g, du_an="ext")
kiem("AC-558", "mr-mot --kiem 7:3 9:4: chỉ MR của y có hàng (kiểm trước khi Approve/Merge)", rc == 0 and [m["iid"] for m in ds_of(rc, out).get("mr", [])] == [3], [rc, err[-300:], out[-300:]])

# 8: Project chưa có nhóm — y như trước
OLDP = "projects/g%2Fold%2Fapi/merge_requests?" + Q.format(s="opened", n=100)
rc, out, err, calls = chay_gl(T, "mr-ds", "opened", gl={OLDP: [200, []], "user": [200, {}]}, du_an="old")
k = ds_of(rc, out)
kiem("AC-558", "Project old (không nhóm): đọc từng repo có link như trước, khong_link == [ui]", rc == 0 and lists(calls) == [OLDP] and k.get("khong_link") == ["ui"], [rc, lists(calls), k.get("khong_link")])

# 9: hai repo cùng trỏ g/other/y: hai nguồn, MR chỉ một lần (gl_cmd tự khử trùng (project_id, iid))
rc, out, err, calls = chay_gl(T, "mr-ds", "opened", gl=bang(OPEN), du_an="doi")
k = ds_of(rc, out)
keys = [(m["pid"], m["iid"]) for m in k.get("mr", [])]
kiem("AC-558", "hai repo cùng link g/other/y: MR 7!3 chỉ hiện một lần", rc == 0 and sorted(keys) == [(5, 1), (5, 2), (7, 3)], [rc, err[-300:], keys, lists(calls)])

# 10: hoa thường — nhóm G/Pay, link G/Pay/svc, G/Other/Y; references.full chữ thường
HOA_OPEN = {GRP_HOA.format(s="opened", n=100): [mr(1)], YP_HOA.format(s="opened", n=100): [my(3)]}
rc, out, err, calls = chay_gl(T, "mr-ds", "opened", gl=bang(HOA_OPEN), du_an="hoa")
kiem("AC-558", "nhóm, link khác hoa thường: svc (G/Pay/svc) là trong nhóm, không đọc riêng; 2 nguồn",
     rc == 0 and lists(calls) == sorted([GRP_HOA.format(s="opened", n=100), YP_HOA.format(s="opened", n=100)]), [rc, err[-300:], lists(calls)])
g = bang(HOA_OPEN, extra=[q])
r_in = chay_gl(T, "mr-mot", "5", "1", gl=g, du_an="hoa")
r_out = chay_gl(T, "mr-mot", "7", "3", gl=g, du_an="hoa")
r_q = chay_gl(T, "mr-mot", "9", "4", gl=g, du_an="hoa")
kiem("AC-558", "in_project không phân biệt hoa thường: g/pay/svc!1 (nhóm G/Pay) và g/other/y!3 (link G/Other/Y) thuộc Project; g/third/q vẫn 404",
     r_in[0] == 0 and r_out[0] == 0 and r_q[0] != 0 and "404" in r_q[2], [r_in[0], r_in[2][-200:], r_out[0], r_out[2][-200:], r_q[0]])

sys.exit(1 if sai() else 0)
