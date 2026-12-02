#!/bin/bash
# Kịch bản lát B cho tests/e2e_thu.sh: chạy _B.cjs với môi trường thử (T, E2E_URL, SOCK, SSH_THU...) mà e2e_thu.sh đặt sẵn.
# AC-48 cần Host Linux thật (/proc): dựng container alpine:3 tên trinh-duyet-hunter-B-lnx, sshd chỉ ở 127.0.0.1:8745, khoá của sshd thử, Host "lnx" trong $T/cfg.
D=$(cd "$(dirname "$0")/../../../../.." && pwd); DK=/opt/homebrew/bin/docker; CT=trinh-duyet-hunter-B-lnx
if [ "$UNIT" = AC-48 ]; then
  $DK rm -f $CT >/dev/null 2>&1
  trap '$DK rm -f $CT >/dev/null 2>&1' EXIT
  $DK run -d --rm --name $CT -m 256m --cpus 1 -p 127.0.0.1:8745:22 -e PUB="$(cat "$T/khoa.pub")" alpine:3 sh -c 'apk add --no-cache openssh bash procps >/dev/null 2>&1 || exit 7; adduser -D -s /bin/bash thu; sed -i "s/^thu:!/thu:*/" /etc/shadow; mkdir -p /home/thu/.ssh; echo "$PUB" > /home/thu/.ssh/authorized_keys; chown -R thu /home/thu/.ssh; chmod 700 /home/thu/.ssh; chmod 600 /home/thu/.ssh/authorized_keys; ssh-keygen -A >/dev/null; exec /usr/sbin/sshd -D -e' >/dev/null || { echo "KHONG-DO không dựng được container Linux"; exit 3; }
  printf 'Host lnx\n  HostName 127.0.0.1\n  Port 8745\n  User thu\n  IdentityFile %s/khoa\n  IdentitiesOnly yes\n  StrictHostKeyChecking no\n  UserKnownHostsFile %s/known\n' "$T" "$T" >> "$T/cfg"
  for i in $(seq 1 90); do "$T/ssh" -o BatchMode=yes -o ConnectTimeout=2 lnx true 2>/dev/null && break; sleep 1; done
  "$T/ssh" -o BatchMode=yes -o ConnectTimeout=3 lnx 'test -e /proc/self/cwd && ps -o pid= --ppid 1 >/dev/null' || { echo "KHONG-DO Host Linux thử không sẵn sàng"; $DK logs $CT 2>&1 | tail -3; exit 3; }
fi
E2E_HOST=srv E2E_GOC="$D/" /opt/homebrew/bin/node "$D/.shield/pack/1/do/trinh-duyet/_B.cjs"; rc=$?
case $rc in 0|1) exit $rc;; *) echo "KHONG-DO mã $rc"; exit 3;; esac
