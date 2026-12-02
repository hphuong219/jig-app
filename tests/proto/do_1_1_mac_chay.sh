#!/bin/bash
# tests/proto/do_1_1_mac_chay.sh — phần chạy TRÊN MAC của `make do-1-1-mac` (tests/proto/do_1_1_mac.sh gọi qua ssh; không gọi trên .203).
# Chạy tests/proto/do_1_1.sh (WebKit, khoá lockf chung, timeout) cho từng màn, từng trạng thái; ghi JSON, so.py --json, ảnh, rồi gộp
# Markdown bằng tests/proto/bao_cao.py khi đo đủ mọi trạng thái của màn.
#   MAN=khung|cho|jenkins|git|argo|secret|ssh|api|setup|tat-ca  TRANG_THAI=''(mặc định)|<tên>|tat-ca  [ENGINE=webkit] [CONG=8571] [GOC=…]
#   TU_KIEM=1: chạy tests/proto/tu_kiem.sh thay cho phép đo.
# Gốc: R=~/jig-midnight-1-1 (src/ là bản rsync từ .203, node_modules/ có playwright 1.65.1 khớp webkit-2388, chromium-1255 trong ~/Library/Caches/ms-playwright).
set -u
export PATH=/opt/homebrew/bin:/usr/local/bin:$PATH
R=$HOME/jig-midnight-1-1; D=$(cd "$(dirname "$0")/../.." && pwd)
[ "$(uname -s)" = Darwin ] || { echo "HONG tệp này chỉ chạy trên Mac"; exit 3; }
MAN=${MAN:-khung}; TRANG_THAI=${TRANG_THAI:-}; ENGINE=${ENGINE:-webkit}; CONG=${CONG:-8571}
[ "$CONG" -ge 8571 ] 2>/dev/null || { echo "HONG CONG phải từ 8571 trở lên (8301 là cầu thật, 8481 của e2e)"; exit 3; }
export PLAYWRIGHT_DIR=$R/node_modules/playwright PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 CONG ENGINE KHOA=$R/do.lock
# Gói playwright phải khớp trình duyệt có sẵn trong cache; không tải trình duyệt mới
REV=$(node -e "const b=require('$R/node_modules/playwright-core/browsers.json').browsers.find(x=>x.name==='$ENGINE'); console.log(b?b.revision:'')" 2>/dev/null)
if [ -z "$REV" ] || [ ! -d "$HOME/Library/Caches/ms-playwright/$ENGINE-$REV" ]; then
  echo "HONG không có $ENGINE-$REV trong ~/Library/Caches/ms-playwright cho playwright ở $R/node_modules (cài: cd $R && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm i --save-exact playwright@1.65.1)"; exit 3
fi
if [ -n "${TU_KIEM:-}" ]; then exec /bin/bash "$D/tests/proto/tu_kiem.sh"; fi
case "$MAN" in tat-ca) DS_MAN=(khung cho jenkins git argo secret ssh api setup) ;; khung|cho|jenkins|git|argo|secret|ssh|api|setup) DS_MAN=("$MAN") ;; *) echo "MAN=khung|cho|jenkins|git|argo|secret|ssh|api|setup|tat-ca"; exit 2 ;; esac
CON=""; trap '[ -n "$CON" ] && kill -TERM "$CON" 2>/dev/null; wait 2>/dev/null; exit 130' INT TERM HUP ALRM
trang_thai() {  # mọi trạng thái khai cho màn (tên hàm, bỏ tên bắt đầu bằng _), thêm '' (mặc định) ở đầu
  local f="$D/man/$1/tests/trang_thai.cjs"; [ "$1" = khung ] && f="$D/tests/proto/khung.cjs"
  echo ""; [ -f "$f" ] && node -e "const h=require('$f'); for (const k of Object.keys(h)) if (typeof h[k]==='function' && !k.startsWith('_')) console.log(k)"
}
LECH=0
for m in "${DS_MAN[@]}"; do
  RA=$R/ket-qua/$m; ANH=$R/anh/$m; mkdir -p "$RA" "$ANH" "$R/log"
  if [ "$TRANG_THAI" = tat-ca ]; then DS_ST=(); while IFS= read -r s; do DS_ST+=("$s"); done < <(trang_thai "$m"); rm -f "$RA"/*.json "$ANH"/*.png
  else DS_ST=("$TRANG_THAI"); fi
  t0=$(date +%s)
  for st in "${DS_ST[@]}"; do
    ten=$m${st:+-$st}; t1=$(date +%s)
    RA=$RA ANH=$ANH MAN=$m TRANG_THAI=$st /bin/bash "$D/tests/proto/do_1_1.sh" > "$R/log/$ten.log" 2>&1 & CON=$!
    wait "$CON"; ma=$?; CON=""
    if [ -f "$RA/$ten.json" ] && [ $ma -le 1 ]; then
      python3 "$D/tests/proto/so.py" "$RA/$ten.json" --json > "$RA/$ten.so.json" 2>&1
      n=$(python3 -c "import json,sys; k=json.load(open(sys.argv[1])); print(' '.join(str(len(k['co'][s]['lech'])) for s in ('1440x900','1180x760')))" "$RA/$ten.so.json" 2>/dev/null || echo "HONG so.py")
    else
      n="HONG (mã $ma, xem $R/log/$ten.log)"; { echo "HONG do_1_1.sh thoát $ma:"; tail -3 "$R/log/$ten.log"; } > "$RA/$ten.so.json"; tail -3 "$R/log/$ten.log" | sed 's/^/    /'
    fi
    [ "$n" = "0 0" ] || LECH=1
    echo "  $ten: lệch ngoài §9 [1440×900 1180×760] = $n ($(( $(date +%s) - t1 )) s)"
    # một trạng thái: in luôn bảng chi tiết của so.py
    [ "$TRANG_THAI" != tat-ca ] && [ -f "$RA/$ten.json" ] && python3 "$D/tests/proto/so.py" "$RA/$ten.json" | sed 's/^/    /'
  done
  tg=$(( $(date +%s) - t0 ))
  if [ "$TRANG_THAI" = tat-ca ]; then
    GOC=${GOC:-?} LENH="make do-1-1-mac MAN=$m TRANG_THAI=tat-ca" THOI_GIAN=$tg python3 "$D/tests/proto/bao_cao.py" "$m" "$RA" "$ANH" > "$R/ket-qua/$m.md"
    grep -m1 '^| \*\*Tổng' "$R/ket-qua/$m.md" | sed "s/^/  $m TỔNG /"
  fi
done
exit $LECH
