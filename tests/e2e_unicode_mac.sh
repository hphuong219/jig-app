#!/bin/bash
# Vỏ cho mac.py: AC-192 (FR-94) độ rộng ô Unicode 11 ở terminal pty trên WKWebView thật. Cầu thử mới qua e2e_thu.sh, cờ pty (mặc định).
# Ảnh ở ANH (mặc định ~/jig-anh/AC-192 trên Mac).
#   SAS_JIG_THU_MUC=/tmp/jigU-src python3 .sas-jig/shield/mac.py e2e tests/e2e_unicode_mac.sh
D=$(cd "$(dirname "$0")/.." && pwd)
unset CAU_TERM
export ANH=${ANH:-$HOME/jig-anh/AC-192}
CONG=8541 /bin/bash "$D/tests/e2e_thu.sh" tests/e2e_unicode.sh
