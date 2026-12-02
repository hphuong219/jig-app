#!/bin/bash
# Kịch bản cho tests/e2e_thu.sh (lăng kính trinh-duyet, lát A): chạy một bộ e2e .cjs cũ không có vỏ _mac.sh trong môi trường thử của e2e_thu.sh.
# Bộ cũ coi thư mục nhà của Host "srv" là $T/nha, nên dựng lại sshd thử với HOME=$T/nha (cùng cổng, cùng khoá), rồi dựng tệp mẫu theo bộ.
# Không đụng cầu thật 8301, ~/.ssh, tmux -L jig của người dùng: mọi thứ trong $T của e2e_thu.sh. Dữ liệu mang tiền tố trinh-duyet-hunter.
D=$(cd "$(dirname "$0")/../../../../.." && pwd); CJS=${CJS:?bộ .cjs}
SP=$(awk '/Port/{print $2; exit}' "$T/cfg")
kill "$(cat "$T/sshd.pid" 2>/dev/null)" 2>/dev/null; sleep 0.5
sed -i '' "s|^SetEnv LANG=en_US.UTF-8|SetEnv LANG=en_US.UTF-8 HOME=$T/nha|" "$T/sshd"
/usr/sbin/sshd -f "$T/sshd" -D -e >/dev/null 2>> "$T/sshd.log" </dev/null &
for i in $(seq 1 50); do nc -z 127.0.0.1 "$SP" 2>/dev/null && break; sleep 0.1; done
nc -z 127.0.0.1 "$SP" || { echo "KHONG-DO sshd thử không lên lại"; exit 3; }
"$SSH_THU" srv 'echo $HOME' | grep -qx "$T/nha" || { echo "KHONG-DO HOME của srv không phải $T/nha"; exit 3; }
mkdir -p "$T/nha/du-an" "$T/nha/cay"; printf 'server {\n  listen 80;\n  # trinh-duyet-hunter\n}\n' > "$T/nha/du-an/nginx.conf"
printf '#!/bin/sh\nexec "%s" "$@"\n' "$SSH_THU" > "$T/ssh-test"; chmod +x "$T/ssh-test"
# Bộ viết cho Host Linux "lnx" (/home/thu): lnx thành tên thứ hai của cùng sshd thử, /home/thu thành $T/nha, trong bản chép tạm ở tests/ của thư mục thử.
if grep -q "lnx\|/home/thu" "$D/tests/$CJS"; then
  awk '/^Host srv/{h=1} h{print} /^  UserKnownHostsFile/{h=0}' "$T/cfg" | sed 's/^Host srv/Host lnx/' >> "$T/cfg"
  mkdir -p "$T/nha/du-an" "$T/nha/k6/cay" "$T/nha/nhieu"
  sed -e "s#/home/thu#$T/nha#g" -e "s#-u thu #-u $(id -un) #g" "$D/tests/$CJS" > "$D/tests/_td_$CJS"; CJS=_td_$CJS
fi
cd "$D" && E2E_SSHD="$SP" E2E_DU_AN="$T/nha/du-an" HOSTS="srv=$T/nha/cay" /opt/homebrew/bin/node "tests/$CJS"; rc=$?
case $rc in 0|1) exit $rc;; *) echo "KHONG-DO $CJS mã $rc"; exit 3;; esac
