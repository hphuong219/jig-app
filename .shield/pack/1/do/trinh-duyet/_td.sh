#!/bin/bash
# Kịch bản cho tests/e2e_thu.sh (lăng kính trinh-duyet, lát A): chạy _td.cjs (các phép đo trình duyệt viết riêng) trong môi trường thử.
# Dựng lại sshd thử với HOME=$T/nha (cùng cổng, cùng khoá) để mọi tệp thử nằm trong $T; thêm tên Host thứ hai srv2 (cùng sshd) và
# Host hong (cổng đóng). Không đụng cầu thật 8301, ~/.ssh, tmux -L jig. Dữ liệu mang tiền tố trinh-duyet-hunter.
D=$(cd "$(dirname "$0")/../../../../.." && pwd)
SP=$(awk '/Port/{print $2; exit}' "$T/cfg")
kill "$(cat "$T/sshd.pid" 2>/dev/null)" 2>/dev/null; sleep 0.5
sed -i '' "s|^SetEnv LANG=en_US.UTF-8|SetEnv LANG=en_US.UTF-8 HOME=$T/nha|" "$T/sshd"
/usr/sbin/sshd -f "$T/sshd" -D -e >/dev/null 2>> "$T/sshd.log" </dev/null &
for i in $(seq 1 50); do nc -z 127.0.0.1 "$SP" 2>/dev/null && break; sleep 0.1; done
"$SSH_THU" srv 'echo $HOME' | grep -qx "$T/nha" || { echo "KHONG-DO HOME của srv không phải $T/nha"; exit 3; }
awk '/^Host srv/{h=1} h{print} /^  UserKnownHostsFile/{h=0}' "$T/cfg" | sed 's/^Host srv/Host srv2/' > "$T/cfg2"
awk '/^Host srv/{h=1} h{print} /^  UserKnownHostsFile/{h=0}' "$T/cfg" | sed -e 's/^Host srv/Host hong/' -e 's/^  Port .*/  Port 9/' >> "$T/cfg2"
cat "$T/cfg2" >> "$T/cfg"
printf 'export PS1="$ "\n' > "$T/nha/.profile"; printf 'PS1="$ "\n' > "$T/nha/.zshrc"
cd "$D" && SP="$SP" /opt/homebrew/bin/node "$D/.shield/pack/1/do/trinh-duyet/_td.cjs"; rc=$?
case $rc in 0|1) exit $rc;; *) echo "KHONG-DO mã $rc"; exit 3;; esac
