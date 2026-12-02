#!/bin/bash
# FR-102, D-21: Touch ID thay mã trong hộp guard Midnight (JIG.guard) trên WebKit thật. Chạy trong cầu thử: CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_tid_wk.sh
# Trang Waiting Midnight (/cho), dữ liệu giả tests/wk_duyet_gia.js: chọn hai build ở UAT, bấm Approve, hộp guard có nút Use Touch ID (.btn.ghost.sm, icon key)
# dưới ô mã. Bộ lái không có Touch ID thật: wk_duyet_gia.js giả lời của app (huỷ, rồi qua). Touch ID thật cần ngón tay, kiểm tay trên app đã dựng.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-tid; C=${CHUP:-$W}; mkdir -p "$W" "$C"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   FR-102 $1"; else echo "HONG FR-102 $1 ${3:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG FR-102 không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
# tidHoiDa chỉ đếm lời hỏi xac-nhan: ui/chung.js (nền 1.22 nạp cùng trang) cũng hỏi {hoi:'co'} một lần lúc nạp, guard hỏi thêm một lần
M="[...document.querySelectorAll('.backdrop')].pop().querySelector('.modal')"
{ echo "ngu 2500"; echo "theme dark"  # D-26: app luôn tối
  echo "js document.querySelector('[data-apv]').click();'ok'"; echo "ngu 900"
  echo "js (()=>{const m=$M,t=m&&m.querySelector('[data-tid]'),b=m&&[...m.querySelectorAll('.modal-foot .btn')].pop();return [!!t,t&&t.className,t&&!!t.querySelector('svg'),t&&t.textContent.trim(),b&&b.disabled,tidHoiDa.filter(x=>x!=='co').join(',')].join('|')})()"
  # huỷ Touch ID: không gửi, câu nói gõ mã, con trỏ ở ô mã
  echo "js $M.querySelector('[data-tid]').click();'ok'"; echo "ngu 600"
  echo "js (()=>{const m=$M;return [daGui.length,m.querySelector('[role=status]').textContent,document.activeElement===m.querySelector('[data-c]'),tidHoiDa.filter(x=>x!=='co').join(',')].join('|')})()"
  echo "chup $C/tid-huy.png"
  # Touch ID qua: ô mã không bắt buộc, nút chính mở; gửi duyệt với mã rỗng (cầu đã nhớ)
  echo "js tidTraLoi={ok:true,nho:true,den:Math.floor(Date.now()/1000)+900};$M.querySelector('[data-tid]').click();'ok'"; echo "ngu 600"
  echo "js (()=>{const m=$M,b=[...m.querySelectorAll('.modal-foot .btn')].pop();return [b.disabled,m.querySelector('[data-c]').disabled,/^Code confirmed until \\d\\d:\\d\\d$/.test(m.querySelector('[role=status]').textContent)].join('|')})()"
  echo "chup $C/tid-qua.png"
  echo "js [...$M.querySelectorAll('.modal-foot .btn')].pop().click();'ok'"; echo "ngu 1200"
  echo "js [daGui.length,daGui.length&&daGui[0].ma_xn,daGui.length&&daGui[0].hanh_dong,tidHoiDa.filter(x=>x!=='co').join(',')].join('|')"
  echo "het"; } > "$W/kb.txt"
env WK_FKA=app "$W/wk" "${E2E_URL%/}/cho" "$D" "$D/tests/wk_duyet_gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
sed 's/^/     /' "$W/ra.txt"
J() { grep '^js = ' "$W/ra.txt" | sed -n "${1}p" | sed 's/^js = //; s/ *$//'; }
kiem 'D-21: Mac có Touch ID: hộp Approve có nút Use Touch ID (.btn.ghost.sm, icon key), nút chính khoá khi chưa có mã' "$([ "$(J 2)" = 'true|btn ghost sm|true|Use Touch ID|true|' ] && echo 1)" "$(J 2)"
kiem 'huỷ Touch ID: không gửi, nói gõ mã, con trỏ ở ô mã' "$([ "$(J 4)" = '0|Touch ID was cancelled. Type the code instead.|true|xac-nhan' ] && echo 1)" "$(J 4)"
kiem 'Touch ID qua: ô mã khoá, nút chính mở, ghi Code confirmed until HH:MM' "$([ "$(J 6)" = 'false|true|true' ] && echo 1)" "$(J 6)"
kiem 'gửi duyệt đúng một lần, mã rỗng (cầu đã nhớ nhờ Touch ID)' "$([ "$(J 8)" = '1||proceed|xac-nhan,xac-nhan' ] && echo 1)" "$(J 8)"
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong
