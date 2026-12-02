# Nạp bằng `.` SAU tests/e2e_ws_cau.sh. Dựng cầu thử cho e2e Jenkins/Argo một env (FR-159 đến FR-166): cầu thật, jenkins_cfm.py thật với skill Jenkins giả
# (Jenkins, GitLab trong tiến trình, không mạng), argo_token.py thật với skill argo THẬT của repo nói với Argo giả trên loopback, pbcopy, osascript, claude giả.
# Không đụng cầu 8301, ~/.config/fa-cau, Keychain (cổng thử: token ở tệp thử), Jenkins, GitLab, Argo, AWS thật.
# Cần: D, W, PY. Dùng: jka_gia; jka_trang_thai <thư mục>; jka_argo_mo <cổng Argo giả>; jka_mo <mã đã chép> <cổng> <thư mục> <cổng Argo>; jka_tat.
# Cờ ở $W/co/ (bộ lái WebKit đặt bằng «co», «bo»): can-no (can-i trả no), them-pod (Argo có thêm một pod: kế hoạch đổi), pod-crash (pod mới cũng CrashLoopBackOff),
# web-xong (Jenkins giả: build web #9 ở SIT xong SUCCESS, SM-JA1, SM-JA2). $W/pods.log: dòng thời gian số pod Ready của sit-pay-order-svc (SM-JA6).
# Nhật ký của đồ giả: $W/argo.jsonl (mọi yêu cầu tới Argo giả), $W/osa.log (tham số osascript), $W/clip.txt (clipboard, chỉ của test), $W/claude.log (byte claude giả nhận).
# Ask Claude chạy claude giả trong tmux thật trên socket riêng JKA_SOCK (không phải fa-cau, không phải jig), jka_tat tắt server đó.
JKA_PID=""
JKA_TMUX=$(PATH=/opt/homebrew/bin:/usr/local/bin:$PATH command -v tmux)
JKA_SOCK="jig-e2e-hoi-$$"
jka_gia() { mkdir -p "$W/co" "$W/gia"
cat > "$W/gia/argo_gia.py" <<'P'
"""Argo CD giả cho e2e: app của Project pay ở SIT, PT; resource-tree, events, manifest, logs NDJSON, revisions metadata, can-i, DELETE dựng lại Secret và pod."""
import json, os, sys, threading, time, urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
PORT, W = int(sys.argv[1]), sys.argv[2]
CO = lambda n: os.path.exists(os.path.join(W, "co", n))
LOCK, N, uid = threading.RLock(), time.time(), [0]
iso = lambda giay: time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() - giay))
def u():
    uid[0] += 1
    return "uid-%d" % uid[0]
def pod(ten, health="Healthy", msg="", restart=0):
    return {"kind": "Pod", "version": "v1", "group": "", "name": ten, "namespace": "pay-sit", "uid": u(), "health": {"status": health, **({"message": msg} if msg else {})},
            "info": [{"name": "Restart Count", "value": str(restart)}] + ([{"name": "Status Reason", "value": msg}] if msg else []), "createdAt": iso(600 if restart else 3000)}
def app(ten, health, sync, tag, msg="", op=None, giay=900):
    return {"metadata": {"name": ten}, "spec": {"project": "pay", "source": {"targetRevision": "main", "path": "k8s/" + ten}},
            "status": {"sync": {"status": sync, "revision": ("%08x" % (abs(hash(ten)) % 2 ** 32)) + "e" * 32}, "health": {"status": health, **({"message": msg} if msg else {})},
                       "summary": {"images": ["registry.gia/" + ten.split("-", 2)[2] + ":" + tag, "istio/proxyv2:1.20"]},
                       "operationState": op or {"phase": "Succeeded", "message": "successfully synced (all tasks run)", "startedAt": iso(giay + 20), "finishedAt": iso(giay), "operation": {"initiatedBy": {"username": "minh"}}}}}
APP = {
    "sit-pay-order-svc": app("sit-pay-order-svc", "Degraded", "OutOfSync", "rc-1.2.0", 'Deployment "order-svc" exceeded its progress deadline; DB_PASSWORD=khong-duoc-lot',
                             {"phase": "Failed", "message": "one or more objects failed to apply, token=bi-mat-op", "startedAt": iso(320), "finishedAt": iso(300), "operation": {"initiatedBy": {"username": "lan"}},
                              "syncResult": {"resources": [{"kind": "Job", "name": "migrate", "status": "SyncFailed", "message": "Job failed: password=bi-mat-job"}]}}),
    "sit-pay-ledger": app("sit-pay-ledger", "Healthy", "Synced", "1234abcd", giay=7200),
    "pt-pay-order-svc": app("pt-pay-order-svc", "Healthy", "Synced", "rc-1.1.0", giay=86400),
    "pt-pay-ledger": app("pt-pay-ledger", "Progressing", "Synced", "1234abcd", "Waiting for rollout to finish", giay=60),
}
def es_nodes(app, ns):
    s = app.split("-", 2)[2]
    return [{"kind": "Secret", "version": "v1", "group": "", "name": s + "-env", "namespace": ns, "uid": u(), "parentRefs": [{"kind": "ExternalSecret", "name": s, "namespace": ns, "group": "external-secrets.io"}]},
            {"kind": "ExternalSecret", "version": "v1beta1", "group": "external-secrets.io", "name": s, "namespace": ns, "uid": u(), "health": {"status": "Healthy"}},
            {"kind": "Deployment", "version": "v1", "group": "apps", "name": s, "namespace": ns, "uid": u(), "health": {"status": "Healthy"}}]
NODES = {"sit-pay-order-svc": [pod("order-svc-7f9c-xk2lp", "Degraded", "CrashLoopBackOff", 14), pod("order-svc-7f9c-q8r2m")] + es_nodes("sit-pay-order-svc", "pay-sit"),
         "sit-pay-ledger": [pod("ledger-5d8b-q9wzt")] + [{"kind": "Secret", "version": "v1", "group": "", "name": "ledger-env", "namespace": "pay-sit", "uid": u()}],
         "pt-pay-order-svc": [pod("order-svc-pt-1")] + es_nodes("pt-pay-order-svc", "pay-pt"), "pt-pay-ledger": [pod("ledger-pt-1", "Progressing")]}
NODES["sit-pay-order-svc"][3]["health"] = {"status": "Progressing", "message": "Deployment \"order-svc\" exceeded its progress deadline"}
CHO = []
def ready(app="sit-pay-order-svc"):
    """SM-JA6: ghi «giây số_pod_Healthy» mỗi lần pod của app hai pod đổi, để e2e biết có lúc nào 0 pod Ready không."""
    with LOCK, open(os.path.join(W, "pods.log"), "a") as f:
        f.write("%.3f %d\n" % (time.time(), sum(1 for p in NODES[app] if p["kind"] == "Pod" and (p.get("health") or {}).get("status") == "Healthy")))
ready()
def log_rows(pod, prev):
    if prev:
        return ["2026-11-30T09:59:58Z panic: missing DB_URL", "2026-11-30T09:59:59Z AWS key AKIAABCDEFGHIJKLMNOP"]
    return ["2026-11-30T09:%02d:%02dZ %s c.p.Order - %s" % (i // 60 % 60, i % 60, "ERROR" if i % 97 == 5 else "INFO ", "cannot connect password=hunter2" if i % 97 == 5 else "served GET /orders page=%d" % (i % 50)) for i in range(1, 60001)]
def ghi(m, p, ma):
    with LOCK, open(os.path.join(W, "argo.jsonl"), "a") as f:
        f.write(json.dumps({"m": m, "p": p, "ma": ma}) + "\n")
def tick():
    now = time.time()
    with LOCK:
        due = [x for x in CHO if x[0] <= now]
        for x in due:
            CHO.remove(x)
    for _, f in due:
        f()
class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self, *a): pass
    def tra(self, code, body):
        b = (body if isinstance(body, str) else json.dumps(body)).encode()
        self.send_response(code); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b); ghi(self.command, self.path.split("?")[0], code)
    def parts(self):
        x = urllib.parse.urlparse(self.path)
        return x, {k: v[0] for k, v in urllib.parse.parse_qs(x.query).items()}, x.path.removeprefix("/api/v1/applications/").split("/")
    def do_GET(self):
        tick(); x, q, n = self.parts()
        if self.headers.get("Authorization", "")[:7] != "Bearer ": return self.tra(401, {"message": "no token"})
        if x.path == "/api/v1/applications": return self.tra(200, {"items": list(APP.values())})
        if x.path.startswith("/api/v1/account/can-i/"): return self.tra(200, {"value": "no" if CO("can-no") else "yes"})
        if n[0] not in APP: return self.tra(404, {"message": "not found"})
        t = n[1] if len(n) > 1 else ""
        if t == "resource-tree":
            with LOCK:
                if CO("them-pod") and not any(p["name"] == "order-svc-7f9c-them" for p in NODES[n[0]]) and n[0] == "sit-pay-order-svc":
                    NODES[n[0]].append(pod("order-svc-7f9c-them"))
                return self.tra(200, {"nodes": [dict(p) for p in NODES[n[0]]]})
        if t == "events":
            return self.tra(200, {"items": [{"type": "Warning", "reason": "BackOff", "message": "Back-off restarting failed container app", "count": 14, "lastTimestamp": iso(60), "involvedObject": {"kind": "Pod", "name": "order-svc-7f9c-xk2lp"}},
                                            {"type": "Warning", "reason": "Unhealthy", "message": "Readiness probe failed, Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig", "count": 3, "lastTimestamp": iso(240), "involvedObject": {"kind": "Pod", "name": "order-svc-7f9c-xk2lp"}},
                                            {"type": "Warning", "reason": "Cu", "message": "older than one hour", "count": 1, "lastTimestamp": iso(7200), "involvedObject": {"kind": "Pod", "name": "x"}}] if n[0] == "sit-pay-order-svc" else []})
        if t == "revisions":
            return self.tra(200, {"author": "Lan Nguyen <lan@gia.local>", "message": "Bump %s\n\nbody" % n[0], "date": iso(5400)})
        if t == "resource":
            if q.get("kind") == "Pod": return self.tra(200, {"manifest": json.dumps({"metadata": {"name": q["resourceName"], "creationTimestamp": iso(600)}, "spec": {"containers": [{"name": "app", "env": [{"name": "DB_PASSWORD", "value": "khong-duoc-lot"}]}, {"name": "istio-proxy"}]},
                                                                                     "status": {"containerStatuses": [{"restartCount": 14 if q["resourceName"].endswith("xk2lp") else 0}]}})})
            if q.get("kind") == "ExternalSecret": return self.tra(200, {"manifest": json.dumps({"spec": {"dataFrom": [{"extract": {"key": "sit/pay/" + q["resourceName"]}}]}})})
            return self.tra(404, {"message": "no"})
        if t == "logs":
            rows = log_rows(q.get("podName"), q.get("previous") == "true")
            if q.get("tailLines"): rows = rows[-int(q["tailLines"]):]
            body = "".join(json.dumps({"result": {"content": r, "podName": q.get("podName")}}) + "\n" for r in rows) + json.dumps({"result": {"content": "", "last": True}}) + "\n"
            return self.tra(200, body)
        return self.tra(200, APP[n[0]])
    def do_DELETE(self):
        tick(); x, q, n = self.parts(); kind, name = q.get("kind"), q.get("resourceName")
        if n[0] not in APP or q.get("force") != "false" or q.get("orphan") != "false": return self.tra(400, {"message": "bad"})
        with LOCK:
            old = next((p for p in NODES[n[0]] if p["kind"] == kind and p["name"] == name), None)
            if old: NODES[n[0]].remove(old)
        if not old: return self.tra(404, {"message": "not found"})
        if kind == "Pod" and n[0] == "sit-pay-order-svc": ready()
        if kind == "Secret": CHO.append((time.time() + 0.6, lambda: NODES[n[0]].append({**old, "uid": u()})))
        if kind == "Pod":
            moi = pod(name.rsplit("-", 1)[0] + "-n%d" % (uid[0] + 1), "Progressing")
            with LOCK: NODES[n[0]].append(moi)
            if n[0] == "sit-pay-order-svc": ready()
            def san():
                if CO("pod-crash"): moi.update(health={"status": "Degraded", "message": "back-off restarting failed container"}, info=[{"name": "Status Reason", "value": "CrashLoopBackOff"}, {"name": "Restart Count", "value": "2"}])
                else: moi["health"] = {"status": "Healthy"}
                if n[0] == "sit-pay-order-svc": ready()
            CHO.append((time.time() + 1.2, san))
        return self.tra(200, {})
ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
P
# Skill Jenkins giả (kiểu tests/jenkins_bang.py): Jenkins và GitLab trả dữ liệu trong tiến trình, không mạng. jenkins_cfm.py thật nạp nó qua DEVOPS_TOOL_HOME/.skills.
cat > "$W/gia/jenkins.py" <<'P'
import json, os, time, urllib.parse
class HttpError(Exception):
    def __init__(self, code, url="", body=""): self.code, self.url, self.body = code, url, body
def findjobs(*a): return []
def glproj(gl, repo): return [repo]
def enc(s): return urllib.parse.quote(s, safe="")
def cfg_url(key): return (os.environ.get(key) or "http://gia.invalid").rstrip("/")
def param(b, name): return next((p.get("value") for a in b.get("actions") or [] for p in (a or {}).get("parameters") or [] if p.get("name") == name), None)
def who(b): return ""
def running(jk): return []
def inputs(jk, b): return []
def main(): print("OK")
N = int(time.time() * 1000)
CO_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), *[".."] * 5, "co")  # $W/t/goc/.skills/jenkins/scripts → $W/co
U = lambda e, r, so: f"{cfg_url('JENKINS_NONPROD_URL')}/job/AEH/job/pay/job/{e}/job/{r}/{so}/"
P = lambda **k: [{"parameters": [{"name": n, "value": v} for n, v in k.items()]}]
C = lambda *c: [{"_class": "hudson.model.CauseAction", "causes": list(c)}]
TOI = {"_class": "hudson.model.Cause$UserIdCause", "userId": "phuong", "userName": "Phuong L"}
def B(e, r, so, kq, phut, tag, cause, rc="", **k):
    d = {"number": so, "result": kq, "building": kq is None, "timestamp": N - phut * 60000, "duration": 0 if kq is None else 312000, "estimatedDuration": 300000,
         "displayName": f"#{so} {tag}", "url": U(e, r, so), "actions": P(IMAGE_TAG=tag, RC_TAG=rc) + C(cause)}
    d.update(k); return d
JOBS = {"SIT": [("order-svc", B("SIT", "order-svc", 41, "SUCCESS", 3, "abcdef01", TOI, rc="rc-1.3.0")), ("ledger", B("SIT", "ledger", 17, "FAILURE", 50, "1234abcd", {"_class": "hudson.triggers.TimerTrigger$TimerTriggerCause"})),
                ("web", B("SIT", "web", 9, None, 1, "feed0001", TOI))],
        "PT": [("order-svc", B("PT", "order-svc", 30, "SUCCESS", 1440, "abcdef00", {"_class": "hudson.model.Cause$UpstreamCause"}, rc="rc-1.1.0")), ("ledger", B("PT", "ledger", 12, "SUCCESS", 300, "1234abcd", TOI))],
        "UAT": [("order-svc", B("UAT", "order-svc", 22, "SUCCESS", 4000, "abcdef00", TOI, rc="rc-1.1.0"))]}
class Jenkins:
    def __init__(self, which="nonprod"): self.which, self.url = which, cfg_url("JENKINS_NONPROD_URL")
    def get(self, u, tree=None):
        if u.endswith("/me/api/json"): return {"id": "phuong", "fullName": "Phuong L"}
        part = u.rstrip("/").split("/")
        if part[-1] == "json" and part[-3] in JOBS and part[-5] == "pay":
            xong = os.path.exists(os.path.join(CO_DIR, "web-xong"))  # cờ của bộ lái: build web #9 ở SIT vừa xong
            return {"jobs": [{"name": r, "lastBuild": B("SIT", "web", 9, "SUCCESS", 1, "feed0001", TOI, duration=170000) if xong and r == "web" and part[-3] == "SIT" else b} for r, b in JOBS[part[-3]]]}
        raise HttpError(404, u)
COMMIT = {"abcdef01": ("abcdef01" + "1" * 32, "Fix order total", "Lan Nguyen"), "1234abcd": ("1234abcd" + "2" * 32, "Ledger rounding", "Minh"), "rc-1.2.0": ("12345678" + "3" * 32, "Release 1.2.0", "Huyen"),
          "rc-1.1.0": ("11110000" + "4" * 32, "Release 1.1.0", "Huyen")}
class GitLab:
    def __init__(self): self._tok = "khong-that"
    def get(self, path):
        x = urllib.parse.unquote(path)
        last = x.rsplit("/", 1)[-1].split("?")[0]
        if "/repository/commits/" in x and last in COMMIT: c = COMMIT[last]; return {"id": c[0], "short_id": c[0][:8], "title": c[1], "author_name": c[2]}
        if "/repository/tags/" in x and last in COMMIT: c = COMMIT[last]; return {"name": last, "commit": {"id": c[0], "short_id": c[0][:8], "title": c[1], "author_name": c[2]}}
        if "merge_requests" in x: return []
        raise HttpError(404, path)
P
cat > "$W/gia/pbcopy" <<P
#!/bin/sh
cat > "$W/clip.txt"
P
cat > "$W/gia/osascript" <<P
#!/bin/sh
for a in "\$@"; do printf '%s\n' "\$a"; done >> "$W/osa.log"
P
# claude giả cho Ask Claude: bật bracketed paste, hiện dấu ô nhập của e2e rồi ghi nguyên byte nhận được (tty raw) vào $W/claude.log
cat > "$W/gia/claude" <<P
#!/bin/sh
stty raw -echo
printf '\\033[?2004hJIG-CLAUDE-GIA\\r\\n'
exec cat >> "$W/claude.log"
P
chmod 700 "$W/gia/pbcopy" "$W/gia/osascript" "$W/gia/claude"; }
# Trạng thái: một Project «pay» (SIT, PT, UAT, PROD; ba repo), skill Jenkins giả, skill argo thật, token Argo giả còn hạn một giờ, mã xác nhận thử
jka_trang_thai() { ws_trang_thai "$1"; mkdir -p "$1/nha/Downloads"
  cp "$W/gia/jenkins.py" "$1/goc/.skills/jenkins/scripts/jenkins.py"; cp -R "$D/bo-skill/argo" "$1/goc/.skills/argo"
  "$PY" -c 'import base64, json, sys, time; print("x." + base64.urlsafe_b64encode(json.dumps({"exp": int(time.time()) + 3600}).encode()).decode().rstrip("=") + ".y")' > "$1/argo.token"
cat > "$1/goc/du-an.json" <<'J'
{"dang": "pay", "ds": [
 {"ma": "pay", "ten": "Pay Core", "sm_tag": "pay", "doi_chieu": false, "gitlab_nhom": "aeh/pay", "envs": ["SIT", "PT", "UAT"], "repos": {"order-svc": {"nhom": "svc", "jenkins": "AEH/pay/{env}/order-svc", "gitlab": "aeh/pay/order-svc"}, "ledger": {"nhom": "svc", "jenkins": "AEH/pay/{env}/ledger", "gitlab": "aeh/pay/ledger"}, "web": {"nhom": "web", "jenkins": "AEH/pay/{env}/web", "gitlab": ""}}}]}
J
}
jka_argo_mo() { "$PY" "$W/gia/argo_gia.py" "$1" "$W" >> "$W/argo.out" 2>&1 & JKA_PID=$!
  for _ in $(seq 1 40); do curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$1/api/v1/applications" && return 0; sleep 0.1; done; echo "HONG Argo giả không mở cổng $1"; return 5; }
# JKA_ARGO_PROD: địa chỉ Argo PROD của cầu thử (mặc định cổng đóng 127.0.0.1:9). Rỗng (đo 1:1, tests/proto/do_1_1.sh): không đặt biến, Argo PROD là
# Not set như dữ liệu mẫu của prototype và ô ở Setup › General sửa được; devops.env thử ghi ARGO_PROD_URL rỗng để skill không tự điền địa chỉ thật.
jka_mo() { local src=$1 cong=$2 t=$3 ag=$4 argo_prod=${JKA_ARGO_PROD-http://127.0.0.1:9}; [ "$cong" != 8301 ] || return 9
  [ -n "$argo_prod" ] || [ -f "$t/goc/devops.env" ] || printf 'ARGO_PROD_URL=\nARGO_PROD_TOKEN=\n' > "$t/goc/devops.env"
  (cd "$src" && exec env -i HOME="$t/nha" PATH=/usr/bin:/bin:/usr/sbin:/sbin LANG=en_US.UTF-8 TMPDIR="$t" DEVOPS_TOOL_HOME="$t/goc" CAU_PORT="$cong" CAU_SSH_CONG=$((cong + 2)) CAU_SSH_GIU=0 CAU_TERM= CAU_TMUX=/usr/bin/false CAU_TTYD=/usr/bin/false CAU_SSH_BIN=/usr/bin/false \
    CAU_SSH_CONFIG="$t/ssh_config" CAU_SSH_DK="$t/dk" CAU_VAI_MAC_DINH=ops CAU_MA_TEP="$t/ma.json" CAU_VAI_TEP="$t/vai.json" CAU_KHOA_APP_TEP="$t/khoa-app" CAU_NHAT_KY="$t/nk.log" CAU_THAO_TAC="$t/tt.jsonl" CAU_CONG_CU_TEP="$t/cong-cu.json" CAU_TO_CHUC_TEP="$t/to-chuc.json" \
    CAU_XUAT_TEP="$t/xuat.json" CAU_DEVOPS_RA="$t/devops.json" CAU_ARGO_TOKEN="$t/argo.token" CAU_PHIEN_PROD_TEP="$t/pp.json" CAU_NGUON="$t/nguon" CAU_PBCOPY="$W/gia/pbcopy" CAU_OSASCRIPT="$W/gia/osascript" CAU_CLAUDE="$W/gia/claude" CAU_CLAUDE_LENH=/usr/bin/false \
    CAU_HOI_TMUX="$JKA_TMUX" CAU_HOI_SOCK="$JKA_SOCK" CAU_HOI_THU_MUC="$t/hoi" \
    CAU_AWS=/usr/bin/false CAU_BREW=/usr/bin/false CAU_AWS_PY="$W/khong-co.py" CAU_DOI_CHIEU_PY="$W/gia/dc.py" \
    GITLAB_URL=http://gitlab.gia.invalid JENKINS_NONPROD_URL=http://jenkins.gia.invalid JENKINS_PROD_URL=http://jenkins.gia.invalid ARGO_URL="http://127.0.0.1:$ag" ARGO_NONPROD_URL="http://127.0.0.1:$ag" ${argo_prod:+ARGO_PROD_URL=$argo_prod} \
    NO_PROXY=127.0.0.1 AWS_ENDPOINT_URL_SSO=http://127.0.0.1:9 AWS_CONFIG_FILE="$t/aws-config" "$PY" "$src/devops_cau.py") >> "$t/cau.out" 2>&1 & WS_PID=$!
  for _ in $(seq 1 60); do curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$cong/phien-ban" && return 0; kill -0 "$WS_PID" 2>/dev/null || break; sleep 0.25; done
  echo "HONG cầu thử không mở cổng $cong"; tail -5 "$t/cau.out"; return 5; }
jka_tat() { ws_tat; [ -z "$JKA_TMUX" ] || { "$JKA_TMUX" -L "$JKA_SOCK" kill-server 2>/dev/null; rm -f "${TMUX_TMPDIR:-/tmp}/tmux-$(id -u)/$JKA_SOCK"; }; [ -n "$JKA_PID" ] || return 0; kill "$JKA_PID" 2>/dev/null; wait "$JKA_PID" 2>/dev/null; JKA_PID=""; }
