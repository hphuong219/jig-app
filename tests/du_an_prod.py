#!/usr/bin/env python3
"""du_an_prod.py — D-80 (FR-243): PROD theo nguồn, không theo Project. Hợp đồng env theo màn ở du_an.py (AC-411).

    python3 tests/du_an_prod.py

envs_low()/envs_man(co): env thấp của Project trong phạm vi, và danh sách của một màn (thêm đúng một PROD khi nguồn của màn có cấu hình PROD).
ENV_JENKINS["prod"] luôn là PROD, AUTO_APPROVE luôn có PROD, _bases()/of_build nhận build PROD dù Project không khai PROD.
Không gọi mạng: HOME, DEVOPS_TOOL_HOME, tệp cấu hình đều ở thư mục tạm; socket bị vá để ném lỗi.
"""
import atexit
import json
import os
import shutil
import socket
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-dap-"))
atexit.register(shutil.rmtree, T, True)
NP, PR = "https://jk-np.x", "https://jk-prod.x"
for k in ("JIG_DU_AN", "JENKINS_PROD_URL", "JIG_PREPROD_USES"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"), JENKINS_NONPROD_URL=NP)
(T / "goc").mkdir()
(T / "cfg").mkdir()
RP = lambda ma, *ten: {t: {"nhom": "nhom-" + ma, "jenkins": f"{ma}/{{env}}/{t}", "gitlab": f"g/{ma}/{t}"} for t in ten}
PAY = {"ma": "pay", "ten": "Pay", "sm_tag": "tag-pay", "envs": ["SIT", "UAT"], "gitlab_nhom": "g/pay", "repos": RP("pay", "svc")}
TOOL = {"ma": "tool", "ten": "Tool", "sm_tag": "tag-tool", "envs": ["DEV", "QA", "PREPROD", "PROD"], "gitlab_nhom": "g/tool", "repos": RP("tool", "svc")}
CU = {"ma": "cu", "ten": "Old", "sm_tag": "tag-cu", "envs": ["PROD"], "gitlab_nhom": "g/cu", "repos": RP("cu", "svc")}
(T / "goc/du-an.json").write_text(json.dumps({"dang": "pay", "ds": [PAY, TOOL, CU], "ghi_de": {}}), encoding="utf-8")


class _KhongMang(socket.socket):
    def __init__(self, *a, **k):
        raise OSError("du_an_prod: không được gọi mạng")


socket.socket = _KhongMang

import du_an  # noqa: E402

sai = so = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai, so
    so += 1
    print(("ok  " if ok else "HONG"), ma, ten, "" if ok else json.dumps(them, ensure_ascii=False, default=str))
    sai += not ok


def build(base: str, env: str, repo: str = "svc") -> str:
    return du_an.url_job(base, env, repo) + "12/"


# ── (b) envs_low / envs_man
check("AC-411", "Project không khai PROD: envs_man(False) = env thấp, envs_man(True) = env thấp + một PROD cuối",
      du_an.code() == "pay" and du_an.envs_low() == ["SIT", "UAT"] and du_an.envs_man(False) == ["SIT", "UAT"] and du_an.envs_man(True) == ["SIT", "UAT", "PROD"],
      [du_an.envs_low(), du_an.envs_man(False), du_an.envs_man(True)])
check("AC-411", "envs_man trả list mới mỗi lần (màn sửa không đổi Project)", du_an.envs_man(True) is not du_an.envs_man(True) and isinstance(du_an.envs_man(True), list))
with du_an.scope("tool"):
    m = du_an.envs_man(True)
    check("AC-411", "Project có PROD trong envs của tệp (lọc lúc đọc, AC-422): envs_man(True) có đúng một PROD, envs_man(False) không có PROD",
          m == ["DEV", "QA", "PREPROD", "PROD"] and m.count("PROD") == 1 and du_an.envs_low() == ["DEV", "QA", "PREPROD"] and "PROD" not in du_an.envs_man(False), m)
with du_an.scope("cu"):
    check("AC-411", "Project cũ chỉ có PROD: envs_low() rỗng, envs_man(True) = [PROD], envs_man(False) = []",
          du_an.envs_low() == [] and du_an.envs_man(True) == ["PROD"] and du_an.envs_man(False) == [], [du_an.envs_low(), du_an.envs_man(True)])
apply_ok = False
try:
    du_an.apply({**PAY, "envs": ["SIT", "UAT", "PROD"]})
    apply_ok = du_an.envs_man(True) == ["SIT", "UAT", "PROD"]
finally:
    du_an.apply(du_an.find("pay"))
check("AC-411", "apply() với envs có PROD: envs_man(True) vẫn đúng một PROD", apply_ok)
with du_an.scope("tool"):
    trong = du_an.envs_man(False)
check("AC-411", "trong scope ra env của Project của scope, không lẫn Project đang dùng", trong == ["DEV", "QA", "PREPROD"] and du_an.envs_man(False) == ["SIT", "UAT"], trong)
src = (G / "du_an.py").read_text(encoding="utf-8")
check("AC-411", "du_an không import prod_access (prod_access import du_an), envs_man không đọc cấu hình mạng",
      "prod_access" not in "".join(l for l in src.splitlines() if l.lstrip().startswith(("import ", "from "))))

# ── (h) ENV_JENKINS["prod"], AUTO_APPROVE
check("AC-411", "Project không khai PROD: ENV_JENKINS['prod'] == 'PROD' (không trượt sang env cao nhất UAT)", du_an.ENV_JENKINS["prod"] == "PROD", dict(du_an.ENV_JENKINS))
check("AC-411", "AUTO_APPROVE có PROD, giữ env duyệt được của Project (UAT), không có SIT", du_an.AUTO_APPROVE == {"UAT", "PROD"}, sorted(du_an.AUTO_APPROVE))
with du_an.scope("tool"):
    check("AC-411", "Project có PREPROD và PROD: ENV_JENKINS prod = PROD, preprod = PREPROD, PREPROD vẫn duyệt được",
          du_an.ENV_JENKINS["prod"] == "PROD" and du_an.ENV_JENKINS["preprod"] == "PREPROD" and {"QA", "PREPROD", "PROD"} == set(du_an.AUTO_APPROVE), dict(du_an.ENV_JENKINS))
check("AC-411", "MANUAL_APPROVE vẫn có PROD (Trigger PROD không tự approve)", "PROD" in du_an.MANUAL_APPROVE and "PROD" not in du_an.NOT_APPROVABLE)
check("AC-411", "SM_ENV không đổi: env thấp viết thường + prod", list(du_an.SM_ENV) == ["sit", "uat", "prod"], list(du_an.SM_ENV))

# ── (g) _bases / of_build: Jenkins PROD
check("AC-411", "chưa có URL Jenkins PROD: build PROD không nhận (FR-172), build SIT vẫn nhận",
      du_an.of_build(build(NP, "PROD")) is None and du_an.of_build(build(NP, "SIT")) == ("SIT", "svc") and all(e != "PROD" for e, _ in du_an._bases()), du_an._bases())
os.environ["JENKINS_PROD_URL"] = PR
check("AC-411", "có URL Jenkins PROD, Project không khai PROD: of_build(build PROD) = ('PROD', repo), of_project nhận khối pending",
      du_an.of_build(build(PR, "PROD")) == ("PROD", "svc") and du_an.build_correct(build(PR, "PROD")) and du_an.of_project("⏸️  " + build(PR, "PROD") + "\n"), du_an._bases())
check("AC-411", "build PROD trên Jenkins nonprod, hay build SIT trên Jenkins PROD: không nhận",
      du_an.of_build(build(NP, "PROD")) is None and du_an.of_build(build(PR, "SIT")) is None)
ofb = du_an.of_build(build(PR, "PROD"))
check("AC-411", "cụm của build PROD là prod (jenkins_cfm.cluster_of_url = to_chuc.cluster(of_build[0]))", bool(ofb) and du_an.to_chuc.cluster(ofb[0]) == "prod", ofb)
check("AC-411", "(i) build PROD chờ một input không tham số: env nhận được nằm trong AUTO_APPROVE (client.py duoc = env in AUTO_APPROVE and …)", bool(ofb) and ofb[0] in du_an.AUTO_APPROVE)
with du_an.scope("tool"):
    check("AC-411", "Project có PROD trong envs: _bases không lặp PROD hai lần", [e for e, _ in du_an._bases()].count("PROD") == 1, du_an._bases())
del os.environ["JENKINS_PROD_URL"]

# AC-418 (FR-245): cờ PROD của Project đã gỡ; du-an.json cũ có "prod": true vẫn đọc được; Project chỉ có job PROD vẫn không thêm được
from cau import project  # noqa: E402

check("AC-418", "du_an.set_prod và project.prod_set không còn", not hasattr(du_an, "set_prod") and not hasattr(project, "prod_set"))
con = [t for t in ("du_an.py", "cau/project.py", "cau/core.py") if any(x in (G / t).read_text(encoding="utf-8") for x in ("set_prod", "prod_set", "/du-an/prod"))]
check("AC-418", "du_an.py, cau/project.py, cau/core.py không còn nhắc set_prod, prod_set hay /du-an/prod", not con, con)
goc = du_an.file().read_text(encoding="utf-8")
cu = json.loads(goc)
du_an.file().write_text(json.dumps({**cu, "prod": True}), encoding="utf-8")
try:
    d, ds = du_an.read(), du_an.all_items()
    ok = "prod" not in d and [p["ma"] for p in ds] == ["classforme", "pay", "tool", "cu"] and du_an.find("pay")["envs"] == ["SIT", "UAT"]
    check("AC-418", "du-an.json cũ có prod:true: đọc không lỗi, đủ Project, env Project khác không đổi", ok, [d, [(p["ma"], p["envs"]) for p in ds]])
finally:
    du_an.file().write_text(goc, encoding="utf-8")
(T / "Library/Logs").mkdir(parents=True, exist_ok=True)  # activity.log_event khi added() lỡ nhận (falsifier) thì ra HONG, không ném
project.last_scan.clear()
project.last_scan["chi-prod"] = {"repo": "chi-prod", **RP("moi", "chi-prod")["chi-prod"], "envs": ["PROD"]}
project.last_group["du_an"] = du_an.code()
r = project.added("Moi", "moi", "tag-moi", ["chi-prod"], select=False)
check("AC-418", "Project chỉ có job PROD: added() vẫn từ chối «only have a PROD job», du-an.json không có Project mới",
      "only have a PROD job" in str(r.get("loi")) and du_an.find("moi") is None, r)
project.last_scan.clear()

# AC-422 (FR-243, FR-245, D-80): env Project bỏ PROD. Khoá prod và PROD trong envs bỏ lúc đọc; Project cũ chỉ PROD còn với envs rỗng
du_an.file().write_text(json.dumps({**cu, "prod": True}), encoding="utf-8")
try:
    d, ds = du_an.read(), du_an.all_items()
    check("AC-422", "prod:true + envs có PROD: read() bỏ khoá prod, không Project nào (kể cả ClassForMe) có PROD trong envs",
          "prod" not in d and all("PROD" not in p["envs"] for p in ds) and du_an.find("classforme")["envs"] == du_an.CFM["envs"], [(p["ma"], p["envs"]) for p in ds])
    check("AC-422", "Project cũ envs [PROD] còn trong danh sách, envs == [] (trước lần ghi)", (du_an.find("cu") or {}).get("envs") == [], du_an.find("cu"))
    check("AC-422", "Project tool (envs tệp có PROD): envs == env thấp", du_an.find("tool")["envs"] == ["DEV", "QA", "PREPROD"], du_an.find("tool"))
    ghi = du_an.set_unused("tool", [])
    tep = json.loads(du_an.file().read_text(encoding="utf-8"))
    check("AC-422", "sau một lần ghi (set_unused): tệp không còn khoá prod, không còn PROD trong envs nào",
          ghi and "prod" not in tep and all("PROD" not in p["envs"] for p in tep["ds"]), tep)
    check("AC-422", "sau một lần ghi: Project cu vẫn đọc được, envs [], đủ bốn Project",
          [p["ma"] for p in du_an.all_items()] == ["classforme", "pay", "tool", "cu"] and (du_an.find("cu") or {}).get("envs") == [],
          [(p["ma"], p["envs"]) for p in du_an.all_items()])
    with du_an.scope("cu"):
        check("AC-422", "Project cu trong scope: ENV_ORDER rỗng, envs_man(True) = [PROD]", list(du_an.ENV_ORDER) == [] and du_an.envs_man(True) == ["PROD"], list(du_an.ENV_ORDER))
    with du_an.scope("tool"):
        check("AC-422", "Project tool trong scope: ENV_ORDER (nguồn JIG_ENVS, cau/routes.py) không có PROD", list(du_an.ENV_ORDER) == ["DEV", "QA", "PREPROD"], list(du_an.ENV_ORDER))
    try:
        du_an.apply({**PAY, "envs": ["SIT", "UAT", "PROD"]})
        eo, jp = list(du_an.ENV_ORDER), du_an.ENV_JENKINS["prod"]
    finally:
        du_an.apply(du_an.find("pay"))
    check("AC-422", "apply() với envs có PROD: ENV_ORDER không có PROD, ENV_JENKINS prod vẫn = PROD", eo == ["SIT", "UAT"] and jp == "PROD", [eo, jp])
    os.environ["JENKINS_PROD_URL"] = PR
    with du_an.scope("tool"):
        check("AC-422", "sau lật: of_build(build PROD) vẫn ra ('PROD', repo)", du_an.of_build(build(PR, "PROD")) == ("PROD", "svc"), du_an._bases())
    del os.environ["JENKINS_PROD_URL"]
    them = du_an.add({"ma": "moi2", "ten": "Moi2", "sm_tag": "tag-moi2", "envs": ["SIT", "PROD"], "gitlab_nhom": "g/moi2", "repos": RP("moi2", "svc")}, select=False)
    tep = json.loads(du_an.file().read_text(encoding="utf-8"))
    check("AC-422", "add() với envs có PROD: tệp ghi envs không PROD", them and next((p for p in tep["ds"] if p["ma"] == "moi2"), {}).get("envs") == ["SIT"], tep["ds"])
finally:
    du_an.file().write_text(goc, encoding="utf-8")
    du_an.apply(du_an.find("pay"))

print(f"{'XANH' if not sai else 'HONG ' + str(sai)} · {so} phép thử")
sys.exit(1 if sai else 0)
