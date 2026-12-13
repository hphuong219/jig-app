#!/bin/bash
# Vỏ cho mac.py: AC-613 (FR-241, theo AC-391; AC-215 có biên bản e2e qua vỏ) chạy tests/e2e_cmp_wk.sh (FR-141 đến FR-146, AC-212 đến AC-221:
# Compare with code cho Project khác ClassForMe, WebKit thật) trong môi trường thử của e2e_thu.sh.
#   SAS_JIG_THU_MUC=/tmp/jigD-src python3 .sas-jig/shield/mac.py e2e tests/e2e_cmp_mac.sh
# Dải cổng của việc này 8731–8739: 8731 cầu thử, 8733 cổng SSH của cầu (không mở terminal), 8738 máy chủ tĩnh prototype (CONG+7).
# Kịch bản lưu ảnh qua CHUP, nên CHUP=ANH (mặc định ~/jig-anh/AC-613 trên Mac, không bị dọn). Không đụng cầu thật 8301, /Applications/Jig.app, ~/.config/fa-cau, ~/.aws, tệp secret thật.
export CONG=${CONG:-8731} ANH=${ANH:-$HOME/jig-anh/AC-613}
export CHUP=${CHUP:-$ANH}
exec /bin/bash "$(dirname "$0")/e2e_thu.sh" tests/e2e_cmp_wk.sh
