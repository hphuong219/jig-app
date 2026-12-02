#!/bin/bash
# e2e_gop_wk.sh — workspace nhiều Project trên WebKit thật (W20-7): AC-202, AC-206, SM-WC1. Jig Midnight (D-57): đọc gộp, ghi tách trên DOM của màn thử ở test node của màn.
# TRÊN MAC: CHUP=<thư mục ảnh> /bin/bash tests/e2e_gop_wk.sh
# CHẠY KHÔ phần cầu (không WebKit, Linux cũng được): KHO=1 /bin/bash tests/e2e_gop_wk.sh
# Dùng lại của A: tests/e2e_ws_cau.sh (cầu thử), tests/wk_ws.swift (bộ lái), phần đầu của tests/e2e_ws_wk.js (hàm chung). Riêng của tệp này: e2e_gop_cau.sh (kho giả, nhật ký header), e2e_gop_wk.js, e2e_gop_kho.py.
# Tự dựng: thư mục tạm, HOME riêng, cổng CONG (mặc định 8473), cửa sổ ngoài màn hình. Tự dọn kể cả khi lỗi. Không đụng cầu 8301, ~/.config/fa-cau, Keychain, tmux thật, GitLab, Jenkins, AWS, Argo.
# Mỗi ca một dòng ok/HONG có mã AC; thoát 0 khi không có HONG.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); CONG=${CONG:-8473}; KHO=${KHO:-}
[ "$CONG" != 8301 ] || { echo "Không trỏ cầu thật 8301"; exit 3; }
PY=$(command -v /opt/homebrew/bin/python3 || command -v python3); [ -n "$PY" ] || { echo "HONG thiếu python3"; exit 3; }
W=$(mktemp -d "${TMPDIR:-/tmp}/jig-gopwk.XXXXXX") || exit 3; case "$W" in */jig-gopwk.*) ;; *) exit 3 ;; esac
WK=""
. "$D/tests/e2e_ws_cau.sh"; . "$D/tests/e2e_gop_cau.sh"
don() { ws_tat; [ -n "$WK" ] && kill "$WK" 2>/dev/null; rm -rf "$W"; }
trap don EXIT; trap 'exit 130' INT TERM HUP
if curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$CONG/phien-ban"; then echo "HONG cổng $CONG đang có người dùng"; exit 3; fi
URL="http://127.0.0.1:$CONG/"; RA="$W/ra.txt"; : > "$RA"
noi() { echo "$1" | tee -a "$RA"; }
gop_gia; ws_chep "$D" "$W/src" && gop_va "$W/src" || { noi "HONG AC-206 không chép, vá được mã thử"; exit 4; }
if [ -n "$KHO" ]; then
  gop_trang_thai "$W/t"; ws_mo "$W/src" "$CONG" "$W/t" || exit 5
  "$PY" "$D/tests/e2e_gop_kho.py" "$URL" "$W/co"; MA=$?; [ $MA = 0 ] && echo XANH || { echo "HONG chạy khô"; grep -v '" 200 -' "$W/t/cau.out" | tail -8; }; exit $MA
fi
[ "$(uname)" = Darwin ] || { echo "Chỉ chạy WebKit trên Mac; trên Linux dùng KHO=1"; exit 3; }
C=${CHUP:-$W/anh}; mkdir -p "$C" "$W/lai"
# Hàm chung của A (từ đầu tệp tới trước ca AC-199) + kịch bản của tệp này, trong cùng một hàm bao
{ sed '/── AC-199 ──/,$d' "$D/tests/e2e_ws_wk.js"; cat "$D/tests/e2e_gop_wk.js"; echo '})();'; } > "$W/kb.js"
grep -q 'KB.chuaCo' "$W/kb.js" && ! grep -q 'KB.taoTuSetup' "$W/kb.js" || { noi "HONG AC-206 tests/e2e_ws_wk.js đổi khuôn, không lấy được phần chung"; exit 4; }
{ echo 'import Cocoa'; echo 'import WebKit'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/lai/app.swift"; cp "$D/tests/wk_ws.swift" "$W/lai/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/lai/main.swift" "$W/lai/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { noi "HONG AC-206 không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
chay() { "$W/wk" "$URL" "$D" "$W/kb.js" "$W/co" < "$2" > "$W/$1.log" 2>&1 & WK=$!; wait "$WK"; local m=$?; WK=""; grep -E '^(ok  |HONG) ' "$W/$1.log" | tee -a "$RA"; [ $m = 0 ] || { noi "HONG AC-206 bộ lái dừng giữa chừng ở lượt $1 (mã $m)"; tail -15 "$W/$1.log"; }; }
K="$W/kb.txt"; kb() { echo "$*" >> "$K"; }; : > "$K"
hai() { kb "chup $C/$1.png"; kb "theme dark"; kb "chup $C/$1-toi.png"; kb "theme light"; }  # một màn, hai theme

gop_trang_thai "$W/t"; ws_mo "$W/src" "$CONG" "$W/t" || exit 5
# 6. SM-WC1: chưa có workspace (phía cầu: header)
kb "mo $URL"; kb "cho KB.san()"; kb "theme dark"; kb "chay KB.datMa()"; kb "chay KB.khongWs()"; kb "chup $C/gop-khong-ws.png"
# 1. hai Project trùng tên repo (kho giả)
kb "chay KB.taoWs()"; kb "chay KB.taoLo()"
# 4. trang nào cũng gửi header ở đường ghi (Jig Midnight: lớp fetch của ui/chung.js)
kb "chay KB.moiTrang()"; kb "chay KB.nhatKy()"; kb "het"
chay chinh "$K"
[ -z "${CHUP:-}" ] || { cp "$W/chinh.log" "$C/gop.log"; cp "$W/yc.jsonl" "$C/gop-yc.jsonl" 2>/dev/null; cp "$W/sk.jsonl" "$C/gop-sk.jsonl" 2>/dev/null; }
H=$(grep -c '^HONG' "$RA"); O=$(grep -c '^ok ' "$RA"); echo "ok $O · HONG $H"; [ "$H" = 0 ] && echo XANH || echo "HONG $H"; [ "$H" = 0 ]
