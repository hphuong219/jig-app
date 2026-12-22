#!/bin/bash
# Vỏ cho mac.py: AC-737 cho AC-717 (và AC-279, AC-281 đến AC-284 trong cùng kịch bản): chạy tests/e2e_git_midnight_wk.sh (màn GitLab Midnight,
# GitLab giả có trạng thái, WebKit thật) trong môi trường thử của e2e_thu.sh, vì kịch bản gốc cần T do e2e_thu.sh đặt.
#   python3 .sas-jig/shield/mac.py e2e tests/e2e_git_midnight_mac.sh
# Dải cổng của việc này 8751–8759: 8751 cầu thử, 8753 cổng SSH của cầu (không mở terminal). Kịch bản gốc đọc ảnh từ RA: vỏ đặt RA=$ANH.
# Ảnh ở ANH (mặc định ~/jig-anh/AC-717 trên Mac, không bị dọn). Không đụng cầu thật 8301, /Applications/Jig.app, ~/.config/fa-cau, Keychain thật, GitLab, Jenkins thật.
export CONG=${CONG:-8751} ANH=${ANH:-$HOME/jig-anh/AC-717}
export RA=${RA:-$ANH}
exec /bin/bash "$(dirname "$0")/e2e_thu.sh" tests/e2e_git_midnight_wk.sh
