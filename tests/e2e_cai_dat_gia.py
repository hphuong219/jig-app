#!/usr/bin/env python3
"""Dịch vụ giả cho e2e_cai_dat.sh: Jenkins, GitLab, Argo, AWS SSO ở 127.0.0.1:8398. Chỉ nhận token giả của bài test."""
import base64
import json
import re
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse


WAIT = {"api-one": True, "web-two": True}
COUNTER = [7]
ARGO_POST = []  # FR-127: (app, thân sync)
ARGO_HOI = [0]  # số lần hỏi sau khi nhận sync
FAILED = [False]  # /e2e/jenkins-hong: Jenkins trả 401 như token hết hạn
TWO_SET = [False]  # sau /e2e/cho-lai cả hai repo đều qua gate, để thử duyệt nhiều build
POSTED = []
MR_POST = []
API_LABEL = []
MR = {("api-one", 3): {"title": "Add login", "sha": "aaa11111bbb", "ten": "Ban A", "ok": True, "pipeline": "success"},
      ("api-one", 4): {"title": "Work in progress", "sha": "ccc2222", "draft": True, "ok": True, "pipeline": "running"},
      ("api-one", 5): {"title": "My own change", "sha": "ddd3333", "ok": False, "pipeline": "failed", "conflicts": True},
      ("web-two", 9): {"title": "Fix cart", "sha": "eee4444", "ok": True},
      ("web-two", 10): {"title": "Needs api scope", "sha": "fff5555", "ok": True, "pipeline": "success"},
      ("tool-x", 2): {"title": "Repo without a job", "sha": "ggg6666", "ok": True, "pipeline": "success"},
      ("tool-x", 6): {"title": "Batch one", "sha": "hhh7777", "ok": True, "pipeline": "success"},
      ("tool-x", 7): {"title": "Batch two", "sha": "iii8888", "ok": True, "pipeline": "success"},
      ("tool-x", 8): {"title": "Ready to merge", "sha": "jjj9999", "ok": True, "pipeline": "success", "gop": "mergeable", "quyen_gop": True},
      ("web-two", 11): {"title": "GitLab refuses", "sha": "kkk1010", "ok": True, "pipeline": "success", "gop": "mergeable", "quyen_gop": True}}
MR["api-one", 3].update(gop="not_approved", quyen_gop=True)
MR_MERGE = []  # lệnh merge giả nhận được: "repo !iid sha=..."
MR_MERGE_PATH = re.compile(r"/api/v4/projects/(\d+)/merge_requests/(\d+)/merge$")
PID = {"api-one": 11, "web-two": 12, "tool-x": 13}
MR_PATH = re.compile(r"/api/v4/projects/(\d+)/merge_requests/(\d+)(/approvals|/approve)?$")


def repo_pid(s):
    return next(r for r, i in PID.items() if i == int(s))


def mr_json(r, i):
    m = MR[r, i]
    return {"iid": i, "project_id": PID[r], "references": {"full": f"aeh/team/{r}!{i}"}, "title": m["title"], "sha": m["sha"], "web_url": f"http://127.0.0.1:8398/aeh/team/{r}/-/merge_requests/{i}", "source_branch": "feat", "target_branch": m.get("dich", "main"), "author": {"name": m.get("ten", "Ban B")},
            "updated_at": f"2026-11-06T10:{i:02d}:00Z", "draft": bool(m.get("draft")), "has_conflicts": bool(m.get("conflicts")), "head_pipeline": {"status": m["pipeline"]} if m.get("pipeline") else None,
            **({"detailed_merge_status": m["gop"], "user": {"can_merge": bool(m.get("quyen_gop"))}} if m.get("gop") else {})}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def shop(self, body):
        """Cửa hàng giả cho luồng Postman: login trả token, tạo hàng cần token, xem hàng theo id vừa tạo."""
        p, auth = self.path, self.headers.get("Authorization") or ""
        if p == "/shop/auth/login":
            d = json.loads(body or "{}")
            return self.reply({"data": {"token": "tk-1", "user": {"id": "u-7"}}}) if d.get("pass") == "dung" and d.get("user") == "an" else self.reply({"error": "bad login"}, 401)
        if p.startswith(("/shop/search", "/shop/upload")):
            return self.reply({"ok": True})
        if self.command == "DELETE":
            return self.reply({}, 200)
        if auth != "Bearer tk-1":
            return self.reply({"error": "no token"}, 401)
        if p == "/shop/items":
            d = json.loads(body or "{}")
            b = json.dumps({"id": "it-9", "owner": d.get("owner"), "name": d.get("name")}).encode()
            self.send_response(201)
            self.send_header("Content-Type", "application/json")
            self.send_header("X-Request-Id", "rq-1")
            self.send_header("Content-Length", str(len(b)))
            self.end_headers()
            return self.wfile.write(b)
        if p == "/shop/items/it-9?full=1":
            return self.reply({"data": {"name": "pencil-1"}})
        return self.reply({"error": "no route"}, 404)

    def cfm(self, p, body):
        """BFF giả của CFM cho bộ có sẵn: đăng nhập portal kiểm Origin, hai query của thư mục Portal/Stores."""
        d = json.loads(body or "{}")
        if p == "/cfm/bff-portal/auth/dang-nhap":
            ok = self.headers.get("Origin") == "https://ops.test" and d.get("ten_dang_nhap") == "ops1" and d.get("mat_khau") == "dung"
            return self.reply({"access_token": "ops-tk", "expires_in": 300} if ok else {"ma": "SAI_THONG_TIN"}, 200 if ok else 401)
        if self.headers.get("Authorization") != "Bearer ops-tk":
            return self.reply({"errors": [{"message": "UNAUTHENTICATED"}]}, 401)
        q, v = d.get("query") or "", d.get("variables") or {}
        if "storeApprovalQueue" in q:
            return self.reply({"data": {"storeApprovalQueue": {"total": 1, "items": [{"storePageId": "41", "storeName": "Trung tâm A"}]}}})
        if "storeDetail" in q and v.get("id") == "41":
            return self.reply({"data": {"storeDetail": {"page": {"id": "41", "name": "Trung tâm A"}}}})
        return self.reply({"errors": [{"message": "no route"}], "data": None})

    def do_PUT(self):
        p = urlparse(self.path).path
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0)).decode()
        k = MR_MERGE_PATH.match(p)
        if not k:
            return self.reply({}, 404)
        if self.headers.get("PRIVATE-TOKEN") != "glpat-jig-gia-token":
            return self.reply({"message": "401"}, 401)
        r, i = repo_pid(k.group(1)), int(k.group(2))
        MR_MERGE.append(f"{r} !{i} {body}")
        if i == 11:
            return self.reply({"message": "Method Not Allowed"}, 405)
        if body != "sha=" + MR[r, i]["sha"]:
            return self.reply({"message": "SHA does not match HEAD of source branch"}, 409)
        MR[r, i]["merged"] = True
        return self.reply({"state": "merged", "merge_commit_sha": "feedface0123456789"})

    def do_DELETE(self):
        if self.path.startswith("/shop/"):
            return self.shop("")
        return self.reply({}, 404)

    def reply(self, d, code=200):
        b = json.dumps(d).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_POST(self):
        p = urlparse(self.path).path
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0)).decode()
        if p.startswith("/shop/"):
            return self.shop(body)
        if p.startswith("/cfm/"):
            return self.cfm(p, body)
        if p.startswith("/api-thu/"):
            API_LABEL.append(f"POST {p} {body}")
            return self.reply({"tao": True, "than": body}, 201)
        if p.startswith("/api/v1/applications/") and p.endswith("/sync"):
            if not self.headers.get("Authorization", "").endswith(".chuky"):
                return self.reply({"message": "invalid session"}, 401)
            ARGO_POST.append([p.split("/")[4], json.loads(body or "{}")])
            return self.reply({})
        k = MR_PATH.match(p)
        if k and k.group(3) == "/approve":
            r, i = repo_pid(k.group(1)), int(k.group(2))
            if self.headers.get("PRIVATE-TOKEN") != "glpat-jig-gia-token":
                return self.reply({"message": "401"}, 401)
            if i == 10:
                return self.reply({"error": "insufficient_scope"}, 403)
            if body != "sha=" + MR[r, i]["sha"]:
                return self.reply({"message": "SHA does not match HEAD of source branch"}, 409)
            MR[r, i]["da"] = True
            MR_POST.append(f"{r} !{i} {body}")
            return self.reply({}, 201)
        r = p.split("/job/")[-1].split("/")[0]
        POSTED.append(r + " " + p.rsplit("/", 1)[-1])
        WAIT[r] = False
        self.reply({})

    def do_GET(self):
        p = urlparse(self.path).path
        h = self.headers
        if p.startswith("/shop/"):
            return self.shop("")
        if p.startswith("/api-thu/"):
            API_LABEL.append(f"GET {self.path} auth={h.get('Authorization') or ''}")
            return self.reply({"duong": self.path, "ok": True})
        if p == "/e2e/api":
            return self.reply(API_LABEL)
        if p.startswith("/api/v4/"):
            if h.get("PRIVATE-TOKEN") != "glpat-jig-gia-token":
                return self.reply({"message": "401"}, 401)
            if p == "/api/v4/groups/aeh%2Fteam/merge_requests":
                return self.reply([mr_json(a, b) for a, b in MR if not MR[a, b].get("merged")])
            k = MR_PATH.match(p)
            if k:
                r, i = repo_pid(k.group(1)), int(k.group(2))
                m = MR[r, i]
                if not k.group(3):
                    return self.reply(mr_json(r, i))
                return self.reply({"approved_by": [{"user": {"name": "Nguoi Duyet"}}] if m.get("da") else [], "approvals_required": 2, "user_has_approved": bool(m.get("da")), "user_can_approve": m["ok"] and not m.get("da")})
            if p.endswith("/repository/tags/v1.0.0-rc-1"):
                return self.reply({"commit": {"short_id": "abc12345"}})
            if p == "/api/v4/groups/aeh%2Fteam":
                return self.reply({"id": 1})
            if p == "/api/v4/groups/aeh%2Fteam/projects":
                return self.reply([{"path": "api-one", "path_with_namespace": "aeh/team/api-one"}, {"path": "web-two", "path_with_namespace": "aeh/team/web-two"}, {"path": "lib-x", "path_with_namespace": "aeh/team/lib-x"}])
            return self.reply({"username": "nguoi.moi"} if p.endswith("/user") else {"scopes": ["read_api"]})
        B = "http://127.0.0.1:8398/job/AEH/job/line/"
        if p == "/e2e/post":
            return self.reply(POSTED)
        if p in ("/e2e/jenkins-hong", "/e2e/jenkins-lanh"):
            FAILED[0] = p.endswith("hong")
            return self.reply({})
        if p == "/e2e/cho-lai":
            COUNTER[0] = 8
            TWO_SET[0] = True
            WAIT.update({"api-one": True, "web-two": True})
            return self.reply({})
        if p == "/e2e/mr":
            return self.reply(MR_POST)
        if p == "/e2e/mr-gop":
            return self.reply(MR_MERGE)
        if p == "/e2e/mr-nhieu":  # thêm MR merge được cho bước merge nhiều MR (AC-112)
            g = {"ok": True, "pipeline": "success", "gop": "mergeable", "quyen_gop": True}
            MR.update({("tool-x", 10): {"title": "Batch merge after the refused one", "sha": "ooo1010", **g}, ("tool-x", 12): {"title": "Batch merge one", "sha": "lll1212", **g},
                       ("api-one", 13): {"title": "Batch merge to develop", "sha": "mmm1313", "dich": "develop", **g}, ("api-one", 14): {"title": "Batch merge two", "sha": "nnn1414", **g}})
            return self.reply({})
        if p == "/e2e/mr-commit":
            MR["web-two", 9]["sha"] = "eee9999"
            return self.reply({})
        if p == "/crumbIssuer/api/json":
            return self.reply({"crumbRequestField": "Jenkins-Crumb", "crumb": "c"})
        if p == "/computer/api/json" and FAILED[0]:
            return self.reply({"message": "401"}, 401)
        if p == "/computer/api/json":
            return self.reply({"computer": [{"executors": [{"currentExecutable": {"url": B + f"job/UAT/job/team/job/{r}/{COUNTER[0]}/"}} for r in WAIT if WAIT[r]], "oneOffExecutors": []}]})
        if p.endswith(f"/{COUNTER[0]}/wfapi/pendingInputActions"):
            r = p.split("/job/")[-1].split("/")[0]
            return self.reply([{"id": "Ap1", "message": "Approve promotion to UAT?", "inputs": []}] if WAIT.get(r) else [])
        if p.endswith(f"/{COUNTER[0]}/api/json"):
            return self.reply({"number": COUNTER[0], "actions": [{"parameters": [{"name": "IMAGE_TAG", "value": "abc12345"}, {"name": "RC_TAG", "value": "v1.0.0-rc-1"}]}, {"causes": [{"userName": "Dong Nghiep"}]}]})
        if p == "/job/AEH/api/json":
            return self.reply({"jobs": [{"url": B}]})
        if p == "/job/AEH/job/line/api/json":
            return self.reply({"jobs": [{"name": "SIT", "url": B + "job/SIT/"}, {"name": "UAT", "url": B + "job/UAT/"}]})
        if p in ("/job/AEH/job/line/job/SIT/api/json", "/job/AEH/job/line/job/UAT/api/json"):
            e = p.split("/")[-3]
            return self.reply({"jobs": [{"name": "team", "url": B + f"job/{e}/job/team/", "jobs": [{"name": "api-one", "url": B + f"job/{e}/job/team/job/api-one/"}, {"name": "web-two", "url": B + f"job/{e}/job/team/job/web-two/"}]}]})
        if p.endswith("/job/api-one/api/json") or (TWO_SET[0] and p.endswith("/job/web-two/api/json")):
            return self.reply({"property": [{"parameterDefinitions": [{"name": "APP_REPO_URL", "defaultParameterValue": {"value": "http://127.0.0.1:8398/aeh/team/api-one.git"}}]}],
                             "builds": [{"number": 5, "result": "SUCCESS", "building": False, "timestamp": 1, "displayName": "#5", "url": "http://127.0.0.1:8398/x/5/", "actions": [{"parameters": [{"name": "IMAGE_TAG", "value": "abc12345"}]}]}]})
        if p.endswith("/job/web-two/api/json"):
            return self.reply({"property": [], "builds": []})
        if p == "/job/AEH/job/line/job/SIT/job/team/api/json" or p == "/job/AEH/job/line/job/UAT/job/team/api/json":
            return self.reply({"jobs": [{"name": "api-one", "lastBuild": {"number": 7, "result": "SUCCESS", "building": False, "timestamp": 1, "displayName": "#7", "url": "u", "actions": []}}]})
        if p == "/api/v1/applications":
            app = lambda t, sync_st, health_st, image: {"metadata": {"name": t}, "status": {"sync": {"status": sync_st}, "health": {"status": health_st}, "operationState": {"finishedAt": "2026-11-06T09:00:00Z"}, "summary": {"images": [image]}}}
            if ARGO_HOI[0] > 1:  # đã sync xong
                return self.reply({"items": [app("sit-team-api-one", "Synced", "Healthy", "reg.x/team/api-one:v1.0.0-rc-1"), app("uat-team-api-one", "Synced", "Healthy", "reg.x/team/api-one:abc12345"), app("sit-team-web-two", "Synced", "Degraded", "reg.x/team/web-two:v9")]})
            return self.reply({"items": [app("sit-team-api-one", "Synced", "Healthy", "reg.x/team/api-one:v1.0.0-rc-1"), app("uat-team-api-one", "OutOfSync", "Progressing", "reg.x/team/api-one:abc12345"),
                                       app("sit-team-web-two", "Synced", "Degraded", "reg.x/team/web-two:v9"), app("sit-khac-api-one", "Synced", "Healthy", "reg.x/khac/api-one:khac-tag")]})
        if p == "/e2e/argo":
            return self.reply(ARGO_POST)
        if p.startswith("/api/v1/applications/uat-team-api-one/revisions/"):
            return self.reply({"author": "Ban A <a@x.test>", "message": "Bump api-one"})
        if p == "/api/v1/applications/uat-team-api-one":
            rev, op = "c" * 40, {"phase": "Succeeded", "startedAt": "2026-11-06T09:00:00Z", "syncResult": {"revision": "b" * 40}}
            k = {"metadata": {"name": "uat-team-api-one"}, "spec": {"project": "team", "source": {"targetRevision": "main", "path": "k8s"}},
                 "status": {"sync": {"status": "OutOfSync", "revision": rev}, "health": {"status": "Progressing"}, "operationState": op,
                            "resources": [{"kind": "Deployment", "name": "api-one", "namespace": "uat", "status": "OutOfSync"}, {"kind": "ConfigMap", "name": "cu", "namespace": "uat", "status": "OutOfSync", "requiresPruning": True}]}}
            if ARGO_POST:
                ARGO_HOI[0] += 1
                if ARGO_HOI[0] < 2:
                    k["operation"] = {"sync": {}}
                else:
                    k["status"] = {"sync": {"status": "Synced", "revision": rev}, "health": {"status": "Healthy"}, "operationState": {"phase": "Succeeded", "message": "successfully synced (all tasks run)", "startedAt": "2026-11-25T09:00:00Z", "syncResult": {"revision": rev}}, "resources": []}
            return self.reply(k)
        if p == "/me/api/json" or p.endswith("classforme-viper/api/json"):
            if h.get("Authorization") != "Basic " + base64.b64encode(b"nguoi.moi:11aabbccddeeff00112233").decode():
                return self.reply({}, 401)
            return self.reply({"id": "nguoi.moi", "name": "classforme-viper"})
        if p == "/auth/login":
            body = base64.urlsafe_b64encode(json.dumps({"exp": int(time.time()) + 3600}).encode()).rstrip(b"=").decode()
            t = "aaa." + body + ".chuky"
            self.send_response(302)
            self.send_header("Location", "/applications")
            self.send_header("Set-Cookie", "argocd.token=2:" + t[:9] + "; Path=/; HttpOnly")
            self.send_header("Set-Cookie", "argocd.token-1=" + t[9:] + "; Path=/; HttpOnly")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None
        if p == "/applications":
            return self.reply({"trang": "argo"})
        if p == "/api/v1/session/userinfo":
            return self.reply({"loggedIn": h.get("Authorization", "").endswith(".chuky")})
        if p == "/assignment/accounts":
            return self.reply({"accountList": [{"accountId": "222222222222", "accountName": "AEH Non Prod", "emailAddress": "x"}, {"accountId": "333333333333", "accountName": "AEH Prod", "emailAddress": "y"}]})
        if p == "/assignment/roles":
            return self.reply({"roleList": [{"roleName": "Developer", "accountId": "1"}, {"roleName": "ReadOnly", "accountId": "1"}]})
        return self.reply({}, 404)


ThreadingHTTPServer(("127.0.0.1", 8398), Handler).serve_forever()
