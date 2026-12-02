#!/bin/bash
# Đo một đơn vị bằng phép đo riêng _td.cjs: bash _td_run.sh <AC-n>
# Đẩy mã sang Mac (/tmp/jigTD-src), chạy tests/e2e_thu.sh với _td.sh (cầu thử cổng 8471, Host srv, Chrome CDP 9222 của Mac).
# Chấm theo dòng của đúng đơn vị: có dòng "HONG <AC-n>" thì 1; có dòng "ok <AC-n>" mà không HONG thì 0; không có dòng nào của đơn vị
# (bộ văng trước khi tới, thiếu Mac, CDP, cầu) thì 3. Một lượt chạy bộ dùng lại cho mọi đơn vị trong 3 giờ nếu mã nguồn không đổi.
U=${1:?mã đơn vị}; CJS=td
# Nhóm đơn vị chạy chung một lượt (một cầu thử), mỗi nhóm dưới 10 phút để vừa hạn của receipt mint.
NHOM=("AC-6 AC-126 AC-12 AC-10 AC-17" "AC-7 AC-19 AC-51 AC-20 AC-21" "AC-26 AC-32 AC-58 AC-118" "AC-27 AC-29 AC-30 AC-28 AC-59"
  "AC-131 AC-34 AC-39 AC-40" "AC-41 AC-42 AC-43 AC-44" "AC-45 AC-11 AC-113" "AC-83 AC-57 AC-81" "AC-24 AC-25" "X-san.tim-chu-het-gio AC-49" "AC-121")
if [ -z "${TD_UNITS:-}" ]; then for n in "${NHOM[@]}"; do case " $n " in *" $U "*) TD_UNITS=$n;; esac; done; fi
[ -n "${TD_UNITS:-}" ] || { echo "KHONG-DO $U không thuộc nhóm nào"; exit 3; }
G=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../../.." && pwd); L=$G/.shield/pack/1/do/trinh-duyet/log; mkdir -p "$L"
MA=$(cd "$G" && git ls-files -s -- . ':!.shield' | git hash-object --stdin)$(cd "$G" && git diff --stat -- . ':!.shield' | git hash-object --stdin | cut -c1-8)
MA=$MA$(cat "$G/.shield/pack/1/do/trinh-duyet/_td.cjs" "$G/.shield/pack/1/do/trinh-duyet/_td.sh" | md5sum | cut -c1-8)${TD_UNITS:+-$(echo "$TD_UNITS" | md5sum | cut -c1-6)}
F="$L/td-${MA:0:16}${MA: -15}.log"
if ! { [ -s "$F" ] && [ $(( $(date +%s) - $(stat -c %Y "$F") )) -lt 10800 ]; }; then
  CF="$HOME/projects/phuonglh/.tailscale/ssh_config"; [ -f "$CF" ] || { echo "KHONG-DO thiếu ssh_config tailscale"; exit 3; }
  S=(ssh -F "$CF" -o BatchMode=yes -o ConnectTimeout=15 mac)
  "${S[@]}" true </dev/null || { echo "KHONG-DO không nối được Mac"; exit 3; }
  rsync -az --force --delete --exclude .git --exclude node_modules --exclude __pycache__ --exclude build -e "ssh -F $CF -o BatchMode=yes -o ConnectTimeout=15" "$G/" mac:/tmp/jigTD-src/ || { echo "KHONG-DO không đẩy được mã"; exit 3; }
  timeout 900 "${S[@]}" "cd /tmp/jigTD-src && curl -s -m 3 -o /dev/null http://127.0.0.1:9222/json/version || { echo 'KHONG-DO chưa có Chrome CDP 9222'; exit 3; }; UNIT='${TD_UNITS:-}' CAU_TERM=\${CAU_TERM:-} CAU_SSH_GIU=1 CONG=8471 /bin/bash tests/e2e_thu.sh .shield/pack/1/do/trinh-duyet/_td.sh" </dev/null > "$F.tmp" 2>&1
  echo "rc=$?" >> "$F.tmp"; mv "$F.tmp" "$F"
fi
echo "log: $F"; grep -E "^(ok|HONG|KHONG-DO|VO)" "$F" | grep -E "[[:space:]]$U[[:space:]]|[[:space:]]$U\$|^KHONG-DO|^VO" | cut -c1-240
grep -qE "^HONG +$U( |\$)" "$F" && exit 1
grep -qE "^KHONG-DO +$U( |\$)" "$F" && exit 3
grep -qE "^ok +$U( |\$)" "$F" && exit 0
exit 3
