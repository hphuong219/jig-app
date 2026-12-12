#!/bin/bash
# e2e_argo_midnight_wk.sh — màn Argo CD Jig Midnight trên WKWebView (FR-192 đến FR-198, AC-285 đến AC-291, D-37): bảng một env (ô tóm tắt lọc, tìm phím /,
# Backend | Web, rỗng có Clear filters), chi tiết dòng (Pods · ReplicaSet, Resources), Service links, Why? đủ phần, Pod logs (Live tail giữ luồng, giờ của Mac,
# tìm Enter/Shift+Enter/↑↓, lọc mức, Paused, Jump to latest, đóng drawer thì luồng tới Argo đóng), Previous run của pod crash (M-A4), Delete pod từ
# Why? › Unhealthy resources (D-37), Restart pods = xoá ReplicaSet (RS cùng tên, M-A2), Restart pods one by one (D-37), Reload secrets.
# Cầu thật, argo_token.py thật, skill argo thật của repo, Argo giả tests/e2e_argo_midnight_gia.py trên loopback (ReplicaSet, log follow). Không đụng cầu 8301,
# ~/.config/fa-cau, Keychain (token ở tệp thử), Argo, AWS, GitLab, Jenkins thật.
# TRÊN MAC: CONG=<cổng> RA=<thư mục ảnh> /bin/bash tests/e2e_argo_midnight_wk.sh (hay qua tests/e2e_thu.sh: script tự dựng cầu thử riêng ở cổng CONG, bỏ qua
# cầu của e2e_thu). CHẠY KHÔ phần dựng (Linux được): KHO=1 /bin/bash tests/e2e_argo_midnight_wk.sh (chỉ kiểm cầu đọc được bảng của Argo giả).
# Dùng lại tests/e2e_ws_cau.sh, tests/e2e_jk_argo_cau.sh (chép mã, trạng thái, skill Jenkins giả), bộ lái tests/wk_ws.swift. Cổng CONG (mặc định 8642), Argo giả CONG+5.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); KHO=${KHO:-}
# e2e_thu.sh đặt CONG cho cầu của nó (đang chạy ở CONG): script này dựng cầu riêng ở CONG+20, Argo giả CONG+25
CONG=${CONG:-8642}; [ -n "${E2E_URL:-}" ] && CONG=$((CONG + 20)); AG=$((CONG + 5))
[ "$CONG" != 8301 ] && [ "$AG" != 8301 ] || { echo "Không trỏ cầu thật 8301"; exit 3; }
PY=$(command -v /opt/homebrew/bin/python3 || command -v python3); [ -n "$PY" ] || { echo "HONG thiếu python3"; exit 3; }
W=$(mktemp -d "${TMPDIR:-/tmp}/jig-agmn.XXXXXX") || exit 3; case "$W" in */jig-agmn.*) ;; *) exit 3 ;; esac
WK=""
. "$D/tests/e2e_ws_cau.sh"; . "$D/tests/e2e_jk_argo_cau.sh"
don() { jka_tat; [ -n "$WK" ] && kill "$WK" 2>/dev/null; [ -n "${GIU:-}" ] && echo "giữ $W" || rm -rf "$W"; }
trap don EXIT; trap 'exit 130' INT TERM HUP
for c in "$CONG" "$AG"; do if curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$c/"; then echo "HONG cổng $c đang có người dùng"; exit 3; fi; done
URL="http://127.0.0.1:$CONG/"; RAF="$W/ra.txt"; : > "$RAF"
noi() { echo "$1" | tee -a "$RAF"; }
ws_gia; jka_gia; ws_chep "$D" "$W/src" || { noi "HONG E2E không chép được mã thử"; exit 4; }
cp "$D/tests/e2e_argo_midnight_gia.py" "$W/gia/argo_gia.py"   # Argo giả của màn Midnight thay Argo giả 1.22 của jka_gia
jka_trang_thai "$W/t"
# Project pay: nhóm repo như workspace thật (boundaries = Backend, experiences = Web) cho seg Backend | Web
cat > "$W/t/goc/du-an.json" <<'J'
{"dang": "pay", "ds": [
 {"ma": "pay", "ten": "Pay Core", "sm_tag": "pay", "doi_chieu": false, "gitlab_nhom": "aeh/pay", "envs": ["SIT", "PT", "UAT"], "repos": {"order-svc": {"nhom": "boundaries", "jenkins": "AEH/pay/{env}/order-svc", "gitlab": "aeh/pay/order-svc"}, "ledger": {"nhom": "boundaries", "jenkins": "AEH/pay/{env}/ledger", "gitlab": "aeh/pay/ledger"}, "web": {"nhom": "experiences", "jenkins": "AEH/pay/{env}/web", "gitlab": ""}}}]}
J
# FR-237 (AC-381): Argo PROD = cùng Argo giả; token Argo PROD trong kho Keychain thử (keychain.test_store, cạnh CAU_MA_TEP), không phiên PROD
"$PY" -c 'import base64, json, sys, time; t = "x." + base64.urlsafe_b64encode(json.dumps({"exp": int(time.time()) + 3600, "sub": "lan@pay.gia"}).encode()).decode().rstrip("=") + ".y"; json.dump({"ARGO_PROD_TOKEN": t}, open(sys.argv[1], "w"))' "$W/t/keychain-thu.json"
JKA_ARGO_PROD="http://127.0.0.1:$AG"
jka_argo_mo "$AG" || exit 5; jka_mo "$W/src" "$CONG" "$W/t" "$AG" || exit 5
if [ -n "$KHO" ]; then
  B=$(curl -s --max-time 60 -H 'X-Jig-Project: pay' "${URL}argo/bang?env=SIT")
  echo "$B" | "$PY" -c 'import json,sys; d=json.load(sys.stdin); a=[(x["ten"],x["health"],x["rs"],len(x["pods"])) for x in d.get("apps",[])]; print(a); sys.exit(0 if len(a)==3 and a[0][2]=="order-svc-7f9c" else 1)' && echo XANH || { echo "HONG chạy khô: $B" | head -c 600; grep -v '" 200 -' "$W/t/cau.out" | tail -8; exit 1; }
  exit 0
fi
[ "$(uname)" = Darwin ] || { echo "Chỉ chạy WebKit trên Mac; trên Linux dùng KHO=1"; exit 3; }
C=${RA:-$W/anh}; mkdir -p "$C" "$W/lai"
{ echo 'import Cocoa'; echo 'import WebKit'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/lai/app.swift"; cp "$D/tests/wk_ws.swift" "$W/lai/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/lai/main.swift" "$W/lai/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { noi "HONG E2E không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
K="$W/kb.txt"; kb() { echo "$*" >> "$K"; }; : > "$K"
kb "kich 1280 800"; kb "theme dark"; kb "mo ${URL}#argo"; kb "cho KB.san()"
kb "chay KB.bang()"; kb "chup $C/ag-bang.png"
kb "chay KB.loc()"; kb "chay KB.chiTiet()"; kb "chup $C/ag-chi-tiet.png"
kb "chay KB.links()"
kb "chay KB.why()"; kb "chay KB.log()"; kb "ngu 2500"; kb "chay KB.logTruoc()"
kb "chay KB.xoaPod()"; kb "chup $C/ag-xoa-pod.png"
kb "chay KB.restartRs()"; kb "chay KB.motMot()"; kb "chay KB.nap()"; kb "chup $C/ag-nap.png"; kb "chay KB.lamMoi()"; kb "chay KB.lo321()"; kb "chup $C/ag-lo-thanh.png"; kb "chay KB.lo322()"; kb "co khong-ready-sit-pay-order-svc"; kb "chay KB.lo324()"; kb "chup $C/ag-lo-dung.png"; kb "co lech-sit-pay-web"; kb "chay KB.lo326()"; kb "chup $C/ag-lo-sync.png"; kb "chay KB.tv511moc()"; kb "ngu 21000"; kb "chay KB.tv511()"; kb "ngu 11000"; kb "chay KB.log512()"; kb "co log-dai-sit-pay-ledger"; kb "chay KB.log515()"; kb "chup $C/ag-log-dai.png"; kb "chay KB.tim550()"; kb "chay KB.tim551()"; kb "chup $C/ag-tim-khac.png"; kb "chay KB.tim556()"; kb "het"
"$W/wk" "$URL" "$D" "$D/tests/e2e_argo_midnight_wk.js" "$W/co" < "$K" > "$W/chinh.log" 2>&1 & WK=$!; wait "$WK"; m=$?; WK=""
grep -E '^(ok  |HONG) ' "$W/chinh.log" | tee -a "$RAF"; [ $m = 0 ] || { noi "HONG E2E bộ lái dừng giữa chừng (mã $m)"; tail -15 "$W/chinh.log"; }
# AC-291: mỗi luồng Live mở tới Argo đều đóng (đóng drawer, đổi sang Previous run → cầu giết tiến trình con, kết nối tới Argo đứt)
MO=$(grep -c ' mo ' "$W/song.log" 2>/dev/null); DONG=$(grep -c ' dong ' "$W/song.log" 2>/dev/null); MO=${MO:-0}; DONG=${DONG:-0}
[ "$MO" -ge 1 ] && [ "$MO" = "$DONG" ] && noi "ok   AC-291 Live tail: $MO luồng follow mở tới Argo, cả $DONG đóng sau khi đóng drawer" || noi "HONG AC-291 luồng follow còn mở: mở $MO, đóng $DONG"
CON=$(pgrep -f "$W/src/argo_token.py" | wc -l | tr -d ' ')
[ "$CON" = 0 ] && noi "ok   AC-291 không còn tiến trình con argo_token.py nào của cầu thử sau kịch bản" || noi "HONG AC-291 còn $CON tiến trình con argo_token.py"
# FR-197, FR-195, FR-194, D-37: Argo giả nhận đúng lệnh xoá (force=false, orphan=false), đúng thứ tự
"$PY" - "$W/argo.jsonl" > "$W/xoa.txt" <<'P'
import json, sys
for l in open(sys.argv[1]):
    d = json.loads(l)
    if d["m"] == "DELETE":
        print(d["q"].get("kind"), d["q"].get("resourceName"), d["ma"])
P
cat "$W/xoa.txt" >> "$W/chinh.log"
DS=$(head -7 "$W/xoa.txt" | tr '\n' ';'); SAU=$(tail -n +8 "$W/xoa.txt" | tr '\n' ';')
case "$DS" in "Pod order-svc-7f9c-xk2lp 200;ReplicaSet ledger-5d8b 200;Pod order-svc-7f9c-"*" 200;Pod order-svc-7f9c-"*" 200;Secret order-svc-env 200;Pod order-svc-7f9c-"*" 200;Pod order-svc-7f9c-"*" 200;")
  noi "ok   FR-197 FR-195 D-37 FR-194 Argo giả nhận đúng chuỗi xoá: pod crash, ReplicaSet ledger-5d8b, hai pod lần lượt, Secret rồi hai pod" ;;
  *) noi "HONG lệnh xoá tới Argo giả khác kế hoạch: $DS" ;; esac
# FR-217 (AC-322): Cancel hộp lô Restart 2 app không xoá gì: chuỗi xoá ở trên đúng 7 lệnh (của các việc một app), không có DELETE ReplicaSet thứ hai
# FR-217 (AC-324): lô Restart order-svc rồi ledger, pod mới của order-svc không bao giờ Ready (cờ khong-ready-sit-pay-order-svc) → lô dừng ở order-svc:
# sau 7 lệnh của các việc một app chỉ thêm đúng DELETE ReplicaSet order-svc-7f9c; không DELETE ReplicaSet ledger-5d8b (app 2). Cancel của AC-322 cũng không thêm gì.
[ "$SAU" = "ReplicaSet order-svc-7f9c 200;" ] && noi "ok   AC-322 Cancel hộp lô không xoá gì; AC-324 lô dừng ở app 1 không Ready: chỉ thêm DELETE ReplicaSet order-svc-7f9c, không DELETE RS của app 2 (ledger)" || noi "HONG AC-322/AC-324 lệnh xoá sau các việc một app: $SAU"
# FR-217 (AC-328): Hard refresh = GET app ?refresh=hard tới Argo giả; từ lần đó trở đi không có lệnh ghi nào (POST, PUT, PATCH, DELETE) tới app ledger
"$PY" - "$W/argo.jsonl" > "$W/lam-moi.txt" <<'P'
import json, sys
ds = [json.loads(l) for l in open(sys.argv[1])]
i = next((k for k, d in enumerate(ds) if d["m"] == "GET" and d["p"] == "/api/v1/applications/sit-pay-ledger" and d["q"].get("refresh") == "hard"), None)
ghi = [] if i is None else [d["m"] + " " + d["p"] for d in ds[i:] if d["m"] != "GET" and d["p"].startswith("/api/v1/applications/sit-pay-ledger")]
print("ok" if i is not None and not ghi else "HONG %s %s" % (i, ghi))
P
grep -q '^ok$' "$W/lam-moi.txt" && noi "ok   AC-328 Argo giả nhận GET /api/v1/applications/sit-pay-ledger?refresh=hard, không lệnh ghi nào tới app sau đó" || noi "HONG AC-328 Hard refresh tới Argo giả: $(cat "$W/lam-moi.txt")"
# FR-217 (AC-326, AC-323): lô Sync order-svc + web (cờ lech-sit-pay-web) → Argo giả nhận đúng 2 POST …/sync, mỗi app một lần, không POST sync nào khác
"$PY" - "$W/argo.jsonl" > "$W/sync.txt" <<'P'
import json, sys
print(";".join(sorted(d["p"] + " " + str(d["ma"]) for d in map(json.loads, open(sys.argv[1])) if d["m"] == "POST" and d["p"].endswith("/sync"))))
P
[ "$(cat "$W/sync.txt")" = "/api/v1/applications/sit-pay-order-svc/sync 200;/api/v1/applications/sit-pay-web/sync 200" ] && noi "ok   AC-326 AC-323 lô Sync 2 app: Argo giả nhận đúng 2 POST /sync, order-svc một lần, web một lần" || noi "HONG AC-326 AC-323 POST /sync tới Argo giả: $(cat "$W/sync.txt")"
# FR-275 (AC-511): mốc = GET …/sit-pay-web/managed-resources đầu tiên sau POST /sync cuối (KB.tv511moc); qua 21 s rồi Why? và Logs của web (KB.tv511):
# từ mốc tới hết Argo giả không nhận GET /api/v1/applications nào (cầu tìm app bằng ánh xạ argo-tv, không app-ds), và có đủ events (Why?) lẫn logs
"$PY" - "$W/argo.jsonl" > "$W/tv511.txt" <<'P'
import json, sys
ds = [json.loads(l) for l in open(sys.argv[1])]
cuoi = max((k for k, d in enumerate(ds) if d["m"] == "POST" and d["p"].endswith("/sync")), default=-1)
i = next((k for k, d in enumerate(ds) if k > cuoi and d["m"] == "GET" and d["p"] == "/api/v1/applications/sit-pay-web/managed-resources"), None)
sau = ds[i:] if i is not None else []
why = any(d["p"] == "/api/v1/applications/sit-pay-web/events" for d in sau)
log = any(d["p"] in ("logs-follow", "/api/v1/applications/sit-pay-web/logs") for d in sau)
n = sum(1 for d in sau if d["m"] == "GET" and d["p"] == "/api/v1/applications")
print("ok" if i is not None and why and log and not n else "HONG moc=%s why=%s log=%s ds=%d" % (i, why, log, n))
P
grep -q '^ok$' "$W/tv511.txt" && noi "ok   AC-511 qua 21 s sau bảng: Why? và Logs của web, Argo giả không nhận GET danh sách app nào" || noi "HONG AC-511 thao tác một app vẫn đọc danh sách app: $(cat "$W/tv511.txt")"
# FR-275 (AC-512): mốc = GET …/sit-pay-ledger/managed-resources cuối (KB.log512, Why? của ledger nguội 11 s); tới GET logs đầu tiên của ledger-5d8b-q9wzt
# (Live: logs-follow, hay …/sit-pay-ledger/logs) Argo giả nhận ≤ 2 request của ledger (resource-tree, resource Pod) và không /events (trang không chạy Why?)
"$PY" - "$W/argo.jsonl" > "$W/log512.txt" <<'P'
import json, sys
ds = [json.loads(l) for l in open(sys.argv[1])]
L = "/api/v1/applications/sit-pay-ledger"
i = max((k for k, d in enumerate(ds) if d["m"] == "GET" and d["p"] == L + "/managed-resources"), default=None)
j = next((k for k, d in enumerate(ds) if i is not None and k > i and (d["p"] == L + "/logs" or d["p"] == "logs-follow" and d["q"].get("podName") == "ledger-5d8b-q9wzt")), None)
giua = [d["p"] for d in ds[i + 1:j]] if i is not None and j is not None else []
cua = [p for p in giua if p.startswith(L)]
print("ok" if j is not None and len(cua) <= 2 and L + "/events" not in giua else "HONG moc=%s log=%s ledger=%s" % (i, j, cua))
P
grep -q '^ok$' "$W/log512.txt" && noi "ok   AC-512 Pod logs từ menu ⋯ (Why? nguội): ≤ 2 request Argo của ledger trước logs, không Why?" || noi "HONG AC-512 mở log kéo thêm request: $(cat "$W/log512.txt")"
# SM-JA6: app hai pod không lúc nào 0 pod Ready khi Delete pod, Restart one by one, Reload secrets (dòng thời gian của Argo giả)
MIN=$(awk 'NR > 1 { if (m == "" || $2 < m) m = $2 } END { print (m == "" ? "-" : m) }' "$W/pods.log" 2>/dev/null); NP=$(wc -l < "$W/pods.log" 2>/dev/null | tr -d ' ')
[ "${NP:-0}" -ge 9 ] && [ "$MIN" != - ] && [ "$MIN" -ge 1 ] && noi "ok   SM-JA6 app hai pod: ít nhất $MIN pod Ready suốt các việc xoá pod ($NP lần đổi)" || noi "HONG SM-JA6 app hai pod có lúc $MIN pod Ready ($NP dòng)"
# FR-290 (AC-550): sau WK (trang không còn đọc gì), qua cầu thật: «sto» với moi=1 (bỏ đệm) rồi «stoc», «stock», «kho», «ledger» và UAT «stock» trong 20 s
# cùng cụm NON-PROD, cùng Project → Argo giả nhận đúng 1 GET /api/v1/applications; «ab» không gọi; không POST, không dòng Activity mới (Q1-5)
"$PY" - "$URL" "$W/argo.jsonl" "$W/t/tt.jsonl" > "$W/tim550.txt" <<'P'
import json, os, sys, urllib.parse, urllib.request
U, AJ, TT = sys.argv[1].rstrip("/"), sys.argv[2], sys.argv[3]
H = {"X-Jig-Project": "pay", "Origin": U}
get = lambda env, q, moi="": json.load(urllib.request.urlopen(urllib.request.Request(U + "/argo/tim?env=%s&q=%s%s" % (env, urllib.parse.quote(q), moi), headers=H), timeout=90))
ds = lambda: [json.loads(l) for l in open(AJ)]
dem = lambda: sum(1 for d in ds() if d["m"] == "GET" and d["p"] == "/api/v1/applications")
tt = lambda: sum(1 for _ in open(TT)) if os.path.exists(TT) else 0
n0, g0, t0 = dem(), sum(1 for d in ds() if d["m"] != "GET"), tt()
k = [get("SIT", "ab"), get("SIT", "sto", "&moi=1")] + [get("SIT", q) for q in ("stoc", "stock", "kho", "ledger")] + [get("UAT", "stock")]
n1 = dem()
ok = k[0].get("ngan") and n1 == n0 + 1 and [a["ten"] for a in k[3].get("apps") or []] == ["sit-kho-stock-svc"] and sum(1 for d in ds() if d["m"] != "GET") == g0 and tt() == t0
print(("ok   " if ok else "HONG ") + "AC-550 /argo/tim: 7 lần tìm (SIT, UAT) trong 20 s cùng cụm, Project: %d GET /api/v1/applications (cần 1), «ab» không gọi, không ghi, không Activity" % (n1 - n0)
      + ("" if ok else " " + json.dumps([x.get("loi") or [a["ten"] for a in x.get("apps") or []] for x in k])[:400]))
P
cat "$W/tim550.txt" | tee -a "$RAF"; grep -q '^ok   AC-550' "$W/tim550.txt" || grep -q '^HONG AC-550' "$W/tim550.txt" || noi "HONG AC-550 khối đếm /argo/tim không chạy được"
# FR-291 (AC-551): khối Other apps, Why?, Logs của app tìm thấy (KB.tim551) không gửi ghi nào tới kho-stock: argo.jsonl 0 dòng khác GET có kho-stock
NG=$("$PY" -c 'import json, sys; print(sum(1 for l in open(sys.argv[1]) if (lambda d: d["m"] != "GET" and "kho-stock" in d["p"])(json.loads(l))))' "$W/argo.jsonl" 2>/dev/null)
[ "$NG" = 0 ] && noi "ok   AC-551 Other apps, Why?, Logs của sit/uat-kho-stock-svc: 0 POST/DELETE tới Argo" || noi "HONG AC-551 có ${NG:-?} lần ghi tới kho-stock ở Argo giả"
# FR-237 (AC-381, PRD §5 T2, T6): PREPROD «uses PROD» qua cầu thật + argo_token.py thật: kế hoạch Sync go PROD, gõ PREPROD bị lõi từ chối (can_go_env PROD,
# không POST tới Argo), gõ PROD thì Argo giả nhận POST …/preprod-pay-order-svc/sync; Hard refresh chạy không hộp; Activity argo-sync mang nguon argo.
# Làm SAU kịch bản WK (thêm PREPROD vào Project và PREPROD uses PROD lúc này để không đổi thanh env của các khối trên).
"$PY" - "$W/t/goc/du-an.json" "$W/t/to-chuc.json" <<'P'
import json, sys
d = json.load(open(sys.argv[1])); d["ds"][0]["envs"] = d["ds"][0]["envs"] + ["PREPROD"]; json.dump(d, open(sys.argv[1], "w"))
try:
    t = json.load(open(sys.argv[2]))
except (OSError, ValueError):
    t = {}
t["preprod_uses"] = {"cum": "prod"}; json.dump(t, open(sys.argv[2], "w"))
P
"$PY" - "$URL" "$W/argo.jsonl" "$W/t/tt.jsonl" > "$W/pp.txt" <<'P'
import json, sys, urllib.request
U, AJ, TT = sys.argv[1].rstrip("/"), sys.argv[2], sys.argv[3]
H = {"X-Jig-Project": "pay", "Origin": U, "Content-Type": "application/json"}
def get(p):
    return json.load(urllib.request.urlopen(urllib.request.Request(U + p, headers=H), timeout=90))
def post(p, d):
    return json.load(urllib.request.urlopen(urllib.request.Request(U + p, data=json.dumps(d).encode(), headers=H, method="POST"), timeout=90))
ra = lambda ok, ten, x="": print(("ok   " if ok else "HONG ") + "AC-381 " + ten + ("" if ok else " " + json.dumps(x, ensure_ascii=False)[:400]))
A = "preprod-pay-order-svc"
b = get("/argo/bang?env=PREPROD&moi=1")
ra(not b.get("loi") and b.get("cum") == "prod" and any(x["ten"] == A for x in b.get("apps") or []), "PREPROD uses PROD: bảng đọc cụm PROD bằng token Argo PROD của Keychain, không phiên PROD", b)
k = post("/argo/sync/mo", {"app": A})
ra(k.get("ma") and k.get("go") == "PROD" and k.get("cum") == "prod" and k.get("env") == "PREPROD", "kế hoạch Sync PREPROD: go PROD, cum prod", k)
n0 = sum(1 for l in open(AJ) if '"POST"' in l)
r1 = post("/argo/sync", {"ma": k.get("ma", ""), "xac_nhan": "PREPROD"})
ra(r1.get("can_go_env") == "PROD" and sum(1 for l in open(AJ) if '"POST"' in l) == n0, "gõ «PREPROD»: lõi từ chối (can_go_env PROD), không POST nào tới Argo", r1)
r2 = post("/argo/sync", {"ma": k.get("ma", ""), "xac_nhan": "PROD"})
gui = [json.loads(l) for l in open(AJ)][-3:]
ra(r2.get("ok") is True and any(d["m"] == "POST" and d["p"] == "/api/v1/applications/%s/sync" % A for d in gui), "gõ «PROD»: Argo giả nhận POST sync của app PREPROD", [r2, gui])
tt = [json.loads(l) for l in open(TT)]
s = [x for x in tt if x.get("thao_tac") == "argo-sync" and x.get("doi_tuong") == A]
ra(len(s) == 1 and s[0].get("ket_qua") == "ok" and s[0].get("nguon") == "argo", "Activity: một dòng argo-sync của app PREPROD, nguon argo (AC-389)", s)
h = post("/argo/lam-moi", {"app": A})
ra(h.get("ok") is True, "Hard refresh cụm PROD chạy, không hộp, không chốt phiên", h)
P
cat "$W/pp.txt" | tee -a "$RAF" >/dev/null; cat "$W/pp.txt"; grep -q '^ok   AC-381' "$W/pp.txt" || noi "HONG AC-381 khối PREPROD gõ PROD không chạy được"
cp "$W/chinh.log" "$C/chinh.log" 2>/dev/null; cp "$W/argo.jsonl" "$C/" 2>/dev/null; cp "$W/t/cau.out" "$C/cau.out" 2>/dev/null
H=$(grep -c '^HONG' "$RAF"); O=$(grep -c '^ok ' "$RAF"); echo "ok $O · HONG $H"; [ "$H" = 0 ] && echo XANH || echo "HONG $H"; [ "$H" = 0 ]
