#!/bin/bash
# Vỏ cho mac.py: FR-90 (AC-186, AC-187) tab terminal ra cửa sổ riêng, hai cửa sổ WKWebView thật. Hai lượt, mỗi lượt một cầu thử mới qua e2e_thu.sh:
# mặc định của cầu (pty, FR-89), rồi CAU_TERM=ttyd chỉ đo mục bị mờ. Cổng 8581–8599 (CONG_TACH đổi cổng đầu). Ảnh ở ANH (mặc định /tmp/jig-tach-anh trên Mac).
#   SAS_JIG_THU_MUC=/tmp/jigC-src python3 .sas-jig/shield/mac.py e2e tests/e2e_tach_mac.sh
D=$(cd "$(dirname "$0")/.." && pwd); MA=0; B=${CONG_TACH:-8581}  # cổng đầu; các lượt dùng B…B+17
export ANH=${ANH:-/tmp/jig-tach-anh}
echo "== pty (mặc định), tmux trên Host (CAU_SSH_GIU=1, socket riêng của lần thử)"; (unset CAU_TERM; CAU_SSH_GIU=1 CONG=$B /bin/bash "$D/tests/e2e_thu.sh" tests/e2e_tach.sh) || MA=1
echo "== pty, tmux trên Mac (CAU_SSH_GIU=0): AC-193 phải đúng ở cả hai đường, chỉ đo tới hết khối AC-193 (AC-189 cần GIU=1)"; (unset CAU_TERM; E2E_TACH_CHI_193=1 CAU_SSH_GIU=0 CONG=$((B + 3)) /bin/bash "$D/tests/e2e_thu.sh" tests/e2e_tach.sh) || MA=1
echo "== Rename rồi Move to New Window (lỗi 1.17, 26/11), tmux trên Host"; (unset CAU_TERM; CAU_SSH_GIU=1 CONG=$((B + 6)) /bin/bash "$D/tests/e2e_thu.sh" tests/e2e_tach_ten.sh) || MA=1
echo "== ttyd"; CAU_TERM=ttyd E2E_TACH_TTYD=1 CONG=$((B + 7)) /bin/bash "$D/tests/e2e_thu.sh" tests/e2e_tach.sh || MA=1
exit $MA
