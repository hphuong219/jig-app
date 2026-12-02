#!/bin/bash
# tests/proto/do_1_1_mac.sh — đo 1:1 PRD Jig Midnight §8 TRÊN MAC bằng WebKit, gọi từ .203: `make do-1-1-mac MAN=<màn>|tat-ca [TRANG_THAI=<tên>|tat-ca]`.
# .203 chỉ rsync và ssh (CLAUDE.md của factory-agent: trình duyệt chỉ chạy trên Mac, nối Mac qua tailscale). Các bước:
#   1. rsync cây làm việc hiện tại của cfm-devops-console (kể cả thay đổi chưa commit; bỏ .git, node_modules, build, __pycache__, .shield)
#      sang ~/jig-midnight-1-1/src-<CONG> trên Mac (thư mục riêng của phép đo, không đụng ~/cfm-devops-console, ~/jig-midnight-e2e, /Applications/Jig.app).
#   2. ssh chạy tests/proto/do_1_1_mac_chay.sh trên Mac: do_1_1.sh với ENGINE=webkit, khoá /usr/bin/lockf ~/jig-midnight-1-1/do.lock, timeout;
#      ảnh proto-vs-app_jig_<màn>-<trạng thái>[-1180x760]-{proto,app}.png ở ~/jig-midnight-1-1/anh/<màn>/.
#   3. Kéo JSON về .203: build/do-1-1/<màn>/ (không commit). TRANG_THAI=tat-ca thì kéo thêm bản Markdown gộp vào
#      docs/prds/prd-jig-midnight-prototype-2026-11-30/do-1-1/<màn>.md.
# TU_KIEM=1: tự kiểm công cụ (tests/proto/tu_kiem.sh) thay cho phép đo. Thoát 0 khi không còn lệch ngoài §9 (hay tự kiểm xanh).
set -u
D=$(cd "$(dirname "$0")/../.." && pwd)
MAN=${MAN:-khung}; TRANG_THAI=${TRANG_THAI:-}; CONG=${CONG:-8571}; ENGINE=${ENGINE:-webkit}
TS=${TS_DIR:-$HOME/projects/phuonglh/.tailscale}
SSH=(ssh -F "$TS/ssh_config" -o BatchMode=yes -o ConnectTimeout=15 -o ServerAliveInterval=30 mac)
R='~/jig-midnight-1-1'
[[ "${TU_KIEM_MAN:-}" =~ ^[a-z\ ]*$ && "${TU_KIEM_TAT_CA:-}" =~ ^[01]?$ && "$MAN" =~ ^[a-z-]+$ && "$TRANG_THAI" =~ ^[a-z0-9_-]*$ && "$CONG" =~ ^[0-9]+$ && "$ENGINE" =~ ^(webkit|chromium)$ ]] || { echo "HONG tham số"; exit 2; }
[ "$CONG" -ge 8571 ] || { echo "HONG CONG phải từ 8571 trở lên"; exit 2; }
"${SSH[@]}" true 2>/dev/null || { echo "DỪNG: không ssh được Mac qua tailscale ($TS/ts.sh status). Không bật trình duyệt trên .203."; exit 3; }
GOC="$(git -C "$D" rev-parse --short HEAD 2>/dev/null)"; [ -n "$(git -C "$D" status --porcelain -- . 2>/dev/null)" ] && GOC="$GOC + thay đổi chưa commit"
t0=$(date +%s)
# Mỗi cổng một bản chép (src-<CONG>): agent màn đo song song (mỗi màn một CONG) không ghi đè mã của nhau giữa lúc chép
SRC="$R/src-$CONG"
"${SSH[@]}" "mkdir -p $SRC" || exit 3
timeout 600 rsync -a --force --delete --exclude .git --exclude node_modules --exclude __pycache__ --exclude build --exclude .shield --exclude '*.pyc' \
  -e "ssh -F $TS/ssh_config -o BatchMode=yes" "$D/" "mac:jig-midnight-1-1/src-$CONG/" || { echo "HONG rsync sang Mac"; exit 4; }
# timeout cả lượt: 6 phút mỗi trạng thái, tối đa 3 giờ
case "$MAN:$TRANG_THAI:${TU_KIEM_TAT_CA:-}" in *:tat-ca:*|tat-ca:*|*:1) GIOI=10800 ;; *) GIOI=1200 ;; esac
timeout -k 30 "$GIOI" "${SSH[@]}" "cd $SRC && MAN=$MAN TRANG_THAI=$TRANG_THAI CONG=$CONG ENGINE=$ENGINE TU_KIEM=${TU_KIEM:-} TU_KIEM_MAN='${TU_KIEM_MAN:-}' TU_KIEM_TAT_CA=${TU_KIEM_TAT_CA:-} GOC='$GOC' /bin/bash tests/proto/do_1_1_mac_chay.sh"; MA=$?
[ -n "${TU_KIEM:-}" ] && { echo "($(( $(date +%s) - t0 )) s)"; exit $MA; }
case "$MAN" in tat-ca) DS=(khung cho jenkins git argo secret ssh api setup) ;; *) DS=("$MAN") ;; esac
OUT=$D/docs/prds/prd-jig-midnight-prototype-2026-11-30/do-1-1
for m in "${DS[@]}"; do
  mkdir -p "$D/build/do-1-1/$m"
  timeout 300 rsync -a --force -e "ssh -F $TS/ssh_config -o BatchMode=yes" "mac:jig-midnight-1-1/ket-qua/$m/" "$D/build/do-1-1/$m/" || echo "HONG kéo kết quả $m"
  if [ "$TRANG_THAI" = tat-ca ]; then
    mkdir -p "$OUT"; timeout 120 rsync -a --force -e "ssh -F $TS/ssh_config -o BatchMode=yes" "mac:jig-midnight-1-1/ket-qua/$m.md" "$OUT/$m.md" && echo "  → $OUT/$m.md"
  fi
done
echo "JSON: $D/build/do-1-1/<màn>/ · ảnh trên Mac: /Users/\$USER/jig-midnight-1-1/anh/<màn>/ · $(( $(date +%s) - t0 )) s"
exit $MA
