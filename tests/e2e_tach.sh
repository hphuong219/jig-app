#!/bin/bash
# Dựng bộ lái hai cửa sổ (tests/wk_tach.swift + đoạn xem-truoc, cua-so-tach cắt từ app/main.swift) rồi đo FR-90 (AC-186, AC-187).
# Chạy trên Mac, cầu thử đã mở (tests/e2e_thu.sh), Host "srv" trỏ sshd thử.
# T=<thư mục thử> E2E_URL=http://127.0.0.1:<cổng>/ SSH_THU=<ssh thử> ANH=<thư mục ảnh> tests/e2e_tach.sh
set -e
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-tach; mkdir -p "$W"
# Cả app/main.swift phải biên dịch được (bản phát hành và bản --kiem), không chỉ đoạn bộ lái ghép vào. Sparkle lấy ở chỗ build-app.sh đã tải.
SP=$HOME/.cache/jig/sparkle-2.10.1
if [ -d "$SP/Sparkle.framework" ]; then
  for co in "" "-D KIEM"; do
    swiftc -typecheck -swift-version 5 -target arm64-apple-macos13.0 $co -F "$SP" "$D/app/main.swift" && echo "ok   AC-186 app/main.swift biên dịch được ${co:-(bản phát hành)}" || echo "HONG AC-186 app/main.swift không biên dịch được ${co:-(bản phát hành)}"
  done
else echo "KHONG-DO app/main.swift: chưa có Sparkle ở $SP"; fi
{ echo 'import Cocoa'; echo 'import WebKit'; sed -n '/MARK: xem-truoc/,/MARK: het-xem-truoc/p' "$D/app/main.swift"; sed -n '/MARK: cua-so-tach/,/MARK: het-cua-so-tach/p' "$D/app/main.swift"; } > "$W/app.swift"
# Tên tiến trình là miền UserDefaults của bộ lái (khung nhớ theo tab): riêng cho e2e, xoá khi xong.
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$D/tests/wk_tach.swift" "$W/app.swift" -o "$W/jig-e2e-tach"
trap '/usr/bin/defaults delete jig-e2e-tach >/dev/null 2>&1 || :' EXIT
/usr/bin/defaults delete jig-e2e-tach >/dev/null 2>&1 || :
WK=$W/jig-e2e-tach /opt/homebrew/bin/node "$D/tests/e2e_tach.cjs"
