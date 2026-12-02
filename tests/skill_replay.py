#!/usr/bin/env python3
"""tests/skill_replay.py — D-24 (Q-G3, FR-182, FR-183): lệnh `replay --build <url> --skip … [--plan] [--yes]` của skill jenkins đi kèm Jig
(bo-skill/jenkins/scripts/jenkins.py), chạy thật như người dùng gọi skill, nói với Jenkins giả trên loopback.

    python3 tests/skill_replay.py

Không gọi mạng ngoài 127.0.0.1; DEVOPS_TOOL_HOME là thư mục tạm (skill tự ghi devops.env mẫu ở đó, không chạm devops.env thật).
Kiểm: --plan và thiếu --yes chỉ in kế hoạch, không POST; --yes POST {build}/replay/run với mainScript đã tắt đúng stage (cùng kết quả với
nguon/jenkins/replay.disable của Jig), lấy crumb khi Jenkins đòi; build đang chạy, mainScript không có stage, không có Replay: từ chối, không POST;
--prod dùng địa chỉ, token PROD; token không ra stdout."""
import html
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
sys.path.insert(0, str(G / "man/jenkins/tests"))
from nguon.jenkins import replay as R  # noqa: E402
import gia_jenkins as GJ  # noqa: E402

SKILL = G / "bo-skill/jenkins/scripts/jenkins.py"
T = Path(tempfile.mkdtemp(prefix="jig-skill-replay-"))
sai = 0
POST, SEEN = [], []
BUILDS = {"/job/AEH/job/pay/job/SIT/job/order-svc/41/": (GJ.NODE, False), "/job/AEH/job/pay/job/SIT/job/web/9/": (GJ.WEB, False),
          "/job/AEH/job/pay/job/UAT/job/ledger/16/": (GJ.NODE, True), "/job/AEH/job/pay/job/SIT/job/ledger/7/": (GJ.LIB, False)}
CRUMB = {"can": True}
MA = "AC-275 D-24"  # đơn vị chấm trong .shield/units.toml: Replay (FR-182) qua skill đi kèm Jig


def check(ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + MA + " " + ten + ("" if ok else "  " + json.dumps(them, ensure_ascii=False, default=str)[:600]))
    sai += not ok


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def tra(self, code, body, ctype="application/json"):
        b = (body if isinstance(body, str) else json.dumps(body)).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        SEEN.append((self.server.server_port, self.headers.get("Authorization", "")))
        u = urllib.parse.urlparse(self.path).path
        if u == "/crumbIssuer/api/json":
            return self.tra(200, {"crumbRequestField": "Jenkins-Crumb", "crumb": "crumb-xyz"})
        for b, (script, building) in BUILDS.items():
            if u == b + "api/json":
                return self.tra(200, {"number": int(b.rstrip("/").rsplit("/", 1)[1]), "building": building, "result": None if building else "FAILURE"})
            if u == b + "replay/":
                return self.tra(200, f'<form><textarea name="_.mainScript" checkMethod="post">\n{html.escape(script)}</textarea></form>', "text/html")
            if u == b.rsplit("/", 2)[0] + "/api/json":
                return self.tra(200, {"nextBuildNumber": int(b.rstrip("/").rsplit("/", 1)[1]) + 2})
        if u.endswith("/replay/"):
            return self.tra(200, "<html>no replay</html>", "text/html")
        return self.tra(404, {"message": "no"})

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        body = urllib.parse.parse_qs(self.rfile.read(n).decode())
        if CRUMB["can"] and self.headers.get("Jenkins-Crumb") != "crumb-xyz":
            return self.tra(403, "No valid crumb was included in the request", "text/plain")
        POST.append((self.server.server_port, self.path, body))
        self.send_response(302)
        self.send_header("Location", "/")
        self.send_header("Content-Length", "0")
        self.end_headers()


def serve():
    s = ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


NP, PR = serve(), serve()
ENV = {k: v for k, v in os.environ.items() if not k.startswith(("JENKINS_", "GITLAB_", "ARGO_", "HTTP", "http"))}
ENV.update(DEVOPS_TOOL_HOME=str(T), JENKINS_NONPROD_URL=f"http://127.0.0.1:{NP.server_port}", JENKINS_NONPROD_TOKEN="tester:tok-123",
           JENKINS_PROD_URL=f"http://127.0.0.1:{PR.server_port}", JENKINS_PROD_TOKEN="prod:tok-999", NO_PROXY="127.0.0.1")


def skill(*args):
    r = subprocess.run([sys.executable, str(SKILL), "replay", *args], env=ENV, capture_output=True, text=True, timeout=60, cwd=str(T))
    return r.returncode, r.stdout, r.stderr


try:
    B = f"http://127.0.0.1:{NP.server_port}/job/AEH/job/pay/job/SIT/job/order-svc/41/"
    rc, o, e = skill("--build", B, "--skip", "Security Scans", "--plan")
    want, diff = R.disable(GJ.NODE, ["Security Scans"])
    check("--plan: in kế hoạch (stage tắt, build dự kiến #43, diff có dòng when … false), không POST",
          rc == 0 and not POST and "tắt: Security Scans" in o and "#43" in o and R.WHEN_OFF in o and "CHƯA POST" in o, [rc, o, e])
    check("diff in ra đúng các dòng của Jig (nguon/jenkins/replay.disable)", all(line in o for _, line in diff), [o, diff])
    rc, o, e = skill("--build", B, "--skip", "Security Scans")
    check("thiếu --yes: vẫn chỉ in kế hoạch (quy ước GHI của skill), không POST", rc == 0 and not POST and "CHƯA POST" in o, [rc, o])
    rc, o, e = skill("--build", B, "--skip", "Security Scans", "--plan", "--yes")
    check("--plan thắng --yes: không POST", rc == 0 and not POST, [rc, o])
    rc, o, e = skill("--build", B, "--skip", "Security Scans", "--yes")
    sent = POST[-1][2] if POST else {}
    check("--yes: POST {build}/replay/run một lần, lấy crumb khi Jenkins đòi, mainScript đúng bản Jig sửa, json cùng script",
          rc == 0 and len(POST) == 1 and POST[0][1] == "/job/AEH/job/pay/job/SIT/job/order-svc/41/replay/run" and sent.get("mainScript") == [want]
          and json.loads(sent.get("json", ["{}"])[0]).get("mainScript") == want and "HTTP 302" in o, [rc, o, e, POST])
    W = f"http://127.0.0.1:{NP.server_port}/job/AEH/job/pay/job/SIT/job/web/9/"
    rc, o, e = skill("--build", W, "--skip", "SonarQube", "Trivy", "--yes")
    w2, _ = R.disable(GJ.WEB, ["SonarQube", "Trivy"])
    check("web: tắt nhiều stage một lần (SonarQube, Trivy), cùng kết quả với Jig", rc == 0 and len(POST) == 2 and POST[1][2].get("mainScript") == [w2], [rc, o, e])
    n0 = len(POST)
    rc, o, e = skill("--build", f"http://127.0.0.1:{NP.server_port}/job/AEH/job/pay/job/UAT/job/ledger/16/", "--skip", "Security Scans", "--yes")
    check("build đang chạy: từ chối, không POST", rc == 1 and len(POST) == n0 and "đang chạy" in e, [rc, o, e])
    rc, o, e = skill("--build", f"http://127.0.0.1:{NP.server_port}/job/AEH/job/pay/job/SIT/job/ledger/7/", "--skip", "Security Scans", "--yes")
    check("mainScript không có stage (shared library): từ chối, không POST", rc == 1 and len(POST) == n0 and "không có stage 'Security Scans'" in e, [rc, o, e])
    rc, o, e = skill("--build", f"http://127.0.0.1:{NP.server_port}/job/AEH/job/pay/job/SIT/job/khac/3/", "--skip", "Security Scans", "--yes")
    check("không đọc được mainScript: từ chối, không POST", rc == 1 and len(POST) == n0, [rc, o, e])
    rc, o, e = skill("--build", B, "--yes")
    check("thiếu --skip: argparse từ chối", rc == 2 and len(POST) == n0, [rc, e[-200:]])
    SEEN.clear()
    PB = f"http://127.0.0.1:{PR.server_port}/job/AEH/job/pay/job/SIT/job/order-svc/41/"
    rc, o, e = skill("--prod", "--build", PB, "--skip", "Security Scans", "--plan")
    check("--prod: đọc ở Jenkins PROD bằng token PROD, không đụng NON-PROD", rc == 0 and SEEN and all(p == PR.server_port for p, _ in SEEN)
          and all(a == "Basic " + __import__("base64").b64encode(b"prod:tok-999").decode() for _, a in SEEN), [rc, o, e, SEEN[:3]])
    check("token không ra stdout, stderr", not any(x in o + e for x in ("tok-123", "tok-999")))
    check("skill chạy được với Python 3.8 (không chú thích kiểu list[...], tuple[...] trong phần replay)",
          "tuple[" not in SKILL.read_text().split("def _rp_skip", 1)[1].split("def cmd_replay", 1)[0])
finally:
    NP.shutdown()
    PR.shutdown()
    shutil.rmtree(T, ignore_errors=True)
print("XANH" if not sai else f"HONG {sai}")
sys.exit(1 if sai else 0)
