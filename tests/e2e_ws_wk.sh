#!/bin/bash
# e2e_ws_wk.sh — workspace trên WebKit thật, theo shell và màn Midnight (W18-9, W19-8; D-57): AC-196, AC-198 đến AC-200, AC-202, AC-204, AC-205, SM-WC1, SM-W1.
# TRÊN MAC: CHUP=<thư mục ảnh> /bin/bash tests/e2e_ws_wk.sh
# CHẠY KHÔ phần cầu (không WebKit, Linux cũng được): KHO=1 /bin/bash tests/e2e_ws_wk.sh
# Tự dựng: thư mục tạm, HOME riêng, cổng CONG (mặc định 8471), skill giả, bộ lái tests/wk_ws.swift (cửa sổ ngoài màn hình, kho dữ liệu không bền). Tự dọn kể cả khi lỗi.
# Không đụng cầu 8301, ~/.config/fa-cau, Keychain, tmux thật, GitLab, Jenkins, AWS, Argo. Mỗi ca một dòng ok/HONG có mã AC; thoát 0 khi không có HONG.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); CONG=${CONG:-8471}; KHO=${KHO:-}
[ "$CONG" != 8301 ] || { echo "Không trỏ cầu thật 8301"; exit 3; }
PY=$(command -v /opt/homebrew/bin/python3 || command -v python3); [ -n "$PY" ] || { echo "HONG thiếu python3"; exit 3; }
W=$(mktemp -d "${TMPDIR:-/tmp}/jig-ws.XXXXXX") || exit 3; case "$W" in */jig-ws.*) ;; *) exit 3 ;; esac
WK=""
. "$D/tests/e2e_ws_cau.sh"
don() { ws_tat; [ -n "$WK" ] && kill "$WK" 2>/dev/null; rm -rf "$W"; }
trap don EXIT; trap 'exit 130' INT TERM HUP
if curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$CONG/phien-ban"; then echo "HONG cổng $CONG đang có người dùng"; exit 3; fi
URL="http://127.0.0.1:$CONG/"; RA="$W/ra.txt"; : > "$RA"
noi() { echo "$1" | tee -a "$RA"; }
ws_gia; ws_chep "$D" "$W/src" || { noi "HONG không chép được mã thử"; exit 4; }
if [ -n "$KHO" ]; then
  ws_trang_thai "$W/t"; ws_skill "$W/t"; ws_mo "$W/src" "$CONG" "$W/t" || exit 5
  "$PY" "$D/tests/e2e_ws_kho.py" "$URL" "$W/co"; MA=$?; [ $MA = 0 ] && echo XANH || { echo "HONG chạy khô"; tail -5 "$W/t/cau.out"; }; exit $MA
fi
[ "$(uname)" = Darwin ] || { echo "Chỉ chạy WebKit trên Mac; trên Linux dùng KHO=1"; exit 3; }
C=${CHUP:-$W/anh}; mkdir -p "$C" "$W/lai"
{ echo 'import Cocoa'; echo 'import WebKit'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/lai/app.swift"; cp "$D/tests/wk_ws.swift" "$W/lai/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/lai/main.swift" "$W/lai/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { noi "HONG AC-198 không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
# chay <tên lượt> <kịch bản>: chạy bộ lái, dòng kết quả vào $RA, mọi thứ khác vào nhật ký
chay() { "$W/wk" "$URL" "$D" "$D/tests/e2e_ws_wk.js" "$W/co" < "$2" > "$W/$1.log" 2>&1 & WK=$!; wait "$WK"; local m=$?; WK=""; grep -E '^(ok  |HONG) ' "$W/$1.log" | tee -a "$RA"; [ $m = 0 ] || { noi "HONG AC-198 bộ lái dừng giữa chừng ở lượt $1 (mã $m)"; tail -15 "$W/$1.log"; }; }

# SM-WC1 so DOM với cây 1.17 và SM-W2 (đếm hàng tab Project) bỏ ở Jig Midnight (D-57): DOM đổi có chủ ý, đo 1:1 ở do-1-1.
# ── Các ca còn lại: một cầu, một kho trình duyệt; «mo» là mở lại app (sessionStorage mới, localStorage còn) ──
ws_trang_thai "$W/t"; ws_skill "$W/t"; ws_mo "$W/src" "$CONG" "$W/t" || exit 5
K="$W/kb.txt"; kb() { echo "$*" >> "$K"; }; : > "$K"
kb "mo $URL"; kb "cho KB.san()"; kb "theme dark"; kb "chay KB.chuaCo()"
# AC-199: tạo qua cầu như Setup gửi; Setup › Workspaces liệt kê
kb "chay KB.taoQuaCau()"; kb "chup $C/setup-ws.png"
# AC-198: ô và menu ở từng cỡ, kiểu thanh
for z in 0.9 1.0 1.1 1.25; do for g in chu-trai icon-trai chu-phai icon-phai; do kb "zoom $z"; kb "ngu 250"; kb "chay KB.doO('$z','$g')"; done; done
kb "zoom 1.0"; kb "chay KB.doO('1.0','chu-trai')"; kb "chay KB.menu()"; kb "chup $C/menu.png"
# bấm thật vào một khung: menu đóng
kb "chay KB.moMenu()"; kb "bam KB.giuaKhung()"; kb "ngu 500"; kb "chay KB.menuDong()"
# bàn phím thật
kb "chay KB.moMenu()"; kb "phim xuong"; kb "phim esc"; kb "ngu 300"; kb "chay KB.sauEsc()"
# AC-205, SM-W1: đổi workspace, đúng hai lần bấm, khung không lệch không nạp lại
kb "chay KB.doi()"; kb "chup $C/cfm.png"
# AC-200: nhớ Công cụ, env theo workspace
kb "chay KB.nho()"
# AC-196: Waiting
kb "chay KB.cho()"; kb "chup $C/cho.png"; kb "chay KB.moNgoai()"
kb "co tool-hong"; kb "chay KB.hongNgoai()"; kb "bo tool-hong"
# AC-204: job ở ClassForMe đang chạy mà sang Pay
kb "co giu"; kb "chay KB.batJob()"; kb "chup $C/running.png"; kb "chay KB.sangKhiChay()"; kb "bo giu"; kb "chay KB.hetJob()"; kb "kiemmac AC-204 ClassForMe: Compare with code finished"
# AC-198: 20 workspace ở cửa sổ nhỏ nhất, cỡ lớn nhất
kb "chay KB.hai_muoi()"; kb "kich 820 520"; kb "ngu 400"; kb "chay KB.nho820('820×520')"; kb "chup $C/menu-820.png"; kb "chay KB.toiFindSetup()"
kb "kich 1025 650"; kb "zoom 1.25"; kb "ngu 400"; kb "chay KB.nho820('820×520 ở 125 %')"; kb "chay KB.toiFindSetup()"; kb "zoom 1.0"; kb "kich 1280 800"
# SM-WC1: xoá hết
kb "chay KB.xoaHet()"; kb "het"
chay chinh "$K"
[ -z "${CHUP:-}" ] || cp "$W/chinh.log" "$C/chinh.log"
H=$(grep -c '^HONG' "$RA"); O=$(grep -c '^ok ' "$RA"); echo "ok $O · HONG $H"; [ "$H" = 0 ] && echo XANH || echo "HONG $H"; [ "$H" = 0 ]
