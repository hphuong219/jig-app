#!/bin/bash
# Vỏ cho mac.py: đường pty, mặc định của cầu từ FR-89 (AC-185). Không đặt CAU_TERM, nên đo đúng thứ cầu chạy khi người dùng không chọn gì.
# AC-131, AC-132, AC-133: tests/e2e_xem_wk.sh, tests/e2e_ime_ngoai.sh, tests/e2e_pty_noi_lai.sh; AC-180, AC-181: tests/e2e_dong_phien.sh,
# tests/e2e_tab_goi_y.sh. Mỗi bộ một cầu thử mới qua e2e_thu.sh. Các vỏ riêng (e2e_xem_wk_mac.sh, …) chạy cùng kịch bản ở CAU_TERM=ttyd.
# tests/e2e_telex.cjs chạy ở cả hai cờ.
#   python3 .sas-jig/shield/mac.py e2e tests/e2e_pty_mac.sh
D=$(cd "$(dirname "$0")/.." && pwd); MA=0
unset CAU_TERM
for kb in tests/e2e_xem_wk.sh tests/e2e_ime_ngoai.sh tests/e2e_pty_noi_lai.sh tests/e2e_dong_phien.sh tests/e2e_tab_goi_y.sh; do
  echo "== pty (mặc định) $kb"; /bin/bash "$D/tests/e2e_thu.sh" "$kb" || MA=1
done
for co in ttyd pty; do echo "== telex $co"; CAU_TERM=$co CONG=8531 /opt/homebrew/bin/node "$D/tests/e2e_telex.cjs" || MA=1; done
exit $MA
