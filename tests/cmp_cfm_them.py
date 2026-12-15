#!/usr/bin/env python3
"""cmp_cfm_them.py — AC-623: Project thêm (không phải ClassForMe có sẵn) mang repo Go-ClassForMe so được sau Rescan.

    python3 tests/cmp_cfm_them.py

Lỗi gốc (Jig 2.2.0): Project «classforme-viper» gồm repo ClassForMe; quet_kha_nang.py xếp repo Go có shared/ là co_the, khuôn "cfm",
nhưng Rescan ghi kieu "node" và doi_chieu=False (cfm không trong du_an.KHUON_SO) nên Compare with code báo «off… Rescan…» mãi.
Không gọi GitLab, Jenkins, AWS: scan_code giả trả đúng bảng mức như trên Mac; tiến trình doi_chieu_env.py thay bằng Popen giả ghi lại stdin.
Mọi tệp trong thư mục tạm.
"""
import atexit
import io
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
T = Path(tempfile.mkdtemp(prefix="jig-cmp-cfm-"))
atexit.register(shutil.rmtree, T, True)
(T / "goc/.skills/jenkins/scripts").mkdir(parents=True)
(T / "goc/.skills/jenkins/scripts/jenkins.py").write_text("")
(T / "cfg").mkdir()
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_PORT="8397", CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_TO_CHUC_TEP=str(T / "cfg/tc.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_AWS_ENV_TEP=str(T / "cfg/aws.json"))
os.environ.pop("JIG_DU_AN", None)
sys.path.insert(0, str(G))

import du_an  # noqa: E402

GOC = "aehtechx/agentic-development/classforme/classforme-viper"
GO = [r for r, n in du_an.CFM_GROUP.items() if n == "boundaries"]  # 10 repo Go của ClassForMe
REPOS = {r: {"nhom": n, "jenkins": f"x/{{env}}/{r}", "gitlab": f"{GOC}/{n}/{r}"} for r, n in du_an.CFM_GROUP.items()}
REPOS.update({r: {"nhom": "boundaries", "jenkins": f"x/{{env}}/{r}", "gitlab": f"{GOC}/boundaries/{r}"} for r in ("mock-service", "payment-allocation")})
VIPER = {"ma": "classforme-viper", "ten": "classforme-viper", "sm_tag": "classforme-viper", "envs": ["SIT"], "gitlab_nhom": GOC, "doi_chieu": True, "repos": REPOS}
REN = {**VIPER, "ma": "cfm-ren", "ten": "cfm-ren", "sm_tag": "cfm-ren", "repos": {r: {**m, "gitlab": "khac/" + r} for r, m in REPOS.items()}}  # đường GitLab khác ClassForMe
DS = T / "goc/du-an.json"
DS.write_text(json.dumps({"dang": "classforme-viper", "ds": [VIPER, REN], "ghi_de": {}}), encoding="utf-8")

from cau import config, owner, project  # noqa: E402
from man.secret.cau import sm  # noqa: E402

sai = so = 0


def check(ten: str, ok, them=None) -> None:
    global sai, so
    so += 1
    print(("ok   " if ok else "HONG ") + "AC-623 " + ten + ("" if ok else "  " + json.dumps(them, ensure_ascii=False, default=str)[:600]), flush=True)
    sai += not ok


def row(muc, khuon, ly_do=""):
    return {"muc": muc, "khuon": khuon, "ngon_ngu": "go" if khuon == "cfm" else "", "khung": [], "ly_do": ly_do, "bang_chung": [], "so_khai": 3, "trong": False}


CFM_LY_DO = "Go with shared/ like ClassForMe: Jig reads names, required and defaults"
QUET = {**{r: row("co_the", "cfm", CFM_LY_DO) for r in GO + ["mock-service"]},  # bảng mức như trên Mac ngày 2026-12-14
        "admin-console-web": row("mot_phan", "web", "Browser app: build-time variables, names only"),
        "marketplace-web": row("chua_danh_gia", "", "Repo has no code yet"),
        "payment-allocation": row("chua_danh_gia", "", "Repo has no code yet")}


def scan_gia(paths, line=None, started=None):
    rows = {r: QUET[r] for r in paths}
    return {"repos": rows, "tong": {"dem": {"co_the": sum(x["muc"] == "co_the" for x in rows.values())}, "doi_chieu_goi_y": False, "khuon_goi_y": []}}


project.scan_code = scan_gia
owner.spawn = lambda func, *a: func(*a)  # phép so chạy ngay trong luồng test
GOI: list = []


class PopenGia:
    """Thay doi_chieu_env.py: ghi lại stdin, ghi tệp kết quả hợp lệ. Không kéo mã, không gọi GitLab."""
    def __init__(self, cmd, **k):
        self.stdin, self.stderr, self.cmd = io.StringIO(), io.StringIO(""), cmd
        self.stdin.close = self._close

    def _close(self):
        if getattr(self, "xong", False):  # StringIO gọi close lần nữa lúc dọn rác
            return
        self.xong = True
        v = json.loads(self.stdin.getvalue())
        GOI.append(v)
        Path(v["ra"]).write_text(json.dumps({"env": v["env"], "che_do": v["che_do"], "dich": {r: {} for r in v["ref"]}, "nguon": {}}), encoding="utf-8")

    def wait(self):
        return 0

    def kill(self):
        pass


sm.subprocess.Popen = PopenGia


def secret_file(p):
    f = config.ROOT / "resources" / p["sm_tag"] / "sit" / "aws_secrets_sit.json"
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text("{}", encoding="utf-8")


# 1. Rescan Project thêm có repo Go-ClassForMe: khuôn cfm, Compare bật
secret_file(VIPER)
with du_an.scope("classforme-viper"):
    du_an.pin()
    rs = project.rescan()
p = du_an.find("classforme-viper")
check("Rescan trả ok và doi_chieu=True", rs.get("ok") and rs.get("doi_chieu") is True, rs)
check("du-an.json ghi khuon.kieu = cfm, doi_chieu = True, giữ mức từng repo", p["khuon"]["kieu"] == "cfm" and p["doi_chieu"] is True
      and p["khuon"]["repos"]["bff-portal"]["muc"] == "co_the" and p["khuon"]["repos"]["admin-console-web"]["muc"] == "mot_phan", p.get("khuon"))
k = du_an.khuon(p)
check("du_an.khuon đọc ra kieu cfm kèm repos (Setup vẫn hiện mức)", k["kieu"] == "cfm" and set(k["repos"]) == set(REPOS), k)
check("compare_on True: Compare with code không còn báo «off»", du_an.compare_on(p) is True, p)
check("compared_repos = 12 repo CFM_GROUP của Project; mock-service (cfm ngoài CFM_GROUP) và payment-allocation không so",
      sorted(du_an.compared_repos(p)) == sorted(du_an.CFM_GROUP), du_an.compared_repos(p))

# 2. start_compare chế độ main chạy, đi đường so ClassForMe (stdin không có khuon nên doi_chieu_env.py chạy kiem_env)
with du_an.scope("classforme-viper"):
    du_an.pin()
    r = sm.start_compare("sit", "main")
    kq = sm.read_compare("sit", "main")
v = GOI[-1] if GOI else {}
check("start_compare('sit','main') == {'ok': True}", r == {"ok": True}, r)
check("doi_chieu_env.py nhận ref main của các repo CFM đang dùng, không có khuon (đường cfm)", "khuon" not in v and v.get("ref")
      and set(v["ref"]) <= set(du_an.CFM_GROUP) and set(GO) <= set(v["ref"]) and all(x == ["main"] for x in v["ref"].values()), v)
check("kết quả ghi có dich, không có loi", kq and kq.get("dich") and not kq.get("loi"), kq)

# 3. Quét nền (store_rows) cho cùng kết quả
project.store_rows("classforme-viper", QUET)
p = du_an.find("classforme-viper")
check("store_rows (quét nền lúc thêm workspace) cũng ghi cfm và doi_chieu True", p["khuon"]["kieu"] == "cfm" and p["doi_chieu"] is True, p.get("khuon", {}).get("kieu"))

# 4. Không mở rộng quá: trộn node co_the thì vẫn node; không repo nào trong CFM_GROUP thì không cfm
tron = {**QUET, "x-node": row("co_the", "node")}
check("có repo co_the khuôn node lẫn cfm: khuôn vẫn node (đường trộn chưa làm)", project.khuon_of(tron)["kieu"] == "node", project.khuon_of(tron)["kieu"])
la = {"go-la": row("co_the", "cfm", CFM_LY_DO)}
check("repo Go có shared/ nhưng không phải repo ClassForMe: không cfm, Compare không tự bật", project.khuon_of(la)["kieu"] == "node" and not project.suggested(la), la)
check("ClassForMe có sẵn không đổi: khuon {'kieu': 'cfm'}, 12 repo", du_an.khuon(du_an.CFM) == {"kieu": "cfm"} and sorted(du_an.compared_repos(du_an.CFM)) == sorted(du_an.CFM_GROUP), "")

# 5. Đường GitLab khác ClassForMe: đường so cfm kéo mã theo đường viết sẵn nên không được nhận là cfm khi đọc
with du_an.scope("cfm-ren"):
    du_an.pin()
    project.rescan()
q = du_an.find("cfm-ren")
check("Project cùng tên repo nhưng khác đường GitLab: khuon đọc ra node, không repo cfm nào vào phép so", du_an.khuon(q)["kieu"] == "node" and du_an.compared_repos(q) == ["admin-console-web"], [du_an.khuon(q)["kieu"], du_an.compared_repos(q)])

# 6. AC-630: như classforme-viper trên Mac 2026-12-14 — marketplace-web quét ra co_the khuôn node nên lượt Rescan của 2.2.1 ghi kieu "node";
# du_an.khuon tính lại lúc đọc: repo CFM_GROUP đúng đường GitLab có khuôn cfm thì đi đường cfm, so đủ repo CFM (không chỉ 2 repo web)
VQ = {**QUET, "marketplace-web": row("co_the", "node", "Node app"), "edu-sf-payment-client": row("chua_danh_gia", "java", "Java")}
VREPOS = {**REPOS, "edu-sf-payment-client": {"nhom": "boundaries", "jenkins": "x/{env}/edu-sf-payment-client", "gitlab": f"{GOC}/boundaries/edu-sf-payment-client"}}
VK = {"kieu": "node", "repos": VQ, "nguon_ngoai": [], "quet": {"luc": "2026-12-14 10:00", "phien_ban": 1}}
V2 = {**VIPER, "repos": VREPOS, "khuon": VK, "doi_chieu": True}
k6 = du_an.khuon(V2)
check("AC-630 du-an.json kieu node (Rescan 2.2.1) có repo web node lẫn vào: khuon đọc ra cfm", k6["kieu"] == "cfm" and set(k6["repos"]) == set(VREPOS), k6["kieu"])
check("AC-630 compared_repos = 12 repo CFM_GROUP (mã cũ ra 2 repo web)", sorted(du_an.compared_repos(V2)) == sorted(du_an.CFM_GROUP), du_an.compared_repos(V2))
check("AC-630 lượt Rescan mới vẫn ghi node (ghi không đổi) nhưng đọc ra cfm", project.khuon_of(VQ)["kieu"] == "node" and project.suggested(VQ)
      and du_an.khuon({**V2, "khuon": project.khuon_of(VQ)})["kieu"] == "cfm", "")
V3 = {**V2, "repos": {r: {**m, "gitlab": "khac/" + r} for r, m in VREPOS.items()}}
check("AC-630 cùng bảng mức nhưng đường GitLab khác ClassForMe: vẫn node, chỉ so repo web", du_an.khuon(V3)["kieu"] == "node"
      and sorted(du_an.compared_repos(V3)) == ["admin-console-web", "marketplace-web"], du_an.compared_repos(V3))
V4 = {**V2, "khuon": {**VK, "repos": {**VQ, **{r: row("chua_danh_gia", "", "Repo has no code yet") for r in GO + ["mock-service"]}}}}
check("AC-630 repo CFM chưa quét ra khuôn cfm (chưa có mã): không tự nhận cfm", du_an.khuon(V4)["kieu"] == "node", du_an.khuon(V4)["kieu"])

print(f"{so - sai}/{so} ok")
sys.exit(1 if sai else 0)
