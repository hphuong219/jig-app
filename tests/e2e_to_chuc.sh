#!/bin/bash
# e2e_to_chuc.sh — AC-171 (FR-84), chạy TRÊN MAC: mục Organization ở Setup, bấm thật trên Chrome headless.
#   python3 .sas-jig/shield/mac.py e2e tests/e2e_to_chuc.sh
# Không có E2E_URL: là vỏ, dựng cầu thử cổng 8541 qua tests/e2e_thu.sh (mọi tệp trạng thái, cả to-chuc.json, trong thư mục thử) rồi chạy lại
# chính tệp này làm kịch bản. Kịch bản: Jenkins, GitLab, Argo, trang AWS giả bằng HTTPS thật trên localhost (chứng chỉ tự ký, cầu tin qua
# SSL_CERT_FILE), skill thật của repo (bo-skill/) đọc qua liên kết trong DEVOPS_TOOL_HOME thử với devops.env giả
# (token giả, GITLAB_URL cũ trỏ máy không có); cầu dựng lại với các biến đó. Cổng: 8541 cầu, 8542 máy lạ, 8544 Jenkins, 8545 GitLab,
# 8546 Argo, 8547 AWS, 8549 Chrome. ANH=<thư mục> (mặc định /tmp/jigU-anh) nhận ảnh url-*.png ở 1280 và 1024.
# Không đụng cầu thật 8301, ~/.config/fa-cau, /Applications/Jig.app, devops.env thật.
set -u
D=$(cd "$(dirname "$0")/.." && pwd)
if [ -z "${E2E_URL:-}" ]; then
  CONG=8541 exec /bin/bash "$D/tests/e2e_thu.sh" tests/e2e_to_chuc.sh
fi
case "$E2E_URL" in *:8301*) echo "Không trỏ cầu thật 8301"; exit 3;; esac
PY=/opt/homebrew/bin/python3; NODE=/opt/homebrew/bin/node; CONG=$(echo "$E2E_URL" | sed -E 's#.*:([0-9]+)/?$#\1#')
W=$T/tc; mkdir -p "$W/goc" "$W/chrome"; export ANH=${ANH:-/tmp/jigU-anh}; mkdir -p "$ANH"
THAT=~/.config/fa-cau/to-chuc.json; TRUOC=$(stat -f %m "$THAT" 2>/dev/null || echo khong)
PG=""; PF=""
don() { for p in $PG $PF; do kill "$p" 2>/dev/null; done; }
trap don EXIT
hong=0
kiem() { if [ "$2" = 0 ]; then echo "ok   AC-171 $1"; else echo "HONG AC-171 $1${3:+  ($3)}"; hong=$((hong + 1)); fi; }

/opt/homebrew/bin/openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj /CN=localhost -keyout "$W/k.pem" -out "$W/c.pem" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" 2>/dev/null
kiem "chứng chỉ tự ký cho localhost" $?
# devops.env giả: token giả, GITLAB_URL trỏ máy không có (ô GitLab ghi from devops.env tới khi Setup đặt). Skill thật, chỉ đọc qua liên kết.
printf 'GITLAB_URL=https://gitlab.cu-trong-devops-env.invalid\nGITLAB_PAT=glpat-e2e-gia-171-khong-that\nJENKINS_NONPROD_TOKEN=thu171:0123456789abcdef0123456789abcdef\n' > "$W/goc/devops.env"; chmod 600 "$W/goc/devops.env"
ln -s "$D/bo-skill" "$W/goc/.skills"  # skill của repo (1.21), không đọc ~/Documents

cat > "$W/gia.py" <<'PY'
import json, ssl, sys, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
W = sys.argv[1]
lock = threading.Lock()
def reply(tag, path):
    if tag == "jenkins":
        if path.startswith("/me/api/json"):
            return 200, {"X-Jenkins": "2.462.3", "Content-Type": "application/json"}, {"id": "thu-jenkins"}
        return (403 if path.startswith("/api/json") else 404), {"X-Jenkins": "2.462.3"}, {}
    if tag == "gitlab":
        if path.startswith("/api/v4/version"):
            return 401, {}, {"message": "401 Unauthorized"}
        if path.startswith("/api/v4/user"):
            return 200, {}, {"username": "thu-gitlab"}
        if path.startswith("/api/v4/personal_access_tokens/self"):
            return 200, {}, {"scopes": ["api"]}
        return 404, {}, {"message": "404"}
    if tag == "argo":
        return (200, {}, {"url": "https://localhost:8546", "oidcConfig": {"name": "Azure"}}) if path.startswith("/api/v1/settings") else (404, {}, {})
    if tag == "aws":
        return 302, {"Location": "https://localhost:8542/login"}, {}
    return 200, {}, {"la": True}
def make(tag, port):
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a): pass
        def do_GET(self):
            with lock, open(f"{W}/yeu-cau.jsonl", "a") as f:
                f.write(json.dumps({"may": tag, "dong": self.requestline, "head": dict(self.headers.items())}) + "\n")
            code, head, body = reply(tag, self.path)
            b = json.dumps(body).encode()
            self.send_response(code)
            for k, v in {"Content-Type": "application/json", **head}.items():
                self.send_header(k, v)
            self.send_header("Content-Length", str(len(b)))
            self.end_headers()
            self.wfile.write(b)
        do_POST = do_PUT = do_GET
    s = ThreadingHTTPServer(("127.0.0.1", port), H)
    c = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); c.load_cert_chain(f"{W}/c.pem", f"{W}/k.pem")
    s.socket = c.wrap_socket(s.socket, server_side=True)
    threading.Thread(target=s.serve_forever, daemon=True).start()
for tag, port in (("la", 8542), ("jenkins", 8544), ("gitlab", 8545), ("argo", 8546), ("aws", 8547)):
    make(tag, port)
print("san-sang", flush=True)
threading.Event().wait()
PY
"$PY" "$W/gia.py" "$W" > "$W/gia.log" 2>&1 & PF=$!
for i in $(seq 1 40); do grep -q san-sang "$W/gia.log" 2>/dev/null && break; sleep 0.25; done
kiem "Jenkins, GitLab, Argo, AWS giả lên ở 8542–8547" "$(grep -q san-sang "$W/gia.log"; echo $?)" "$(tail -3 "$W/gia.log")"

# Dựng lại cầu thử với SSL_CERT_FILE, DEVOPS_TOOL_HOME thử. BIEN: thêm biến môi trường của người dùng (ca đặt bằng biến).
dung_lai() {
  local pid; pid=$(/usr/sbin/lsof -ti "tcp:$CONG" -sTCP:LISTEN 2>/dev/null | head -1)
  [ -n "$pid" ] && kill "$pid" 2>/dev/null
  for i in $(seq 1 40); do curl -s -o /dev/null --max-time 1 "$E2E_URL" || break; sleep 0.25; done
  # proxy chết cho mọi máy ngoài localhost: token giả không bao giờ tới Jenkins, GitLab thật của AEH lúc Setup còn ở mặc định
  (env SSL_CERT_FILE="$W/c.pem" E2E_TOOL_HOME="$W/goc" HTTPS_PROXY=http://127.0.0.1:9 https_proxy=http://127.0.0.1:9 HTTP_PROXY=http://127.0.0.1:9 http_proxy=http://127.0.0.1:9 \
    NO_PROXY=localhost,127.0.0.1 no_proxy=localhost,127.0.0.1 "$@" /bin/bash "$KHOI" > /dev/null 2>&1 &)
  for i in $(seq 1 60); do curl -s -o /dev/null --max-time 1 "$E2E_URL" && return 0; sleep 0.25; done
  return 1
}
dung_lai; kiem "cầu thử dựng lại với chứng chỉ thử và DEVOPS_TOOL_HOME thử" $?
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --remote-debugging-port=8549 --user-data-dir="$W/chrome" --no-first-run --disable-gpu about:blank > /dev/null 2>&1 & PG=$!
for i in $(seq 1 40); do curl -s -o /dev/null --max-time 1 http://127.0.0.1:8549/json/version && break; sleep 0.25; done

W="$W" "$NODE" "$D/tests/e2e_to_chuc.cjs" pha1; kiem "lượt bấm Setup: mặc định, nhập sai, Check, Save, dùng ngay (e2e_to_chuc.cjs pha1)" $?
"$PY" - "$T/to-chuc.json" <<'PY'
import json, os, stat, sys
f = sys.argv[1]
d = json.load(open(f))
ok = {k: v["url"] for k, v in d.items()} == {"jenkins": "https://localhost:8544", "gitlab": "https://localhost:8545", "argo": "https://localhost:8546", "aws": "https://localhost:8547/start"}
ok = ok and stat.S_IMODE(os.stat(f).st_mode) == 0o600
print(("ok   " if ok else "HONG ") + "AC-171 to-chuc.json trong thư mục thử có bốn địa chỉ đã Save, quyền 600" + ("" if ok else "  (" + json.dumps(d)[:300] + ")"))
sys.exit(0 if ok else 1)
PY
[ $? = 0 ] || hong=$((hong + 1))

# Ca đặt bằng biến: cầu mở lại với JENKINS_NONPROD_URL. Biến thắng giá trị đã Save.
dung_lai JENKINS_NONPROD_URL=https://127.0.0.1:8544; kiem "cầu mở lại với JENKINS_NONPROD_URL" $?
W="$W" "$NODE" "$D/tests/e2e_to_chuc.cjs" pha2; kiem "lượt biến môi trường: set by JENKINS_NONPROD_URL, ô khoá (e2e_to_chuc.cjs pha2)" $?

"$PY" - "$W/yeu-cau.jsonl" <<'PY'
import json, sys
rows = [json.loads(l) for l in open(sys.argv[1])]
la = [r for r in rows if r["may"] == "la"]
tok = [r for r in rows if {k.lower() for k in r["head"]} & {"authorization", "private-token", "cookie"}]
light = {"/api/json", "/api/v4/version", "/api/v1/settings", "/start"}
check_rows = [r for r in rows if r["dong"].split()[1].split("?")[0] in light]
bad_check = [r["dong"] for r in check_rows if {k.lower() for k in r["head"]} & {"authorization", "private-token", "cookie"} or not r["dong"].startswith("GET ")]
gl_tok = [r for r in tok if r["may"] == "gitlab" and r["dong"].split()[1].startswith("/api/v4/user")]
jk_tok = [r for r in tok if r["may"] == "jenkins" and r["dong"].split()[1].startswith("/me/api/json")]
def say(ok, ten, more=""):
    print(("ok   " if ok else "HONG ") + "AC-171 " + ten + ("" if ok else f"  ({str(more)[:300]})"))
    return ok
r = [say(not la, "máy lạ (đích chuyển hướng của trang AWS) không nhận yêu cầu nào", la),
     say(len(check_rows) >= 4 and not bad_check, f"{len(check_rows)} lần Check đều là GET đường đọc nhẹ, không token, không cookie", bad_check),
     say(bool(gl_tok) and bool(jk_tok), "token giả chỉ đi tới GitLab, Jenkins đã đặt ở Setup khi Setup tự kiểm token (skill thật, không mở lại app)", [r["dong"] for r in tok])]
sys.exit(0 if all(r) else 1)
PY
[ $? = 0 ] || hong=$((hong + 1))
SAU=$(stat -f %m "$THAT" 2>/dev/null || echo khong); [ "$TRUOC" = "$SAU" ]; kiem "~/.config/fa-cau/to-chuc.json thật không đổi" $? "$TRUOC → $SAU"
ls "$ANH"/url-*.png 2>/dev/null | sed 's#.*/#ảnh: #'
echo "e2e_to_chuc: $hong HONG"
exit $((hong > 0))
