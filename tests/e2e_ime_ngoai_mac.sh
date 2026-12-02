#!/bin/bash
# Vỏ cho mac.py: AC-130 (bộ gõ ngoài GoTiengViet, EVKey… trên WKWebView thật) chạy tests/e2e_ime_ngoai.sh trong môi trường thử của e2e_thu.sh.
#   python3 .sas-jig/shield/mac.py e2e tests/e2e_ime_ngoai_mac.sh
# FR-89: pty là mặc định của cầu; vỏ này giữ đo đường lui ttyd, đường pty (mặc định) chạy cùng kịch bản trong tests/e2e_pty_mac.sh.
export CAU_TERM=ttyd
exec /bin/bash "$(dirname "$0")/e2e_thu.sh" tests/e2e_ime_ngoai.sh
