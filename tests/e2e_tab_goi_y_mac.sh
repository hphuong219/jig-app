#!/bin/bash
# Vỏ cho mac.py: AC-181 (Tab gợi ý thư mục ở Go to Folder) chạy tests/e2e_tab_goi_y.sh trong môi trường thử của e2e_thu.sh.
#   SAS_JIG_THU_MUC=/tmp/jig-tab-src python3 .sas-jig/shield/mac.py e2e tests/e2e_tab_goi_y_mac.sh
# Cổng cầu thử mặc định 8561 (dải 8561–8569 của việc này); ảnh sáng, tối ở ANH (mặc định /tmp/jig-tab-anh trên Mac).
export CONG=${CONG:-8561} ANH=${ANH:-/tmp/jig-tab-anh}
# FR-89: pty là mặc định của cầu; vỏ này giữ đo đường lui ttyd, đường pty (mặc định) chạy cùng kịch bản trong tests/e2e_pty_mac.sh.
export CAU_TERM=ttyd
exec /bin/bash "$(dirname "$0")/e2e_thu.sh" tests/e2e_tab_goi_y.sh
