#!/bin/bash
# e2e_ma_nho.sh — AC-184 (FR-88), chạy TRÊN MAC trong môi trường thử của tests/e2e_thu.sh (vỏ tests/e2e_ma_nho_mac.sh, cổng 8571–8579).
# 1. Cầu thử 8571 dựng lại với skill Jenkins giả (CAU_JENKINS_PY) nói với Jenkins giả ở 127.0.0.1:8576: không bao giờ gọi Jenkins thật.
# 2. Bấm thật trên Chrome headless của Mac (CDP 8577, hồ sơ riêng): tests/e2e_ma_nho.cjs (gõ mã một lần, Trigger lần hai không gõ mã
#    nhưng vẫn gõ tên env, Forget code, mã rỗng bị cầu từ chối, Setup ghi giờ), chụp ảnh vào ANH.
# 3. App thật: dựng bản thử (build-app.sh --kiem, bundle id riêng, không cài), mở ẩn: nối vào cầu cũ thì báo quên; SIGUSR1 (Quit Jig) khi cầu
#    không phải con thì báo quên mà cầu còn sống; app tự chạy cầu con 8572 thì Quit tắt cầu, mở lại không còn nhớ.
# 4. tests/wk_quen_ma.swift dựng cùng đoạn quen-ma của app/main.swift: báo quên khi thoát (chờ) và khi mở vào cầu cũ.
set -u
D=$(cd "$(dirname "$0")/.." && pwd)
case "${E2E_URL:-}" in "" | *:8301*) echo "VO thiếu E2E_URL hoặc đang trỏ cầu thật 8301"; exit 3 ;; esac
[ -n "${T:-}" ] && [ -n "${KHOI:-}" ] || { echo "VO thiếu T hoặc KHOI: chạy qua tests/e2e_ma_nho_mac.sh"; exit 3; }
PY=/opt/homebrew/bin/python3; NODE=/opt/homebrew/bin/node; CONG=$(echo "$E2E_URL" | sed -E 's#.*:([0-9]+)/?$#\1#')
CONG_APP=8572; CONG_JK=8576; CONG_CDP=8577; ID=vn.classforme.jig.thu184
. "$D/tests/co_lap.sh"
W=$T/mn; mkdir -p "$W/goc/.skills/jenkins/scripts" "$W/chrome" "$W/rong" "$W/b"; export ANH=${ANH:-/tmp/jigM-anh}; rm -rf "$ANH"; mkdir -p "$ANH"
MA='Ma-E2E-184-chi-de-thu'
THAT=~/.config/fa-cau/ma.json; TRUOC=$(stat -f %m "$THAT" 2>/dev/null || echo khong)
LS=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister
PJ=""; PG=""
tat_app() { pkill -f "$W/app/Jig.app/Contents/MacOS/Jig" 2>/dev/null; sleep 1; pkill -9 -f "$W/app/Jig.app/Contents/MacOS/Jig" 2>/dev/null; pkill -f "$W/app/Jig.app/Contents/Resources/cau/devops_cau.py" 2>/dev/null; true; }
don() {
  tat_app; for p in $PG $PJ; do kill "$p" 2>/dev/null; done
  [ -d "$W/app/Jig.app" ] && $LS -u "$W/app/Jig.app" 2>/dev/null
  defaults delete $ID 2>/dev/null; rm -rf "$HOME/Library/Caches/$ID" "$HOME/Library/WebKit/$ID" "$HOME/Library/HTTPStorages/$ID" "$HOME/Library/Application Support/$ID" "$HOME/Library/Saved Application State/$ID.savedState" 2>/dev/null
}
trap don EXIT
hong=0
kiem() { if [ "$2" = 0 ]; then echo "ok   AC-184 $1"; else echo "HONG AC-184 $1${3:+  ($3)}"; hong=$((hong + 1)); fi; }
# hop-dong 4: đường ghi kèm Project đang dùng của cầu đó (trang thật nhận từ JIG_DU_AN)
du_an() { curl -s -m 10 "http://127.0.0.1:$1/cai-dat/trang-thai" | "$PY" -c 'import json,sys; print(json.load(sys.stdin)["du_an"]["ma"])' 2>/dev/null; }
nho() { curl -s -m 15 -H 'Content-Type: application/json' -H "X-Jig-Project: $(du_an "$1")" -H "Origin: http://127.0.0.1:$1" -d "{\"url\":\"u\",\"id\":\"i\",\"hanh_dong\":\"proceed\",\"ma_xn\":\"$MA\"}" "http://127.0.0.1:$1/duyet"; }
dang_nho() { curl -s -m 5 "http://127.0.0.1:$1/ma/nho" | "$PY" -c 'import json,sys; sys.exit(0 if json.load(sys.stdin).get("nho") else 1)' 2>/dev/null; }
cho_log() { for i in $(seq 1 "${3:-40}"); do grep -q "$2" "$1" 2>/dev/null && return 0; sleep 0.5; done; return 1; }
song() { [ "$(curl -s -m 2 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$1/phien-ban")" = 200 ]; }

# ── Jenkins giả ở loopback: ghi mọi yêu cầu, trả URL build, kết quả SUCCESS ───────────────────────────────────────────
cat > "$W/jk_may.py" <<'PY'
import json, sys, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
W, PORT = sys.argv[1], int(sys.argv[2])
n = [0]; lock = threading.Lock()
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0)).decode()
        with lock:
            n[0] += 1
            with open(f"{W}/jk-yeu-cau.jsonl", "a") as f:
                f.write(json.dumps({"dong": self.requestline, "than": body}) + "\n")
            url = f"http://127.0.0.1:{PORT}{self.path.rsplit('/', 1)[0]}/{n[0]}/"
        b = json.dumps({"url": url}).encode()
        self.send_response(201); self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        b = json.dumps({"result": "SUCCESS", "building": False}).encode()
        self.send_response(200); self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
s = ThreadingHTTPServer(("127.0.0.1", PORT), H)
print("san-sang", flush=True)
s.serve_forever()
PY
# Skill Jenkins giả (thay jenkins_cfm.py qua CAU_JENKINS_PY): gate luôn ✅, trigger --yes POST vào Jenkins giả, mọi lệnh đọc trả rỗng.
cat > "$W/jk_gia.py" <<PY
import json, sys, urllib.request
JK = "http://127.0.0.1:$CONG_JK"
a = sys.argv[1:]; c = a[0] if a else ""
if c in ("cho-duyet", "mr-ds", "bang", "tag-xem"):
    print("[]"); sys.exit(0)
if c == "gate":
    for s in a[2:]:
        print(f"✅ {s.split(':')[0]}  ref=main  sha=abc1234  →  IMAGE_TAG=v1.0.0-rc-1  | gia")
    sys.exit(0)
if c == "trigger":
    if "--yes" not in a:
        print(f"plan {a[1]} {a[2]} (gia)"); sys.exit(0)
    r = urllib.request.urlopen(urllib.request.Request(f"{JK}/job/{a[2]}/buildWithParameters", data=json.dumps(a).encode(), method="POST"), timeout=5)
    print("build: " + json.loads(r.read())["url"]); sys.exit(0)
if c == "state":
    print("NONE"); sys.exit(0)
if c == "ke-hoach-doc":  # AC-690: gọi lại chính tệp này cho trigger chạy thử, state; tham-so cũ trả lỗi nên bỏ
    import subprocess
    def chay(*x):
        p = subprocess.run([sys.executable, __file__, *x], capture_output=True, text=True)
        return {"rc": p.returncode, "out": p.stdout, "err": p.stderr}
    muc, kq = json.loads(a[2])["muc"], []
    for m in muc:
        t = chay("trigger", a[1], m["ten"], *m["params"])
        d = next((p.split("=", 1)[1] for k in ("RC_TAG", "IMAGE_TAG") for p in m["params"] if p.startswith(k + "=") and p.split("=", 1)[1]), "")
        kq.append({"ten": m["ten"], "params": m["params"], "dich": d, "trigger": t, "state": None if t["rc"] else chay("state", a[1], m["ten"], *([d] if d else []))})
        if t["rc"]: break
    print(json.dumps({"muc": kq + [None] * (len(muc) - len(kq))})); sys.exit(0)
if c in ("autoapprove", "watch"):
    print("ok (gia)"); sys.exit(0)
if c == "ket-qua":
    print("SUCCESS"); sys.exit(0)
print("JIG_LOI loi 0"); sys.exit(1)
PY
: > "$W/goc/.skills/jenkins/scripts/jenkins.py"
"$PY" "$W/jk_may.py" "$W" "$CONG_JK" > "$W/jk.log" 2>&1 & PJ=$!
for i in $(seq 1 40); do grep -q san-sang "$W/jk.log" 2>/dev/null && break; sleep 0.25; done
kiem "Jenkins giả lên ở 127.0.0.1:$CONG_JK" "$(grep -q san-sang "$W/jk.log"; echo $?)" "$(tail -3 "$W/jk.log")"

# ── mã thử, cầu thử dựng lại với skill giả ───────────────────────────────────────────────────────────────────────────
(cd "$D" && CAU_VAI_MAC_DINH=ops CAU_MA_TEP="$T/ma.json" DEVOPS_TOOL_HOME="$W/goc" "$PY" -c 'import sys, devops_cau as C; C.save_code(sys.argv[1])' "$MA")
kiem "đặt mã thử vào thư mục thử" "$([ -s "$T/ma.json" ]; echo $?)"
cp "$T/ma.json" "$W/b/ma.json"
dung_lai() {
  local pid; pid=$(/usr/sbin/lsof -ti "tcp:$CONG" -sTCP:LISTEN 2>/dev/null | head -1)
  [ -n "$pid" ] && kill "$pid" 2>/dev/null
  for i in $(seq 1 40); do curl -s -o /dev/null --max-time 1 "$E2E_URL" || break; sleep 0.25; done
  (env CAU_JENKINS_PY="$W/jk_gia.py" E2E_TOOL_HOME="$W/goc" CAU_NHIP=1 /bin/bash "$KHOI" > /dev/null 2>&1 &)
  for i in $(seq 1 60); do curl -s -o /dev/null --max-time 1 "$E2E_URL" && return 0; sleep 0.25; done
  return 1
}
dung_lai; kiem "cầu thử dựng lại với skill Jenkins giả" $?

# ── bấm thật trên Chrome headless của Mac ────────────────────────────────────────────────────────────────────────────
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --use-mock-keychain --remote-debugging-port=$CONG_CDP --user-data-dir="$W/chrome" --no-first-run --disable-gpu about:blank > /dev/null 2>&1 & PG=$!
for i in $(seq 1 40); do curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$CONG_CDP/json/version" && break; sleep 0.25; done
W="$W" MA="$MA" CDP="http://127.0.0.1:$CONG_CDP" "$NODE" "$D/tests/e2e_ma_nho.cjs"; kiem "lượt bấm trên trang (tests/e2e_ma_nho.cjs)" $?
kill "$PG" 2>/dev/null; PG=""

"$PY" - "$T/tt.jsonl" "$T/nk.log" "$W/jk-yeu-cau.jsonl" "$MA" <<'PY'
import json, sys
tt, nk, jk, ma = sys.argv[1:5]
rows = [json.loads(l) for l in open(tt)] if __import__("os").path.isfile(tt) else []
trig = [r for r in rows if r["thao_tac"] == "trigger"]
jkr = [l for l in open(jk)] if __import__("os").path.isfile(jk) else []
text = open(tt).read() + open(nk).read() if rows else open(nk).read()
def say(ok, ten, more=""):
    print(("ok   " if ok else "HONG ") + "AC-184 " + ten + ("" if ok else f"  ({str(more)[:300]})"))
    return ok
r = [say(len(jkr) == 2, "Jenkins giả nhận đúng 2 lần trigger (gõ mã, mã nhớ); lần mã rỗng sau Forget code không tới", len(jkr)),
     say(len(trig) == 2 and "ma_nho" not in trig[0] and trig[1].get("ma_nho") is True, "Nhật ký thao tác: lần gõ mã không có cờ, lần mã nhớ có ma_nho=true", trig),
     say(all(t["env"] == "PREPROD" and t["ket_qua"] == "ok" for t in trig), "hai dòng trigger đủ env, kết quả như cũ", trig),
     say(ma not in text, "mã không có trong Nhật ký thao tác hay nhật ký cầu"),
     say("MA-NHO nho" in text and "MA-NHO quen nut" in text, "nhật ký cầu ghi lúc bắt đầu nhớ và lúc bấm Forget code")]
sys.exit(0 if all(r) else 1)
PY
[ $? = 0 ] || hong=$((hong + 1))

# ── app thật, bản thử ──────────────────────────────────────────────────────────────────────────────────────────────
(cd "$D" && JIG_ID=$ID DEVOPS_TOOL_HOME="$W/rong" zsh build-app.sh --kiem) > "$W/dung.log" 2>&1
kiem "dựng được app từ app/main.swift (bản thử --kiem, không cài)" $? "$(grep -m3 -i 'error' "$W/dung.log")"
mkdir -p "$W/app"; rm -rf "$W/app/Jig.app"; mv "$D/build/Jig.app" "$W/app/Jig.app" 2>/dev/null
kiem "bản dựng không nằm ở /Applications" "$([ -d "$W/app/Jig.app" ] && [ "$W/app/Jig.app" != /Applications/Jig.app ]; echo $?)"
mo_app() { : > "$W/app/kiem-log.txt"; open -g -n "$W/app/Jig.app"; for i in $(seq 1 40); do pgrep -f "$W/app/Jig.app/Contents/MacOS/Jig" > /dev/null && break; sleep 0.25; done; }
pid_app() { pgrep -f "$W/app/Jig.app/Contents/MacOS/Jig" | head -1; }
thoat_app() { local p; p=$(pid_app); [ -n "$p" ] && kill -USR1 "$p"; for i in $(seq 1 60); do kill -0 "$p" 2>/dev/null || return 0; sleep 0.25; done; return 1; }

# A. app mở khi cầu thử 8571 đang chạy (như app trước văng, cầu còn sống): app nối vào cầu cũ và báo quên.
co_lap_env "$W" > "$W/app/kiem-env.txt"
printf 'CAU_PORT=%s\nCAU_KHOA_APP_TEP=%s\nCAU_CONG_CU_TEP=%s\n' "$CONG" "$T/khoa-app" "$T/cong-cu.json" >> "$W/app/kiem-env.txt"
nho "$CONG" > /dev/null; dang_nho "$CONG"; kiem "A. cầu cũ đang nhớ trước khi mở app" $?
mo_app
cho_log "$T/nk.log" "MA-NHO quen mo-app"; kiem "A. mở app vào cầu cũ: app báo quên (nhật ký MA-NHO quen mo-app)" $?
dang_nho "$CONG"; kiem "A. sau khi app mở: cầu cũ không còn nhớ" "$([ $? != 0 ]; echo $?)"
nho "$CONG" > /dev/null; dang_nho "$CONG"; kiem "A. gõ đúng lại khi app đang mở: nhớ" $?
thoat_app; kiem "A. Quit Jig (SIGUSR1 của bản thử): app thoát" $?
cho_log "$T/nk.log" "MA-NHO quen thoat" 10; kiem "A. Quit khi cầu không phải con của app: app vẫn báo quên (MA-NHO quen thoat)" $?
dang_nho "$CONG"; kiem "A. cầu cũ còn sống nhưng không còn nhớ" "$( song "$CONG" && ! dang_nho "$CONG"; echo $?)"

# B. app tự chạy cầu con 8572: Quit tắt cầu, mở lại thì cầu mới không nhớ.
: > "$W/b/cfg"
co_lap_env "$W/b" > "$W/app/kiem-env.txt"
printf 'CAU_PORT=%s\nCAU_SSH_CONG=%s\nCAU_MA_TEP=%s\nCAU_KHOA_APP_TEP=%s\nCAU_NHAT_KY=%s\nCAU_THAO_TAC=%s\nCAU_TO_CHUC_TEP=%s\nCAU_CONG_CU_TEP=%s\nCAU_SSH_DK=%s\nCAU_SSH_CONFIG=%s\nDEVOPS_TOOL_HOME=%s\nCAU_JENKINS_PY=%s\n' \
  "$CONG_APP" "$((CONG + 2))" "$W/b/ma.json" "$W/b/khoa-app" "$W/b/nk.log" "$W/b/tt.jsonl" "$W/b/to-chuc.json" "$W/b/cong-cu.json" "$W/b/dk" "$W/b/cfg" "$W/goc" "$W/jk_gia.py" >> "$W/app/kiem-env.txt"
mkdir -p "$W/b/dk"; chmod 700 "$W/b/dk"
song "$CONG_APP"; kiem "B. chưa có gì ở cổng $CONG_APP" "$([ $? != 0 ]; echo $?)"
mo_app
for i in $(seq 1 80); do song "$CONG_APP" && break; sleep 0.25; done
CP=$(/usr/sbin/lsof -ti "tcp:$CONG_APP" -sTCP:LISTEN 2>/dev/null | head -1)
kiem "B. app tự chạy cầu con ở $CONG_APP" "$([ -n "$CP" ] && [ "$(ps -o ppid= -p "$CP" | tr -d ' ')" = "$(pid_app)" ]; echo $?)" "cầu $CP, app $(pid_app)"
nho "$CONG_APP" > /dev/null; dang_nho "$CONG_APP"; kiem "B. gõ đúng mã ở cầu con: nhớ" $?
thoat_app; kiem "B. Quit Jig: app thoát" $?
for i in $(seq 1 40); do song "$CONG_APP" || break; sleep 0.25; done
song "$CONG_APP"; kiem "B. Quit Jig tắt cầu con (cổng $CONG_APP đóng)" "$([ $? != 0 ]; echo $?)"
grep -q "MA-NHO quen thoat" "$W/b/nk.log"; kiem "B. cầu con ghi đã quên lúc thoát" $?
mo_app
for i in $(seq 1 80); do song "$CONG_APP" && break; sleep 0.25; done
dang_nho "$CONG_APP"; kiem "B. mở lại app: cầu mới không nhớ" "$( song "$CONG_APP" && ! dang_nho "$CONG_APP"; echo $?)"
R=$(curl -s -m 10 -H 'Content-Type: application/json' -H "X-Jig-Project: $(du_an "$CONG_APP")" -H "Origin: http://127.0.0.1:$CONG_APP" -d '{"url":"u","id":"i","hanh_dong":"proceed","ma_xn":""}' "http://127.0.0.1:$CONG_APP/duyet")
echo "$R" | grep -q "Type the confirmation code"; kiem "B. mở lại app: mã rỗng bị cầu từ chối" $? "$R"
thoat_app; tat_app

# ── đoạn quen-ma của main.swift dựng riêng ──────────────────────────────────────────────────────────────────────────────
mkdir -p "$W/wq"; cp "$D/tests/wk_quen_ma.swift" "$W/wq/main.swift"
{ printf 'import Cocoa\n'; sed -n '/MARK: quen-ma/,/MARK: het-quen-ma/p' "$D/app/main.swift"; } > "$W/wq/quen.swift"
printf '#!/bin/bash\ncurl -s -m 15 -H "Content-Type: application/json" -H "X-Jig-Project: %s" -H "Origin: http://127.0.0.1:%s" -d %s http://127.0.0.1:%s/duyet > /dev/null\n' "$(du_an "$CONG")" "$CONG" "'{\"url\":\"u\",\"id\":\"i\",\"hanh_dong\":\"proceed\",\"ma_xn\":\"$MA\"}'" "$CONG" > "$W/wq/nho.sh"
swiftc -swift-version 5 -framework Cocoa "$W/wq/main.swift" "$W/wq/quen.swift" -o "$W/wq/wk-quen-ma" 2>&1 | grep error: | cut -c1-200
kiem "dựng tests/wk_quen_ma.swift cùng đoạn quen-ma của app" "$([ -x "$W/wq/wk-quen-ma" ]; echo $?)"
"$W/wq/wk-quen-ma" "http://127.0.0.1:$CONG" "$W/wq/nho.sh"; kiem "wk_quen_ma: mọi đường báo quên của app" $?

SAU=$(stat -f %m "$THAT" 2>/dev/null || echo khong); [ "$TRUOC" = "$SAU" ]; kiem "~/.config/fa-cau/ma.json thật không đổi" $? "$TRUOC → $SAU"
ls "$ANH"/*.png 2>/dev/null | sed 's#.*/#ảnh: #'
echo "e2e_ma_nho: $hong HONG"
exit $((hong > 0))
