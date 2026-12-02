#!/bin/bash
# Dựng bộ lái WKWebView rồi đo bộ gõ ngoài (AC-130). Chạy trên Mac, cầu thử đã mở, Host "srv" trỏ sshd thử.
# T=<thư mục thử> E2E_URL=http://127.0.0.1:<cổng>/ SOCK=<socket tmux của cầu thử> tests/e2e_ime_ngoai.sh
set -e
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-lai; mkdir -p "$W"
{ echo 'import WebKit'; sed -n '/MARK: xem-truoc/,/MARK: het-xem-truoc/p' "$D/app/main.swift"; } > "$W/xem.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$D/tests/wk_lai.swift" "$W/xem.swift" -o "$W/lai"
WK=$W/lai exec /opt/homebrew/bin/node "$D/tests/e2e_ime_ngoai.cjs"
