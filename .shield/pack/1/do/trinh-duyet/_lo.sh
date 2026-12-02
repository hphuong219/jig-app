#!/bin/bash
# Chạy tuần tự một lô phép đo, ghi log từng đơn vị vào log/. Dùng khi tác giả chạy thử, không phải phần của reproduce.
D=$(cd "$(dirname "$0")" && pwd); cd "$D"
for id in "$@"; do
  bash "$id.sh" > "log/$id.log" 2>&1; rc=$?
  echo "rc=$rc $(date -u +%H:%M:%S)" >> "log/$id.log"
  echo "== $id rc=$rc hỏng=$(grep -c '^HONG' "log/$id.log")"
  grep -E '^(HONG|KHONG-DO)' "log/$id.log" | cut -c1-210
done
echo LO-XONG
