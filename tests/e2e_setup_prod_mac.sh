#!/bin/bash
# Vỏ cho mac.py: AC-365 (FR-233), AC-419 (D-80) — đích #setup/prod-<nguon> đưa dòng hộp «PROD access» vào khung nhìn và focus nút sửa, trên WebKit thật; chạy tests/e2e_setup_prod_wk.sh
# trong môi trường thử của e2e_thu.sh (AC-615, FR-241).
#   SAS_JIG_THU_MUC=/tmp/jigD-src python3 .sas-jig/shield/mac.py e2e tests/e2e_setup_prod_mac.sh
# Dải cổng của việc này 8781–8789: 8781 cầu thử, 8783 cổng SSH của cầu (không mở terminal), 8787 GIAI (CONG+7); BAY (CONG+10) nằm ngoài dải nhưng kịch bản không dùng.
# Kịch bản lưu ảnh qua CHUP, nên CHUP=ANH (mặc định ~/jig-anh/AC-615 trên Mac, không bị dọn). Không đụng cầu thật 8301, /Applications/Jig.app, ~/.config/fa-cau, Keychain, token thật.
export CONG=${CONG:-8781} ANH=${ANH:-$HOME/jig-anh/AC-615}
export CHUP=${CHUP:-$ANH}
exec /bin/bash "$(dirname "$0")/e2e_thu.sh" tests/e2e_setup_prod_wk.sh
