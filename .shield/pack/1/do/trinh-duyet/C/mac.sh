#!/bin/bash
# Chạy TRÊN MAC. Giữ một ô cổng (8751, 8763, 8775, 8787: mỗi ô dùng CONG..CONG+11), chạy phép đo, ghi ~/jig-lk/C/log/<ID>.log.
set -u
LOAI=$1; ID=$2; S=/tmp/jigC-src; W=$HOME/jig-lk/C; DC=$S/.shield/pack/1/do/trinh-duyet/C; mkdir -p "$W/log"
LOG=$W/log/$ID.log; : > "$LOG"
CONG=""; for i in $(seq 1 400); do
  for c in 8751 8763 8775 8787; do
    L=$W/lock-$c; [ -d "$L" ] && [ -n "$(find "$L" -maxdepth 0 -mmin +40 2>/dev/null)" ] && rmdir "$L" 2>/dev/null
    mkdir "$L" 2>/dev/null && { CONG=$c; break 2; }
  done; sleep 3; done
[ -n "$CONG" ] || { echo "KHONG-DO không có ô cổng trống" >> "$LOG"; exit 3; }
trap 'rmdir "$W/lock-$CONG" 2>/dev/null' EXIT
echo "# $ID $LOAI CONG=$CONG $(date '+%F %T') ma=$(cd $S && shasum -a 256 ssh/js/*.js cau/*.py cau/ssh/*.py shell.html app/*.js 2>/dev/null | shasum | cut -c1-12)" >> "$LOG"
export UNIT=$ID CONG CDP=$((CONG + 11))
case $LOAI in
  ssh)
    printf '#!/bin/sh\ncat > %s\n' "$W/pb-$CONG.out" > "$W/pbcopy-$CONG"; chmod +x "$W/pbcopy-$CONG"; rm -f "$W/pb-$CONG.out"
    export CAU_PBCOPY="$W/pbcopy-$CONG" CAU_PBCOPY_RA="$W/pb-$CONG.out"
    sed -e 's/SOCK=jig-thu-e2e-\$CONG/SOCK=jig-thu-C-$CONG/' -e 's#G=/tmp/jig-e2e-\$CONG#G=/tmp/jig-e2e-C-$CONG#' "$S/tests/e2e_thu.sh" > "$S/tests/C_thu.sh"
    grep -q 'SOCK=jig-thu-C-' "$S/tests/C_thu.sh" && grep -q 'G=/tmp/jig-e2e-C-' "$S/tests/C_thu.sh" || { echo "KHONG-DO không dựng được C_thu.sh" >> "$LOG"; exit 3; }
    perl -e "alarm shift; exec @ARGV" 900 /bin/bash "$S/tests/C_thu.sh" .shield/pack/1/do/trinh-duyet/C/ssh.sh >> "$LOG" 2>&1; rc=$? ;;
  cd)   perl -e "alarm shift; exec @ARGV" 1200 /bin/bash "$DC/cd.sh" >> "$LOG" 2>&1; rc=$? ;;
  tinh) perl -e "alarm shift; exec @ARGV" 900 /bin/bash "$DC/tinh.sh" >> "$LOG" 2>&1; rc=$? ;;
  *) echo "loai lạ $LOAI" >> "$LOG"; exit 3 ;;
esac
# Kết luận theo dòng của chính phép đo: có HONG là phá; KHONG-DO hay không có dòng ok nào là không đo được.
if grep -q "^HONG $ID" "$LOG"; then rc=1; elif grep -q "^KHONG-DO" "$LOG" || ! grep -q "^ok   $ID" "$LOG" || [ "$rc" != 0 ]; then rc=3; else rc=0; fi
echo "# ket-luan $rc" >> "$LOG"; exit $rc
