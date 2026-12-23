#!/bin/bash
# Cập nhật từ tệp .jigupdate, đi hết đường thật: open như bấm đúp, Sparkle kiểm chữ ký, cài, tự mở lại. Chạy trên Mac, trong thư mục thử.
# Không đụng /Applications, cầu thật hay cài đặt của Jig thật: bundle id riêng, cổng riêng, khoá thử dùng một lần, không mở cửa sổ trên màn hình.
set -u
D="$(cd "$(dirname "$0")/.." && pwd)"; X=$HOME/.cache/pt-promote/capnhat; ID=vn.classforme.jig.thu; CONG=8361; O=/opt/homebrew/opt/openssl/bin/openssl
LS=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   AC-37 $1 ${3:-}"; else echo "HONG AC-37 $1 ${3:-}"; hong=$((hong+1)); fi; }
dung_jig() { pkill -f 'pt-promote/capnhat/run/Jig' 2>/dev/null; sleep 1; pkill -9 -f 'pt-promote/capnhat/run/Jig' 2>/dev/null; true; }
. "$D/tests/co_lap.sh"
rm -rf "$X"; mkdir -p "$X/goi" "$X/tool" "$X/dk"; cd "$X"
khoa() { $O genpkey -algorithm ed25519 -outform DER -out k.der; tail -c 32 k.der | base64 > "$1"; $O pkey -inform DER -in k.der -pubout -outform DER | tail -c 32 | base64 > "$1.pub"; rm -f k.der; }
khoa k1; khoa k2
dung() { (cd "$D" && JIG_PUB=$(<"$X/k1.pub") JIG_ID=$ID JIG_PHIEN_BAN=$1 JIG_SO=$2 zsh build-app.sh --kiem) >/dev/null || exit 3; mkdir -p "$X/b$2"; rm -rf "$X/b$2/Jig.app"; mv "$D/build/Jig.app" "$X/b$2/Jig.app"; }
dung 1.0.0 100; dung 2.0.0 200
goi() { mkdir -p "$X/goi/$1"; "$D/phat-hanh.sh" --goi "$X/b$2/Jig.app" "$X/goi/$1" "$X/$3" >/dev/null; ls "$X/goi/$1"/*.jigupdate; }
TOT=$(goi tot 200 k1); KHAC=$(goi khac 200 k2); CU=$(goi cu 100 k1)
SUA="$X/goi/sua.jigupdate"; mkdir -p "$X/s"; (cd "$X/s" && unzip -q "$TOT" && mkdir a && cd a && unzip -q ../Jig-2.0.0.zip && echo chen >> Jig.app/Contents/Resources/cau/devops_cau.py && rm ../Jig-2.0.0.zip && ditto -c -k --sequesterRsrc --keepParent Jig.app ../Jig-2.0.0.zip && cd .. && rm -rf a && N=$(stat -f %z Jig-2.0.0.zip) && sed -i '' -E "s/length=\"[0-9]+\"/length=\"$N\"/" appcast.xml && zip -q -0 "$SUA" appcast.xml Jig-2.0.0.zip); rm -rf "$X/s"
echo 'khong phai goi' > "$X/goi/la.jigupdate"
chay() { dung_jig; rm -rf run; mkdir run; ditto "b$1/Jig.app" run/Jig.app; : > run/kiem-log.txt
  co_lap_env "$X" > run/kiem-env.txt; printf 'CAU_PORT=%s\nCAU_SSH_CONG=8363\nDEVOPS_TOOL_HOME=%s/tool\nCAU_NHAT_KY=%s/nk.log\nCAU_VAI_MAC_DINH=ops\nCAU_MA_TEP=%s/ma.json\nCAU_KHOA_APP_TEP=%s/khoa-app\nCAU_SSH_DK=%s/dk\nCAU_SSH_CONFIG=%s/cfg\n' $CONG "$X" "$X" "$X" "$X" "$X" "$X" >> run/kiem-env.txt; echo '{}' > ma.json; : > cfg
  open -g -n "$X/run/Jig.app"; for i in $(seq 1 30); do sleep 1; [ "$(curl -s -m 1 -o /dev/null -w '%{http_code}' 127.0.0.1:$CONG/phien-ban)" = 200 ] && break; done; }
cho() { for i in $(seq 1 ${2:-45}); do sleep 1; grep -qE "$1" run/kiem-log.txt && { sleep 2; return 0; }; done; return 1; }
so() { /usr/libexec/PlistBuddy -c 'Print CFBundleVersion' run/Jig.app/Contents/Info.plist; }
sach() { [ -z "$(pgrep -f 'http.server.*jig-update|jig-update-' )" ] && [ -z "$(ls -d "$TMPDIR"jig-update-* 2>/dev/null)" ]; }
mo() { open -g -a "$X/run/Jig.app" "$1"; }

chay 100
xattr -w com.apple.quarantine "0081;$(printf %x $(date +%s));Zalo;" "$TOT"
mo "$TOT"; cho 'CHAY so=200'; L=$(tr '\n' ' ' < run/kiem-log.txt)
kiem 'tệp nhận tay có quarantine: mở là cài và tự mở lại bản mới' "$([ "$(so)" = 200 ] && grep -q 'CHAY so=200' run/kiem-log.txt && echo 1)" "$L"
kiem 'chữ ký app sau cập nhật còn hợp lệ, không dính quarantine' "$(codesign --verify --deep run/Jig.app 2>/dev/null && [ -z "$(xattr run/Jig.app | grep quarantine)" ] && echo 1)"
for i in 1 2 3 4 5 6 7 8; do [ "$(curl -s -m 1 -o /dev/null -w '%{http_code}' 127.0.0.1:$CONG/phien-ban)" = 200 ] && break; sleep 1; done
kiem 'bản mới chạy được cầu của nó' "$([ "$(curl -s -m 2 -o /dev/null -w '%{http_code}' 127.0.0.1:$CONG/phien-ban)" = 200 ] && pgrep -f 'pt-promote/capnhat/run/Jig.app/Contents/Resources/cau/devops_cau.py' >/dev/null && echo 1)"
kiem 'không còn server tạm hay thư mục tạm' "$(sach && echo 1)"
: > run/kiem-log.txt; mo "$TOT"; cho 'KHONG-CO-BAN-MOI' 15
kiem 'mở lại đúng bản đang dùng: báo không có bản mới' "$(grep -q KHONG-CO-BAN-MOI run/kiem-log.txt && [ "$(so)" = 200 ] && echo 1)" "$(tr '\n' ' ' < run/kiem-log.txt)"
: > run/kiem-log.txt; mo "$CU"; cho 'KHONG-CO-BAN-MOI|THAY' 15
kiem 'bản cũ hơn không hạ cấp được app' "$(grep -q KHONG-CO-BAN-MOI run/kiem-log.txt && [ "$(so)" = 200 ] && echo 1)"
sleep 1; kiem 'dọn sạch sau khi không cài' "$(sach && echo 1)"

chay 100; mo "$KHAC"; cho '^LOI' 25
kiem 'gói ký bằng khoá khác bị từ chối, app giữ nguyên' "$(grep -q '^LOI' run/kiem-log.txt && [ "$(so)" = 100 ] && codesign --verify --deep run/Jig.app 2>/dev/null && echo 1)" "$(tr '\n' ' ' < run/kiem-log.txt)"
sleep 1; chay 100; mo "$SUA"; cho '^LOI' 25
kiem 'gói bị sửa mã bên trong bị từ chối, app giữ nguyên' "$(grep -q '^LOI' run/kiem-log.txt && [ "$(so)" = 100 ] && echo 1)" "$(tr '\n' ' ' < run/kiem-log.txt)"
: > run/kiem-log.txt; sleep 1; mo "$X/goi/la.jigupdate"; cho 'BAO' 10
kiem 'tệp không phải gói cập nhật: báo rõ' "$(grep -q 'not a Jig update file' run/kiem-log.txt && echo 1)"
kiem 'dọn sạch sau khi từ chối' "$(sach && echo 1)"
dung_jig
for b in run b100 b200; do $LS -u "$X/$b/Jig.app" 2>/dev/null; done
rm -rf k1 k2 k1.pub k2.pub; defaults delete $ID 2>/dev/null; rm -rf "$HOME/Library/Caches/$ID" "$HOME/Library/WebKit/$ID" "$HOME/Library/HTTPStorages/$ID" "$HOME/Library/Application Support/$ID" 2>/dev/null
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong
