#!/bin/bash
# Vỏ cho mac.py: AC-362, AC-366, AC-387, AC-388, AC-415, AC-420 (FR-214, FR-239, FR-243, màn API Midnight trên WebKit thật) chạy tests/e2e_api_midnight_wk.sh
# trong môi trường thử của e2e_thu.sh. Vỏ này do AC-611 (FR-241).
#   SAS_JIG_THU_MUC=/tmp/jigD-src python3 .sas-jig/shield/mac.py e2e tests/e2e_api_midnight_mac.sh
# Dải cổng của việc này 8711–8719: 8711 cầu thử, 8713 cổng SSH của cầu (không mở terminal), 8716 server giả API/Keycloak (CONG+5), 8718 cổng giải của e2e_thu.sh.
# Kịch bản đọc thư mục ảnh từ CHUP (không đọc ANH), nên CHUP lấy theo ANH. Ảnh ở ANH (mặc định ~/jig-anh/AC-611 trên Mac, không bị dọn).
# Không đụng cầu thật 8301, /Applications/Jig.app, ~/.config/fa-cau, API hay Keycloak thật (chỉ server giả trong thư mục thử), mã xác nhận thật.
export CONG=${CONG:-8711} ANH=${ANH:-$HOME/jig-anh/AC-611}
export CHUP=${CHUP:-$ANH}
exec /bin/bash "$(dirname "$0")/e2e_thu.sh" tests/e2e_api_midnight_wk.sh
