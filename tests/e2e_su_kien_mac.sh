#!/bin/bash
# Vỏ cho mac.py: AC-140 (SSE /ssh/su-kien, cắt master thấy đứt ≤ 1 s). e2e_su_kien.sh tự dựng cầu và sshd thử nhưng phải
# chạy trên bản sao dưới /tmp, nên vỏ chép mã sang /tmp/jig-e2e-sk rồi chạy, xong thì xoá.
#   python3 .sas-jig/shield/mac.py e2e tests/e2e_su_kien_mac.sh
set -u
G=/tmp/jig-e2e-sk; rm -rf "$G"; mkdir -p "$G/src"; trap 'rm -rf "$G"' EXIT
rsync -a --exclude .git --exclude node_modules --exclude __pycache__ --exclude build "$(cd "$(dirname "$0")/.." && pwd)/" "$G/src/"
CONG=8481 T="$G/t" /bin/bash "$G/src/tests/e2e_su_kien.sh" 2>&1 | tee "$G/log"
MA=${PIPESTATUS[0]}; grep -q "^HONG" "$G/log" && MA=1; grep -q "^thoat=0" "$G/log" || MA=1
exit $MA
