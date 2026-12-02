#!/bin/bash
# Chép chữ trong terminal SSH bằng chuột thật trên WKWebView thật, cửa sổ chính và cửa sổ phụ (tests/e2e_chep.cjs). Chạy trên Mac qua tests/e2e_thu.sh.
# CAU_SSH_GIU=1 (mặc định của app: tmux trên Host) hay 0 (tmux trên Mac). pbcopy là đồ giả: không đụng clipboard thật.
set -e
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-chep; mkdir -p "$W"
{ echo 'import Cocoa'; echo 'import WebKit'; sed -n '/MARK: xem-truoc/,/MARK: het-xem-truoc/p' "$D/app/main.swift"; sed -n '/MARK: cua-so-tach/,/MARK: het-cua-so-tach/p' "$D/app/main.swift"; } > "$W/app.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$D/tests/wk_tach.swift" "$W/app.swift" -o "$W/jig-e2e-chep"
trap '/usr/bin/defaults delete jig-e2e-chep >/dev/null 2>&1 || :' EXIT
sed 's/^Host srv$/Host srv2/' "$T/cfg" > "$W/cfg2" && cat "$W/cfg2" >> "$T/cfg"
WK=$W/jig-e2e-chep /opt/homebrew/bin/node "$D/tests/e2e_chep.cjs"
