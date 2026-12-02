#!/bin/bash
# Lát B: chạy lần lượt reproduce của từng đơn vị, ghi log/B/<mã>.log (bằng chứng). Không phải phần của reproduce.
D=$(cd "$(dirname "$0")" && pwd); cd "$D"
for id in "$@"; do s=$(date +%s); bash "$id.sh" > "log/B/$id.log" 2>&1; rc=$?; echo "rc=$rc giay=$(( $(date +%s) - s )) luc=$(date -u +%FT%TZ)" >> "log/B/$id.log"; echo "$id rc=$rc hong=$(grep -c '^HONG' log/B/$id.log)"; done
echo LO-XONG
