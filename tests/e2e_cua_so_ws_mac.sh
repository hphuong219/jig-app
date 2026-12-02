#!/bin/bash
# FR-137 (AC-208): workspace ở cửa sổ riêng, trên WebKit thật với đúng lớp App của app/main.swift. Chạy trên Mac, không cần cầu: cầu giả và trang giả ở
# tests/e2e_cua_so_ws.cjs. Không mở Jig.app, không chạm cầu 8301, Keychain, clipboard, thông báo hay cửa sổ của người dùng (tests/wk_cua_so_ws.swift).
# Hai lượt: kho tạm (đủ phép), rồi kho ghi đĩa như app thật (chỉ sự kiện storage, E2E_CHI_KHO=1).
#   T=<thư mục thử> /bin/bash tests/e2e_cua_so_ws_mac.sh
set -e
D=$(cd "$(dirname "$0")/.." && pwd); T=${T:-$(mktemp -d /tmp/jig-cua-so-ws.XXXXXX)}; W=$T/wk; TEN=jig-e2e-cua-so-ws; rm -rf "$W"; mkdir -p "$W" "$W/tai"
SP=$HOME/.cache/jig/sparkle-2.10.1
if [ -z "$BO_BIEN_DICH" ] && [ -d "$SP/Sparkle.framework" ]; then
  for co in "" "-D KIEM"; do
    swiftc -typecheck -swift-version 5 -target arm64-apple-macos13.0 $co -F "$SP" "$D/app/main.swift" && echo "ok   AC-208 app/main.swift biên dịch được ${co:-(bản phát hành)}" || { echo "HONG AC-208 app/main.swift không biên dịch được ${co:-(bản phát hành)}"; exit 1; }
  done
fi
# Cắt phần khởi động, thay mọi thứ chạm máy người dùng. Thiếu chỗ nào là dừng: không bao giờ chạy với hộp thoại, Keychain hay clipboard thật.
sed -e '/^let app = NSApplication\.shared$/,$d' -e '/^import Sparkle$/d' -e '/^import UserNotifications$/d' \
  -e 's/NSAlert()/AlertGia()/g' -e 's/NSOpenPanel()/PanelGia()/g' -e 's/NSWorkspace\.shared/WorkspaceGia.shared/g' -e 's/LAContext()/LaGia()/g' -e 's/SecItemCopyMatching(/secGia(/g' \
  -e 's/NSPasteboard\.general/CLIP/g' -e 's/NSApp\.activate(ignoringOtherApps: true)/kichHoatGia()/g' -e 's/NSApp\.keyWindow/CuaSoThu.key/g' -e 's/NSWindow(contentRect/CuaSoThu(contentRect/g' \
  -e 's/final class NSWindowWs: NSWindow {/final class NSWindowWs: CuaSoThu {/' -e 's/s\.reply(toApplicationShouldTerminate:/thoatGia(toApplicationShouldTerminate:/g' \
  -e 's/let cfg = WKWebViewConfiguration()/let cfg = cauHinhThu()/g' -e 's/FileManager\.default\.urls(for: \.downloadsDirectory, in: \.userDomainMask)\[0\]/URL(fileURLWithPath: ProcessInfo.processInfo.environment["E2E_TAI"]!)/' \
  -e 's/DistributedNotificationCenter\.default()\.post(name: \.init("com\.apple\.DownloadFileFinished"), object: u\.path)/taiXongGia(u.path)/' \
  -e 's#NSHomeDirectory() + "/Library/Application Support/Google/Chrome"#"/khong-co"#' "$D/app/main.swift" > "$W/main.swift"
echo 'chayThu()' >> "$W/main.swift"
if grep -nE 'NSAlert\(|NSOpenPanel\(|NSWorkspace\.shared|LAContext\(|SecItemCopyMatching|NSPasteboard\.general|NSApp\.activate|NSApp\.keyWindow|[^a-zA-Z]NSWindow\(|: NSWindow \{|\.reply\(toApp|= WKWebViewConfiguration\(|downloadsDirectory|DistributedNotification|Google/Chrome"|^import (Sparkle|UserNotifications)|app\.run\(' "$W/main.swift"; then echo "HONG AC-208 còn chỗ chạm máy người dùng, không chạy"; exit 3; fi
cp "$D/tests/wk_cua_so_ws.swift" "$W/lai.swift"; cp "$D/app/phim.js" "$W/"  # app nạp phim.js từ cạnh tệp chạy
swiftc -swift-version 5 -framework Cocoa -framework WebKit -framework LocalAuthentication -framework Security -lsqlite3 "$W/main.swift" "$W/lai.swift" -o "$W/$TEN" 2> "$W/swiftc.log" || { echo "HONG AC-208 không dựng được bộ lái"; grep error "$W/swiftc.log"; exit 3; }
# Bộ lái không có bundle: tên tiến trình là miền UserDefaults và tên thư mục kho. Xoá đúng các chỗ mang tên đó.
don() { /usr/bin/defaults delete $TEN >/dev/null 2>&1 || :; for x in Caches HTTPStorages WebKit; do rm -rf "${HOME:?}/Library/$x/$TEN"; done; rm -f "$HOME/Library/Preferences/$TEN.plist"; }
trap don EXIT; don
export WK="$W/$TEN" T E2E_TAI="$W/tai" CAU_KHOA_APP_TEP="$W/khoa" CAU_CONG_CU_TEP="$W/cong-cu.json" MA=0
/opt/homebrew/bin/node "$D/tests/e2e_cua_so_ws.cjs" || MA=$?
[ -n "$BO_KHO_BEN" ] || { echo "== kho ghi đĩa"; E2E_KHO=ben E2E_CHI_KHO=1 /opt/homebrew/bin/node "$D/tests/e2e_cua_so_ws.cjs" || MA=$?; CAU_PORT=1 "$WK" xoa-kho >/dev/null 2>&1 || :; }
exit $MA
