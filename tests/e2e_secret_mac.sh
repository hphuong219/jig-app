#!/bin/bash
# Vỏ cho mac.py: AC-190 (FR-92, Fill secrets báo field mã đọc không có mặc định; kết quả Compare tách theo chế độ) chạy tests/e2e_secret.sh
# trong môi trường thử của e2e_thu.sh.
#   SAS_JIG_THU_MUC=/tmp/jigD-src python3 .sas-jig/shield/mac.py e2e tests/e2e_secret_mac.sh
# Dải cổng của việc này 8601–8609: 8601 cầu thử, 8603 cổng SSH của cầu (không mở terminal), 8607 Chrome headless (CDP).
# Ảnh ở ANH (mặc định ~/jig-anh/AC-190 trên Mac, không bị dọn). Không đụng cầu thật 8301, /Applications/Jig.app, ~/.config/fa-cau, tệp secret thật.
export CONG=${CONG:-8601} ANH=${ANH:-$HOME/jig-anh/AC-190}
exec /bin/bash "$(dirname "$0")/e2e_thu.sh" tests/e2e_secret.sh
