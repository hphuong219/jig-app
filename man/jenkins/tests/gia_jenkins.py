"""Jenkins giả trên loopback cho test của màn Jenkins Midnight (FR-180 đến FR-185): job, build, wfapi/describe, consoleText, progressiveText,
Replay (GET {build}/replay/ có textarea _.mainScript, POST {build}/replay/run cần crumb), Restart from Stage (GET {build}/restart/ có select stageName,
POST {build}/restart/restart cần crumb), crumbIssuer, /me. Ghi lại mọi yêu cầu (phương thức, đường, xác thực).

Dùng: srv = Gia(); srv.start() → srv.url; srv.calls; srv.scripts (mainScript Replay đã nhận); srv.restarts (Restart from Stage đã nhận); srv.stop(). Dữ liệu mặc định ở JOBS (sửa được trước khi start).
AC-373: srv.me = 200 (mặc định), 401, 403 hay "treo" (GET /me/api/json không trả lời trong srv.treo giây) cho C-PROD-1 của Jenkins PROD.
Không mạng ngoài 127.0.0.1."""

from __future__ import annotations

import base64
import html
import json
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

NOW = int(time.time() * 1000)
AUTH = "Basic " + base64.b64encode(b"tester:tok-123").decode()
CRUMB = "crumb-xyz"

NODE = """pipeline {
  agent any
  stages {
    stage('Checkout') { steps { checkout scm } }
    stage('Build') { steps { sh 'npm ci && npm run build' } }
    stage('Unit Test') { steps { sh 'npm test' } }
    stage('Security Scans') {
      parallel {
        stage('SonarQube') { steps { sonarScan(projectKey: 'order-svc') } }
        stage('Trivy') { steps { trivyScan(image: "order-svc:${IMAGE_TAG}") } }
      }
    }
    stage('Docker Push') { steps { sh 'docker push' } }
    stage('Approval') {
      input { message 'Deploy?' }
      steps { echo 'approved' }
    }
    stage('Helm Deploy') { steps { sh 'helm upgrade --install' } }
  }
}
"""
WEB = NODE.replace("stage('Security Scans') {\n      parallel {\n        stage('SonarQube') { steps { sonarScan(projectKey: 'order-svc') } }\n        stage('Trivy') { steps { trivyScan(image: \"order-svc:${IMAGE_TAG}\") } }\n      }\n    }",
                   "stage('SonarQube') { steps { sonarScan(projectKey: 'web') } }\n    stage('Trivy') { steps { echo 'trivy' } }")
LIB = "@Library('shared') _\nstandardPipeline(app: 'ledger')\n"  # pipeline trong shared library: mainScript không có stage

NODE_STAGES = ["Checkout", "Build", "Unit Test", "Security Scans", "Docker Push", "Approval", "Helm Deploy"]
WEB_STAGES = ["Checkout", "Build", "Unit Test", "SonarQube", "Trivy", "Docker Push", "Approval", "Helm Deploy"]


def stages(names: list[str], upto: str, last: str) -> list[dict]:
    """Stage đã chạy tới `upto` (gồm nó, trạng thái `last`); sau đó không có (build hỏng dừng ở đó)."""
    out, t = [], NOW - 600000
    for n in names:
        st = last if n == upto else "SUCCESS"
        out.append({"name": n, "status": st, "startTimeMillis": t, "durationMillis": 20000})
        t += 20000
        if n == upto:
            break
    return out


def B(so: int, kq, names, upto, last, log, script=NODE, tag="abcdef01", cause="Started by user Tester", ngat=None, building=False, params=None):
    """params: [(tên, giá trị)] của build (actions.parameters, FR-224); mặc định IMAGE_TAG=tag, RC_TAG rỗng như bảng."""
    return {"params": params if params is not None else [("IMAGE_TAG", tag), ("RC_TAG", "")], "number": so, "result": kq, "building": building, "timestamp": NOW - 900000, "duration": 0 if building else 312000, "estimatedDuration": 300000,
            "stages": stages(names, upto, last) if upto else [{"name": n, "status": "SUCCESS", "startTimeMillis": NOW, "durationMillis": 1000} for n in names],
            "log": log, "script": script, "tag": tag, "cause": cause, "ngat": ngat or [], "wf": "PAUSED_PENDING_INPUT" if last == "PAUSED_PENDING_INPUT" else ""}


LOG_QG = ["[Pipeline] stage", "[sonar] ANALYSIS SUCCESSFUL", "ERROR: QUALITY GATE STATUS: FAILED — new_coverage 61.4 < 80", "Quality Gate failed: ERROR", "ERROR: script returned exit code 1", "Finished: FAILURE"]
LOG_LCOV = ["[sonar] Sensor JavaScript/TypeScript LCOV Coverage", "ERROR: sonarScan: expected a non-empty readable LCOV report at coverage/lcov.info", "ERROR: script returned exit code 1", "Finished: FAILURE"]
LOG_HELM = ["+ helm upgrade --install ledger charts/ledger --wait --timeout 5m", "Error: UPGRADE FAILED: timed out waiting for the condition",
            "  Warning  Failed  kubelet  Failed to pull image \"ledger:1234abcd\": ImagePullBackOff", "ERROR: script returned exit code 1", "Finished: FAILURE"]
LOG_TS = ["> nest build", "src/app.module.ts:42:24 - error TS2307: Cannot find module '@x/contracts'", "Found 1 error.", "ERROR: script returned exit code 2", "Finished: FAILURE"]


def default_jobs() -> dict:
    """env → repo → [build] (mới nhất cuối)."""
    return {
        "SIT": {
            "order-svc": [B(40, "SUCCESS", NODE_STAGES, None, None, ["ok"]), B(41, "FAILURE", NODE_STAGES, "Security Scans", "FAILED", LOG_QG)],
            "web": [B(9, "FAILURE", WEB_STAGES, "SonarQube", "FAILED", LOG_LCOV, script=WEB, tag="feed0001")],
            "ledger": [B(17, "FAILURE", NODE_STAGES, "Helm Deploy", "FAILED", LOG_HELM, script=LIB, tag="1234abcd")],
            "pay": [B(5, "FAILURE", NODE_STAGES, "Build", "FAILED", LOG_TS, tag="0000aaaa")],
        },
        "UAT": {
            "order-svc": [B(22, None, NODE_STAGES, "Approval", "PAUSED_PENDING_INPUT", ["waiting"], building=True)],
            "web": [B(8, "ABORTED", WEB_STAGES, "Approval", "ABORTED", ["Rejected by Lan"], ngat=["Rejected by Lan Nguyen"])],
            "ledger": [B(16, None, NODE_STAGES, "Build", "IN_PROGRESS", ["building"], building=True)],
            "pay": [B(3, "SUCCESS", NODE_STAGES, None, None, ["ok"])],
        },
    }


class Gia:
    def __init__(self, jobs: dict | None = None):
        self.jobs = jobs or default_jobs()
        self.calls: list[tuple[str, str, bool]] = []
        self.scripts: list[tuple[str, str]] = []
        self.restarts: list[tuple[str, str]] = []  # Restart from Stage đã nhận: ("env/repo#n", stageName)
        self.me: int | str = 200  # AC-373: trả lời của GET /me/api/json
        self.treo = 15
        self.lock = threading.RLock()
        self.httpd = None
        self.url = ""

    def job_path(self, env: str, repo: str) -> str:
        return f"/job/AEH/job/pay/job/{env}/job/{repo}/"

    def last(self, env: str, repo: str, b: dict) -> dict:
        return {"number": b["number"], "result": b["result"], "building": b["building"], "timestamp": b["timestamp"], "duration": b["duration"],
                "estimatedDuration": b["estimatedDuration"], "displayName": f"#{b['number']} {b['tag']}", "url": self.url + self.job_path(env, repo) + f"{b['number']}/",
                "actions": [{"parameters": [{"name": "IMAGE_TAG", "value": b["tag"]}, {"name": "RC_TAG", "value": ""}]},
                            {"_class": "hudson.model.CauseAction", "causes": [{"_class": "hudson.model.Cause$UserIdCause", "userId": "tester", "userName": "Tester"}]}]}

    def start(self) -> str:
        gia = self

        class H(BaseHTTPRequestHandler):
            protocol_version = "HTTP/1.1"

            def log_message(self, *a):
                pass

            def send(self, code, body, ctype="application/json", headers=None):
                b = body if isinstance(body, bytes) else (body if isinstance(body, str) else json.dumps(body)).encode()
                self.send_response(code)
                self.send_header("Content-Type", ctype)
                self.send_header("Content-Length", str(len(b)))
                for k, v in (headers or {}).items():
                    self.send_header(k, v)
                self.end_headers()
                self.wfile.write(b)

            def find(self, path):
                p = path.split("/")
                # /job/AEH/job/pay/job/<env>/job/<repo>/<rest...>
                try:
                    env, repo = p[6], p[8]
                except IndexError:
                    return None
                return env, repo, p[9:]

            def do_GET(self):
                ok = self.headers.get("Authorization") == AUTH
                u = urllib.parse.urlparse(self.path)
                gia.calls.append(("GET", u.path, ok))
                if u.path == "/me/api/json" and gia.me != 200:  # AC-373: /me từ chối hay treo (trước cả kiểm xác thực)
                    if gia.me == "treo":
                        time.sleep(gia.treo)
                        return None
                    return self.send(int(gia.me), {"message": "denied"})
                if not ok:
                    return self.send(401, {"message": "no auth"})
                if u.path == "/me/api/json":
                    return self.send(200, {"id": "tester", "fullName": "Tester"})
                if u.path == "/crumbIssuer/api/json":
                    return self.send(200, {"crumbRequestField": "Jenkins-Crumb", "crumb": CRUMB})
                pp = u.path.split("/")
                if len(pp) == 9 and pp[7:] == ["api", "json"] and pp[6] in gia.jobs:  # thư mục env: build mới nhất của mọi job (bảng)
                    env = pp[6]
                    return self.send(200, {"jobs": [{"name": r, "lastBuild": gia.last(env, r, b[-1])} for r, b in gia.jobs[env].items() if b]})
                f = self.find(u.path)
                if not f:
                    return self.send(404, {})
                env, repo, rest = f
                bs = (gia.jobs.get(env) or {}).get(repo)
                if bs is None:
                    return self.send(404, {})
                if rest[:2] == ["api", "json"]:
                    return self.send(200, {"nextBuildNumber": bs[-1]["number"] + 1, "lastBuild": {"number": bs[-1]["number"]}, "inQueue": False,
                                           "builds": [{"number": b["number"], "url": gia.url + gia.job_path(env, repo) + f"{b['number']}/",
                                                       "actions": [{"causes": [{"shortDescription": b["cause"]}]}]} for b in reversed(bs)]})
                if rest and rest[0] in ("lastCompletedBuild", "lastSuccessfulBuild"):
                    b = next((x for x in reversed(bs) if not x["building"] and (rest[0] == "lastCompletedBuild" or x["result"] == "SUCCESS")), None)
                    rest = [str(b["number"])] + rest[1:] if b else ["0"]
                b = next((x for x in bs if rest and str(x["number"]) == rest[0]), None)
                if not b:
                    return self.send(404, {})
                sub = rest[1:]
                if sub[:2] == ["api", "json"]:
                    acts = [{"_class": "hudson.model.CauseAction", "causes": [{"_class": "x", "shortDescription": b["cause"], "userId": "tester", "userName": "Tester"}]}]
                    if b["ngat"]:
                        acts.append({"_class": "jenkins.model.InterruptedBuildAction", "causes": [{"_class": "y", "shortDescription": x} for x in b["ngat"]]})
                    if b.get("params"):
                        acts.append({"_class": "hudson.model.ParametersAction", "parameters": [{"name": n, "value": v} for n, v in b["params"]]})
                    return self.send(200, {"number": b["number"], "building": b["building"], "result": b["result"], "timestamp": b["timestamp"], "duration": b["duration"], "actions": acts})
                if sub[:2] == ["wfapi", "describe"]:
                    st = "IN_PROGRESS" if b["building"] else (b["result"] or "")
                    return self.send(200, {"status": b["wf"] or st, "stages": b["stages"]})
                if sub[:1] == ["consoleText"]:
                    return self.send(200, "\n".join(b["log"]) + "\n", "text/plain")
                if sub[:2] == ["logText", "progressiveText"]:
                    q = dict(urllib.parse.parse_qsl(u.query))
                    text = ("\n".join(b["log"]) + "\n").encode()
                    s = int(q.get("start") or 0)
                    return self.send(200, text[s:], "text/plain", {"X-Text-Size": str(len(text)), **({"X-More-Data": "true"} if b["building"] else {})})
                if sub[:1] == ["restart"] and len(sub) <= 2:  # Restart from Stage: build đã xong, stage cấp cao trừ stage Jenkins tự thêm
                    if b["building"] or b.get("no_restart"):
                        return self.send(404, {})
                    opts = "".join(f'<option value="{html.escape(x["name"])}">{html.escape(x["name"])}</option>' for x in b["stages"] if not x["name"].startswith("Declarative:"))
                    return self.send(200, f'<html><body><form><select name="stageName">{opts}</select></form></body></html>', "text/html")
                if sub[:1] == ["replay"] and len(sub) <= 2:
                    page = f'<html><body><form><textarea name="_.mainScript" checkMethod="post">\n{html.escape(b["script"])}</textarea></form></body></html>'
                    return self.send(200, page, "text/html")
                return self.send(404, {})

            def do_POST(self):
                ok = self.headers.get("Authorization") == AUTH
                u = urllib.parse.urlparse(self.path)
                n = int(self.headers.get("Content-Length") or 0)
                raw = self.rfile.read(n).decode()
                gia.calls.append(("POST", u.path, ok))
                if not ok:
                    return self.send(401, {})
                if self.headers.get("Jenkins-Crumb") != CRUMB:
                    return self.send(403, "No valid crumb was included in the request", "text/html")
                f = self.find(u.path)
                if f and f[2][1:] == ["restart", "restart"]:
                    env, repo, rest = f
                    form = dict(urllib.parse.parse_qsl(raw))
                    stage = form.get("stageName") or ""
                    if json.loads(form.get("json") or "{}").get("stageName") != stage:
                        return self.send(400, "bad form", "text/plain")
                    with gia.lock:
                        bs = gia.jobs[env][repo]
                        orig = next(x for x in bs if str(x["number"]) == rest[0])
                        names = [x["name"] for x in orig["stages"]]
                        if orig["building"] or orig.get("no_restart") or stage not in names:
                            return self.send(400, "not restartable", "text/plain")
                        gia.restarts.append((f"{env}/{repo}#{orig['number']}", stage))
                        new = B(bs[-1]["number"] + 1, None, names, None, None, ["restarted"], script=orig["script"], tag=orig["tag"],
                                cause=f"Restarted from build #{orig['number']}, stage {stage}", building=True)
                        at = names.index(stage)
                        new["stages"] = [{"name": x, "status": "NOT_EXECUTED" if i < at else "IN_PROGRESS", "startTimeMillis": NOW, "durationMillis": 0} for i, x in enumerate(names[: at + 1])]
                        bs.append(new)
                    return self.send(302, "", "text/plain", {"Location": gia.url + gia.job_path(env, repo)})
                if not f or f[2][1:] != ["replay", "run"]:
                    return self.send(404, {})
                env, repo, rest = f
                form = dict(urllib.parse.parse_qsl(raw))
                script = form.get("mainScript") or ""
                if json.loads(form.get("json") or "{}").get("mainScript") != script:
                    return self.send(400, "bad form", "text/plain")
                with gia.lock:
                    bs = gia.jobs[env][repo]
                    orig = next(x for x in bs if str(x["number"]) == rest[0])
                    gia.scripts.append((f"{env}/{repo}#{orig['number']}", script))
                    names = [s["name"] for s in orig["stages"]] or NODE_STAGES
                    import re
                    off = {m for m in re.findall(r"stage\(['\"]([^'\"]+)['\"]\)\s*\{\s*\n?\s*when \{[^\n]*expression \{ false \}", script)}
                    new = B(bs[-1]["number"] + 1, None, names, None, None, ["replayed"], script=script, tag=orig["tag"], cause=f"Replayed #{orig['number']}", building=True)
                    new["stages"] = [{"name": s, "status": "NOT_EXECUTED" if s in off else "IN_PROGRESS", "startTimeMillis": NOW, "durationMillis": 0} for s in names[: names.index(next((x for x in names if x not in off), names[-1])) + 1]]
                    bs.append(new)
                return self.send(302, "", "text/plain", {"Location": gia.url + gia.job_path(env, repo)})

        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), H)
        self.url = f"http://127.0.0.1:{self.httpd.server_address[1]}"
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        return self.url

    def stop(self) -> None:
        if self.httpd:
            self.httpd.shutdown()
            self.httpd.server_close()
