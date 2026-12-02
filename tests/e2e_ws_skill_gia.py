"""e2e_ws_skill_gia.py — skill Jenkins giả cho tests/e2e_ws_wk.sh (AC-196, AC-198: số Waiting theo workspace).
ws_skill (tests/e2e_ws_cau.sh) chép tệp này thành <DEVOPS_TOOL_HOME>/.skills/jenkins/scripts/jenkins.py của cầu thử; jenkins_cfm.py và
nguon/jenkins/waiting_read.py thật nạp nó (đường đọc của trang Waiting Midnight, /cho/doc). Cùng dữ liệu với jk.py giả của ws_gia (/cho-toi của shell):
ClassForMe một build UAT notification #806 và một MR !41 cần tôi duyệt; Pay Core một build order-svc #12; Tooling một build runner #3.
Cờ <W>/co/tool-hong: Jenkins của Tooling trả 401. Không mạng: địa chỉ lạ thì HttpError 404 như máy chủ không có.
"""
import json
import os
import time
from pathlib import Path

CO = Path(__file__).resolve().parents[5] / "co"  # <W>/t/goc/.skills/jenkins/scripts/jenkins.py → <W>/co
NOW = int(time.time() * 1000)
VIEC = {"classforme": [("notification", 806, 125)], "pay": [("order-svc", 12, 300)], "tool": [("runner", 3, 20)]}
MR = {"classforme": [("notification", 41)]}


class HttpError(Exception):
    def __init__(self, code, url="", body=""):
        super().__init__(code)
        self.code, self.url, self.body = code, url, body


def ma():
    return os.environ.get("JIG_DU_AN", "classforme")


def hong():
    return ma() == "tool" and (CO / "tool-hong").exists()


def findjobs(*a):
    return []


def glproj(gl, repo):
    return [repo]


def cfg_url(k):
    return os.environ.get(k, "")


def enc(s):
    return s


def builds(base):
    import du_an  # noqa: PLC0415  nạp lúc gọi: jenkins_cfm nạp skill trước khi đường dẫn của Project sẵn sàng
    return {du_an.url_job(base, "UAT", r) + str(so) + "/": (so, phut) for r, so, phut in VIEC.get(ma(), [])}


class Jenkins:
    def __init__(self, kind="nonprod"):
        import to_chuc  # noqa: PLC0415
        self.kind = kind
        self.url = (to_chuc.cluster_url("jenkins", "prod") if kind == "prod" else "") or to_chuc.url("jenkins")

    def get(self, u, tree=None):
        if hong():
            raise HttpError(401, u)
        if u.endswith("/me/api/json"):
            return {"id": "an", "fullName": "An"}
        for b, (so, phut) in builds(self.url).items():
            if u == b + "wfapi/describe":
                start = NOW - phut * 60000 - 60000
                return {"stages": [{"name": "Build", "status": "SUCCESS"}, {"name": "Approval", "status": "PAUSED_PENDING_INPUT", "startTimeMillis": start,
                                   "durationMillis": phut * 60000 + 60000, "pauseDurationMillis": phut * 60000}, {"name": "Helm Deploy", "status": "NOT_EXECUTED"}]}
            if u == b + "api/json":
                return {"number": so, "timestamp": NOW - phut * 60000 - 120000,
                        "actions": [{"parameters": [{"name": "RC_TAG", "value": "v1.3.0"}]}, {"causes": [{"userId": "lan", "userName": "Lan"}]}]}
        raise HttpError(404, u)


class GitLab:
    def get(self, path):
        base = cfg_url("GITLAB_URL").rstrip("/")
        mr = MR.get(ma(), [])
        if path.startswith("groups/") and "/merge_requests?" in path:
            return [{"project_id": 1, "iid": iid, "title": "Fix login", "web_url": f"{base}/aeh/{repo}/-/merge_requests/{iid}", "sha": "abcdef1234567",
                     "source_branch": "fix", "target_branch": "main", "author": {"name": "Lan"}, "updated_at": "2026-11-25T01:00:00Z", "draft": False,
                     "has_conflicts": False, "references": {"full": f"aeh/{repo}!{iid}"}} for repo, iid in mr]
        for _, iid in mr:
            p = f"projects/1/merge_requests/{iid}"
            if path == p:
                return {"head_pipeline": {"status": "success"}, "detailed_merge_status": "mergeable", "user": {"can_merge": True}}
            if path == p + "/approvals":
                return {"approved_by": [], "approvals_required": 1, "user_has_approved": False, "user_can_approve": True}
            if path.startswith(p + "/discussions"):
                return []
        if "/merge_requests" in path:
            return []
        raise HttpError(404, path)


def running(jk):
    if hong():
        raise HttpError(401, jk.url)
    return list(builds(jk.url))


def inputs(jk, b):
    return [{"id": "Ap" + b.rstrip("/").split("/")[-1], "message": "Deploy?"}] if b in builds(jk.url) else []


def who(info):
    return "lan"


def param(info, k):
    for a in info.get("actions") or []:
        for p in a.get("parameters") or []:
            if p.get("name") == k:
                return p.get("value")
    return None


def main():
    print(json.dumps({"loi": "skill giả của e2e_ws_wk không có lệnh này"}))
