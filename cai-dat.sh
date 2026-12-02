#!/bin/zsh
# cai-dat.sh: chạy trên Mac, một lệnh từ đầu tới cuối: kiểm công cụ, cài phần thiếu, dựng Jig, chép vào /Applications rồi mở.
# Dùng: zsh cai-dat.sh           cài đầy đủ
#       zsh cai-dat.sh --thu     chỉ kiểm và dựng ở build/, không đụng /Applications
set -eu
cd "${0:A:h}"
B=${JIG_BREW_DIR:-/opt/homebrew/bin}
thu=0; [[ " $* " == *" --thu "* ]] && thu=1
dung() { print -u2 "\n✗ $1"; exit 1; }
buoc() { print "\n▸ $1"; }

buoc "Checking this Mac"
[ "$(uname -m)" = arm64 ] || dung "Jig builds for Apple Silicon Macs only."
[ "$(sw_vers -productVersion | cut -d. -f1)" -ge 13 ] || dung "macOS 13 or later is required."
print "  Apple Silicon Mac, macOS $(sw_vers -productVersion)"

buoc "Checking Command Line Tools"
if ! xcode-select -p >/dev/null 2>&1; then
  xcode-select --install 2>/dev/null || true
  print "  macOS opened the Command Line Tools installer. Click Install. This script continues when it finishes."
  until xcode-select -p >/dev/null 2>&1; do sleep 10; done
fi
command -v swiftc >/dev/null || dung "swiftc not found. Run: xcode-select --install"
print "  Found"

buoc "Checking Homebrew"
if [ ! -x "$B/brew" ]; then
  print -n "  Homebrew not found. Install it from brew.sh now? [y/N] "
  read tl || tl=""
  [[ "$tl" == [cCyY]* ]] || dung "Homebrew is required. See https://brew.sh, then run this script again."
  /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
  [ -x "$B/brew" ] || dung "Homebrew install did not finish."
fi
print "  Found"

buoc "Checking python, ttyd, tmux"
thieu=()
[ -x "$B/python3" ] || thieu+=(python)
[ -x "$B/ttyd" ] || thieu+=(ttyd)
[ -x "$B/tmux" ] || thieu+=(tmux)
if (( ${#thieu} )); then print "  Installing: ${thieu[*]}"; "$B/brew" install "${thieu[@]}"; else print "  All found"; fi

if (( thu )); then
  buoc "Building Jig in build/"
  zsh build-app.sh
  print "\n✓ Built, not installed."
  exit 0
fi
if pgrep -x Jig >/dev/null; then dung "Jig is open. Quit it with Cmd+Q, then run this script again."; fi
buoc "Building and installing Jig"
zsh build-app.sh --cai
open /Applications/Jig.app
print "\n✓ Jig installed and opened. Press Cmd+O to choose a host. Press Cmd+K then Cmd+S to see shortcuts."
