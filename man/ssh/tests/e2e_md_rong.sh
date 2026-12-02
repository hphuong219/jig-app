#!/bin/bash
# AC-188 (FR-91, M-S13) ở màn Midnight /ssh: Preview Markdown giãn hết bề ngang vùng tệp. Chạy trên Mac, trong môi trường thử của e2e_thu.sh
# (cầu thử, sshd thử, Host "srv" có nhà riêng trong thư mục thử nên README.md thử không chạm nhà thật):
#   THU_NHA=1 /bin/bash tests/e2e_thu.sh man/ssh/tests/e2e_md_rong.sh
# Trình duyệt: Chrome của Mac qua CDP 127.0.0.1:9222 (không launch), playwright-core của ~/cfm-bmv/bug-sheet.
set -u
D=$(cd "$(dirname "$0")/../../.." && pwd)
[ "${THU_NHA:-0}" = 1 ] || { echo "HONG AC-188 cần THU_NHA=1 (nhà riêng của Host thử)"; exit 3; }
{ echo '# Ghi chú triển khai'; echo; for i in $(seq 1 30); do echo "Dòng $i: $(printf 'chữ dài để đoạn văn trải hết bề ngang khung xem trước %.0s' 1 2 3 4)"; echo; done; } > "$T/nha/README.md"
exec /opt/homebrew/bin/node "$D/man/ssh/tests/e2e_md_rong.cjs"
