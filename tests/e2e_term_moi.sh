#!/bin/bash
# FR-116: mở thêm terminal trên WebKit thật, tmux và sshd thử. Chạy trong cầu thử: CAU_SSH_GIU=1 CONG=8871 /bin/bash tests/e2e_thu.sh tests/e2e_term_moi.sh
set -e
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-term; mkdir -p "$W"
{ echo 'import Cocoa'; echo 'import WebKit'; sed -n '/MARK: xem-truoc/,/MARK: het-xem-truoc/p' "$D/app/main.swift"; sed -n '/MARK: cua-so-tach/,/MARK: het-cua-so-tach/p' "$D/app/main.swift"; } > "$W/app.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$D/tests/wk_tach.swift" "$W/app.swift" -o "$W/jig-e2e-term-moi"
don() { /usr/bin/defaults delete jig-e2e-term-moi >/dev/null 2>&1 || :; for x in Caches HTTPStorages WebKit; do rm -rf "${HOME:?}/Library/$x/jig-e2e-term-moi"; done; }
trap don EXIT
WK=$W/jig-e2e-term-moi /opt/homebrew/bin/node "$D/tests/e2e_term_moi.cjs"
