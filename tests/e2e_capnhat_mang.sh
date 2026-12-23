#!/bin/bash
# Check for Updates… qua mạng (FR-250, D-90, D-121), kiểm nền theo mốc (FR-299, ca 633, 634, 636, 638), đi hết đường thật của Sparkle tới một feed cục bộ. Chạy trên Mac, trong thư mục thử.
# Không đụng /Applications, cầu thật hay cài đặt của Jig thật: bundle id riêng, cổng riêng (cầu 8386, feed 8387, SSH 8388), không mở cửa sổ trên màn hình.
# Chọn ca: CA=400,401,402,403,404,406,628,633,634,636,638 (mặc định chạy hết; 625 chạy cùng khối với 628). CHO634: số giây chờ xem lượt bù có gửi thêm không, mặc định 120. CHO_NEN: số giây chờ xem app có tự gọi feed khi chưa bấm không, mặc định 300 (đúng falsifier PRD); thử tay thì đặt thấp hơn.
# GIU=1 (AC-629): giữ lại B, B2, feed B2 và keychain thử ở $HOME/.cache/pt-promote/capnhat-giu để làm tay (Full Disk Access sau B→B2, hộp hỏi Chrome Safe Storage); cuối lượt in đường dẫn, bundle id, lệnh mở và lệnh dọn (G/don.sh).
#   Không đặt GIU thì dọn sạch như cũ; bản giữ của lượt GIU trước để nguyên tới khi chạy G/don.sh hoặc lượt GIU=1 sau (lượt đó dọn bản cũ trước).
# Thoát 3: môi trường Mac không đủ (dựng hỏng, cổng bận, Keychain khoá), không phải kết quả đo. Ca AC-406 (cầu mồ côi khác bản) chạy kèm tests/e2e_ma_nho.sh: ca A ở đó là đối chứng «cầu chạy từ repo thì không hỏi gỡ».
set -u
D="$(cd "$(dirname "$0")/.." && pwd)"; X=$HOME/.cache/pt-promote/capnhat-mang; ID=vn.classforme.jig.thu-mang
CONG=8386; FEED_CONG=8387; SSH_CONG=8388; CHO_NEN=${CHO_NEN:-300}; CA=${CA:-400,401,402,403,404,406,628,633,634,636,638}
FEED_THAT=https://github.com/hphuong219/jig-app/releases/latest/download/appcast.xml  # D-90
LS=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister; PB=/usr/libexec/PlistBuddy
hong=0; kiem() { if [ "$3" = 1 ]; then echo "ok   $1 $2 ${4:-}"; else echo "HONG $1 $2 ${4:-}"; hong=$((hong+1)); fi; }
co_ca() { [[ ",$CA," == *",$1,"* ]]; }
dung_jig() { pkill -f 'pt-promote/capnhat-mang/run/Jig' 2>/dev/null; sleep 1; pkill -9 -f 'pt-promote/capnhat-mang/run/Jig' 2>/dev/null; true; }
dung_run2() { pkill -f 'pt-promote/capnhat-mang/run2/Jig' 2>/dev/null; sleep 1; pkill -9 -f 'pt-promote/capnhat-mang/run2/Jig' 2>/dev/null; true; }
dung_feed() { [ -n "${FEED_PID:-}" ] && { kill "$FEED_PID" 2>/dev/null; wait "$FEED_PID" 2>/dev/null; }; FEED_PID=; true; }
G=$HOME/.cache/pt-promote/capnhat-giu; GIU=${GIU:-0}
if [ "$GIU" = 1 ]; then [ -f "$G/don.sh" ] && bash "$G/don.sh" >/dev/null; rm -rf "$G"; mkdir -p "$G"; KYD="$G/ky"; else KYD="$X/ky"; fi
. "$D/tests/co_lap.sh"
rm -rf "$X"; mkdir -p "$X/feed" "$X/tool" "$X/dk" "$X/bk"; cd "$X"
# Khoá ed25519 thử dùng một lần: mọi bản --kiem mang k1.pub, gói ký bằng k1 (không dùng khoá phát hành thật).
O=/opt/homebrew/opt/openssl/bin/openssl; SIGN=$HOME/.cache/jig/sparkle-2.10.1/bin/sign_update
$O genpkey -algorithm ed25519 -outform DER -out k.der || exit 3; tail -c 32 k.der | base64 > k1; $O pkey -inform DER -in k.der -pubout -outform DER | tail -c 32 | base64 > k1.pub; rm -f k.der
# AC-626, AC-628: chứng chỉ ký thử (tự ký, không OU, EKU codeSigning, chưa tin cậy) trong keychain TẠM mật khẩu ngẫu nhiên. Bản phát hành (ca 400) và B, B2 (ca 628) ký bằng nó.
# Không đụng login keychain: build-app.sh tự thêm keychain này vào danh sách tìm kiếm rồi trả lại; ở đây giữ danh sách gốc DS0 để trả lại cả khi bị ngắt.
ngau_az() { head -c "$1" /dev/urandom | base64 | tr -dc A-Za-z0-9; }
can_ky() { [ "$GIU" = 1 ] || co_ca 400 || co_ca 625 || co_ca 628; }  # chỉ các ca này cần chứng chỉ thử: ca khác không tạo keychain, không đụng danh sách keychain của user
DS0=(); while IFS= read -r l; do l=${l#*\"}; DS0+=("${l%\"}"); done < <(security list-keychains -d user)
KC="$KYD/thu.keychain-db"; CN="Jig Test Signing $(ngau_az 9)"; MKC=$(ngau_az 24); P12=$(ngau_az 18); mkdir -p "$KYD"
if can_ky; then
$O req -x509 -newkey rsa:2048 -nodes -keyout "$KYD/k.pem" -out "$KYD/c.pem" -days 2 -subj "/CN=$CN" \
  -addext keyUsage=critical,digitalSignature -addext extendedKeyUsage=critical,codeSigning -addext basicConstraints=critical,CA:false 2>/dev/null || exit 3
$O pkcs12 -export -legacy -inkey "$KYD/k.pem" -in "$KYD/c.pem" -out "$KYD/c.p12" -passout "pass:$P12" -name "$CN" || exit 3
security create-keychain -p "$MKC" "$KC" || exit 3; security list-keychains -d user -s "${DS0[@]}"  # create-keychain có thể tự thêm vào danh sách
security set-keychain-settings "$KC"; security unlock-keychain -p "$MKC" "$KC" || exit 3
security import "$KYD/c.p12" -k "$KC" -P "$P12" -T /usr/bin/codesign >/dev/null || exit 3
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$MKC" "$KC" >/dev/null || exit 3
fi
[ "$GIU" = 1 ] && { printf '%s\n' "$MKC" > "$KYD/mat-khau-thu"; printf '%s\n' "$CN" > "$KYD/ten"; chmod 600 "$KYD/mat-khau-thu"; }  # mật khẩu keychain thử dùng một lần, để ký lại khi làm tay
if [ "$GIU" = 1 ]; then
cat > "$G/don.sh" <<DON
#!/bin/bash
# Dọn bản giữ của tests/e2e_capnhat_mang.sh GIU=1: app thử, feed, keychain thử, quyền TCC và dữ liệu của bundle id $ID.
P='pt-promote/capnhat-giu/(run/|B2/|feed\.py)'; pkill -f "\$P" 2>/dev/null; sleep 1; pkill -9 -f "\$P" 2>/dev/null
$LS -u "$G/run/Jig.app" 2>/dev/null; $LS -u "$G/B2/Jig.app" 2>/dev/null
security delete-keychain "$KC" 2>/dev/null
tccutil reset All $ID >/dev/null 2>&1
defaults delete $ID 2>/dev/null; rm -rf "\$HOME/Library/Caches/$ID" "\$HOME/Library/WebKit/$ID" "\$HOME/Library/HTTPStorages/$ID" "\$HOME/Library/Application Support/$ID"
rm -rf "$G"; echo "đã dọn $G"
DON
fi
can_ky && SHA1=$($O x509 -in "$KYD/c.pem" -noout -fingerprint -sha1 | sed 's/.*=//; s/://g' | tr A-F a-f); rm -f "$KYD/k.pem" "$KYD/c.p12"; MKC=; P12=
don_ky() { [ "$GIU" = 1 ] && { [ ${#DS0[@]} -gt 0 ] && security list-keychains -d user -s "${DS0[@]}"; return 0; }  # GIU: giữ keychain (ngoài danh sách tìm kiếm), chỉ trả danh sách
  if ! can_ky; then rm -rf "$KYD"; return 0; fi
  security delete-keychain "$KC" 2>/dev/null; rm -rf "$KYD"; [ ${#DS0[@]} -gt 0 ] && security list-keychains -d user -s "${DS0[@]}"; true; }

# Giữ bản đang có trong build/ của thư mục dựng (có thể là jig-fork đang dùng để nghiệm thu), trả lại khi thoát.
for t in Jig jig-fork; do [ -d "$D/build/$t.app" ] && mv "$D/build/$t.app" "$X/bk/$t.app"; done
don() {
  dung_jig; dung_run2; dung_feed
  for t in Jig jig-fork; do rm -rf "$D/build/$t.app"; [ -d "$X/bk/$t.app" ] && mv "$X/bk/$t.app" "$D/build/$t.app"; done
  for b in run run2 b100 b200 bkA bkB bkB2; do $LS -u "$X/$b/Jig.app" 2>/dev/null; done
  don_ky
  co_ca 401 && security delete-generic-password -s $ID -a THU >/dev/null 2>&1  # mục Keychain thử của ca 401 (dịch vụ riêng, không phải vn.classforme.jig)
  rm -f "$X/k1" "$X/k2"
  defaults delete $ID 2>/dev/null; rm -rf "$HOME/Library/Caches/$ID" "$HOME/Library/WebKit/$ID" "$HOME/Library/HTTPStorages/$ID" "$HOME/Library/Application Support/$ID" 2>/dev/null
  true
}
trap don EXIT

# Server feed: phục vụ thư mục feed/, ghi từng request (một dòng một đường) vào feed-log.txt.
cat > feed.py <<'P'
import functools, http.server as h, sys
class H(h.SimpleHTTPRequestHandler):
    def do_GET(self):
        with open(sys.argv[2], "a") as f: f.write(self.path + "\n")
        super().do_GET()
    def log_message(self, *a): pass
h.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[3])), functools.partial(H, directory=sys.argv[1])).serve_forever()
P
chay_feed() { dung_feed; : > feed-log.txt; python3 -I feed.py "$X/feed" "$X/feed-log.txt" $FEED_CONG & FEED_PID=$!
  for i in $(seq 1 10); do sleep 0.5; curl -s -m 1 -o /dev/null "127.0.0.1:$FEED_CONG/" && { : > feed-log.txt; return 0; }; done; return 1; }
dem_appcast() { grep -c '^/appcast.xml' feed-log.txt 2>/dev/null || true; }
APPCAST_RONG='<?xml version="1.0" encoding="utf-8"?>\n<rss version="2.0" xmlns:sparkle="http://www.andymatuschak.org/xml-namespaces/sparkle"><channel><title>Jig</title></channel></rss>\n'
cho_toi() { local c=$(( $1 - $(date +%s) )); [ "$c" -gt 0 ] && sleep "$c"; true; }  # ngủ tới mốc giờ epoch
gieo_cuoi() { defaults write $ID JigKiemNenCuoi -date "$1"; }  # FR-299: lần kiểm nền cuối của bản thử (domain theo bundle id thử)

dung() { # bản, số, [ky: ký chứng chỉ thử], [thư mục ra thay cho b<số>]
  local K=(); [ "${3:-}" = ky ] && K=(JIG_KY="$CN" JIG_KY_KEYCHAIN="$KC")
  (cd "$D" && env ${K[@]+"${K[@]}"} JIG_PUB=$(<"$X/k1.pub") JIG_FEED=http://127.0.0.1:$FEED_CONG/appcast.xml JIG_ID=$ID JIG_PHIEN_BAN=$1 JIG_SO=$2 zsh build-app.sh --kiem) >/dev/null || exit 3
  local R="$X/${4:-b$2}"; mkdir -p "$R"; rm -rf "$R/Jig.app"; mv "$D/build/Jig.app" "$R/Jig.app"; }
chay() { dung_jig; rm -rf run; mkdir run; ditto "b$1/Jig.app" run/Jig.app; : > run/kiem-log.txt
  co_lap_env "$X" > run/kiem-env.txt; printf 'CAU_PORT=%s\nCAU_SSH_CONG=%s\nDEVOPS_TOOL_HOME=%s/tool\nCAU_NHAT_KY=%s/nk.log\nCAU_VAI_MAC_DINH=ops\nCAU_MA_TEP=%s/ma.json\nCAU_KHOA_APP_TEP=%s/khoa-app\nCAU_SSH_DK=%s/dk\nCAU_SSH_CONFIG=%s/cfg\nJIG_KEYCHAIN_SERVICE=%s\n' \
    $CONG $SSH_CONG "$X" "$X" "$X" "$X" "$X" "$X" $ID >> run/kiem-env.txt; [ -n "${THEM_ENV:-}" ] && printf '%s\n' "$THEM_ENV" >> run/kiem-env.txt; [ -s ma.json ] || echo '{}' > ma.json; : > cfg
  open -g -n "$X/run/Jig.app"; for i in $(seq 1 30); do sleep 1; [ "$(curl -s -m 1 -o /dev/null -w '%{http_code}' 127.0.0.1:$CONG/phien-ban)" = 200 ] && break; done; }
cho() { for i in $(seq 1 ${2:-45}); do sleep 1; grep -qE "$1" run/kiem-log.txt && { sleep 2; return 0; }; done; return 1; }
pid_jig() { pgrep -f 'pt-promote/capnhat-mang/run/Jig.app/Contents/MacOS/Jig' | head -1; }
so_cau() { curl -s -m 2 127.0.0.1:$CONG/phien-ban | python3 -I -c 'import json,sys; print(json.load(sys.stdin).get("so",""))' 2>/dev/null; }

if co_ca 400; then
  # Appcast không có bản nào: lượt bấm chỉ cần tới feed rồi báo không có bản mới.
  printf '<?xml version="1.0" encoding="utf-8"?>\n<rss version="2.0" xmlns:sparkle="http://www.andymatuschak.org/xml-namespaces/sparkle"><channel><title>Jig</title></channel></rss>\n' > feed/appcast.xml
  dung 1.0.0 100; chay_feed || { echo "HONG AC-400 không mở được server feed ở cổng $FEED_CONG"; exit 3; }
  chay 100; sleep "$CHO_NEN"
  kiem AC-400 "mở app, chờ ${CHO_NEN} s không bấm: không gọi feed" "$([ -s feed-log.txt ] || echo 1)" "$(tr '\n' ' ' < feed-log.txt)"
  P=$(pid_jig); [ -n "$P" ] && kill -USR2 "$P"; cho 'KHONG-CO-BAN-MOI|THAY|^LOI' 30; sleep 2
  kiem AC-400 'bấm Check for Updates… (SIGUSR2): đúng một lượt đọc appcast' "$([ "$(dem_appcast)" = 1 ] && grep -q KHONG-CO-BAN-MOI run/kiem-log.txt && echo 1)" "$(tr '\n' ' ' < feed-log.txt) | $(tr '\n' ' ' < run/kiem-log.txt)"
  dung_jig; dung_feed

  # Bản phát hành và bản --fork: chỉ đọc Info.plist, không mở.
  (cd "$D" && JIG_KY="$CN" JIG_KY_KEYCHAIN="$KC" zsh build-app.sh) >/dev/null || exit 3; I="$D/build/Jig.app/Contents/Info.plist"
  kiem AC-400 'bản phát hành: SUFeedURL đúng D-90' "$([ "$($PB -c 'Print SUFeedURL' "$I" 2>/dev/null)" = "$FEED_THAT" ] && echo 1)" "$($PB -c 'Print SUFeedURL' "$I" 2>&1)"
  kiem AC-464 'bản phát hành: CFBundleIdentifier giữ vn.classforme.jig' "$([ "$($PB -c 'Print CFBundleIdentifier' "$I" 2>/dev/null)" = vn.classforme.jig ] && echo 1)" "$($PB -c 'Print CFBundleIdentifier' "$I" 2>&1)"
  kiem AC-400 'bản phát hành: không tự kiểm, không tự cài' "$([ "$($PB -c 'Print SUAllowsAutomaticUpdates' "$I" 2>/dev/null)" = false ] && [ "$($PB -c 'Print SUEnableAutomaticChecks' "$I" 2>/dev/null)" = false ] && echo 1)"
  kiem AC-400 'bản phát hành: JIG_FEED không đổi được feed' "$(rm -rf "$D/build/Jig.app"; (cd "$D" && JIG_KY="$CN" JIG_KY_KEYCHAIN="$KC" JIG_FEED=http://127.0.0.1:1/x.xml zsh build-app.sh) >/dev/null && [ "$($PB -c 'Print SUFeedURL' "$I" 2>/dev/null)" = "$FEED_THAT" ] && echo 1)"
  rm -rf "$D/build/Jig.app"
  (cd "$D" && zsh build-app.sh --fork) >/dev/null || exit 3
  kiem AC-400 'bản --fork: không có SUFeedURL' "$($PB -c 'Print SUFeedURL' "$D/build/jig-fork.app/Contents/Info.plist" >/dev/null 2>&1 || echo 1)"
  IF="$D/build/jig-fork.app/Contents/Info.plist"
  kiem AC-464 'bản --fork: CFBundleIdentifier và JIG_KEYCHAIN_SERVICE là vn.jig.fork, Info.plist không còn classforme' "$([ "$($PB -c 'Print CFBundleIdentifier' "$IF" 2>/dev/null)" = vn.jig.fork ] && [ "$($PB -c 'Print LSEnvironment:JIG_KEYCHAIN_SERVICE' "$IF" 2>/dev/null)" = vn.jig.fork ] && ! grep -q classforme "$IF" && echo 1)" "$($PB -c 'Print CFBundleIdentifier' "$IF" 2>&1) $($PB -c 'Print LSEnvironment:JIG_KEYCHAIN_SERVICE' "$IF" 2>&1)"
  rm -rf "$D/build/jig-fork.app"
fi

if co_ca 401; then
  # Check for Updates… cài bản mới qua feed mạng, tự mở lại, giữ dữ liệu (FR-250, FR-251). Gói đi đúng hàm goi của phat-hanh.sh với url gốc là feed cục bộ:
  # feed phục vụ thư mục Jig-2.0.0-github/, enclosure là URL tuyệt đối http://127.0.0.1:8387/Jig-2.0.0.zip (đường mạng, không phải server tạm của cài từ tệp).
  # Ngoài phạm vi đo: hộp «Quit Jig?» khi còn terminal mở (người dùng chọn Stay thì Sparkle hoãn cài). e2e chạy không terminal nên không gặp.
  [ -d b100/Jig.app ] || dung 1.0.0 100; [ -d b200/Jig.app ] || dung 2.0.0 200
  rm -rf ra401 feed/*; mkdir -p ra401
  "$D/phat-hanh.sh" --goi "$X/b200/Jig.app" "$X/ra401" "$X/k1" "http://127.0.0.1:$FEED_CONG" >/dev/null || { echo "HONG AC-401 phat-hanh.sh --goi lỗi"; exit 3; }
  cp ra401/Jig-2.0.0-github/appcast.xml ra401/Jig-2.0.0-github/Jig-2.0.0.zip feed/ || exit 3
  chay_feed || { echo "HONG AC-401 không mở được server feed ở cổng $FEED_CONG"; exit 3; }

  # Gieo dữ liệu người dùng vào thư mục thử, từng tệp một (không so cả cây: khoá app và socket SSH đổi mỗi lần khởi động).
  # JIG_KEYCHAIN_SERVICE=$ID có dấu gạch nên keychain.py không nhận: cầu thử giữ token ở keychain-thu.json cạnh CAU_MA_TEP, cũng gieo và so.
  ngau() { python3 -I -c 'import secrets; print(secrets.token_hex(16))'; }
  THEM_ENV="CAU_TO_CHUC_TEP=$X/to-chuc.json
CAU_SETUP_TEP=$X/setup.json
CAU_API_TEP=$X/api.json"
  GIEO=("$X/ma.json" "$X/to-chuc.json" "$X/setup.json" "$X/api.json" "$X/keychain-thu.json" "$X/tool/thu-mang.txt")
  for f in "${GIEO[@]}"; do printf '{"thu_mang": "%s"}\n' "$(ngau)" > "$f"; done
  printf '{"GITLAB_PAT": "%s"}\n' "$(ngau)" > "$X/keychain-thu.json"
  printf '{"muoi": "%s", "bam": "%s%s"}\n' "$(ngau)" "$(ngau)" "$(ngau)" > "$X/ma.json"  # đúng dạng tệp mã (cau/codes.py): muối và băm hex
  shasum -a 256 "${GIEO[@]}" > sha-truoc.txt
  MK=$(ngau); security delete-generic-password -s $ID -a THU >/dev/null 2>&1
  security add-generic-password -s $ID -a THU -w "$MK" >/dev/null 2>&1 && [ "$(security find-generic-password -s $ID -a THU -w 2>/dev/null)" = "$MK" ] \
    || { echo "HONG AC-401 môi trường: không gieo được mục Keychain thử (login keychain khoá qua SSH?), không đo"; exit 3; }

  chay 100
  kiem AC-401 'b100 chạy, cầu lên' "$(grep -q '^CHAY so=100' run/kiem-log.txt && [ "$(so_cau)" = 100 ] && echo 1)" "$(tr '\n' ' ' < run/kiem-log.txt)"
  : > feed-log.txt; P=$(pid_jig); [ -n "$P" ] && kill -USR2 "$P"; cho '^CHAY so=200' 120; L=$(tr '\n' ' ' < run/kiem-log.txt)
  kiem AC-401 'bấm Check for Updates… (SIGUSR2): thấy bản 200, cài, tự mở lại bản mới' "$(grep -q '^THAY 200$' run/kiem-log.txt && grep -q '^SAN-SANG' run/kiem-log.txt && grep -q '^CHAY so=200 ban=2.0.0' run/kiem-log.txt && echo 1)" "$L"
  kiem AC-401 'tải qua mạng: đọc appcast rồi tải zip từ feed' "$(grep -q '^/appcast.xml' feed-log.txt && grep -q '^/Jig-2.0.0.zip' feed-log.txt && echo 1)" "$(tr '\n' ' ' < feed-log.txt)"
  kiem AC-401 'run/Jig.app là bản trong appcast (2.0.0, số 200)' "$([ "$($PB -c 'Print CFBundleShortVersionString' run/Jig.app/Contents/Info.plist 2>/dev/null)" = 2.0.0 ] && [ "$($PB -c 'Print CFBundleVersion' run/Jig.app/Contents/Info.plist 2>/dev/null)" = 200 ] && echo 1)"
  kiem AC-401 'chữ ký app sau cập nhật còn hợp lệ' "$(codesign --verify --deep run/Jig.app 2>/dev/null && echo 1)"
  for i in $(seq 1 20); do [ "$(so_cau)" = 200 ] && break; sleep 1; done
  kiem AC-401 'cầu của bản mới lên (/phien-ban so=200)' "$([ "$(so_cau)" = 200 ] && echo 1)" "$(so_cau)"
  sleep 2
  for f in "${GIEO[@]}"; do
    kiem AC-401 "giữ nguyên ${f#$X/}" "$(grep -F "  $f" sha-truoc.txt | shasum -a 256 -c - >/dev/null 2>&1 && echo 1)"
  done
  kiem AC-401 'giữ nguyên mục Keychain thử' "$([ "$(security find-generic-password -s $ID -a THU -w 2>/dev/null)" = "$MK" ] && echo 1)"
  kiem AC-401 'không còn server tạm hay thư mục jig-update-*' "$([ -z "$(pgrep -f 'http.server.*jig-update|jig-update-')" ] && [ -z "$(ls -d "${TMPDIR:-/tmp/}"jig-update-* 2>/dev/null)" ] && echo 1)"
  dung_jig; dung_feed; THEM_ENV=; rm -f "${GIEO[@]}" sha-truoc.txt
  security delete-generic-password -s $ID -a THU >/dev/null 2>&1; MK=
fi

if co_ca 402; then
  # Zip bị sửa hay ký sai thì từ chối (FR-250): SUVerifyUpdateBeforeExtraction bật, Sparkle kiểm chữ ký ed25519 trước khi giải nén. Đi qua feed mạng như ca 401.
  # SUA: gói b200 ký đúng bằng k1, rồi sửa một byte giữa Jig-2.0.0.zip của thư mục -github và ghi lại length theo cỡ thật (lỗi phải là lỗi chữ ký, không phải lỗi độ dài).
  # KHAC: gói b200 ký bằng khoá k2 (app mang k1.pub). Mỗi ca: mở b100, SIGUSR2, chờ ^LOI 25 s; app phải còn bản 100, cầu so=100, codesign --verify qua.
  [ -d b100/Jig.app ] || dung 1.0.0 100; [ -d b200/Jig.app ] || dung 2.0.0 200
  $O genpkey -algorithm ed25519 -outform DER -out k.der || exit 3; tail -c 32 k.der | base64 > k2; rm -f k.der
  sua_byte() { python3 -I -c 'import sys; p=sys.argv[1]; b=bytearray(open(p,"rb").read()); b[len(b)//2]^=0xFF; open(p,"wb").write(b)' "$1"; }
  ca402() { # tên ca, tệp khoá ký, sửa zip (1/0)
    local G=ra402-$1/Jig-2.0.0-github; rm -rf "ra402-$1" feed/*; mkdir -p "ra402-$1"
    "$D/phat-hanh.sh" --goi "$X/b200/Jig.app" "$X/ra402-$1" "$X/$2" "http://127.0.0.1:$FEED_CONG" >/dev/null || { echo "HONG AC-402 $1: phat-hanh.sh --goi lỗi"; exit 3; }
    if [ "$3" = 1 ]; then
      cp $G/Jig-2.0.0.zip zip-goc; sua_byte $G/Jig-2.0.0.zip
      sed -i '' -E "s/length=\"[0-9]*\"/length=\"$(stat -f %z $G/Jig-2.0.0.zip)\"/" $G/appcast.xml
      kiem AC-402 "$1: zip khác bản ký đúng một byte, length trong appcast bằng cỡ zip" "$([ "$(cmp -l zip-goc $G/Jig-2.0.0.zip | wc -l | tr -d ' ')" = 1 ] && grep -q "length=\"$(stat -f %z $G/Jig-2.0.0.zip)\"" $G/appcast.xml && echo 1)"
      rm -f zip-goc
    fi
    cp $G/appcast.xml $G/Jig-2.0.0.zip feed/ || exit 3
    chay_feed || { echo "HONG AC-402 không mở được server feed ở cổng $FEED_CONG"; exit 3; }
    rm -rf "$HOME/Library/Caches/$ID"  # bản tải dở của lượt trước không được thay cho lượt tải qua feed
    chay 100
    kiem AC-402 "$1: b100 chạy, cầu lên" "$(grep -q '^CHAY so=100' run/kiem-log.txt && [ "$(so_cau)" = 100 ] && echo 1)" "$(tr '\n' ' ' < run/kiem-log.txt)"
    : > feed-log.txt; P=$(pid_jig); [ -n "$P" ] && kill -USR2 "$P"; cho '^LOI ' 25; L=$(tr '\n' ' ' < run/kiem-log.txt)
    kiem AC-402 "$1: bấm Check for Updates… (SIGUSR2): báo LOI trong 25 s, không SAN-SANG" "$(grep -q '^LOI ' run/kiem-log.txt && ! grep -q '^SAN-SANG' run/kiem-log.txt && ! grep -q '^CHAY so=200' run/kiem-log.txt && echo 1)" "$L"
    kiem AC-402 "$1: zip tải qua feed mạng (lỗi là lỗi chữ ký, không phải không tải được)" "$(grep -q '^/appcast.xml' feed-log.txt && grep -q '^/Jig-2.0.0.zip' feed-log.txt && echo 1)" "$(tr '\n' ' ' < feed-log.txt)"
    sleep 3
    kiem AC-402 "$1: app vẫn chạy bản 100, cầu so=100" "$([ -n "$(pid_jig)" ] && [ "$($PB -c 'Print CFBundleVersion' run/Jig.app/Contents/Info.plist 2>/dev/null)" = 100 ] && [ "$(so_cau)" = 100 ] && echo 1)" "$(so_cau)"
    kiem AC-402 "$1: chữ ký bản cũ còn hợp lệ" "$(codesign --verify --deep run/Jig.app 2>/dev/null && echo 1)"
    dung_jig; dung_feed
  }
  ca402 SUA k1 1
  ca402 KHAC k2 0
  rm -f k2
fi

if co_ca 403; then
  # Lỗi mạng khi bấm Check for Updates… (FR-252). Không sửa mã app: bản phát hành dùng SPUStandardUpdaterController (hộp «Update Error!» một câu, nút OK), bản --kiem ghi LOI <mã>.
  # Không tắt mạng thật trên Mac dùng chung. Feed của b100 là http://127.0.0.1:8387/appcast.xml; mỗi ca đặt một thứ khác ở cổng feed:
  # DONG: không ai nghe (thay cho DNS lỗi hay mất mạng), 404: server feed thư mục rỗng, TREO: server nhận kết nối mà không trả lời.
  # Hạn: DONG, 404 30 s (PRD); TREO 120 s, hạn chờ mạng của Sparkle chưa đo nên ghi số giây đo được vào dòng kết quả.
  # Trong lúc chờ, thăm / và /phien-ban của cầu mỗi giây: một lần khác 200 là hỏng (lỗi mạng của Sparkle không được làm treo app hay cầu).
  [ -d b100/Jig.app ] || dung 1.0.0 100
  cat > treo.py <<'P'
import socket, sys
s = socket.socket(); s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1); s.bind(("127.0.0.1", int(sys.argv[1]))); s.listen(64)
giu = []
while True:
    c, _ = s.accept(); giu.append(c)  # giữ kết nối mở, không đọc, không trả lời, tới khi bị giết
    with open(sys.argv[2], "a") as f: f.write("NOI\n")
P
  ca403() { # tên ca, hạn chờ LOI (giây)
    local T0 GIAY sai="" lan=0 m d
    dung_feed; rm -rf feed/* "$HOME/Library/Caches/$ID"; : > feed-log.txt; : > treo-log.txt
    case $1 in
      DONG) curl -s -m 1 -o /dev/null "127.0.0.1:$FEED_CONG/"; [ $? = 7 ] || { echo "HONG AC-403 DONG: cổng $FEED_CONG đang có tiến trình nghe, không đo"; exit 3; } ;;
      404) chay_feed || { echo "HONG AC-403 không mở được server feed ở cổng $FEED_CONG"; exit 3; } ;;
      TREO) python3 -I treo.py $FEED_CONG "$X/treo-log.txt" & FEED_PID=$!
        for i in $(seq 1 10); do sleep 0.5; curl -s -m 1 -o /dev/null "127.0.0.1:$FEED_CONG/"; [ $? = 28 ] && break; done
        [ -s treo-log.txt ] || { echo "HONG AC-403 không mở được server treo ở cổng $FEED_CONG"; exit 3; }; : > treo-log.txt ;;
    esac
    chay 100
    kiem AC-403 "$1: b100 chạy, cầu lên" "$(grep -q '^CHAY so=100' run/kiem-log.txt && [ "$(so_cau)" = 100 ] && echo 1)" "$(tr '\n' ' ' < run/kiem-log.txt)"
    P=$(pid_jig); [ -n "$P" ] && kill -USR2 "$P"; T0=$(date +%s)
    while [ $(( $(date +%s) - T0 )) -lt "$2" ]; do
      sleep 1; lan=$((lan+1))
      for d in / /phien-ban; do m=$(curl -s -m 2 -o /dev/null -w '%{http_code}' "127.0.0.1:$CONG$d"); [ "$m" = 200 ] || sai="$sai $((lan)):$d=$m"; done
      grep -q '^LOI ' run/kiem-log.txt && break
    done; GIAY=$(( $(date +%s) - T0 )); L=$(tr '\n' ' ' < run/kiem-log.txt)
    kiem AC-403 "$1: bấm Check for Updates… (SIGUSR2): báo LOI trong $2 s, không cài" "$(grep -q '^LOI ' run/kiem-log.txt && ! grep -qE '^(THAY|SAN-SANG|CHAY so=200)' run/kiem-log.txt && echo 1)" "LOI sau ${GIAY} s | $L"
    kiem AC-403 "$1: trong lúc chờ, / và /phien-ban của cầu trả 200 ở mọi lần thăm (mỗi giây)" "$([ "$lan" -gt 0 ] && [ -z "$sai" ] && echo 1)" "$lan lượt thăm${sai:+, hỏng:$sai}"
    case $1 in
      404) kiem AC-403 '404: Sparkle đã tới server feed (lỗi là 404, không phải không nối được)' "$(grep -q '^/appcast.xml' feed-log.txt && echo 1)" "$(tr '\n' ' ' < feed-log.txt)" ;;
      TREO) kiem AC-403 'TREO: Sparkle đã nối tới server treo (lỗi là hết hạn chờ, không phải bị từ chối)' "$([ -s treo-log.txt ] && echo 1)" ;;
    esac
    kiem AC-403 "$1: sau lỗi app vẫn chạy bản 100, cầu so=100" "$([ -n "$(pid_jig)" ] && [ "$($PB -c 'Print CFBundleVersion' run/Jig.app/Contents/Info.plist 2>/dev/null)" = 100 ] && [ "$(so_cau)" = 100 ] && echo 1)" "$(so_cau)"
    dung_jig; dung_feed
  }
  ca403 DONG 30
  ca403 404 30
  ca403 TREO 120
fi

if co_ca 404; then
  # Hai appcast, một zip (FR-253, D-92): đi đúng hàm goi của phat-hanh.sh với url gốc là feed cục bộ, khoá thử dùng một lần.
  dung 9.9.9 404; mkdir -p ra; printf 'A & B <b> ]]>\n' > gc.md
  "$D/phat-hanh.sh" --goi "$X/b404/Jig.app" "$X/ra" "$X/k1" "http://127.0.0.1:$FEED_CONG" "$X/gc.md" >/dev/null || { echo "HONG AC-404 phat-hanh.sh --goi lỗi"; exit 3; }
  GH=ra/Jig-9.9.9-github; mkdir -p ju; (cd ju && unzip -q ../ra/Jig-9.9.9.jigupdate)
  thuoc() { sed -nE "s/.*$1=\"([^\"]*)\".*/\1/p" "$2"; }; phan() { sed -nE "s/.*<sparkle:version>([^<]*)<.*/\1/p" "$1"; }
  kiem AC-404 'ra đủ: .jigupdate và Jig-9.9.9-github/{appcast.xml,Jig-9.9.9.zip}' "$([ -f ra/Jig-9.9.9.jigupdate ] && [ -f $GH/appcast.xml ] && [ -f $GH/Jig-9.9.9.zip ] && echo 1)" "$(ls -R ra | tr '\n' ' ')"
  kiem AC-404 'một zip: zip trong .jigupdate trùng từng byte với zip -github' "$(cmp -s ju/Jig-9.9.9.zip $GH/Jig-9.9.9.zip && echo 1)"
  kiem AC-404 'hai appcast cùng sparkle:edSignature' "$(S1=$(thuoc 'sparkle:edSignature' ju/appcast.xml); [ -n "$S1" ] && [ "$S1" = "$(thuoc 'sparkle:edSignature' $GH/appcast.xml)" ] && echo 1)" "$(thuoc 'sparkle:edSignature' ju/appcast.xml) / $(thuoc 'sparkle:edSignature' $GH/appcast.xml)"
  kiem AC-404 'URL: .jigupdate tương đối, -github tuyệt đối tới url gốc' "$([ "$(thuoc url ju/appcast.xml)" = Jig-9.9.9.zip ] && [ "$(thuoc url $GH/appcast.xml)" = "http://127.0.0.1:$FEED_CONG/Jig-9.9.9.zip" ] && echo 1)" "$(thuoc url ju/appcast.xml) / $(thuoc url $GH/appcast.xml)"
  mkdir -p gz; (cd gz && unzip -q "../$GH/Jig-9.9.9.zip"); SO=$($PB -c 'Print CFBundleVersion' gz/Jig.app/Contents/Info.plist 2>/dev/null)
  kiem AC-404 'sparkle:version của cả hai appcast bằng CFBundleVersion của Jig.app trong zip' "$([ -n "$SO" ] && [ "$(phan ju/appcast.xml)" = "$SO" ] && [ "$(phan $GH/appcast.xml)" = "$SO" ] && echo 1)" "$SO / $(phan ju/appcast.xml) / $(phan $GH/appcast.xml)"
  kiem AC-404 'length đúng cỡ zip' "$([ "$(thuoc length $GH/appcast.xml)" = "$(stat -f %z $GH/Jig-9.9.9.zip)" ] && echo 1)"
  kiem AC-404 'sign_update --verify qua với khoá thử' "$("$SIGN" --verify -f k1 $GH/Jig-9.9.9.zip "$(thuoc 'sparkle:edSignature' $GH/appcast.xml)" >/dev/null 2>&1 && echo 1)"
  kiem AC-404 'appcast -github là XML hợp lệ, có ghi chú' "$(python3 -I -c 'import sys,xml.etree.ElementTree as E; i=E.parse(sys.argv[1]).find("channel/item"); sys.exit(0 if "]]&gt;" in (i.findtext("description") or "") else 1)' $GH/appcast.xml && echo 1)"
fi

if co_ca 406; then
  # Cầu mồ côi khác bản (FR-251): giết -9 app b100 (không qua applicationWillTerminate), cầu của nó còn giữ cổng; mở b200 cùng cổng.
  # b200 chạy từ run2/: dung_jig khớp mọi tiến trình dưới run/, kể cả cầu b100 đang cần giữ sống.
  pid_cau() { lsof -nP -iTCP:$CONG -sTCP:LISTEN -t 2>/dev/null | head -1; }
  [ -d b100/Jig.app ] || dung 1.0.0 100; dung 2.0.0 200
  chay 100
  kiem AC-406 'cầu của b100 báo so=100 (JIG_SO từ app)' "$([ "$(so_cau)" = 100 ] && echo 1)" "$(so_cau)"
  C1=$(pid_cau); P=$(pid_jig); [ -n "$P" ] && kill -9 "$P"; sleep 2
  kiem AC-406 'giết -9 app b100: cầu b100 còn sống, giữ cổng' "$([ -n "$C1" ] && kill -0 "$C1" 2>/dev/null && [ "$(so_cau)" = 100 ] && echo 1)" "pid=$C1"
  dung_run2; rm -rf run2; mkdir run2; ditto b200/Jig.app run2/Jig.app; cp run/kiem-env.txt run2/; : > run2/kiem-log.txt
  open -g -n "$X/run2/Jig.app"
  for i in $(seq 1 30); do sleep 1; grep -q '^HOI-GO-CAU' run2/kiem-log.txt && break; done
  kiem AC-406 'mở b200: hỏi gỡ cầu cũ (HOI-GO-CAU so=100)' "$(grep -qx 'HOI-GO-CAU so=100' run2/kiem-log.txt && echo 1)" "$(tr '\n' ' ' < run2/kiem-log.txt)"
  for i in $(seq 1 15); do sleep 1; [ "$(so_cau)" = 200 ] && break; done
  kiem AC-406 'sau 15 s /phien-ban trả so=200' "$([ "$(so_cau)" = 200 ] && echo 1)" "$(so_cau)"
  kiem AC-406 'PID cầu b100 đã thoát' "$([ -n "$C1" ] && ! kill -0 "$C1" 2>/dev/null && echo 1)" "pid=$C1"
  dung_run2; dung_jig
fi

if co_ca 628 || co_ca 625; then
  # Ký chứng chỉ (FR-294, FR-295): A ad-hoc dựng từ mã refs/tags/v2.2.0 (bản người dùng đang có) → B ký chứng chỉ thử (so 200) → B2 cùng chứng chỉ (so 300), qua feed cục bộ + SIGUSR2.
  # AC-625: A→B qua là bằng chứng bản ad-hoc nhận bản ký chứng chỉ cùng khoá EdDSA, không cần bản chuyển tiếp. Tên v2.2.0 vừa là nhánh vừa là tag nên đọc refs/tags/.
  # Ca âm: B2 ký đúng chứng chỉ nhưng zip ký khoá EdDSA k2 thì B từ chối. Phần tay (FDA, Chrome Safe Storage) không làm được bằng script.
  A220="$X/a220"; rm -rf "$A220"; mkdir -p "$A220"
  git -C "$D" archive refs/tags/v2.2.0 | tar -x -C "$A220" || { echo "HONG AC-628 môi trường: không lấy được mã refs/tags/v2.2.0"; exit 3; }
  (cd "$A220" && JIG_PUB=$(<"$X/k1.pub") JIG_FEED=http://127.0.0.1:$FEED_CONG/appcast.xml JIG_ID=$ID JIG_PHIEN_BAN=1.0.0 JIG_SO=100 zsh build-app.sh --kiem) >/dev/null || exit 3
  rm -rf bkA; mkdir bkA; mv "$A220/build/Jig.app" bkA/Jig.app; rm -rf "$A220"
  dung 2.0.0 200 ky bkB; dung 3.0.0 300 ky bkB2
  dr() { codesign -d -r- "$1" 2>&1 | sed -n 's/^#* *designated => //p'; }
  DRA=$(dr bkA/Jig.app); DRB=$(dr bkB/Jig.app)
  kiem AC-628 'A (v2.2.0 --kiem) ký ad-hoc: DR là cdhash' "$([[ $DRA == *cdhash* ]] && echo 1)" "$DRA"
  kiem AC-628 'B: DR là certificate leaf của chứng chỉ thử, TeamIdentifier=not set' "$([[ $DRB == *"identifier \"$ID\""* && $DRB == *"certificate leaf = H\"$SHA1\""* ]] && codesign -dvvv bkB/Jig.app 2>&1 | grep -qx 'TeamIdentifier=not set' && echo 1)" "$DRB"
  kiem AC-628 'B2 thoả DR của B trước khi gói' "$(codesign -v -R="$DRB" bkB2/Jig.app 2>/dev/null && echo 1)"
  ca628() { # tên lượt, thư mục app đang chạy, thư mục app gói, khoá ký zip, số chờ
    local G; rm -rf "ra628-$1" feed/* "$HOME/Library/Caches/$ID"; mkdir -p "ra628-$1"
    "$D/phat-hanh.sh" --goi "$X/$3/Jig.app" "$X/ra628-$1" "$X/$4" "http://127.0.0.1:$FEED_CONG" >/dev/null || { echo "HONG AC-628 $1: phat-hanh.sh --goi lỗi"; exit 3; }
    G=$(ls -d "ra628-$1"/Jig-*-github); cp "$G"/appcast.xml "$G"/Jig-*.zip feed/ || exit 3
    chay_feed || { echo "HONG AC-628 không mở được server feed ở cổng $FEED_CONG"; exit 3; }
    chay "${2#b}"
    kiem AC-628 "$1: app đầu chạy, cầu lên" "$(grep -q "^CHAY so=$5" run/kiem-log.txt && [ "$(so_cau)" = "$5" ] && echo 1)" "$(tr '\n' ' ' < run/kiem-log.txt)"
    : > feed-log.txt; P=$(pid_jig); [ -n "$P" ] && kill -USR2 "$P"
  }
  # A → B
  ca628 A-B bkA bkB k1 100; cho '^CHAY so=200|^LOI ' 120; L=$(tr '\n' ' ' < run/kiem-log.txt)
  for i in $(seq 1 20); do [ "$(so_cau)" = 200 ] && break; sleep 1; done; DRR=$(dr run/Jig.app)
  kiem AC-625 'A→B: bấm Check for Updates… (SIGUSR2): thấy B, cài, tự mở lại, cầu so=200, không LOI' "$(grep -q '^THAY 200$' run/kiem-log.txt && grep -q '^CHAY so=200' run/kiem-log.txt && ! grep -q '^LOI ' run/kiem-log.txt && [ "$(so_cau)" = 200 ] && echo 1)" "so=$(so_cau) | $L"
  kiem AC-625 'A→B: zip tải qua feed mạng' "$(grep -q '^/appcast.xml' feed-log.txt && grep -q '^/Jig-2.0.0.zip' feed-log.txt && echo 1)" "$(tr '\n' ' ' < feed-log.txt)"
  kiem AC-625 'A→B: app đã cài mang DR certificate leaf, TeamIdentifier=not set, chữ ký hợp lệ' "$([[ $DRR == *"certificate leaf = H\"$SHA1\""* ]] && codesign -dvvv run/Jig.app 2>&1 | grep -qx 'TeamIdentifier=not set' && codesign --verify --deep --strict run/Jig.app 2>/dev/null && echo 1)" "$DRR"
  dung_jig; dung_feed
  # B → B2
  ca628 B-B2 bkB bkB2 k1 200; cho '^CHAY so=300|^LOI ' 120; L=$(tr '\n' ' ' < run/kiem-log.txt)
  for i in $(seq 1 20); do [ "$(so_cau)" = 300 ] && break; sleep 1; done
  kiem AC-628 'B→B2: SIGUSR2 cài B2, tự mở lại, cầu so=300, không LOI' "$(grep -q '^THAY 300$' run/kiem-log.txt && grep -q '^CHAY so=300' run/kiem-log.txt && ! grep -q '^LOI ' run/kiem-log.txt && [ "$(so_cau)" = 300 ] && echo 1)" "so=$(so_cau) | $L"
  kiem AC-628 'B→B2: app đã cài thoả codesign -v -R=<DR của B>' "$([ "$($PB -c 'Print CFBundleVersion' run/Jig.app/Contents/Info.plist 2>/dev/null)" = 300 ] && codesign -v -R="$DRB" run/Jig.app 2>/dev/null && echo 1)" "$(dr run/Jig.app)"
  dung_jig; dung_feed
  if [ "$GIU" = 1 ]; then  # bản làm tay: B ở G/run (cập nhật tại chỗ), B2 trong feed riêng; cầu 8386, feed 8387 như e2e, cửa sổ hiện (JIG_HIEN=1)
    mkdir -p "$G/run" "$G/feed" "$G/tool" "$G/dk" "$G/B2"; ditto bkB/Jig.app "$G/run/Jig.app"; ditto bkB2/Jig.app "$G/B2/Jig.app"
    cp ra628-B-B2/Jig-*-github/appcast.xml ra628-B-B2/Jig-*-github/Jig-*.zip "$G/feed/"; cp feed.py "$G/"; echo '{}' > "$G/ma.json"; : > "$G/cfg"
    printf 'CAU_PORT=%s\nCAU_SSH_CONG=%s\nDEVOPS_TOOL_HOME=%s/tool\nCAU_NHAT_KY=%s/nk.log\nCAU_VAI_MAC_DINH=ops\nCAU_MA_TEP=%s/ma.json\nCAU_KHOA_APP_TEP=%s/khoa-app\nCAU_SSH_DK=%s/dk\nCAU_SSH_CONFIG=%s/cfg\nJIG_KEYCHAIN_SERVICE=%s\nJIG_HIEN=1\n' \
      $CONG $SSH_CONG "$G" "$G" "$G" "$G" "$G" "$G" $ID > "$G/run/kiem-env.txt"; : > "$G/run/kiem-log.txt"
  fi
  # Ca âm: B2 đúng chứng chỉ, zip ký khoá EdDSA k2 (app mang k1.pub)
  $O genpkey -algorithm ed25519 -outform DER -out k.der || exit 3; tail -c 32 k.der | base64 > k2; rm -f k.der
  ca628 B-B2-k2 bkB bkB2 k2 200; cho '^LOI |^CHAY so=300' 30; L=$(tr '\n' ' ' < run/kiem-log.txt); sleep 3
  kiem AC-628 'B→B2 zip ký k2: báo LOI, không SAN-SANG, không cài' "$(grep -q '^LOI ' run/kiem-log.txt && ! grep -q '^SAN-SANG' run/kiem-log.txt && ! grep -q '^CHAY so=300' run/kiem-log.txt && echo 1)" "$L"
  kiem AC-628 'B→B2 zip ký k2: zip tải qua feed (lỗi là lỗi chữ ký)' "$(grep -q '^/Jig-3.0.0.zip' feed-log.txt && echo 1)" "$(tr '\n' ' ' < feed-log.txt)"
  kiem AC-628 'B→B2 zip ký k2: app vẫn là B, cầu so=200, chữ ký B còn hợp lệ' "$([ -n "$(pid_jig)" ] && [ "$($PB -c 'Print CFBundleVersion' run/Jig.app/Contents/Info.plist 2>/dev/null)" = 200 ] && [ "$(so_cau)" = 200 ] && codesign -v -R="$DRB" run/Jig.app 2>/dev/null && echo 1)" "so=$(so_cau)"
  dung_jig; dung_feed; rm -f k2
fi

if co_ca 633; then
  # Kiểm nền theo mốc (FR-299, D-121): b100 --kiem với JIG_KIEM_NEN=1, JIG_MOC đặt hai mốc +45 s và +75 s (giờ máy). Gieo JigKiemNenCuoi = bây giờ để lượt bù lúc mở
  # không gửi (đó là ca 634). Feed có bản 200 (gói đúng hàm goi của phat-hanh.sh như ca 401): AC-635 lượt nền chỉ báo (DriverThu ghi «BAO 200», trả .dismiss),
  # không tải zip, không cài; Quit Jig (SIGUSR1) rồi mở lại vẫn là bản 100. Đếm /appcast.xml theo khoảng: trước mốc 1 = 0, sau mốc 1 = 1, sau mốc 2 = 2, 30 s sau vẫn 2.
  [ -d b100/Jig.app ] || dung 1.0.0 100; [ -d b200/Jig.app ] || dung 2.0.0 200
  rm -rf ra633 feed/* "$HOME/Library/Caches/$ID"; mkdir -p ra633
  "$D/phat-hanh.sh" --goi "$X/b200/Jig.app" "$X/ra633" "$X/k1" "http://127.0.0.1:$FEED_CONG" >/dev/null || { echo "HONG AC-635 phat-hanh.sh --goi lỗi"; exit 3; }
  cp ra633/Jig-2.0.0-github/appcast.xml ra633/Jig-2.0.0-github/Jig-2.0.0.zip feed/ || exit 3
  chay_feed || { echo "HONG AC-633 không mở được server feed ở cổng $FEED_CONG"; exit 3; }
  gieo_cuoi "$(date '+%Y-%m-%d %H:%M:%S %z')"
  T0=$(date +%s); M1=$((T0+45)); M2=$((T0+75))
  THEM_ENV="JIG_KIEM_NEN=1
JIG_MOC=$(date -r $M1 +%H:%M:%S),$(date -r $M2 +%H:%M:%S)"
  chay 100
  kiem AC-633 'b100 chạy với JIG_KIEM_NEN=1, cầu lên' "$(grep -q '^CHAY so=100' run/kiem-log.txt && [ "$(so_cau)" = 100 ] && echo 1)" "$(tr '\n' ' ' < run/kiem-log.txt)"
  cho_toi $((M1-3)); A0=$(dem_appcast); cho_toi $((M1+12)); A1=$(dem_appcast); B1=$(grep -c '^BAO 200$' run/kiem-log.txt)
  cho_toi $((M2+12)); A2=$(dem_appcast); B2=$(grep -c '^BAO 200$' run/kiem-log.txt); sleep 60; A3=$(dem_appcast)
  L=$(tr '\n' ' ' < run/kiem-log.txt); FL=$(tr '\n' ' ' < feed-log.txt)
  kiem AC-633 'trước mốc 1: 0 request (vừa kiểm thì lượt bù lúc mở không gửi)' "$([ "$A0" = 0 ] && echo 1)" "appcast=$A0 | $L"
  kiem AC-633 'qua mốc 1 (+45 s): đúng 1 request appcast' "$([ "$A1" = 1 ] && echo 1)" "appcast=$A1"
  kiem AC-633 'qua mốc 2 (+75 s): đúng 1 request nữa' "$([ "$A2" = 2 ] && echo 1)" "appcast=$A2"
  kiem AC-633 '60 s sau mốc 2: không request ngoài mốc' "$([ "$A3" = 2 ] && echo 1)" "appcast=$A3 | $FL"
  kiem AC-635 'mỗi mốc báo bản mới: «BAO 200» sau mốc 1, thêm một lần sau mốc 2' "$([ "$B1" = 1 ] && [ "$B2" = 2 ] && echo 1)" "BAO=$B1,$B2 | $L"
  kiem AC-633 'kiem-log: đúng 2 lượt gửi, cả hai là «NEN moc» (không lượt kich-hoat/mo/thuc nào), 2 lượt NEN-XONG' "$([ "$(grep -c '^NEN moc' run/kiem-log.txt)" = 2 ] && [ "$(grep -c '^NEN [a-z]' run/kiem-log.txt)" = 2 ] && [ "$(grep -c '^NEN-XONG ' run/kiem-log.txt)" = 2 ] && echo 1)" "$L"
  kiem AC-635 'lượt nền không tải zip (60 s sau BAO cuối, feed-log không có .zip)' "$(! grep -q '\.zip' feed-log.txt && echo 1)" "$FL"
  kiem AC-635 'lượt nền không đi tiếp tới cài (không THAY, SAN-SANG, CHAY so=200)' "$(! grep -qE '^(THAY|SAN-SANG|CHAY so=200)' run/kiem-log.txt && echo 1)" "$L"
  # Quit Jig (SIGUSR1 của bản thử) rồi mở lại đúng run/Jig.app: Sparkle không được cài lúc thoát (bản chưa tải nên không có gì để cài).
  P=$(pid_jig); [ -n "$P" ] && kill -USR1 "$P"; for i in $(seq 1 60); do [ -z "$(pid_jig)" ] && break; sleep 0.5; done; dung_jig; sleep 5
  THEM_ENV=; open -g -n "$X/run/Jig.app"; for i in $(seq 1 30); do sleep 1; [ "$(so_cau)" = 100 ] && break; done
  kiem AC-635 'Quit rồi mở lại: vẫn bản 100 (Info.plist và /phien-ban), không tải zip' "$([ "$(so_cau)" = 100 ] && [ "$($PB -c 'Print CFBundleVersion' run/Jig.app/Contents/Info.plist 2>/dev/null)" = 100 ] && ! grep -q '\.zip' feed-log.txt && echo 1)" "so=$(so_cau) | $(tr '\n' ' ' < feed-log.txt)"
  dung_jig; dung_feed; rm -rf ra633 feed/*
fi

if co_ca 634; then
  # Kiểm bù khi mở app (FR-299, AC-634), ba mốc thật 08:00/12:00/17:30. Gieo JigKiemNenCuoi = 17:31 hôm qua (trước 08:00 thì hôm kia, để luôn lỡ ≥ 1 mốc):
  # mở app → đúng 1 request trong 30 s (lượt bù trễ ~10 s), không thêm trong CHO634 s. Đối chứng: gieo bằng bây giờ → 0 request trong 30 s.
  # Nhánh máy thức (didWakeNotification) không bắn được tự động (pmset làm ngủ cả máy chạy test): thử tay; logic chung đo ở tests/moc_kiem.swift.
  printf "$APPCAST_RONG" > feed/appcast.xml
  [ -d b100/Jig.app ] || dung 1.0.0 100; chay_feed || { echo "HONG AC-634 không mở được server feed ở cổng $FEED_CONG"; exit 3; }
  THEM_ENV="JIG_KIEM_NEN=1"; LUI=1; [ $((10#$(date +%H))) -lt 8 ] && LUI=2
  gieo_cuoi "$(date -v-${LUI}d -v17H -v31M -v0S '+%Y-%m-%d %H:%M:%S %z')"
  chay 100; sleep 30; A1=$(dem_appcast); L=$(tr '\n' ' ' < run/kiem-log.txt)
  kiem AC-634 "mở app sau khi lỡ mốc (cuối: 17:31 cách $LUI ngày): đúng 1 request trong 30 s" "$([ "$A1" = 1 ] && grep -q '^NEN mo ' run/kiem-log.txt && echo 1)" "appcast=$A1 | $L"
  sleep "${CHO634:-120}"; A2=$(dem_appcast)
  kiem AC-634 "không gửi thêm trong ${CHO634:-120} s sau đó" "$([ "$A2" = 1 ] && echo 1)" "appcast=$A2 | $(tr '\n' ' ' < run/kiem-log.txt)"
  dung_jig; : > feed-log.txt
  gieo_cuoi "$(date '+%Y-%m-%d %H:%M:%S %z')"
  chay 100; sleep 30; A3=$(dem_appcast)
  kiem AC-634 'đối chứng: vừa kiểm (cuối = bây giờ) thì mở app không gửi request trong 30 s' "$([ "$A3" = 0 ] && echo 1)" "appcast=$A3 | $(tr '\n' ' ' < run/kiem-log.txt)"
  dung_jig; dung_feed; THEM_ENV=
fi

if co_ca 636; then
  # Bản --kiem mặc định không kiểm nền (AC-636, FR-299): kiem-env có JIG_MOC (+20 s) nhưng KHÔNG có JIG_KIEM_NEN. Gieo JigKiemNenCuoi = 17:31 hôm qua (trước 08:00 thì hôm kia)
  # để nếu cổng hở thì cả lượt bù lúc mở (~10 s) lẫn mốc +20 s đều gửi. Qua mốc 15 s: 0 request /appcast.xml, không dòng «NEN», JigKiemNenCuoi giữ nguyên.
  # Đối chứng cùng gieo, cùng mốc, thêm JIG_KIEM_NEN=1: có request (ca đo được request khi cổng mở). Bản --fork (không SUFeedURL) không mở ở đây:
  # chạy fork đụng cổng 8311, ~/.config/jig-fork và Keychain vn.jig.fork thật; Info.plist fork đo ở ca 400, cổng trong mã ở tests/bat_bien.py AC-636.
  printf "$APPCAST_RONG" > feed/appcast.xml
  [ -d b100/Jig.app ] || dung 1.0.0 100; chay_feed || { echo "HONG AC-636 không mở được server feed ở cổng $FEED_CONG"; exit 3; }
  LUI=1; [ $((10#$(date +%H))) -lt 8 ] && LUI=2; CU="$(date -v-${LUI}d -v17H -v31M -v0S '+%Y-%m-%d %H:%M:%S %z')"
  gieo_cuoi "$CU"; C0=$(defaults read $ID JigKiemNenCuoi 2>/dev/null)
  T0=$(date +%s); M1=$((T0+20)); THEM_ENV="JIG_MOC=$(date -r $M1 +%H:%M:%S)"
  chay 100; cho_toi $((M1+15)); A1=$(dem_appcast); L=$(tr '\n' ' ' < run/kiem-log.txt)
  kiem AC-636 'b100 --kiem có JIG_MOC, không JIG_KIEM_NEN: cầu lên' "$(grep -q '^CHAY so=100' run/kiem-log.txt && [ "$(so_cau)" = 100 ] && echo 1)" "$L"
  kiem AC-636 'không JIG_KIEM_NEN: qua mốc +20 s (và lượt bù lúc mở) 0 request appcast, không dòng NEN, JigKiemNenCuoi giữ nguyên' "$([ "$A1" = 0 ] && ! grep -q '^NEN' run/kiem-log.txt && [ "$(defaults read $ID JigKiemNenCuoi 2>/dev/null)" = "$C0" ] && echo 1)" "appcast=$A1 | $L | $(tr '\n' ' ' < feed-log.txt)"
  dung_jig; : > feed-log.txt
  gieo_cuoi "$CU"; T0=$(date +%s); M1=$((T0+20)); THEM_ENV="JIG_KIEM_NEN=1
JIG_MOC=$(date -r $M1 +%H:%M:%S)"
  chay 100; cho_toi $((M1+15)); A2=$(dem_appcast); L=$(tr '\n' ' ' < run/kiem-log.txt)
  kiem AC-636 'đối chứng JIG_KIEM_NEN=1, cùng gieo và mốc: có request appcast và dòng NEN' "$([ "${A2:-0}" -ge 1 ] && grep -q '^NEN [a-z]' run/kiem-log.txt && echo 1)" "appcast=$A2 | $L"
  dung_jig; dung_feed; THEM_ENV=
fi

if co_ca 638; then
  # Ngoại lệ của Sparkle (AC-638, FR-299). Feed có bản 200 (gói như ca 633). Hai lượt mở b100 --kiem với JIG_KIEM_NEN=1, mốc JIG_MOC theo giờ máy.
  # Lượt 1: SUSkippedVersion=200 (người dùng đã Skip 200). Qua mốc: vẫn đúng 1 request appcast, nhưng không «BAO 200» (không hộp), mốc xong (NEN-XONG).
  # Lượt 2: SUSkippedVersion=150. Qua mốc 1: «BAO 200» (bản cao hơn bản đã Skip vẫn báo). Rồi bấm Check for Updates… (SIGUSR2) với JIG_GIU_HOP=1: hộp bấm tay
  #   giữ mở («HOP 200», sessionInProgress). Qua mốc 2 khi hộp còn mở: không request nào, kiem-log «NEN-BAN moc», JigKiemNenCuoi ghi ≥ mốc 2 (mốc coi như xong).
  # Nhánh đang cài từ tệp (phucVu != nil) đo ở tests/moc_kiem.swift; mở .jigupdate cũng giữ sessionInProgress nên e2e không tách được hai điều kiện.
  [ -d b100/Jig.app ] || dung 1.0.0 100; [ -d b200/Jig.app ] || dung 2.0.0 200
  rm -rf ra638 feed/* "$HOME/Library/Caches/$ID"; mkdir -p ra638
  "$D/phat-hanh.sh" --goi "$X/b200/Jig.app" "$X/ra638" "$X/k1" "http://127.0.0.1:$FEED_CONG" >/dev/null || { echo "HONG AC-638 phat-hanh.sh --goi lỗi"; exit 3; }
  cp ra638/Jig-2.0.0-github/appcast.xml ra638/Jig-2.0.0-github/Jig-2.0.0.zip feed/ || exit 3
  chay_feed || { echo "HONG AC-638 không mở được server feed ở cổng $FEED_CONG"; exit 3; }
  gio() { date -r "$1" +%H:%M:%S; }
  cuoi_epoch() { date -j -f '%Y-%m-%d %H:%M:%S %z' "$(defaults read $ID JigKiemNenCuoi 2>/dev/null)" +%s 2>/dev/null || echo 0; }

  defaults write $ID SUSkippedVersion -string 200; gieo_cuoi "$(date '+%Y-%m-%d %H:%M:%S %z')"
  T0=$(date +%s); M1=$((T0+45)); THEM_ENV="JIG_KIEM_NEN=1
JIG_MOC=$(gio $M1)"
  chay 100
  cho_toi $((M1-3)); A0=$(dem_appcast); cho_toi $((M1+12)); cho '^NEN-XONG ' 20; A1=$(dem_appcast); L=$(tr '\n' ' ' < run/kiem-log.txt)
  kiem AC-638 'đã Skip 200: trước mốc 0 request, qua mốc đúng 1 request appcast' "$([ "$A0" = 0 ] && [ "$A1" = 1 ] && echo 1)" "appcast=$A0,$A1 | $L"
  kiem AC-638 'đã Skip 200: lượt mốc xong mà không «BAO 200», không tải zip, không cài' "$(grep -q '^NEN moc' run/kiem-log.txt && grep -q '^NEN-XONG ' run/kiem-log.txt && ! grep -q '^BAO 200$' run/kiem-log.txt && ! grep -qE '^(THAY|SAN-SANG|HOP)' run/kiem-log.txt && ! grep -q '\.zip' feed-log.txt && echo 1)" "$L | $(tr '\n' ' ' < feed-log.txt)"
  dung_jig; : > feed-log.txt

  defaults write $ID SUSkippedVersion -string 150; gieo_cuoi "$(date '+%Y-%m-%d %H:%M:%S %z')"
  T0=$(date +%s); M1=$((T0+45)); M2=$((T0+100)); THEM_ENV="JIG_KIEM_NEN=1
JIG_GIU_HOP=1
JIG_MOC=$(gio $M1),$(gio $M2)"
  chay 100
  cho_toi $((M1+12)); cho '^NEN-XONG ' 20; A1=$(dem_appcast); L=$(tr '\n' ' ' < run/kiem-log.txt)
  kiem AC-638 'Skip 150, feed có 200: qua mốc 1 đúng 1 request và «BAO 200» (bản cao hơn bản đã Skip vẫn báo)' "$([ "$A1" = 1 ] && [ "$(grep -c '^BAO 200$' run/kiem-log.txt)" = 1 ] && echo 1)" "appcast=$A1 | $L"
  P=$(pid_jig); [ -n "$P" ] && kill -USR2 "$P"; cho '^HOP 200$' 25; AB=$(dem_appcast); L=$(tr '\n' ' ' < run/kiem-log.txt)
  kiem AC-638 'bấm Check for Updates…: 1 request nữa, hộp «HOP 200» giữ mở trước mốc 2' "$([ "$AB" = 2 ] && grep -q '^HOP 200$' run/kiem-log.txt && [ "$(date +%s)" -lt $((M2-3)) ] && echo 1)" "appcast=$AB | $L"
  cho_toi $((M2+15)); A2=$(dem_appcast); C2=$(cuoi_epoch); L=$(tr '\n' ' ' < run/kiem-log.txt)
  kiem AC-638 'qua mốc 2 khi hộp bấm tay còn mở: không request, «NEN-BAN moc», không lượt nền thứ hai' "$([ "$A2" = 2 ] && grep -q '^NEN-BAN moc$' run/kiem-log.txt && [ "$(grep -c '^NEN [a-z]' run/kiem-log.txt)" = 1 ] && [ "$(grep -c '^BAO 200$' run/kiem-log.txt)" = 1 ] && echo 1)" "appcast=$A2 | $L | $(tr '\n' ' ' < feed-log.txt)"
  kiem AC-638 'mốc 2 bận vẫn tính là đã kiểm: JigKiemNenCuoi ≥ mốc 2' "$([ "$C2" -ge "$M2" ] && echo 1)" "cuoi=$C2 moc2=$M2 ($(defaults read $ID JigKiemNenCuoi 2>&1))"
  dung_jig; dung_feed; THEM_ENV=; defaults delete $ID SUSkippedVersion 2>/dev/null; rm -rf ra638 feed/*
fi

# Dọn ngay để chấm (trap vẫn gọi lại, vô hại): không còn keychain hay chứng chỉ thử, danh sách keychain như trước.
don; trap - EXIT
DS1=(); while IFS= read -r l; do l=${l#*\"}; DS1+=("${l%\"}"); done < <(security list-keychains -d user)
if [ "$GIU" = 1 ]; then
  kiem AC-629 'GIU=1: giữ keychain thử ngoài danh sách tìm kiếm, danh sách keychain của user như trước' "$([ -e "$KC" ] && [ "${DS1[*]}" = "${DS0[*]}" ] && echo 1)" "${DS1[*]}"
  echo "GIU  thư mục: $G"
  echo "GIU  bundle id: $ID; B (so 200, chứng chỉ \"$CN\", sha1 $SHA1) ở $G/run/Jig.app; B2 (so 300) ở $G/B2/Jig.app; keychain $KC (mật khẩu trong $KYD/mat-khau-thu)"
  echo "GIU  mở feed:   python3 -I $G/feed.py $G/feed $G/feed-log.txt $FEED_CONG &"
  echo "GIU  mở B:      open -n $G/run/Jig.app   (rồi Jig > Check for Updates… để lên B2)"
  echo "GIU  dọn:       bash $G/don.sh"
  [ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong
fi
[ -e "$G/don.sh" ] && echo "chú ý: còn bản giữ của lượt GIU=1 trước, dọn bằng: bash $G/don.sh"
kiem AC-628 'dọn: keychain thử đã xoá, danh sách keychain của user như trước, không còn chứng chỉ thử trong danh sách' "$([ ! -e "$KC" ] && [ ! -e "$KYD" ] && [ "${DS1[*]}" = "${DS0[*]}" ] && [ -z "$(security find-certificate -a -c "$CN" 2>/dev/null)" ] && echo 1)" "${DS1[*]}"

[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong
