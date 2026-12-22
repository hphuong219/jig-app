#!/bin/bash
# FR-324 (AC-765, AC-768) trên WebKit thật: cửa sổ SSH tách khi Phiên hết giờ thật. Cửa sổ phụ do đúng khối cua-so-tach của app/main.swift dựng (tests/wk_tach.swift),
# mở bằng tin thả tab như shell gửi, Phiên hạn 25 giây (CAU_SSH_HAN), tmux trên Host, sshd thử loopback. Thay phần cửa sổ tách của tests/e2e_tach.cjs, bộ lái đó còn viết theo trang SSH 1.22.
#   python3 .sas-jig/shield/mac.py e2e tests/e2e_ssh_han_tach_wk.sh      (tự đi qua e2e_thu.sh, cổng 8781)
# HOME của cầu thử lẫn Host thử là thư mục tạm; không đụng cầu thật, ~/.ssh, ~/.config, clipboard.
set -eu
if [ -z "${T:-}" ]; then
  NHA=$(mktemp -d /tmp/jig-nha.XXXXXX) || exit 3; MA=0
  CAU_SSH_HAN=25 CAU_SSH_GIU=1 THU_NHA=1 CONG=${CONG:-8781} HOME=$NHA caffeinate -i /bin/bash "$(dirname "$0")/e2e_thu.sh" tests/e2e_ssh_han_tach_wk.sh || MA=$?
  rm -rf "$NHA"; exit $MA
fi
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-han; mkdir -p "$W"
{ echo 'import Cocoa'; echo 'import WebKit'; sed -n '/MARK: xem-truoc/,/MARK: het-xem-truoc/p' "$D/app/main.swift"; sed -n '/MARK: cua-so-tach/,/MARK: het-cua-so-tach/p' "$D/app/main.swift"; } > "$W/app.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$D/tests/wk_tach.swift" "$W/app.swift" -o "$W/jig-e2e-han"
trap '/usr/bin/defaults delete jig-e2e-han >/dev/null 2>&1 || :' EXIT
WK=$W/jig-e2e-han /opt/homebrew/bin/node "$D/tests/e2e_ssh_han_tach.cjs"
