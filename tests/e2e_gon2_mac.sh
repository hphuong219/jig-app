#!/bin/bash
# Vỏ cho mac.py: AC-151, AC-152 ở cả hai cờ terminal, mỗi cờ một cầu thử mới.  python3 .sas-jig/shield/mac.py e2e tests/e2e_gon2_mac.sh
D=$(cd "$(dirname "$0")/.." && pwd); MA=0
for co in ttyd pty; do echo "== $co"; CAU_TERM=$co CONG=${CONG:-8551} /bin/bash "$D/tests/e2e_thu.sh" tests/e2e_gon2.sh || MA=1; done
exit $MA
