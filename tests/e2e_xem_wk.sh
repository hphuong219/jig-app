#!/bin/bash
# Dựng bộ lái WKWebView rồi đo xem trước HTML. Chạy trên Mac, cầu thử đã mở.
# T=<thư mục thử> E2E_URL=http://127.0.0.1:<cổng>/ SOCK=<socket tmux của cầu thử> BAY=<cổng ngoài> GIAI=<cổng trong dải ttyd không ai dùng> tests/e2e_xem_wk.sh
set -e
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-lai; mkdir -p "$W"
{ echo 'import WebKit'; sed -n '/MARK: xem-truoc/,/MARK: het-xem-truoc/p' "$D/app/main.swift"; } > "$W/xem.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$D/tests/wk_lai.swift" "$W/xem.swift" -o "$W/lai"
WK=$W/lai exec /opt/homebrew/bin/node "$D/tests/e2e_xem_wk.cjs"
