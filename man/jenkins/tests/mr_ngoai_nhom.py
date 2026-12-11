#!/usr/bin/env python3
"""mr_ngoai_nhom.py — AC-557 (FR-291): `jenkins_cfm.mr_read` (Waiting, kiểm lại trước khi ghi MR) đọc cả nhóm GitLab của Project, cộng mỗi repo
có link nằm NGOÀI nhóm một lời gọi `projects/<repo>/merge_requests`. Repo trong nhóm không đọc riêng; so «trong nhóm» không phân biệt hoa thường;
MR trùng (project_id, iid) chỉ giữ một; repo ngoài nhóm lỗi ghi `loi_repo[<repo>]` mà MR của nhóm vẫn còn; Project chưa có nhóm như trước.
`mr_sources(flt)` là hợp đồng dùng chung với màn Git (AC-558): list[(tên, repo, đường)], `flt` gắn nguyên.
Skill jenkins THẬT của repo (moi_truong: HOME, DEVOPS_TOOL_HOME tạm, devops.env rỗng — bẫy AC-359); GitLab giả trong tiến trình. Không mạng.

    python3 man/jenkins/tests/mr_ngoai_nhom.py
"""
import importlib.util
import os
import sys
import urllib.parse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import moi_truong as M  # noqa: E402

T, srv = M.dung(prefix="jig-jk-mr-ngoai-")
(T / "goc/devops.env").write_text("", encoding="utf-8")
os.environ.update(GITLAB_URL="https://gl.x", GITLAB_PAT="glpat-gia")
check = M.check

import jenkins_cfm as K  # noqa: E402

J = K.J
BASE = "https://gl.x"


def mr(pid: int, iid: int, full: str, luc: str) -> dict:
    return {"project_id": pid, "iid": iid, "references": {"full": f"{full}!{iid}"}, "title": f"t{iid}", "sha": f"s{iid}",
            "web_url": f"{BASE}/{full}/-/merge_requests/{iid}", "updated_at": luc}


class GL:
    """GitLab giả: `ds` = đường đã giải mã (groups/<nhóm> hay projects/<repo>) → danh sách MR mở hay mã lỗi (int)."""
    calls: list = []
    ds: dict = {}

    def get(self, path):
        GL.calls.append(path)
        if "/merge_requests?" in path:
            kind, _, rest = path.partition("/")
            key = kind + "/" + urllib.parse.unquote(rest.split("/merge_requests?")[0])
            v = GL.ds.get(key, [])
            if isinstance(v, int):
                raise J.HttpError(v, path)
            return v
        if path.endswith("/approvals"):
            return {"approved_by": [], "approvals_required": 1, "user_has_approved": False, "user_can_approve": True}
        if "/merge_requests/" in path:
            return {"head_pipeline": {"status": "success"}, "detailed_merge_status": "mergeable", "user": {"can_merge": True}}
        raise AssertionError(path)


J.GitLab = GL
LINK: dict = {}
GROUP = [""]
K.P.gitlab = lambda r: LINK.get(r, "")
K.P.current = lambda: {"ma": "pay", "ten": "Pay", "gitlab_nhom": GROUP[0]}


def setup(group: str, link: dict, ds: dict) -> None:
    GROUP[0] = group
    LINK.clear()
    LINK.update(link)
    K.SERVICES = {r: 1 for r in link}
    GL.calls, GL.ds = [], ds


def lists() -> list:
    return sorted(c.split("?")[0] for c in GL.calls if "/merge_requests?" in c)


PAY = {"x": "g/pay/x", "y": "g/other/y"}
DS = {"groups/g/pay": [mr(1, 10, "g/pay/x", "2"), mr(2, 11, "g/pay/z", "1")], "projects/g/other/y": [mr(3, 20, "g/other/y", "3")]}

# F1: Project g/pay có y ở g/other/y, y có MR mở → mr_read liệt kê, repo == "y".
setup("g/pay", PAY, DS)
d = K.mr_read()
ys = [m for m in d["mr"] if m["pid"] == 3]
check("AC-557", "F1 repo ngoài nhóm (g/other/y) có MR mở → mr_read liệt kê MR đó với repo y, MR của nhóm vẫn có",
      len(ys) == 1 and ys[0]["repo"] == "y" and ys[0]["iid"] == 20 and {(m["pid"], m["iid"]) for m in d["mr"]} == {(1, 10), (2, 11), (3, 20)}
      and d["loi_repo"] == {} and d["khong_link"] == [] and d["nhom"] == "g/pay", d)

# F2: đúng hai lời gọi danh sách: nhóm và repo ngoài nhóm; repo trong nhóm không đọc riêng; không MR nào hai lần.
check("AC-557", "F2 gọi groups/g%2Fpay và projects/g%2Fother%2Fy, không gọi projects/g%2Fpay%2Fx/merge_requests",
      lists() == ["groups/g%2Fpay/merge_requests", "projects/g%2Fother%2Fy/merge_requests"]
      and not any(c.startswith("projects/g%2Fpay%2Fx/merge_requests") for c in GL.calls), GL.calls)

# F2b: repo trong nhóm nhưng link khác hoa thường (G/Pay/X) vẫn là trong nhóm; MR trùng (project_id, iid) từ hai nguồn chỉ giữ một.
setup("g/pay", {"x": "G/Pay/X", "y": "g/other/y", "y2": "g/other/y"},
      {**DS, "projects/g/other/y": [mr(3, 20, "g/other/y", "3")]})
d = K.mr_read()
keys = [(m["pid"], m["iid"]) for m in d["mr"]]
check("AC-557", "F2b link G/Pay/X trong nhóm g/pay (không phân biệt hoa thường) không đọc riêng; MR trùng (project_id, iid) chỉ một lần",
      not any("G%2FPay%2FX" in c for c in GL.calls) and len(keys) == len(set(keys)) == 3, [GL.calls, keys])

# F3: mọi repo trong nhóm → đúng 1 lời gọi danh sách.
setup("g/pay", {"x": "g/pay/x", "w": "g/pay/sub/w"}, DS)
d = K.mr_read()
check("AC-557", "F3 Project mọi repo trong nhóm → đúng 1 lời gọi danh sách (groups/g%2Fpay)",
      lists() == ["groups/g%2Fpay/merge_requests"] and {(m["pid"], m["iid"]) for m in d["mr"]} == {(1, 10), (2, 11)}, GL.calls)

# F4: y trả 403 → MR của nhóm vẫn có, loi_repo == {"y": 403}.
setup("g/pay", PAY, {**DS, "projects/g/other/y": 403})
d = K.mr_read()
check("AC-557", "F4 repo ngoài nhóm lỗi 403 → MR của nhóm còn đủ, loi_repo == {y: 403}",
      {(m["pid"], m["iid"]) for m in d["mr"]} == {(1, 10), (2, 11)} and d["loi_repo"] == {"y": 403}, d)

# F5: Project chưa có nhóm → từng repo có link, khong_link đúng, như trước AC-557.
setup("", {"x": "g/pay/x", "y": "g/other/y", "k": ""}, {"projects/g/pay/x": [mr(1, 10, "g/pay/x", "2")], "projects/g/other/y": 403})
d = K.mr_read()
check("AC-557", "F5 Project chưa có nhóm → đọc từng repo có link, khong_link = repo không link, loi_repo theo repo",
      lists() == ["projects/g%2Fother%2Fy/merge_requests", "projects/g%2Fpay%2Fx/merge_requests"] and [(m["repo"], m["iid"]) for m in d["mr"]] == [("x", 10)]
      and d["khong_link"] == ["k"] and d["loi_repo"] == {"y": 403} and d["nhom"] == "", d)

# F5b: hợp đồng mr_sources cho màn Git: flt gắn nguyên, (tên, repo, đường), nhóm dùng J.enc, repo dùng du_an.
setup("g/pay", PAY, DS)
src = K.mr_sources("state=all&per_page=5")
check("AC-557", "F5b mr_sources(flt) trả [(nhóm, '', groups/…?flt), (y, y, projects/…?flt)], flt không gắn MR_FILTER",
      src == [("g/pay", "", "groups/g%2Fpay/merge_requests?state=all&per_page=5"), ("y", "y", "projects/g%2Fother%2Fy/merge_requests?state=all&per_page=5")], src)

# F6: Waiting (read_gitlab qua K.mr_read thật trên GitLab giả) thấy MR của y (duoc true).
spec = importlib.util.spec_from_file_location("waiting_read_ac557", str(M.G / "nguon/jenkins/waiting_read.py"))
W = importlib.util.module_from_spec(spec)
spec.loader.exec_module(W)
setup("g/pay", PAY, DS)
out = {"build": [], "mr": [], "mr_da": [], "loi": {}, "mot_phan": {}}
W.read_gitlab(out)
check("AC-557", "F6 Waiting read_gitlab: MR của repo ngoài nhóm y (duoc true) vào out.mr",
      any(m["pid"] == 3 and m["repo"] == "y" for m in out["mr"]) and not out["loi"], out)

M.ket()
