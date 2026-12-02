#!/bin/bash
# Dựng bộ lái WKWebView rồi đo terminal pty nối lại khi cầu khởi động lại (AC-132, FR-74). Chạy trên Mac, cầu thử CAU_TERM=pty đã mở, Host "srv" trỏ sshd thử.
# T=<thư mục thử> E2E_URL=http://127.0.0.1:<cổng>/ KHOI=<tệp chạy dựng lại cầu thử> tests/e2e_pty_noi_lai.sh
set -e
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-lai; mkdir -p "$W"
{ echo 'import WebKit'; sed -n '/MARK: xem-truoc/,/MARK: het-xem-truoc/p' "$D/app/main.swift"; } > "$W/xem.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$D/tests/wk_lai.swift" "$W/xem.swift" -o "$W/lai"
WK=$W/lai exec /opt/homebrew/bin/node "$D/tests/e2e_pty_noi_lai.cjs"
