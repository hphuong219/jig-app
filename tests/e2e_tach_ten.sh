#!/bin/bash
# AC-186: Move to New Window sau khi đổi tên tab (lỗi 1.17, 26/11). Chạy trong cầu thử: CAU_SSH_GIU=1 CONG=… /bin/bash tests/e2e_thu.sh tests/e2e_tach_ten.sh
set -e
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-tach-ten; mkdir -p "$W"
{ echo 'import Cocoa'; echo 'import WebKit'; sed -n '/MARK: xem-truoc/,/MARK: het-xem-truoc/p' "$D/app/main.swift"; sed -n '/MARK: cua-so-tach/,/MARK: het-cua-so-tach/p' "$D/app/main.swift"; } > "$W/app.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$D/tests/wk_tach.swift" "$W/app.swift" -o "$W/jig-e2e-tach-ten"
trap '/usr/bin/defaults delete jig-e2e-tach-ten >/dev/null 2>&1 || :; for x in Caches HTTPStorages WebKit; do rm -rf "${HOME:?}/Library/$x/jig-e2e-tach-ten"; done' EXIT
WK=$W/jig-e2e-tach-ten /opt/homebrew/bin/node "$D/tests/e2e_tach_ten.cjs"
