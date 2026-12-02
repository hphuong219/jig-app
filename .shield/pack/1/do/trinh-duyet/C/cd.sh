#!/bin/bash
# Chạy TRÊN MAC trong ô cổng CONG của C/mac.sh. Luồng Setup, Jenkins, GitLab, Argo của Jig trên máy mới giả (HOME trống) với dịch vụ giả,
# bấm thật trên Chrome headless riêng: bản sao tests/e2e_cai_dat.{sh,cjs} đổi cổng sang ô của lát C (cầu CONG, dịch vụ giả CONG+1, Chrome CONG+2),
# thêm phép đo của lát C (C/cd_them.cjs) lúc cầu còn sống, rồi bộ lái WKWebView của Argo như bản gốc.
# Một lượt chạy đo mọi đơn vị nhóm này; kết quả đệm theo hash mã nguồn trong 6 giờ (C_MOI=1 để chạy lại). C/cd_cham.py chấm riêng UNIT.
set -u
S=/tmp/jigC-src; W=$HOME/jig-lk/C; DC=$S/.shield/pack/1/do/trinh-duyet/C
MA=$(cd "$S" && { find . \( -path ./.shield -o -path ./build -o -path ./.git -o -name node_modules -o -name __pycache__ -o -name "C_*" \) -prune -o -type f -print | sort | xargs shasum; shasum "$DC"/cd*.{sh,cjs,py} "$DC"/cd_gia_them.py; } 2>/dev/null | shasum | cut -c1-12)
KQ=$W/cd-$MA.log
for i in $(seq 1 600); do mkdir "$W/lock-cd" 2>/dev/null && break; [ -n "$(find "$W/lock-cd" -maxdepth 0 -mmin +40 2>/dev/null)" ] && rmdir "$W/lock-cd"; sleep 2; done
trap 'rmdir "$W/lock-cd" 2>/dev/null' EXIT
moi() { [ -s "$KQ" ] && grep -q '^# xong' "$KQ" && [ -z "$(find "$KQ" -mmin +360)" ] && [ -z "${C_MOI:-}" ]; }
if moi; then echo "# dùng lại lượt đo của mã $MA lúc $(stat -f '%Sm' "$KQ")"; else
  {
  echo "# lượt đo mới, mã $MA, CONG=$CONG"
  for i in $(seq 1 600); do mkdir "$W/lock-dung" 2>/dev/null && break; sleep 2; done
  if [ ! -f "$S/build/Jig.app/Contents/Resources/cau/devops_cau.py" ] || [ "$(cat "$S/build/.C-ma" 2>/dev/null)" != "$MA" ]; then
    (cd "$S" && /bin/zsh build-app.sh > "$W/build.log" 2>&1) && echo "$MA" > "$S/build/.C-ma" || { echo "KHONG-DO dựng app hỏng: $(tail -3 "$W/build.log")"; }
  fi
  rmdir "$W/lock-dung" 2>/dev/null
  B=$CONG; G=$((CONG + 1)); CR=$((CONG + 2))
  sed -e "s/8398/$G/g" -e "s/8399/$B/g" -e "s/9233/$CR/g" -e 's#tests/e2e_cai_dat_gia.py#tests/C_cd_gia.py#' -e 's#tests/e2e_cai_dat.cjs#tests/C_cd.cjs#' \
      -e 's#^echo "--- dang nhap Argo tren WKWebView"#echo "--- C them"; HOME_THU="$T/h" CAU_URL=http://127.0.0.1:'"$B"' GIA_URL=http://127.0.0.1:'"$G"' CDP_C='"$CR"' T_C="$T" /opt/homebrew/bin/node "$D/.shield/pack/1/do/trinh-duyet/C/cd_them.cjs" || true\n&#' \
      "$S/tests/e2e_cai_dat.sh" > "$S/tests/C_cd.sh"
  sed -e "s/8398/$G/g" -e "s/8399/$B/g" -e "s/9233/$CR/g" "$S/tests/e2e_cai_dat.cjs" > "$S/tests/C_cd.cjs"
  { sed -e "s/8398/$G/g" "$S/tests/e2e_cai_dat_gia.py" | sed '$d'; cat "$DC/cd_gia_them.py"; echo; sed -n '$p' "$S/tests/e2e_cai_dat_gia.py" | sed "s/8398/$G/g"; } > "$S/tests/C_cd_gia.py"
  grep -q -- "--- C them" "$S/tests/C_cd.sh" || echo "KHONG-DO không chèn được bước C them"
  RA=$W/cd-ra /bin/bash "$S/tests/C_cd.sh"; echo "# rc=$?"
  echo "# xong"
  } > "$KQ.tam" 2>&1
  mv "$KQ.tam" "$KQ"
fi
/opt/homebrew/bin/python3 "$DC/cd_cham.py" "$UNIT" "$KQ"
