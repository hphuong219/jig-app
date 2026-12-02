#!/bin/bash
# AC-151, AC-152 (FR-65b) trên Mac, Chrome CDP 9222 (không launch). Chạy dưới tests/e2e_thu.sh (cầu thử Host "srv", không đụng 8301):
#   CAU_TERM=ttyd|pty /bin/bash tests/e2e_thu.sh tests/e2e_gon2.sh       hay cả hai cờ: tests/e2e_gon2_mac.sh
# ANH=<thư mục> TIEN_TO=gon2-truoc|gon2-sau: chụp thêm các cảnh (chỉ terminal, có tệp, editor, Ports, 2 terminal) ở 1280 và 1024 bằng tests/e2e_b2_chup.cjs; CHI_CHUP=1 bỏ phần kiểm.
D=$(cd "$(dirname "$0")/.." && pwd); MA=0
curl -s -m 3 -o /dev/null http://127.0.0.1:9222/json/version || { echo "VO chưa có Chrome CDP 127.0.0.1:9222 trên Mac"; exit 3; }
[ -n "${CHI_CHUP:-}" ] || E2E_HOST=srv E2E_GOC="$D/" /opt/homebrew/bin/node "$D/tests/e2e_gon2.cjs" || MA=1
if [ -n "${ANH:-}" ]; then
  for kc in "1280 800" "1024 768"; do E2E_HOST=srv E2E_GOC="$D/" OUT="$ANH/" TIEN_TO="${TIEN_TO:-gon2}" /opt/homebrew/bin/node "$D/tests/e2e_b2_chup.cjs" $kc || MA=1; done
fi
exit $MA
