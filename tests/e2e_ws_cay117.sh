#!/bin/bash
# Cây mã 1.17 (b99a7f1) cho ca SM-WC1 của e2e_ws_wk.sh. Chạy ở nơi có git (.203): /bin/bash tests/e2e_ws_cay117.sh <thư mục mới>; rồi đẩy thư mục đó sang Mac, đặt CAY_117.
set -eu
RA=${1:?thư mục đích}; [ ! -e "$RA" ] || { echo "Đã có $RA"; exit 3; }
G=$(cd "$(dirname "$0")/.." && git rev-parse --show-toplevel); mkdir -p "$RA"
git -C "$G" archive b99a7f1 cfm-devops-console | tar -x -C "$RA" --strip-components 1
grep -q '^1\.17\.0' "$RA/VERSION" && [ -f "$RA/devops_cau.py" ] || { echo "HONG không phải cây 1.17.0"; exit 4; }
echo "$RA"
