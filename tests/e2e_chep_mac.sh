#!/bin/bash
# Vỏ cho mac.py: chép chữ trong terminal SSH (AC-85, AC-114, FR-90), hai lượt: tmux trên Host (mặc định của app) rồi tmux trên Mac. Cổng 8611–8629.
#   SAS_JIG_THU_MUC=/tmp/jigC-src python3 .sas-jig/shield/mac.py e2e tests/e2e_chep_mac.sh
D=$(cd "$(dirname "$0")/.." && pwd); MA=0
echo "== tmux trên Host"; (unset CAU_TERM; CAU_SSH_GIU=1 CONG=8611 /bin/bash "$D/tests/e2e_thu.sh" tests/e2e_chep.sh) || MA=1
echo "== tmux trên Mac"; (unset CAU_TERM; CAU_SSH_GIU=0 CONG=8621 /bin/bash "$D/tests/e2e_thu.sh" tests/e2e_chep.sh) || MA=1
exit $MA
