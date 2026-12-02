#!/bin/bash
# Đo một đơn vị bằng bộ e2e .cjs không có vỏ _mac.sh: bash _cu_run.sh <bộ.cjs> <AC-n>
# Đẩy mã sang Mac (/tmp/jigTD-src), chạy tests/e2e_thu.sh với _cu.sh (cầu thử cổng 8471, Host srv, Chrome CDP 9222 của Mac).
# Chấm theo dòng của đúng đơn vị: có dòng "HONG <AC-n>" thì 1; có dòng "ok <AC-n>" mà không HONG thì 0; không có dòng nào của đơn vị
# (bộ văng trước khi tới, thiếu Mac, CDP, cầu) thì 3. Một lượt chạy bộ dùng lại cho mọi đơn vị trong 3 giờ nếu mã nguồn không đổi.
CJS=${1:?bộ .cjs}; U=${2:?mã đơn vị}
G=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../../.." && pwd); L=$G/.shield/pack/1/do/trinh-duyet/log; mkdir -p "$L"
MA=$(cd "$G" && git ls-files -s -- . ':!.shield' | git hash-object --stdin)$(cd "$G" && git diff --stat -- . ':!.shield' | git hash-object --stdin | cut -c1-8)
F="$L/cu-${CJS%.cjs}-${MA:0:16}.log"
if ! { [ -s "$F" ] && [ $(( $(date +%s) - $(stat -c %Y "$F") )) -lt 10800 ]; }; then
  CF="$HOME/projects/phuonglh/.tailscale/ssh_config"; [ -f "$CF" ] || { echo "KHONG-DO thiếu ssh_config tailscale"; exit 3; }
  S=(ssh -F "$CF" -o BatchMode=yes -o ConnectTimeout=15 mac)
  "${S[@]}" true </dev/null || { echo "KHONG-DO không nối được Mac"; exit 3; }
  rsync -az --force --delete --exclude .git --exclude node_modules --exclude __pycache__ --exclude build -e "ssh -F $CF -o BatchMode=yes -o ConnectTimeout=15" "$G/" mac:/tmp/jigTD-src/ || { echo "KHONG-DO không đẩy được mã"; exit 3; }
  timeout 900 "${S[@]}" "cd /tmp/jigTD-src && curl -s -m 3 -o /dev/null http://127.0.0.1:9222/json/version || { echo 'KHONG-DO chưa có Chrome CDP 9222'; exit 3; }; CJS='$CJS' CAU_TERM=\${CAU_TERM:-} CONG=8471 /bin/bash tests/e2e_thu.sh .shield/pack/1/do/trinh-duyet/_cu.sh" </dev/null > "$F.tmp" 2>&1
  echo "rc=$?" >> "$F.tmp"; mv "$F.tmp" "$F"
fi
echo "log: $F"; grep -E "^(ok|HONG|KHONG-DO|VO)" "$F" | grep -E "[[:space:]]$U[[:space:]]|[[:space:]]$U\$|^KHONG-DO|^VO" | cut -c1-240
grep -qE "^HONG +$U( |\$)" "$F" && exit 1
grep -qE "^KHONG-DO +$U( |\$)" "$F" && exit 3
grep -qE "^ok +$U( |\$)" "$F" && exit 0
exit 3
