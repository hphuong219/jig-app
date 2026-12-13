#!/bin/bash
# Vỏ cho mac.py: AC-612 (FR-241, theo AC-391) cho AC-376, AC-378, AC-414 có biên bản e2e: chạy tests/e2e_cho_midnight_wk.sh (màn Waiting Midnight, Jenkins giả
# hai cụm, WebKit thật) trong môi trường thử của e2e_thu.sh.
#   SAS_JIG_THU_MUC=/tmp/jigD-src python3 .sas-jig/shield/mac.py e2e tests/e2e_cho_midnight_mac.sh
# Dải cổng của việc này 8721–8729: 8721 cầu thử, 8723 cổng SSH của cầu (không mở terminal). Kịch bản gốc đọc ảnh từ RA (không đọc ANH): vỏ đặt RA=$ANH.
# Ảnh ở ANH (mặc định ~/jig-anh/AC-612 trên Mac, không bị dọn). Không đụng cầu thật 8301, /Applications/Jig.app, ~/.config/fa-cau, Keychain thật (security giả), Jenkins, GitLab thật.
export CONG=${CONG:-8721} ANH=${ANH:-$HOME/jig-anh/AC-612}
export RA=${RA:-$ANH}
exec /bin/bash "$(dirname "$0")/e2e_thu.sh" tests/e2e_cho_midnight_wk.sh
