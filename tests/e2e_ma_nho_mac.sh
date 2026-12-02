#!/bin/bash
# Vỏ cho mac.py: AC-184 (FR-88, gõ mã xác nhận một lần trong phiên) chạy tests/e2e_ma_nho.sh trong môi trường thử của e2e_thu.sh.
#   SAS_JIG_THU_MUC=/tmp/jigM-src python3 .sas-jig/shield/mac.py e2e tests/e2e_ma_nho_mac.sh
# Dải cổng của việc này 8571–8579: 8571 cầu thử, 8572 cầu con của app thử, 8573 cổng SSH của cầu (không mở terminal), 8576 Jenkins giả,
# 8577 Chrome headless (CDP). Ảnh ở ANH (mặc định /tmp/jigM-anh trên Mac). Không đụng cầu thật 8301, /Applications/Jig.app, ~/.config/fa-cau.
export CONG=${CONG:-8571} ANH=${ANH:-/tmp/jigM-anh}
exec /bin/bash "$(dirname "$0")/e2e_thu.sh" tests/e2e_ma_nho.sh
