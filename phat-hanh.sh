#!/bin/bash
# phat-hanh.sh: dựng bản mới theo tệp VERSION, ra hai tệp ở ~/Downloads trên Mac: Jig-x.y.z.jigupdate để gửi cho người đã có Jig, Jig-x.y.z.dmg cho người mới.
# Chạy từ .203 hoặc trên Mac. Khoá ký chỉ nằm trên Mac, ở ~/.config/jig, không vào repo, mất khoá thì mọi người phải cài lại bằng DMG.
# Dùng: ./phat-hanh.sh        |  ./phat-hanh.sh --goi <Jig.app> <thư mục ra> <tệp khoá>   chỉ đóng gói, cho test
set -euo pipefail
D="$(cd "$(dirname "$0")" && pwd)"
if [ "$(uname)" != Darwin ]; then
  TS=${JIG_TS:-$HOME/projects/phuonglh/.tailscale}; E="ssh -F $TS/ssh_config -o BatchMode=yes"
  # --force: thư mục bên Mac được thay bằng symlink (như .bmv thành link tới .shield) thì rsync xoá được thư mục cũ dù còn tệp. Không có --delete: tệp chỉ có trên Mac vẫn giữ.
  rsync -az --force --exclude .git --exclude node_modules --exclude __pycache__ --exclude build -e "$E" "$D/" mac:cfm-devops-console/
  exec $E mac 'cfm-devops-console/phat-hanh.sh'
fi
SIGN=$HOME/.cache/jig/sparkle-2.10.1/bin/sign_update
goi() { # app, thư mục ra, khoá
  local A=$1 RA=$2 K=$3 T PB SO LEN SIG; T=$(mktemp -d)
  PB=$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$A/Contents/Info.plist"); SO=$(/usr/libexec/PlistBuddy -c 'Print CFBundleVersion' "$A/Contents/Info.plist")
  ditto -c -k --sequesterRsrc --keepParent "$A" "$T/Jig-$PB.zip"
  SIG=$("$SIGN" -f "$K" -p "$T/Jig-$PB.zip"); LEN=$(stat -f %z "$T/Jig-$PB.zip")
  cat > "$T/appcast.xml" <<X
<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:sparkle="http://www.andymatuschak.org/xml-namespaces/sparkle"><channel><title>Jig</title>
<item><title>$PB</title><sparkle:version>$SO</sparkle:version><sparkle:shortVersionString>$PB</sparkle:shortVersionString><sparkle:minimumSystemVersion>13.0</sparkle:minimumSystemVersion>
<enclosure url="Jig-$PB.zip" length="$LEN" type="application/octet-stream" sparkle:edSignature="$SIG"/></item></channel></rss>
X
  (cd "$T" && zip -q -0 "$RA/Jig-$PB.jigupdate" appcast.xml "Jig-$PB.zip"); rm -rf "$T"; echo "$RA/Jig-$PB.jigupdate"
}
if [ "${1:-}" = --goi ]; then goi "$2" "$3" "$4"; exit 0; fi
cd "$D"; V=$(<VERSION); RA=$HOME/Downloads; K=$HOME/.config/jig/capnhat-ed25519.key
[ -f "$K" ] || { echo "Missing signing key: $K" >&2; exit 1; }
[ "$(<"$HOME/.config/jig/capnhat-ed25519.pub")" = "$(<app/capnhat.pub)" ] || { echo "app/capnhat.pub does not match the signing key." >&2; exit 1; }
[ ! -e "$RA/Jig-$V.jigupdate" ] || { echo "Jig-$V.jigupdate already exists. Raise VERSION first." >&2; exit 1; }
"$D/xoa-cu.sh"  # FR-215: thư mục dựng nhận mã bằng rsync không --delete, xoá chỗ cũ của tệp đã dời trước khi build-app.sh chép cau/*.py
zsh build-app.sh; A=build/Jig.app; find "$A" -name __pycache__ -prune -exec rm -rf {} +; codesign --verify --deep "$A"
[ -f "$A/Contents/Resources/cau/skills/jenkins/scripts/jenkins.py" ] && [ -f "$A/Contents/Resources/cau/skills/aws-sm/scripts/aws_sm.py" ] && [ -f "$A/Contents/Resources/cau/skills/argo/scripts/argo.py" ] || { echo "Build has no bundled skills." >&2; exit 1; }
[ -z "$(find "$A" -name 'devops.env*' -o -name 'aws_secrets_*')" ] || { echo "Build holds a secret file." >&2; exit 1; }
goi "$PWD/$A" "$RA" "$K"
T=$(mktemp -d); ditto "$A" "$T/Jig.app"; ln -s /Applications "$T/Applications"; cp app/Read-first.txt "$T/Read first.txt"
hdiutil create -quiet -volname Jig -srcfolder "$T" -format UDZO -fs HFS+ "$RA/Jig-$V.dmg"; hdiutil verify -quiet "$RA/Jig-$V.dmg"; rm -rf "$T" "$A"; echo "$RA/Jig-$V.dmg"
