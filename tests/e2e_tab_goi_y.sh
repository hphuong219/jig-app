#!/bin/bash
# AC-181: chạy tests/e2e_tab_goi_y.cjs (gọi từ e2e_thu.sh, đã có cầu thử, Host "srv" và thư mục thử $T).
exec /opt/homebrew/bin/node "$(dirname "$0")/e2e_tab_goi_y.cjs"
