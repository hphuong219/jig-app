#!/bin/bash
# tests/proto/tu_kiem.sh — tự kiểm công cụ đo 1:1 (PRD Jig Midnight §8) TRÊN MAC: `make do-1-1-mac TU_KIEM=1` từ .203.
# 1. Bên «app» là bản chép y nguyên của prototype: probe prototype so với chính nó phải ra 0 lệch ở mọi màn (trạng thái mặc định, hai cỡ).
# 2. Lỗi cố ý: trong bản chép, đổi một nhãn tĩnh mà probe thấy trên màn (thêm « ZZ» vào chuỗi trong app.js hay screens/<màn>.js);
#    so.py phải báo lệch có nhãn đó. Thoát 0 khi cả hai đều đúng ở mọi màn, 1 khi công cụ hỏng.
# Dùng do_1_1.sh với APP_PROTO_DIR (không dựng cầu), nên có cùng khoá lockf, timeout, dọn tiến trình.
set -u
D=$(cd "$(dirname "$0")/../.." && pwd); R=$HOME/jig-midnight-1-1
PROTO=$D/docs/prds/prd-jig-midnight-prototype-2026-11-30/prototype
DS=${TU_KIEM_MAN:-khung cho jenkins git argo secret ssh api setup}
W=$(mktemp -d "${TMPDIR:-/tmp}/jig-tu-kiem.XXXXXX") || exit 3; trap 'rm -rf "$W"' EXIT
mkdir -p "$R/tu-kiem"; HONG=0
# TU_KIEM_TAT_CA=1: thêm phép «giống nhau» ở MỌI trạng thái khai cho màn (hàm trạng thái chạy trên prototype ở cả hai bên phải ra cùng kết quả)
giong_moi_trang_thai() {
  local m=$1 f="$D/man/$1/tests/trang_thai.cjs" st n ma; [ "$m" = khung ] && f="$D/tests/proto/khung.cjs"
  for st in $(node -e "const h=require('$f'); for (const k of Object.keys(h)) if (typeof h[k]==='function' && !k.startsWith('_')) console.log(k)"); do
    RA=$W/ra-st APP_PROTO_DIR=$W/ban MAN=$m TRANG_THAI=$st /bin/bash "$D/tests/proto/do_1_1.sh" > "$R/tu-kiem/$m-$st-giong.log" 2>&1; ma=$?
    n=$(grep -o 'TỔNG: [0-9]* lệch' "$R/tu-kiem/$m-$st-giong.log" | grep -o '[0-9]*')
    if [ "$ma" = 0 ] && [ "${n:-x}" = 0 ]; then echo "  $m-$st giống nhau: 0 lệch (đúng)"; else echo "  $m-$st giống nhau: SAI (mã $ma, lệch ${n:-?}; xem $R/tu-kiem/$m-$st-giong.log)"; HONG=1; fi
  done
}
for m in $DS; do
  rm -rf "$W/ban"; cp -R "$PROTO" "$W/ban"
  RA=$W/ra-giong APP_PROTO_DIR=$W/ban MAN=$m TRANG_THAI= /bin/bash "$D/tests/proto/do_1_1.sh" > "$R/tu-kiem/$m-giong.log" 2>&1; ma=$?
  n=$(grep -o 'TỔNG: [0-9]* lệch' "$R/tu-kiem/$m-giong.log" | grep -o '[0-9]*')
  if [ "$ma" = 0 ] && [ "${n:-x}" = 0 ]; then echo "  $m giống nhau: 0 lệch (đúng)"; else echo "  $m giống nhau: SAI (mã $ma, lệch ${n:-?}; xem $R/tu-kiem/$m-giong.log)"; HONG=1; fi
  [ -n "${TU_KIEM_TAT_CA:-}" ] && giong_moi_trang_thai "$m"
  # Chọn nhãn tĩnh probe thấy ở bên proto, có đúng một lần trong tệp nguồn của màn, rồi sửa trong bản chép
  nhan=$(python3 "$D/tests/proto/tu_kiem_chon.py" "$W/ra-giong/$m.json" "$W/ban" "$m")
  if [ -z "$nhan" ]; then echo "  $m lỗi cố ý: không chọn được nhãn để sửa (SAI)"; HONG=1; continue; fi
  RA=$W/ra-loi APP_PROTO_DIR=$W/ban MAN=$m TRANG_THAI= /bin/bash "$D/tests/proto/do_1_1.sh" > "$R/tu-kiem/$m-loi.log" 2>&1; ma=$?
  # so.py in nhãn đã đổi dãy số thành «#» (tests/proto/so.py so_hoa)
  if [ "$ma" = 1 ] && grep -qF -- "$(printf '%s ZZ' "$nhan" | sed -E 's/[0-9]+/#/g')" "$R/tu-kiem/$m-loi.log"; then echo "  $m lỗi cố ý «$nhan» → «$nhan ZZ»: bị bắt (đúng)"
  else echo "  $m lỗi cố ý «$nhan» → «$nhan ZZ»: KHÔNG bị bắt (mã $ma; xem $R/tu-kiem/$m-loi.log)"; HONG=1; fi
done
[ $HONG = 0 ] && echo "TỰ KIỂM: XANH" || echo "TỰ KIỂM: ĐỎ"
exit $HONG
