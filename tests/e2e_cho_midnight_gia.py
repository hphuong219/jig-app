"""e2e_cho_midnight_gia.py — skill Jenkins giả HAI CỤM cho tests/e2e_cho_midnight_wk.sh (màn Waiting Midnight, AC-268, AC-269; FR-172, FR-175, FR-176).
Kịch bản chép tệp này thành <E2E_TOOL_HOME>/.skills/jenkins/scripts/jenkins.py của cầu thử; jenkins_cfm.py và nguon/jenkins/waiting_read.py thật nạp nó.
Không mạng: mọi lời gọi trả dữ liệu trong bộ nhớ.

- NON-PROD https://jk: SIT #1 (env không có Approval), PT #2, UAT #3, UAT #4 (input có tham số), UAT #5.
- PROD https://jkp: PREPROD #7 (PREPROD uses = prod), PROD #8.
- Mỗi lời gọi Jenkins ghi một dòng JSON vào E2E_CHO_LOG (cụm của client, URL), để kịch bản khẳng định token NON-PROD không gọi cụm PROD và ngược lại.
- Lệnh `answer` của skill (cầu gọi qua jenkins_cfm.py sau pin() cụm) ghi dòng {cmd, url, act, id, client}; build đã trả lời rời hàng chờ (E2E_CHO_ST).
- token(): token đúng dạng cho mọi cụm; E2E_CHO_THIEU_PROD=1 thì token Jenkins PROD trống (AC-376, lượt 3 của kịch bản).
- GitLab giả: không có MR (nhóm g/o1 rỗng), để số trên rail chỉ là build.
"""
import json
import os
import sys
import time

NP, PR = "https://jk", "https://jkp"
LOG = os.environ.get("E2E_CHO_LOG", "")
ST = os.environ.get("E2E_CHO_ST", "")
NOW = int(time.time() * 1000)


class HttpError(Exception):
    def __init__(self, code, url="", body=""):
        super().__init__(code)
        self.code, self.url, self.body = code, url, body


def ghi(d):
    if LOG:
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(json.dumps(d) + "\n")


def xong():
    try:
        return set(json.load(open(ST, encoding="utf-8")))
    except (OSError, ValueError):
        return set()


def token(k):
    """AC-376: token của cụm như J.token của skill thật (jenkins_cfm.token_state đọc). E2E_CHO_THIEU_PROD=1: token Jenkins PROD trống (lượt 3)."""
    if k == "JENKINS_PROD_TOKEN" and os.environ.get("E2E_CHO_THIEU_PROD"):
        return ""
    return os.environ.get(k) or "e2e:token"


def findjobs(*a):
    return []


def glproj(gl, repo):
    return [repo]


def cfg_url(k):
    return os.environ.get(k, "")


def enc(s):
    return s


def J(base, e, so):
    return f"{base}/job/O/job/{e}/job/svc/{so}/"


RUN = {NP: [J(NP, "SIT", 1), J(NP, "PT", 2), J(NP, "UAT", 3), J(NP, "UAT", 4), J(NP, "UAT", 5)], PR: [J(PR, "PREPROD", 7), J(PR, "PROD", 8)]}
CHO = {2: 25, 3: 70, 4: 50, 5: 10, 7: 40, 8: 15}  # phút đã dừng ở Approval


class Jenkins:
    def __init__(self, kind="nonprod"):
        self.kind = kind
        self.url = PR if kind == "prod" else NP

    def get(self, u, tree=None):
        ghi({"k": "get", "client": self.url, "u": u})
        if u.endswith("/me/api/json"):
            return {"id": "phuong", "fullName": "Phuong L"}
        so = int(u.rstrip("/").split("/")[-3]) if "/job/" in u else 0  # …/svc/<so>/api/json, …/svc/<so>/wfapi/describe
        if u.endswith("/wfapi/describe"):
            start = NOW - CHO.get(so, 5) * 60000 - 60000
            return {"stages": [{"name": "Checkout", "status": "SUCCESS"}, {"name": "Build", "status": "SUCCESS"}, {"name": "Docker Push", "status": "SUCCESS"},
                               {"name": "Approval", "status": "PAUSED_PENDING_INPUT", "startTimeMillis": start, "durationMillis": CHO.get(so, 5) * 60000 + 60000,
                                "pauseDurationMillis": CHO.get(so, 5) * 60000},
                               {"name": "Helm Deploy", "status": "NOT_EXECUTED"}]}
        return {"number": so, "timestamp": NOW - 3 * 3600000, "actions": [{"parameters": [{"name": "RC_TAG", "value": "v2.%d.0" % so}]}, {"causes": [{"userId": "lan", "userName": "Lan Nguyen"}]}]}


class GitLab:
    def get(self, path):
        return []


def running(jk):
    da = xong()
    return [b for b in RUN[jk.url] if b not in da]


def inputs(jk, b):
    if b in xong():
        return []
    if b.endswith("/4/"):
        return [{"id": "Ap4", "message": "Deploy?", "inputs": [{"name": "TARGET"}]}]
    return [{"id": "Ap" + b.rstrip("/").split("/")[-1], "message": "Deploy?"}]


def who(info):
    return "x"


def param(info, k):
    for a in info.get("actions") or []:
        for p in a.get("parameters") or []:
            if p.get("name") == k:
                return p.get("value")
    return None


def main():
    a = sys.argv[1:]
    if a[:1] == ["answer"]:
        jk = Jenkins()  # jenkins_cfm.pin() thay Jenkins bằng client đã chốt của cụm (FR-122)
        url = a[1]
        if not url.startswith(str(jk.url).rstrip("/") + "/"):
            print("wrong cluster", file=sys.stderr)
            sys.exit(2)
        ghi({"k": "answer", "client": jk.url, "url": url, "act": a[2], "id": a[a.index("--input-id") + 1] if "--input-id" in a else ""})
        d = sorted(xong() | {url})
        if ST:
            json.dump(d, open(ST, "w", encoding="utf-8"))
        print("OK")
        return
    print("không có lệnh " + " ".join(a[:1]), file=sys.stderr)
    sys.exit(2)
