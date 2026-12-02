#!/bin/bash
# Dựng bộ lái WKWebView (tests/wk_lai.swift) rồi đo AC-192 (FR-94): độ rộng ô của ✅ ① chữ CJK ở xterm khớp tmux. Chạy trên Mac, cầu thử đã mở (tests/e2e_thu.sh).
set -e
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-u11; mkdir -p "$W"
{ echo 'import WebKit'; sed -n '/MARK: xem-truoc/,/MARK: het-xem-truoc/p' "$D/app/main.swift"; } > "$W/xem.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$D/tests/wk_lai.swift" "$W/xem.swift" -o "$W/lai"
WK=$W/lai exec /opt/homebrew/bin/node "$D/tests/e2e_unicode.cjs"
