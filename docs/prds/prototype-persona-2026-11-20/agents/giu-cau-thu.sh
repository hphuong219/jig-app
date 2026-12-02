#!/bin/bash
# giu-cau-thu.sh: kịch bản cho tests/e2e_thu.sh, giữ cầu thử sống để agent persona dùng thử SSH THẬT của Jig
# (mã đang phát hành) mà không đụng cầu thật 8301, Host thật hay tmux của người dùng. Host duy nhất là "srv"
# (sshd thử loopback do e2e_thu.sh dựng). Dừng khi có tệp $T/dung, hoặc sau GIU_PHUT phút (mặc định 90).
#   CONG=8611 CAU_SSH_GIU=1 /bin/bash tests/e2e_thu.sh docs/prds/prototype-persona-2026-11-20/agents/giu-cau-thu.sh
echo "CAU_THU_URL=$E2E_URL"
echo "HOST_THU=srv  (dừng: touch $T/dung)"
mkdir -p "$T/srv-proj/config" "$T/srv-proj/logs"
printf '# order-fulfilment\n\nGo service for orders.\n' > "$T/srv-proj/README.md"
printf 'package config\n\nvar PIIKey = must("ORD_PII_ENCRYPTION_KEY")\n' > "$T/srv-proj/config/env.go"
printf '13:40:02 INFO  started v1.13.2\n13:40:02 ERROR missing ORD_PII_ENCRYPTION_KEY\n' > "$T/srv-proj/logs/app.log"
echo "THU_MUC_MAU=$T/srv-proj"
H=$(( ${GIU_PHUT:-90} * 60 )); i=0
while [ ! -f "$T/dung" ] && [ $i -lt $H ]; do sleep 5; i=$((i+5)); done
echo "dừng sau ${i}s"
