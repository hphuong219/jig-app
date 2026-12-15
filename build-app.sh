#!/bin/zsh
# build-app.sh — chạy TRÊN MAC: dựng "Jig.app" ở build/. Thêm --cai để chép vào /Applications. Thêm --kiem để dựng bản test.
# --fork: dựng "jig-fork.app" chạy song song với Jig thật để nghiệm thu: cổng, dữ liệu, nhật ký, mục Keychain riêng (LSEnvironment). Dùng chung với Jig: ~/.aws, ~/.ssh, repo GitLab, Jenkins, Argo thật.
set -eu
# Dựng ở build/tam rồi tráo: app đang chạy có thể đọc tệp trong build/, không được để thư mục đó trống lúc biên dịch.
D=${0:A:h}; cd "$D"; TEN="Jig"; FORK=0; [[ " $* " == *" --fork "* ]] && { FORK=1; TEN="jig-fork" }; A="build/tam/$TEN.app"; C="$A/Contents"
# D-90, FR-250: feed viết cứng. Chỉ bản --kiem đổi được feed bằng JIG_FEED (e2e trỏ server cục bộ); bản phát hành không có đường nào đổi bằng biến môi trường.
FEED=https://github.com/hphuong219/jig-app/releases/latest/download/appcast.xml
CO=(); PUB=$(<app/capnhat.pub); ID=vn.classforme.jig; [[ " $* " == *" --kiem "* ]] && { CO=(-D KIEM); PUB=${JIG_PUB:-$PUB}; ID=${JIG_ID:-$ID}; FEED=${JIG_FEED:-$FEED}; }
(( FORK )) && ID=vn.jig.fork  # AC-464: cũng là tên dịch vụ Keychain của fork (LSEnvironment bên dưới); token của tên cũ không chuyển
# FR-293, FR-297 (AC-626): ký bằng chứng chỉ tự ký cố định để DR là `certificate leaf` (TCC giữ quyền qua các bản), không phải cdhash.
# Bản phát hành lấy tên identity từ JIG_KY hoặc ~/.config/jig/ky-ten, thiếu thì dừng (không rơi về ad-hoc). --kiem và --fork ad-hoc trừ khi đặt JIG_KY.
# JIG_KY_KEYCHAIN: keychain riêng chứa chứng chỉ (vd jig-ky.keychain-db). Không --options runtime, không entitlements: không Team ID thì library validation chặn Sparkle.
KY=${JIG_KY:-}; KC=()
if [[ -z $KY && " $* " != *" --kiem "* ]] && (( ! FORK )); then
  [ -f "$HOME/.config/jig/ky-ten" ] && KY=$(tr -d '\n' < "$HOME/.config/jig/ky-ten")
  [ -n "$KY" ] || { print -u2 "Error: no signing identity. Set JIG_KY or write the certificate name to ~/.config/jig/ky-ten (CONTRIBUTING.md §5). Release builds are never ad-hoc signed."; exit 1; }
fi
if [[ -n $KY && -n ${JIG_KY_KEYCHAIN:-} ]]; then KC=${JIG_KY_KEYCHAIN}; [[ $KC == */* ]] && KC=${KC:A} || KC=$HOME/Library/Keychains/$KC; KC=(--keychain "$KC"); fi
PB=${JIG_PHIEN_BAN:-$(<VERSION)}; SO=${JIG_SO:-$(date +%Y%m%d%H%M%S)}  # có giây: Sparkle so bằng số này, hai bản cùng phút sẽ bị coi là một
# Sparkle không nằm trong repo: tải đúng bản đã ghim, sai SHA-256 thì dừng.
SP_BAN=2.10.1; SP_SHA=1a856d2a9edb8e628de88121d7be04cf0e2167f8641650b78fca00b14244cf27; SP=$HOME/.cache/jig/sparkle-$SP_BAN
if [ ! -d "$SP/Sparkle.framework" ]; then
  mkdir -p "$SP"; curl -fsSL "https://github.com/sparkle-project/Sparkle/releases/download/$SP_BAN/Sparkle-$SP_BAN.tar.xz" -o "$SP/s.tar.xz"
  [ "$(shasum -a 256 "$SP/s.tar.xz" | cut -d' ' -f1)" = "$SP_SHA" ] || { rm -rf "$SP"; print -u2 "Sparkle download does not match the pinned SHA-256."; exit 1; }
  tar -xJf "$SP/s.tar.xz" -C "$SP"; rm -f "$SP/s.tar.xz"
fi
rm -rf build/tam; mkdir -p "$C/MacOS" "$C/Resources/cau" "$C/Frameworks"
swiftc -O -swift-version 5 -target arm64-apple-macos13.0 "${CO[@]}" -F "$SP" -framework Sparkle -framework Cocoa -framework WebKit -framework LocalAuthentication -framework UserNotifications -lsqlite3 -Xlinker -rpath -Xlinker @executable_path/../Frameworks app/main.swift -o "$C/MacOS/$TEN"
ditto "$SP/Sparkle.framework" "$C/Frameworks/Sparkle.framework"
cp devops_cau.py devops_xuat.py jenkins_cfm.py doi_chieu_env.py kiem_env.py khuon_env.py doc_env_node.py quet_kha_nang.py jig_check.py jig_mr.py argo_sso.py argo_token.py argo_login.cjs keychain.py jig_cfg.py jig_move.py do_may.py to_chuc.py du_an.py cai_dat.py shell.html ssh_cm.js "$C/Resources/cau/"
mkdir -p "$C/Resources/cau/bin"; cp bin/jig "$C/Resources/cau/bin/"  # FR-97: `jig check` chạy ngoài app, cạnh jig_check.py
# Skill vào app để máy mới khỏi chép folder. Nguồn là bo-skill/ trong repo (1.21): máy dựng nào cũng ra cùng một bản, không đọc
# ~/Documents của máy dựng. Ở mã nguồn skill không nằm ở skills/ (IN_APP của jig_cfg), nên cầu thử chạy từ repo không có skill thật.
# Chỉ chép mã và tài liệu theo tên đuôi.
SK=bo-skill
for s in argo aws-sm jenkins; do
  py=("$SK/$s/scripts/"*.py(N)); (( ${#py} )) || { print -u2 "Error: $SK/$s has no scripts."; exit 1 }
  mkdir -p "$C/Resources/cau/skills/$s/scripts" "$C/Resources/cau/skills/$s/references"
  cp "$SK/$s/scripts/"*.py "$C/Resources/cau/skills/$s/scripts/"
  for f in "$SK/$s/references/"*.md(N); do cp "$f" "$C/Resources/cau/skills/$s/references/"; done
done
mkdir -p "$C/Resources/cau/bo-mau"; cp bo-mau/*.postman_collection.json bo-mau/*.env.json "$C/Resources/cau/bo-mau/"
# FR-215: phần chung ui/ (theme, component, helper chung.js của 1.22, CSS và JS chung của bốn trang Công cụ). Trang tham khảo của ui/ chỉ dùng khi phát triển, không vào gói.
# FR-167, FR-169 (Midnight): theme/midnight.css, ui.css, module jig.js và brand.js (cầu phục vụ /ui/jig.js, /ui/brand.js). F-L2 (theme Frost): theme-dau.js, script đầu <head> mọi trang (cau/pages.py đọc lúc khởi động, thiếu là cầu không lên).
mkdir -p "$C/Resources/cau/ui/theme"; cp ui/token.css ui/thanh-phan.css ui/trang.css ui/chung.js ui/cong-cu.css ui/cong-cu.js ui/ui.css ui/jig.js ui/brand.js ui/theme-dau.js "$C/Resources/cau/ui/"; cp ui/theme/*.css "$C/Resources/cau/ui/theme/"
# Gói cầu (ADR-2, FR-215): lõi cau/, màn man/<màn>/ (cau/ và trang/: HTML, CSS, JS, module SSH theo THU_TU, cửa sổ phụ tach/, xterm.js vendor kèm giấy phép MIT),
# client theo nguồn nguon/<nguồn>/. Chỉ mã và trang: không tests/, README.md, TESTS (danh sách test hợp đồng của nguon/), __pycache__.
mkdir -p "$C/Resources/cau/cau"; cp cau/*.py "$C/Resources/cau/cau/"
rsync -a --exclude tests/ --exclude __pycache__/ --exclude README.md --exclude TESTS man nguon "$C/Resources/cau/"
# Terminal pty (ADR-1): bộ gõ cho trang SSH; cầu phục vụ ở /ssh/terminal_ime.js (vendor ở man/ssh/trang/vendor, phục vụ ở /ssh/vendor/)
mkdir -p "$C/Resources/cau/app"; cp app/terminal_ime.js "$C/Resources/cau/app/"
cp app/terminal_ime.js app/phim.js "$C/Resources/"
if [ ! -f build/AppIcon.icns ]; then
  swift app/icon.swift build/tam/i.png; I=build/tam/AppIcon.iconset; mkdir -p "$I"
  for s in 16 32 128 256 512; do sips -z $s $s build/tam/i.png --out "$I/icon_${s}x${s}.png" >/dev/null; sips -z $((s*2)) $((s*2)) build/tam/i.png --out "$I/icon_${s}x${s}@2x.png" >/dev/null; done
  iconutil -c icns "$I" -o build/AppIcon.icns
fi
cp build/AppIcon.icns "$C/Resources/"
cat > "$C/Info.plist" <<X
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>$TEN</string><key>CFBundleDisplayName</key><string>$TEN</string>
  <key>CFBundleIdentifier</key><string>$ID</string><key>CFBundleExecutable</key><string>$TEN</string>
  <key>CFBundleIconFile</key><string>AppIcon</string><key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>$PB</string><key>CFBundleVersion</key><string>$SO</string>
  <key>SUPublicEDKey</key><string>$PUB</string><key>SUEnableAutomaticChecks</key><false/><key>SUVerifyUpdateBeforeExtraction</key><true/>
  <key>SUFeedURL</key><string>$FEED</string><key>SUAllowsAutomaticUpdates</key><false/>
  <key>CFBundleDocumentTypes</key><array><dict><key>CFBundleTypeName</key><string>Jig Update</string><key>CFBundleTypeRole</key><string>Viewer</string><key>LSHandlerRank</key><string>Owner</string><key>LSItemContentTypes</key><array><string>vn.classforme.jig.update</string></array></dict></array>
  <key>UTExportedTypeDeclarations</key><array><dict><key>UTTypeIdentifier</key><string>vn.classforme.jig.update</string><key>UTTypeDescription</key><string>Jig Update</string><key>UTTypeConformsTo</key><array><string>public.data</string></array><key>UTTypeTagSpecification</key><dict><key>public.filename-extension</key><array><string>jigupdate</string></array></dict></dict></array>
  <key>LSMinimumSystemVersion</key><string>13.0</string><key>NSHighResolutionCapable</key><true/>
  <key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
  <key>NSDocumentsFolderUsageDescription</key><string>Copies your Jig data from ~/Documents/devops-tool-skill once. Jig does not change that folder.</string>
  <key>NSDownloadsFolderUsageDescription</key><string>Saves files downloaded from SSH hosts.</string>
</dict></plist>
X
if (( FORK )); then
  P="$C/Info.plist"; PB=/usr/libexec/PlistBuddy; F="$HOME/.config/jig-fork"; mkdir -p "$F/tmux"; chmod 700 "$F" "$F/tmux"
  $PB -c "Delete :CFBundleDocumentTypes" -c "Delete :UTExportedTypeDeclarations" -c "Delete :SUFeedURL" -c "Add :LSEnvironment dict" "$P"  # tệp .jigupdate vẫn mở bằng Jig thật; fork không đọc appcast của Jig thật
  for kv in CAU_PORT=8311 CAU_SSH_CONG=8313 JIG_KEYCHAIN_SERVICE=vn.jig.fork "DEVOPS_TOOL_HOME=$HOME/Library/Application Support/jig-fork/devops" \
    CAU_MA_TEP=$F/ma.json CAU_TO_CHUC_TEP=$F/to-chuc.json CAU_AWS_ENV_TEP=$F/aws-env.json CAU_CONG_CU_TEP=$F/cong-cu.json CAU_KHOA_APP_TEP=$F/cau-app.khoa \
    CAU_SETUP_TEP=$F/setup.json CAU_API_TEP=$F/api.json CAU_XUAT_TEP=$F/xuat.json CAU_DEVOPS_RA=$F/devops.json CAU_SSH_DK=$F/ssh \
    CAU_ARGO_TOKEN=$F/argo-nonprod.token CAU_HOI_THU_MUC=$F/ask-claude CAU_NGUON=$HOME/.cache/jig-fork/nguon CAU_NHAT_KY=$HOME/Library/Logs/jig-fork.log \
    CAU_THAO_TAC=$HOME/Library/Logs/jig-fork-thao-tac.jsonl CAU_LOI_TEP=$HOME/Library/Logs/jig-fork.err TMUX_TMPDIR=$F/tmux; do
    $PB -c "Add :LSEnvironment:${kv%%=*} string ${kv#*=}" "$P"
  done
fi
# codesign chỉ tìm identity trong danh sách keychain của user, --keychain không đủ: thêm keychain riêng tạm thời, trả danh sách cũ khi thoát.
if (( ${#KC} )); then
  DS=("${(@f)$(security list-keychains -d user | sed -e 's/^ *"//' -e 's/"$//')}")
  (( ${DS[(Ie)$KC[2]]} )) || { trap 'security list-keychains -d user -s "${DS[@]}"' EXIT; security list-keychains -d user -s "$KC[2]" "${DS[@]}"; }
fi
codesign --force --deep --timestamp=none -s "${KY:--}" "${KC[@]}" "$A"  # --deep ký lại Sparkle.framework, Autoupdate, Updater.app, XPCServices bằng cùng leaf, bỏ Team ID và cờ runtime của bản Sparkle tải về
rm -rf "build/$TEN.app"; mv "$A" "build/$TEN.app"; A="build/$TEN.app"
rm -rf build/tam
du -sh "$A" | cut -f1 | sed 's/^/Size: /'
# Cài xong thì bỏ bản trong build/: để lại thì Spotlight và Launch Services dễ mở nhầm bản đó.
if [[ " $* " == *" --cai "* ]]; then ditto "$A" "/Applications/$TEN.app"; rm -rf "$A"; echo "Installed: /Applications/$TEN.app"; else echo "Built: $D/$A"; fi
