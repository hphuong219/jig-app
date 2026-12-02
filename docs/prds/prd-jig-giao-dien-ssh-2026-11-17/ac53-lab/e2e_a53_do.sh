#!/bin/bash
set -e
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-lai; mkdir -p "$W"
{ echo 'import WebKit'; sed -n '/MARK: xem-truoc/,/MARK: het-xem-truoc/p' "$D/app/main.swift"; } > "$W/xem.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$D/tests/${LAI:-wk_lai_do}.swift" "$W/xem.swift" -o "$W/lai"
WK=$W/lai exec /opt/homebrew/bin/node "$D/tests/e2e_a53_do.cjs"
