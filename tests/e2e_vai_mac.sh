#!/bin/bash
# Vỏ cho mac.py: AC-614 (FR-241, theo AC-391; AC-386 có biên bản e2e qua vỏ) chạy tests/e2e_vai_wk.sh (FR-173: ghi PROD không gõ «PROD»
# bị từ chối vì gõ env, không vì phiên hay vai) trong môi trường thử của e2e_thu.sh.
#   SAS_JIG_THU_MUC=/tmp/jigD-src python3 .sas-jig/shield/mac.py e2e tests/e2e_vai_mac.sh
# Dải cổng của việc này 8741–8749: 8741 cầu thử, 8743 cổng SSH của cầu (không mở terminal); kịch bản không dùng cổng dẫn xuất khác.
# Kịch bản lưu ảnh qua CHUP, nên CHUP=ANH (mặc định ~/jig-anh/AC-614 trên Mac, không bị dọn). Không đụng cầu thật 8301, /Applications/Jig.app, ~/.config/fa-cau, ~/.aws, tệp secret thật.
export CONG=${CONG:-8741} ANH=${ANH:-$HOME/jig-anh/AC-614}
export CHUP=${CHUP:-$ANH}
exec /bin/bash "$(dirname "$0")/e2e_thu.sh" tests/e2e_vai_wk.sh
