#!/bin/bash
# tests/proto/do_1_1.sh — phép đo 1:1 của PRD Jig Midnight §8 cho một màn: `make do-1-1 MAN=<màn> [TRANG_THAI=<tên>]`.
# Dựng cầu thử (cầu thật, đồ giả trên loopback như tests/e2e_jk_argo_wk.sh KHO=1: Jenkins, GitLab giả trong skill, Argo giả, HOME tạm, không Keychain),
# phục vụ prototype bằng python3 -m http.server, chạy tests/proto/probe.js ở 1440×900 và 1180×760 trên cả hai bên (tests/proto/chay.cjs),
# rồi tests/proto/so.py in bảng chỉ-prototype-có / chỉ-app-có / khác-chữ, trừ dòng §9 (tests/proto/mien_tru.json theo mã M-…). Thoát 1 khi còn lệch ngoài §9.
# Trình duyệt: Chromium headless có sẵn của Playwright toàn cục; mỗi lúc một trình duyệt trên máy (flock CHROME_LOCK), timeout, đóng trong finally,
# giết nhóm tiến trình của lần chạy. Trên .203 chỉ được chạy từ 17:30 tới 07:30 giờ VN (Phương cho phép 30/11); ngoài khung thì dừng.
# Chrome Linux không có font SF: kết quả chỉ dùng cho P1 (anatomy), P2 (nhãn, tập giá trị), P4 (khuôn), không kết luận pixel hay font.
# Trên Mac (uname Darwin; gọi từ .203 bằng `make do-1-1-mac`, tests/proto/do_1_1_mac.sh): ENGINE=webkit, khoá chung /usr/bin/lockf KHOA (mặc định
# ~/jig-midnight-1-1/do.lock), timeout bằng alarm của perl (Mac không có timeout, flock, setsid), không chặn giờ. ANH=<thư mục> thì chụp ảnh hai bên.
set -u
D=$(cd "$(dirname "$0")/../.." && pwd)
MAN=${MAN:-khung}; TRANG_THAI=${TRANG_THAI:-}; CONG=${CONG:-8571}; AG=$((CONG + 5)); PP=$((CONG + 7))
PROTO_DIR=${PROTO_DIR:-$D/docs/prds/prd-jig-midnight-prototype-2026-11-30/prototype}
CHROME_LOCK=${CHROME_LOCK:-/tmp/claude-1005/-home-lab-cfm-projects-phuonglh-factory-agent/a499947d-0894-43d6-b2cb-00f28e2cddbc/scratchpad/chrome.lock}
RA=${RA:-${TMPDIR:-/tmp}/jig-do-1-1/$MAN}
PY=$(command -v python3); NODE=$(command -v node)
[ -n "$PY" ] && [ -n "$NODE" ] || { echo "HONG thiếu python3 hay node"; exit 3; }
case "$MAN" in khung|cho|jenkins|git|argo|secret|ssh|api|setup) ;; *) echo "MAN=khung|cho|jenkins|git|argo|secret|ssh|api|setup"; exit 2 ;; esac
MAC=; [ "$(uname -s)" = Darwin ] && MAC=1
if [ -z "$MAC" ] && hostname -I 2>/dev/null | grep -qE '(^| )10\.[0-9]+\.[0-9]+\.203( |$)'; then
  gio=$(TZ=Asia/Ho_Chi_Minh date +%H%M)
  if [ "$gio" -ge 0730 ] && [ "$gio" -lt 1730 ]; then echo "DỪNG: trên .203 chỉ bật trình duyệt từ 17:30 tới 07:30 giờ VN (bây giờ $gio). Đo trên Mac theo PRD §8."; exit 3; fi
fi
[ "$CONG" != 8301 ] || { echo "Không trỏ cầu thật 8301"; exit 3; }
for c in "$CONG" "$AG" "$PP"; do if curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$c/"; then echo "HONG cổng $c đang có người dùng (agent khác?). Chạy lại với CONG=<cổng khác>."; exit 3; fi; done
W=$(mktemp -d "${TMPDIR:-/tmp}/jig-do11.XXXXXX") || exit 3; case "$W" in */jig-do11.*) ;; *) exit 3 ;; esac
HTTP_PID=""; SP=""; APP_HTTP=""; SO_THEM=()
. "$D/tests/e2e_ws_cau.sh"; . "$D/tests/e2e_jk_argo_cau.sh"
don() {
  [ -n "$SP" ] && kill -TERM -- "-$SP" 2>/dev/null
  [ -n "$HTTP_PID" ] && { kill "$HTTP_PID" 2>/dev/null; wait "$HTTP_PID" 2>/dev/null; }
  [ -n "$APP_HTTP" ] && { kill "$APP_HTTP" 2>/dev/null; wait "$APP_HTTP" 2>/dev/null; }
  jka_tat
  # trình duyệt của lần chạy này còn sống (nhóm tiến trình SP) thì giết; không đụng Chrome của người khác
  [ -n "$SP" ] && ps -u "$USER" -o pid=,pgid=,args= | awk -v g="$SP" '$2==g && /chrom|[Ww]eb[Kk]it|Playwright|chay\.cjs/ {print $1}' | xargs kill -9 2>/dev/null
  [ -n "${GIU:-}" ] && echo "giữ $W" || rm -rf "$W"
}
trap don EXIT; trap 'exit 130' INT TERM HUP
URL="http://127.0.0.1:$CONG"
if [ -n "${APP_PROTO_DIR:-}" ]; then
  # Tự kiểm công cụ (tests/proto/tu_kiem.sh): bên «app» là một bản chép prototype phục vụ ở CONG, mở và đặt trạng thái như prototype;
  # so.py lấy chữ tĩnh của bên app từ bản chép đó. Bản chép y nguyên phải ra 0 lệch; bản chép có lỗi cố ý phải bị bắt.
  [ -f "$APP_PROTO_DIR/index.html" ] || { echo "HONG APP_PROTO_DIR không có index.html"; exit 4; }
  "$PY" -m http.server "$CONG" --bind 127.0.0.1 --directory "$APP_PROTO_DIR" > "$W/app-http.out" 2>&1 & APP_HTTP=$!
  for _ in $(seq 1 40); do curl -s -o /dev/null --max-time 1 "$URL/index.html" && break; sleep 0.1; done
  export APP_LA_PROTO=1; SO_THEM=("--nguon-app=$APP_PROTO_DIR")
else
  ws_gia; jka_gia; ws_chep "$D" "$W/src" || { echo "HONG không chép được mã thử"; exit 4; }
  # Argo PROD Not set như prototype (SAVED_DEF general.ep.argo.prod rỗng): không khoá ô bằng biến môi trường (Setup test-loi điền được)
  jka_trang_thai "$W/t"; jka_argo_mo "$AG" || exit 5; JKA_ARGO_PROD= jka_mo "$W/src" "$CONG" "$W/t" "$AG" || exit 5
fi
# Mọi màn: đứng trong một workspace một Project như prototype luôn đứng (EduAI / eduai-workshop-adlc): ô workspace trên rail,
# crumb ● Workspace / Project / Màn, màn chỉ một Project. SM-WC1: chưa có workspace thì Jig không có ô này, crumb thiếu Project
# và màn ở All projects (nhánh L2), nên phép đo dựng workspace «Pay» (Project pay), chọn nó ở cầu (/workspace/doi) và ở cửa sổ
# (localStorage jig-ws-cuoi, chay.cjs JIG_WS_CUOI) như lúc app mở lại workspace dùng lần trước.
if [ -z "${APP_PROTO_DIR:-}" ]; then
  curl -s --max-time 10 -X POST -H 'Content-Type: application/json' -H "Origin: $URL" -H 'X-Jig-Project: pay' \
    --data '{"ten":"Pay","du_an":["pay"],"cong_cu":["cho","jenkins","git","argo","secret","ssh","api"],"mau":2}' "$URL/workspace/luu" > "$W/ws.json"
  WS_MA=$("$PY" -c 'import json,sys; print(json.load(open(sys.argv[1])).get("ma",""))' "$W/ws.json" 2>/dev/null)
  if [ -n "$WS_MA" ]; then
    curl -s -o /dev/null --max-time 10 -X POST -H 'Content-Type: application/json' -H "Origin: $URL" -H 'X-Jig-Project: pay' --data "{\"ma\":\"$WS_MA\"}" "$URL/workspace/doi"
    export JIG_WS_CUOI="{\"ma\":\"$WS_MA\",\"ten\":\"Pay\",\"mau\":2,\"du_an\":[\"pay\"],\"cong_cu\":[\"cho\",\"jenkins\",\"git\",\"argo\",\"secret\",\"ssh\",\"api\"]}"
  else echo "CẢNH BÁO không tạo được workspace thử: $(head -c 200 "$W/ws.json")"; fi
fi
"$PY" -m http.server "$PP" --bind 127.0.0.1 --directory "$PROTO_DIR" > "$W/http.out" 2>&1 & HTTP_PID=$!
for _ in $(seq 1 40); do curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$PP/index.html" && break; sleep 0.1; done
mkdir -p "$RA"
# Một trình duyệt mỗi lúc trên cả máy; nhóm tiến trình riêng để dọn sạch
if [ -n "$MAC" ]; then
  KHOA=${KHOA:-$HOME/jig-midnight-1-1/do.lock}
  # perl setpgrp: nhóm tiến trình riêng (Mac không có setsid); lockf -t: chờ khoá tối đa 15 phút; perl alarm: node (và trình duyệt con) chết sau 300 giây
  perl -e 'setpgrp(0, 0); exec @ARGV or exit 127' /usr/bin/lockf -k -t 900 "$KHOA" perl -e '$t = shift; alarm $t; exec @ARGV or exit 127' 300 \
    "$NODE" "$D/tests/proto/chay.cjs" "http://127.0.0.1:$PP" "$URL" "$MAN" "$TRANG_THAI" "$RA" > "$W/chay.out" 2>&1 & SP=$!
else
  setsid flock "$CHROME_LOCK" timeout -k 5 300 "$NODE" "$D/tests/proto/chay.cjs" "http://127.0.0.1:$PP" "$URL" "$MAN" "$TRANG_THAI" "$RA" > "$W/chay.out" 2>&1 & SP=$!
fi
wait "$SP"; MA=$?
cat "$W/chay.out"
[ $MA = 0 ] || { echo "HONG chạy trình duyệt (mã $MA)"; tail -5 "$W/t/cau.out" 2>/dev/null; exit 6; }
F="$RA/$MAN${TRANG_THAI:+-$TRANG_THAI}.json"
"$PY" "$D/tests/proto/so.py" "$F" ${SO_THEM[@]+"${SO_THEM[@]}"}
