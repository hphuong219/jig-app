#!/bin/bash
# phat-hanh.sh: dựng bản mới theo tệp VERSION, ra hai tệp ở ~/Downloads trên Mac: Jig-x.y.z.jigupdate để gửi cho người đã có Jig, Jig-x.y.z.dmg cho người mới.
# Chạy từ .203 hoặc trên Mac. Khoá ký chỉ nằm trên Mac, ở ~/.config/jig, không vào repo, mất khoá thì mọi người phải cài lại bằng DMG.
# Dùng: ./phat-hanh.sh        |  ./phat-hanh.sh --goi <Jig.app> <thư mục ra> <tệp khoá> [url gốc] [tệp ghi chú]   chỉ đóng gói, cho test; có url gốc thì ghi thêm <thư mục ra>/Jig-x.y.z-github/
#       ./phat-hanh.sh --appcast <bản> <số> <độ dài> <chữ ký> <url zip> [tệp ghi chú]   chỉ in appcast.xml ra stdout, bash thuần, chạy được ngoài Mac (FR-253)
#       ./phat-hanh.sh --kiem-ky <Jig.app> [sha1]   chỉ chạy bước kiểm chữ ký (AC-627); thiếu sha1 thì đọc app/ky-chung-chi.sha1
# Ký (AC-627, FR-296): chứng chỉ «Jig Release Signing» trong keychain riêng ~/Library/Keychains/jig-ky.keychain-db (JIG_KY_KEYCHAIN đổi tên được).
# Mật khẩu keychain nhập tay mỗi lần (security unlock-keychain tự hỏi, không đọc vào biến, không lưu), khoá lại khi thoát.
set -euo pipefail
D="$(cd "$(dirname "$0")" && pwd)"
xml() { sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g' -e 's/"/\&quot;/g'; }  # thoát & < > ": ghi chú không vỡ XML, không có ]]> đóng CDATA sớm
appcast() { # bản, số, độ dài, chữ ký, url zip (tương đối trong .jigupdate, tuyệt đối tới release trên GitHub), [tệp ghi chú]
  [ $# -ge 5 ] || { echo "appcast: need <version> <build> <length> <signature> <zip url> [notes file]" >&2; return 2; }
  local MT=""
  if [ -n "${6:-}" ]; then [ -r "$6" ] || { echo "appcast: cannot read notes file $6" >&2; return 2; }; MT="<description><![CDATA[<pre>$(xml < "$6")</pre>]]></description>"; fi
  cat <<X
<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:sparkle="http://www.andymatuschak.org/xml-namespaces/sparkle"><channel><title>Jig</title>
<item><title>$(printf %s "$1" | xml)</title><sparkle:version>$(printf %s "$2" | xml)</sparkle:version><sparkle:shortVersionString>$(printf %s "$1" | xml)</sparkle:shortVersionString><sparkle:minimumSystemVersion>13.0</sparkle:minimumSystemVersion>$MT
<enclosure url="$(printf %s "$5" | xml)" length="$(printf %s "$3" | xml)" type="application/octet-stream" sparkle:edSignature="$(printf %s "$4" | xml)"/></item></channel></rss>
X
}
if [ "${1:-}" = --appcast ]; then shift; appcast "$@"; exit $?; fi
ghim() { # in vân tay ghim ở app/ky-chung-chi.sha1 (bỏ dòng #, chữ thường); CHUA_CO hay sai khuôn thì dừng. Không có biến môi trường nào thay được giá trị này.
  local S; S=$(grep -v '^[[:space:]]*#' "$D/app/ky-chung-chi.sha1" 2>/dev/null | tr -d ' \t\r' | grep -v '^$' | head -1) || true
  [ "$S" != CHUA_CO ] && [ -n "$S" ] || { echo "Certificate fingerprint not pinned yet (app/ky-chung-chi.sha1 says CHUA_CO). Create the certificate, then pin its SHA-1: see CONTRIBUTING.md §5." >&2; return 1; }
  [[ $S =~ ^[0-9a-fA-F]{40}$ ]] || { echo "app/ky-chung-chi.sha1 is not a 40-hex SHA-1: $S" >&2; return 1; }
  printf %s "$S" | tr A-F a-f
}
kiem_ky() { # app, sha1: DR phải mang certificate leaf = H"sha1", không cdhash (ad-hoc), không TeamIdentifier (Sparkle sẽ đòi anchor apple)
  local A=$1 S DR DV TI; S=$(printf %s "$2" | tr A-F a-f)
  DR=$(codesign -d -r- "$A" 2>&1) || { echo "codesign cannot read the signature of $A" >&2; return 1; }
  DR=$(printf '%s\n' "$DR" | grep 'designated =>' || true)  # chỉ dòng DR: đường tệp (Executable=) không được làm khớp nhầm
  DV=$(codesign -dv "$A" 2>&1); TI=$(printf '%s\n' "$DV" | sed -n 's/^TeamIdentifier=//p')
  if printf '%s\n' "$DR" | grep -qi 'cdhash'; then echo "Refusing: $A is ad-hoc signed (designated requirement is a cdhash). Release builds must use the pinned certificate." >&2; return 1; fi
  if [ -n "$TI" ] && [ "$TI" != "not set" ]; then echo "Refusing: $A has TeamIdentifier=$TI. Use a self-signed certificate without OU (Team ID)." >&2; return 1; fi
  printf '%s\n' "$DR" | grep -qiF "certificate leaf = H\"$S\"" || { echo "Refusing: $A is not signed by the pinned certificate (app/ky-chung-chi.sha1 = $S). Designated requirement:" >&2; printf '%s\n' "${DR:-(none)}" >&2; return 1; }
}
if [ "${1:-}" = --kiem-ky ]; then [ $# -ge 2 ] || { echo "--kiem-ky: need <Jig.app> [sha1]" >&2; exit 2; }; S=${3:-}; [ -n "$S" ] || S=$(ghim) || exit 1; kiem_ky "$2" "$S"; exit $?; fi
if [ "$(uname)" != Darwin ]; then
  TS=${JIG_TS:-$HOME/projects/phuonglh/.tailscale}; E="ssh -F $TS/ssh_config -o BatchMode=yes"
  # --force: thư mục bên Mac được thay bằng symlink (như .bmv thành link tới .shield) thì rsync xoá được thư mục cũ dù còn tệp. Không có --delete: tệp chỉ có trên Mac vẫn giữ.
  rsync -az --force --exclude .git --exclude node_modules --exclude __pycache__ --exclude build -e "$E" "$D/" mac:cfm-devops-console/
  exec $E -t mac 'cfm-devops-console/phat-hanh.sh'  # -t: security unlock-keychain hỏi mật khẩu keychain jig-ky trên tty
fi
SIGN=$HOME/.cache/jig/sparkle-2.10.1/bin/sign_update
goi() { # app, thư mục ra, khoá, [url gốc], [tệp ghi chú]: một zip ký MỘT lần. .jigupdate mang appcast URL tương đối; có url gốc thì ghi thêm Jig-x.y.z-github/ (zip + appcast URL tuyệt đối, cùng chữ ký)
  local A=$1 RA=$2 K=$3 U=${4:-} GC=${5:-} T PB SO LEN SIG G; T=$(mktemp -d)
  PB=$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$A/Contents/Info.plist"); SO=$(/usr/libexec/PlistBuddy -c 'Print CFBundleVersion' "$A/Contents/Info.plist")
  ditto -c -k --sequesterRsrc --keepParent "$A" "$T/Jig-$PB.zip"
  SIG=$("$SIGN" -f "$K" -p "$T/Jig-$PB.zip"); LEN=$(stat -f %z "$T/Jig-$PB.zip")
  appcast "$PB" "$SO" "$LEN" "$SIG" "Jig-$PB.zip" ${GC:+"$GC"} > "$T/appcast.xml"
  if [ -n "$U" ]; then
    G=$RA/Jig-$PB-github; mkdir -p "$G"; cp "$T/Jig-$PB.zip" "$G/Jig-$PB.zip"
    appcast "$PB" "$SO" "$LEN" "$SIG" "$U/Jig-$PB.zip" ${GC:+"$GC"} > "$G/appcast.xml"; echo "$G"
  fi
  (cd "$T" && zip -q -0 "$RA/Jig-$PB.jigupdate" appcast.xml "Jig-$PB.zip"); rm -rf "$T"; echo "$RA/Jig-$PB.jigupdate"
}
if [ "${1:-}" = --goi ]; then shift; goi "$@"; exit 0; fi
cd "$D"; V=$(<VERSION); RA=$HOME/Downloads; K=$HOME/.config/jig/capnhat-ed25519.key; U=https://github.com/hphuong219/jig-app/releases/download/v$V  # FR-253: URL zip tuyệt đối tới đúng release v$V
[ -f "$K" ] || { echo "Missing signing key: $K" >&2; exit 1; }
[ "$(<"$HOME/.config/jig/capnhat-ed25519.pub")" = "$(<app/capnhat.pub)" ] || { echo "app/capnhat.pub does not match the signing key." >&2; exit 1; }
[ ! -e "$RA/Jig-$V.jigupdate" ] || { echo "Jig-$V.jigupdate already exists. Raise VERSION first." >&2; exit 1; }
[ ! -e "$RA/Jig-$V-github" ] || { echo "Jig-$V-github already exists. Raise VERSION first." >&2; exit 1; }
SHA=$(ghim) || exit 1
KCP=${JIG_KY_KEYCHAIN:-jig-ky.keychain-db}; [[ $KCP == */* ]] || KCP=$HOME/Library/Keychains/$KCP
[ -f "$KCP" ] || { echo "Missing signing keychain: $KCP (CONTRIBUTING.md §5)." >&2; exit 1; }
GC=$(mktemp); EL=$(mktemp); trap 'rm -f "$GC" "$EL"; security lock-keychain "$KCP" 2>/dev/null || true' EXIT  # ghi chú: cùng awk với .github/workflows/release.yml
awk -v v="$V" '
  /^## \[/ { if (found) exit; if (index($0, "## [" v "]") == 1) { found = 1; next } }
  found { print }
' CHANGELOG.md > "$GC"
[ -s "$GC" ] || { echo "CHANGELOG.md has no [$V] section. Write the release notes first." >&2; exit 1; }
echo "Unlock signing keychain $KCP:" >&2
security unlock-keychain "$KCP" || { echo "Could not unlock $KCP (wrong password, or no terminal to ask on)." >&2; exit 1; }
export JIG_KY_KEYCHAIN=$KCP
"$D/xoa-cu.sh"  # FR-215: thư mục dựng nhận mã bằng rsync không --delete, xoá chỗ cũ của tệp đã dời trước khi build-app.sh chép cau/*.py
if ! zsh build-app.sh 2>"$EL"; then
  cat "$EL" >&2
  if grep -q errSecInternalComponent "$EL"; then
    echo "codesign failed with errSecInternalComponent: it could not use the private key in $KCP.${SSH_CONNECTION:+ This run is over SSH, where macOS cannot show the key access prompt.}" >&2
    echo "Allow codesign on the key once, on the Mac: security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k <password> \"$KCP\" (CONTRIBUTING.md §5), or run ./phat-hanh.sh in Terminal on the Mac." >&2
  fi
  exit 1
fi
cat "$EL" >&2
A=build/Jig.app; find "$A" -name __pycache__ -prune -exec rm -rf {} +; codesign --verify --deep "$A"
kiem_ky "$A" "$SHA" || exit 1  # AC-627: chỉ phát hành bản ký bằng chứng chỉ có vân tay ghim
[ -f "$A/Contents/Resources/cau/skills/jenkins/scripts/jenkins.py" ] && [ -f "$A/Contents/Resources/cau/skills/aws-sm/scripts/aws_sm.py" ] && [ -f "$A/Contents/Resources/cau/skills/argo/scripts/argo.py" ] || { echo "Build has no bundled skills." >&2; exit 1; }
[ -z "$(find "$A" -name 'devops.env*' -o -name 'aws_secrets_*')" ] || { echo "Build holds a secret file." >&2; exit 1; }
goi "$PWD/$A" "$RA" "$K" "$U" "$GC"
T=$(mktemp -d); ditto "$A" "$T/Jig.app"; ln -s /Applications "$T/Applications"; cp app/Read-first.txt "$T/Read first.txt"
hdiutil create -quiet -volname Jig -srcfolder "$T" -format UDZO -fs HFS+ "$RA/Jig-$V.dmg"; hdiutil verify -quiet "$RA/Jig-$V.dmg"; rm -rf "$T" "$A"; echo "$RA/Jig-$V.dmg"
echo "Upload to the draft release (after pushing tag v$V):"
echo "  gh release upload v$V \"$RA/Jig-$V-github/Jig-$V.zip\" \"$RA/Jig-$V-github/appcast.xml\" \"$RA/Jig-$V.dmg\" \"$RA/Jig-$V.jigupdate\""
