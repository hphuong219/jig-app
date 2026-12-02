#!/bin/bash
# Vỏ cho mac.py: AC-53, AC-55 (xem trước, phím của app trong WKWebView) chạy tests/e2e_xem_wk.sh trong môi trường thử của e2e_thu.sh.
#   python3 .sas-jig/shield/mac.py e2e tests/e2e_xem_wk_mac.sh
# Màn SSH Midnight chỉ có đường pty (M-S1: xterm + PTY + tmux; D-64): đường lui ttyd (CAU_TERM=ttyd) chỉ còn ở trang 1.22 /ssh/cu, nên vỏ này chạy
# đường mặc định của cầu. Bản 1.22 của vỏ đặt CAU_TERM=ttyd để đo đường lui; đường đó không còn trong màn đang dùng.
unset CAU_TERM
exec /bin/bash "$(dirname "$0")/e2e_thu.sh" tests/e2e_xem_wk.sh
