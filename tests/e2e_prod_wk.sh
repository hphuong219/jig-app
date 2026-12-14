#!/bin/bash
# e2e_prod_wk.sh — Secrets ở PROD dùng được (quyết định 26/11 của Phương) trên màn Secrets Midnight: Fetch PROD ghi tệp làm việc → Fill PROD thấy field →
# Push PROD dry-run thấy khác biệt; AC-386 (D-78): không phiên PROD, chốt là gõ «PROD» (Fetch không gõ bị từ chối), Show, kế hoạch Push chạy. WebKit thật trên Mac,
# skill AWS, AWS CLI và boto giả (tests/e2e_secret_midnight_gia.py chép đè nguon/aws/sm_boto.py của BẢN CHÉP); không đọc ~/.aws của Mac, không gọi AWS.
# TRÊN MAC: CHUP=<thư mục ảnh> /bin/bash tests/e2e_prod_wk.sh · CHẠY KHÔ phần cầu (Linux được): KHO=1 /bin/bash tests/e2e_prod_wk.sh
# Dùng lại tests/e2e_ws_cau.sh, tests/e2e_gop_cau.sh (kho giả, nhật ký yêu cầu), tests/wk_ws.swift và phần hàm chung của tests/e2e_ws_wk.js. Cổng CONG (mặc định 8475).
set -u
D=$(cd "$(dirname "$0")/.." && pwd); CONG=${CONG:-8475}; KHO=${KHO:-}
[ "$CONG" != 8301 ] || { echo "Không trỏ cầu thật 8301"; exit 3; }
PY=$(command -v /opt/homebrew/bin/python3 || command -v python3); [ -n "$PY" ] || { echo "HONG thiếu python3"; exit 3; }
W=$(mktemp -d "${TMPDIR:-/tmp}/jig-prodwk.XXXXXX") || exit 3; case "$W" in */jig-prodwk.*) ;; *) exit 3 ;; esac
WK=""
. "$D/tests/e2e_ws_cau.sh"; . "$D/tests/e2e_gop_cau.sh"; . "$D/tests/e2e_prod_cau.sh"
don() { ws_tat; [ -n "$WK" ] && kill "$WK" 2>/dev/null; rm -rf "$W"; }
trap don EXIT; trap 'exit 130' INT TERM HUP
if curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$CONG/phien-ban"; then echo "HONG cổng $CONG đang có người dùng"; exit 3; fi
URL="http://127.0.0.1:$CONG/"; RA="$W/ra.txt"; : > "$RA"
noi() { echo "$1" | tee -a "$RA"; }
gop_gia; prod_gia; ws_chep "$D" "$W/src" && gop_va "$W/src" && prod_va "$W/src" || { noi "HONG PROD không chép, vá được mã thử"; exit 4; }
gop_trang_thai "$W/t"; prod_trang_thai "$W/t"
# Midnight: Project pay có env PROD, Setup gán profile prod-admin cho PROD (M-SM5); phiên SSO của profile còn hạn ở HOME thử; boto giả liệt kê pay/prod/order-svc
"$PY" - "$W/t/goc/du-an.json" <<'P' || { noi "HONG PROD không vá được du-an.json"; exit 4; }
import json, sys
k = json.load(open(sys.argv[1])); p = next(x for x in k["ds"] if x["ma"] == "pay"); p["envs"] = sorted(set(p["envs"]) | {"PROD"}, key=["DEV", "SIT", "UAT", "PROD"].index); p["aws_profile"] = {"PROD": "prod-admin"}
json.dump(k, open(sys.argv[1], "w"))
P
mkdir -p "$W/t/nha/.aws/sso/cache"; "$PY" -c "import datetime,hashlib,json,sys; e=datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(hours=5); open(sys.argv[1]+'/'+hashlib.sha1(b'aeh').hexdigest()+'.json','w').write(json.dumps({'expiresAt': e.strftime('%Y-%m-%dT%H:%M:%SZ'),'accessToken':'gia'}))" "$W/t/nha/.aws/sso/cache"
printf '[{"secret_key": "pay/prod/order-svc", "secret_value": {"CUA": "acc-pay-gia"}}]\n' > "$W/kho-prod.json"
"$PY" "$D/tests/e2e_secret_midnight_gia.py" "$W/aws-gia" --kho "$W/kho-prod.json" --env PROD --profile prod-admin > /dev/null && cp "$W/aws-gia/boto_gia.py" "$W/src/nguon/aws/sm_boto.py" || { noi "HONG PROD không cài boto giả"; exit 4; }
ws_mo "$W/src" "$CONG" "$W/t" || exit 5
if [ -n "$KHO" ]; then "$PY" "$D/tests/e2e_prod_kho.py" "$URL"; MA=$?; [ $MA = 0 ] && echo XANH || { echo "HONG chạy khô"; grep -v '" 200 -' "$W/t/cau.out" | tail -8; }; exit $MA; fi
[ "$(uname)" = Darwin ] || { echo "Chỉ chạy WebKit trên Mac; trên Linux dùng KHO=1"; exit 3; }
C=${CHUP:-$W/anh}; mkdir -p "$C" "$W/lai"
{ sed '/── AC-199 ──/,$d' "$D/tests/e2e_ws_wk.js"; cat "$D/tests/e2e_prod_wk.js"; echo '})();'; } > "$W/kb.js"
grep -q 'KB.chuaCo' "$W/kb.js" && ! grep -q 'KB.taoTuSetup' "$W/kb.js" || { noi "HONG PROD tests/e2e_ws_wk.js đổi khuôn, không lấy được phần chung"; exit 4; }
{ echo 'import Cocoa'; echo 'import WebKit'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/lai/app.swift"; cp "$D/tests/wk_ws.swift" "$W/lai/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/lai/main.swift" "$W/lai/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { noi "HONG PROD không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
K="$W/kb.txt"; kb() { echo "$*" >> "$K"; }; : > "$K"
hai() { kb "chup $C/$1.png"; kb "theme dark"; kb "chup $C/$1-toi.png"; kb "theme light"; }
kb "mo $URL"; kb "cho KB.san()"; kb "chay KB.batDau()"
kb "chay KB.fetchProd()"; hai prod-fetch
kb "chay KB.fillProd()"; hai prod-fill
kb "chay KB.pushProd()"; hai prod-push
kb "chay KB.khongPhien()"; kb "het"
"$W/wk" "$URL" "$D" "$W/kb.js" "$W/co" < "$K" > "$W/chinh.log" 2>&1 & WK=$!; wait "$WK"; m=$?; WK=""
grep -E '^(ok  |HONG) ' "$W/chinh.log" | tee -a "$RA"; [ $m = 0 ] || { noi "HONG PROD bộ lái dừng giữa chừng (mã $m)"; tail -15 "$W/chinh.log"; }
[ -z "${CHUP:-}" ] || cp "$W/chinh.log" "$W/yc.jsonl" "$W/sk.jsonl" "$C/" 2>/dev/null
H=$(grep -c '^HONG' "$RA"); O=$(grep -c '^ok ' "$RA"); echo "ok $O · HONG $H"; [ "$H" = 0 ] && echo XANH || echo "HONG $H"; [ "$H" = 0 ]
