#!/bin/bash
# FR-270, AC-501: cache bytecode Python nằm ngoài bundle. Chạy trên Mac, nền, trong thư mục thử riêng.
# Dựng bản --kiem (bundle id riêng, cổng riêng, không /Applications, không fork), mở hai lần, kiểm:
#  - tiến trình cầu có PYTHONPYCACHEPREFIX=$HOME/Library/Caches/Jig/pyc/<số> (tuyệt đối), không có PYTHONDONTWRITEBYTECODE;
#  - trong bundle không có .pyc, __pycache__ hay thư mục '~'; codesign --verify --deep xanh;
#  - thư mục cache có .pyc (cầu nạp cau/*.py; con nhận biến qua os.environ, tests/pyc_cache.py thử cơ chế đó); thư mục số bản giả cũ bị dọn lúc khởi động.
# Lưu ý: thư mục cache dùng chung tên app (Caches/Jig) với Jig thật, nên lần chạy này dọn luôn cache bản Jig thật (chỉ là cache, tự dựng lại).
set -u
D="$(cd "$(dirname "$0")/.." && pwd)"; X=$HOME/.cache/pt-promote/pyc; ID=vn.classforme.jig.pyc; CONG=8371; SO=501501
PYC="$HOME/Library/Caches/Jig/pyc"; GIA="$PYC/100"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   AC-501 $1"; else echo "HONG AC-501 $1 ${3:-}"; hong=$((hong+1)); fi; }
dung_jig() { pkill -f 'pt-promote/pyc/run/Jig' 2>/dev/null; sleep 1; pkill -9 -f 'pt-promote/pyc/run/Jig' 2>/dev/null; true; }
dung_jig; rm -rf "$X"; mkdir -p "$X/tool" "$X/dk"; cd "$X" || exit 3
(cd "$D" && JIG_ID=$ID JIG_PHIEN_BAN=0.0.501 JIG_SO=$SO zsh build-app.sh --kiem) >/dev/null || exit 3
. "$D/tests/co_lap.sh"
mkdir run; co_lap_env "$X" > run/kiem-env.txt; mv "$D/build/Jig.app" run/Jig.app; A="$X/run/Jig.app"
printf 'CAU_PORT=%s\nCAU_SSH_CONG=8373\nDEVOPS_TOOL_HOME=%s/tool\nCAU_NHAT_KY=%s/nk.log\nCAU_VAI_MAC_DINH=ops\nCAU_MA_TEP=%s/ma.json\nCAU_KHOA_APP_TEP=%s/khoa-app\nCAU_SSH_DK=%s/dk\nCAU_SSH_CONFIG=%s/cfg\n' $CONG "$X" "$X" "$X" "$X" "$X" "$X" >> run/kiem-env.txt
echo '{}' > ma.json; : > cfg; : > run/kiem-log.txt
mkdir -p "$GIA/x"; : > "$GIA/x/cu.pyc"  # thư mục số bản giả cũ: phải bị dọn
mo() { open -g -n "$A"; for i in $(seq 1 30); do sleep 1; [ "$(curl -s -m 1 -o /dev/null -w '%{http_code}' 127.0.0.1:$CONG/phien-ban)" = 200 ] && return 0; done; return 1; }
pid_cau() { pgrep -f 'pt-promote/pyc/run/Jig.app/Contents/Resources/cau/devops_cau.py' | head -1; }
rac() { find "$A" \( -name '*.pyc' -o -name __pycache__ -o -name '~' \) -print; }

mo; kiem 'lần một: cầu lên (/phien-ban 200)' "$([ -n "$(pid_cau)" ] && echo 1)"
E=$(ps eww -o command= -p "$(pid_cau)" 2>/dev/null | tr ' ' '\n')
kiem 'cầu có PYTHONPYCACHEPREFIX tuyệt đối theo số bản' "$(echo "$E" | grep -qx "PYTHONPYCACHEPREFIX=$PYC/$SO" && echo 1)" "$(echo "$E" | grep PYTHON)"
kiem 'cầu không có PYTHONDONTWRITEBYTECODE' "$(echo "$E" | grep -q '^PYTHONDONTWRITEBYTECODE=' || echo 1)"
kiem 'thư mục số bản giả cũ đã bị dọn' "$([ ! -e "$GIA" ] && echo 1)"
dung_jig
mo; kiem 'lần hai: cầu lên' "$([ -n "$(pid_cau)" ] && echo 1)"
dung_jig
kiem 'thư mục cache có .pyc của cầu' "$([ -n "$(find "$PYC/$SO" -name '*.pyc' -path '*Resources/cau/*' 2>/dev/null | head -1)" ] && echo 1)"
R=$(rac); kiem 'trong bundle không có .pyc, __pycache__ hay ~' "$([ -z "$R" ] && echo 1)" "$R"
kiem 'codesign --verify --deep xanh' "$(codesign --verify --deep "$A" 2>/dev/null && echo 1)"

/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -u "$A" 2>/dev/null
rm -rf "$PYC/$SO" "$GIA"; defaults delete $ID 2>/dev/null; rm -rf "$HOME/Library/Caches/$ID" "$HOME/Library/WebKit/$ID" "$HOME/Library/HTTPStorages/$ID" "$HOME/Library/Application Support/$ID" 2>/dev/null
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong
