#!/bin/bash
# AC-180: chạy tests/e2e_dong_phien.cjs (gọi từ e2e_thu.sh, đã có cầu thử và Host "srv").
exec /opt/homebrew/bin/node "$(dirname "$0")/e2e_dong_phien.cjs"
