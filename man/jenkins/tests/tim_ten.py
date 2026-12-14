#!/usr/bin/env python3
"""tim_ten.py — AC-555 (FR-291): `jenkins_cfm.py tim-du-an <link|tên>` nhận tên repo trần. Tên khớp du_an.REPO_NAME (không `..`) thì tra
GitLab `projects?search=` tối đa 3 trang 100, archived=false, so `path` không phân biệt hoa thường: đúng 1 → như link repo; ≥2 → `nhieu` +
`ung_vien` ≤10 (có link) + `con`; 0 → `khong-ten`; 401/403 → token; mất mạng → mang; thiếu GITLAB_PAT → token, không need(). Không đúng 1 thì
không tạo Clusters, không dò Jenkins. Đường link cũ giữ nguyên JSON.
Skill jenkins THẬT của repo (moi_truong: HOME, DEVOPS_TOOL_HOME tạm, devops.env rỗng — bẫy AC-359); GitLab giả trong tiến trình, Clusters và
probe giả có đếm. Không mạng.

    python3 man/jenkins/tests/tim_ten.py
"""
import contextlib
import io
import json
import os
import sys
import urllib.parse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import moi_truong as M  # noqa: E402

T, srv = M.dung(prefix="jig-jk-tim-ten-")
(T / "goc/devops.env").write_text("", encoding="utf-8")  # skill không chép mẫu devops.env có địa chỉ thật khi token() đọc lần đầu
os.environ.update(GITLAB_URL="https://gl.x", GITLAB_PAT="glpat-gia")
check = M.check

import jenkins_cfm as K  # noqa: E402

J = K.J
BASE = "https://gl.x"


def proj(pwn: str, path: str | None = None) -> dict:
    return {"id": abs(hash(pwn)) % 100000, "path": path or pwn.rsplit("/", 1)[-1], "path_with_namespace": pwn, "web_url": f"{BASE}/{pwn}"}


class GL:
    """GitLab giả: `search` = {trang: [project]} cho projects?search=; `groups`, `projects` = đường đầy đủ → bản ghi; `loi` = ngoại lệ ném ra."""
    calls: list = []
    made = 0
    search: dict = {}
    groups: dict = {}
    projects: dict = {}
    loi = None

    def __init__(self):
        GL.made += 1

    def get(self, path):
        GL.calls.append(path)
        if GL.loi:
            raise GL.loi
        if path.startswith("projects?search="):
            page = int(path.rsplit("page=", 1)[1])
            return GL.search.get(page, [])
        if path.startswith("groups/"):
            g = urllib.parse.unquote(path[len("groups/"):].split("/projects?")[0])
            if g not in GL.groups:
                raise J.HttpError(404, path)
            return {"id": 1} if "/projects?" not in path else GL.groups[g]
        if path.startswith("projects/"):
            p = urllib.parse.unquote(path[len("projects/"):])
            if p not in GL.projects:
                raise J.HttpError(404, path)
            return GL.projects[p]
        raise AssertionError(path)


class FakeClusters:
    made = 0

    def __init__(self):
        FakeClusters.made += 1
        self.c = {"nonprod": (None, ""), "prod": (None, "chua_dat")}


probes: list = []


def fake_probe(clusters, env, patterns, name):
    probes.append(env)
    return ({r: True for r in patterns} if env in ("SIT", "PT") else {}), ""


J.GitLab = GL
K.Clusters = FakeClusters
K.probe = fake_probe


def run(arg: str, search=None, groups=None, projects=None, loi=None) -> tuple[dict | None, str, str]:
    """(JSON dòng cuối, toàn bộ stdout, lỗi nếu có SystemExit/ngoại lệ)."""
    GL.calls, GL.made, GL.search, GL.groups, GL.projects, GL.loi = [], 0, search or {}, groups or {}, projects or {}, loi
    FakeClusters.made = 0
    probes.clear()
    buf, err = io.StringIO(), ""
    try:
        with contextlib.redirect_stdout(buf):
            K.find_project(arg)
    except BaseException as e:  # noqa: BLE001 — SystemExit của need() phải lộ ra thành ca hỏng
        err = f"{type(e).__name__}: {e}"
    out = buf.getvalue()
    last = (out.strip().splitlines() or [""])[-1]
    try:
        return json.loads(last), out, err
    except ValueError:
        return None, out, err or "không phải JSON: " + last


def no_jenkins() -> bool:
    return FakeClusters.made == 0 and not probes


check("AC-555", "GITLAB_URL giả được dùng", J.cfg_url("GITLAB_URL") == BASE, J.cfg_url("GITLAB_URL"))

# F1: search khớp một phần, không có path trùng đúng → khong-ten, không nhận order-api-v2.
d, out, err = run("order-api", search={1: [proj("aeh/pay/order-api-v2"), proj("aeh/old/order-api-old")]})
check("AC-555", "F1 tên order-api, search chỉ có order-api-v2/order-api-old → khong-ten, không dò Jenkins",
      d == {"loi": "khong-ten"} and no_jenkins() and "JIG_TIEN" not in out, [d, out, err])

# Query: archived=false, simple=true, tên đã mã hoá.
q = GL.calls[0] if GL.calls else ""
check("AC-555", "query projects?search=order-api&simple=true&archived=false&per_page=100&page=1",
      q == "projects?search=order-api&simple=true&archived=false&per_page=100&page=1", GL.calls)

# F2: hai project trùng path → nhieu, không Clusters/probe, không JIG_TIEN buoc=gitlab.
d, out, err = run("order-api", search={1: [proj("aeh/pay/order-api"), proj("aeh/b2b/order-api"), proj("aeh/pay/order-api-v2")]})
check("AC-555", "F2 hai project trùng path → nhieu, ung_vien đủ hai, xếp theo gitlab",
      d == {"loi": "nhieu", "con": False, "ung_vien": [{"gitlab": "aeh/b2b/order-api", "link": f"{BASE}/aeh/b2b/order-api"},
                                                       {"gitlab": "aeh/pay/order-api", "link": f"{BASE}/aeh/pay/order-api"}]}, [d, err])
check("AC-555", "F2 trùng tên thì không tạo Clusters, không probe, không JIG_TIEN buoc=gitlab",
      no_jenkins() and '"buoc": "gitlab"' not in out, [FakeClusters.made, probes, out])

# F3: đầu vào không phải tên trần, không phải link của GITLAB_URL → link, 0 lời gọi GitLab.
bad_in = ["a/b", "../x", "a..b", "a b", "a" * 101, "https://evil.x/a", "-x", "a\tb", "ống"]
res = {a[:20]: run(a)[0] for a in bad_in}
check("AC-555", "F3 a/b, ../x, a..b, khoảng trắng, 101 ký tự, host lạ… → link, không gọi GitLab",
      all(v == {"loi": "link"} for v in res.values()) and GL.made == 0 and not GL.calls, [res, GL.calls])
d, _, _ = run("a" * 100, search={1: []})
check("AC-555", "F3 tên đúng 100 ký tự vẫn là tên (khong-ten, đã gọi search)", d == {"loi": "khong-ten"} and len(GL.calls) == 1, [d, GL.calls])

# F4: bản trùng ở trang 2 → tìm được; 3 trang đầy thì không gọi trang 4.
full = [proj(f"aeh/x{i}/order-api-{i}") for i in range(100)]
d, out, err = run("order-api", search={1: full, 2: [proj("aeh/pay/order-api")]})
check("AC-555", "F4 bản trùng ở trang 2 → 1 hàng, đã gọi page=2",
      d is not None and [h["gitlab"] for h in d.get("hang", [])] == ["aeh/pay/order-api"] and any(c.endswith("page=2") for c in GL.calls), [d, err, GL.calls])
d, out, err = run("order-api", search={1: full, 2: full, 3: full, 4: [proj("aeh/pay/order-api")]})
check("AC-555", "F4 ba trang đầy → dừng ở page=3, không gọi page=4, khong-ten",
      d == {"loi": "khong-ten"} and len(GL.calls) == 3 and not any(c.endswith("page=4") for c in GL.calls), [d, GL.calls])

# Đúng 1 → như link repo: gitlab_nhom là nhóm chứa repo, hang, goi_y; chỉ một lời gọi GitLab.
d, out, err = run("order-api", search={1: [proj("aeh/pay/order-api"), proj("aeh/pay/order-api-v2")]})
check("AC-555", "đúng 1 project → gitlab_nhom/hang/goi_y như link repo, 1 lời gọi GitLab, có dò Jenkins",
      d == {"gitlab_nhom": "aeh/pay", "goi_y": "order-api", "hang": [{"repo": "order-api", "gitlab": "aeh/pay/order-api", "jenkins": "AEH/pay/{env}/order-api",
                                                                       "nhom": "{env}", "envs": ["SIT", "PT"], "bang_chung": "link"}]}
      and len(GL.calls) == 1 and FakeClusters.made == 1, [d, err, GL.calls])

# F5: đường link cũ giữ nguyên JSON (ghi sẵn từ jenkins_cfm trước AC-555 với cùng giả).
LINK_REPO = {"gitlab_nhom": "aeh/pay", "hang": [{"repo": "order-api", "gitlab": "aeh/pay/order-api", "jenkins": "AEH/pay/{env}/order-api", "nhom": "{env}",
                                                  "envs": ["SIT", "PT"], "bang_chung": "link"}], "goi_y": "order-api"}
LINK_NHOM = {"gitlab_nhom": "aeh/pay", "hang": [{"repo": "ledger", "gitlab": "aeh/pay/ledger", "jenkins": "AEH/pay/{env}/ledger", "nhom": "{env}",
                                                  "envs": ["SIT", "PT"], "bang_chung": "link"},
                                                 {"repo": "order-api", "gitlab": "aeh/pay/order-api", "jenkins": "AEH/pay/{env}/order-api", "nhom": "{env}",
                                                  "envs": ["SIT", "PT"], "bang_chung": "link"}], "goi_y": "pay"}
d1, _, e1 = run(f"{BASE}/aeh/pay/order-api.git", projects={"aeh/pay/order-api": proj("aeh/pay/order-api")})
c1 = list(GL.calls)
d2, _, e2 = run(f"{BASE}/aeh/pay/-/tree/main", groups={"aeh/pay": [proj("aeh/pay/order-api"), proj("aeh/pay/ledger")]})
d3, _, _ = run(f"{BASE}/aeh/khong/co")
check("AC-555", "F5 link repo, link nhóm, link không có → JSON y như trước AC-555, không gọi search",
      d1 == LINK_REPO and d2 == LINK_NHOM and d3 == {"loi": "khong-thay"} and not any("search=" in c for c in c1 + GL.calls), [d1, e1, d2, e2, d3])

# F6: lỗi GitLab ở nhánh tên.
kinds = {n: run("order-api", loi=e)[0] for n, e in (("401", J.HttpError(401, "u")), ("403", J.HttpError(403, "u")), ("0", J.HttpError(0, "u")),
                                                     ("oserror", OSError("down")))}
check("AC-555", "F6 401/403 → token, mã 0 và OSError → mang, không dò Jenkins",
      kinds == {"401": {"loi": "token"}, "403": {"loi": "token"}, "0": {"loi": "mang"}, "oserror": {"loi": "mang"}} and no_jenkins(), kinds)
os.environ.pop("GITLAB_PAT")
d, out, err = run("order-api", search={1: [proj("aeh/pay/order-api")]})
check("AC-555", "F6 thiếu GITLAB_PAT → {loi: token}, không SystemExit, không gọi GitLab, không in hướng dẫn",
      d == {"loi": "token"} and not err and GL.made == 0 and not GL.calls and "HƯỚNG DẪN" not in out, [d, err, out[:300]])
os.environ["GITLAB_PAT"] = "glpat-gia"

# F7: 12 project trùng → 10 ứng viên, mỗi cái có gitlab và link, con = true.
d, out, err = run("order-api", search={1: [proj(f"aeh/g{i:02d}/order-api") for i in range(12)]})
uv = (d or {}).get("ung_vien") or []
check("AC-555", "F7 12 project trùng → ung_vien đúng 10, đủ gitlab + link, con=true",
      (d or {}).get("loi") == "nhieu" and len(uv) == 10 and all(u.get("gitlab") and u.get("link", "").startswith(BASE + "/") for u in uv)
      and d.get("con") is True and no_jenkins(), [d, err])

# F8: path Order-API, tên order-api → khớp 1 hàng, repo giữ path thật, goi_y viết thường.
d, out, err = run("order-api", search={1: [proj("aeh/pay/Order-API")]})
h = (d or {}).get("hang") or [{}]
check("AC-555", "F8 path Order-API khớp tên order-api: hang[0].repo == Order-API, goi_y == order-api",
      h[0].get("repo") == "Order-API" and d.get("goi_y") == "order-api" and d.get("gitlab_nhom") == "aeh/pay", [d, err])

M.ket()
