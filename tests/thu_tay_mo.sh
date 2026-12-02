#!/bin/bash
# thu_tay_mo.sh: kịch bản của e2e_thu.sh cho người thử tay. Dựng Jig bản --kiem có cửa sổ (JIG_HIEN=1), bundle id riêng, trỏ vào cầu thử của e2e_thu.sh,
# rải tệp mẫu vào nhà giả của Host "srv" (THU_NHA=1), mở app rồi chờ người thử thoát app (⌘Q). Thoát là e2e_thu.sh dọn sshd, cầu, tmux và thư mục thử.
# Không đụng /Applications/Jig.app, cầu 8301, ~/.config/fa-cau hay dữ liệu WebKit của Jig thật. Không có Jenkins, AWS, Argo: DEVOPS_TOOL_HOME là thư mục rỗng.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); ID=vn.classforme.jig.thu-tay; A=$T/app
mkdir -p "$A" "$T/tool" "$T/nha/du-an/src" "$T/nha/du-an/logs" "$T/nha/du-an/docs"
printf '# Du an thu\n\nTep mau cho thu tay. Sua thoai mai, day la nha gia trong %s.\n\n| Cot | Gia tri |\n|---|---|\n| a | 1 |\n' "$T/nha" > "$T/nha/du-an/README.md"
printf 'print("hello")\nfor i in range(3):\n    print(i)\n' > "$T/nha/du-an/src/main.py"
for i in $(seq 1 40); do echo "2026-11-23 10:$(printf %02d $i):00 INFO request $i ok"; done > "$T/nha/du-an/app.log"; echo "2026-11-23 10:41:00 ERROR request 41 failed" >> "$T/nha/du-an/app.log"
printf 'line one\nline two\n' > "$T/nha/du-an/logs/today"
printf 'notes\n' > "$T/nha/du-an/docs/notes.txt"
# FR-62: Host thứ hai "srv2" (cùng sshd thử, cùng nhà giả) để thử hàng tab Host với hai Phiên.
grep -q "^Host srv2$" "$T/cfg" || sed 's/^Host srv$/Host srv2/' "$T/cfg" | awk '/^Host /{n++} n==1' >> "$T/cfg"
(cd "$D" && JIG_ID=$ID zsh build-app.sh --kiem) > "$T/dung.log" 2>&1 || { echo "HONG không dựng được app thử, xem $T/dung.log"; exit 3; }
rm -rf "$A/Jig.app"; mv "$D/build/Jig.app" "$A/Jig.app"
printf 'JIG_HIEN=1\nCAU_PORT=%s\nDEVOPS_TOOL_HOME=%s/tool\nCAU_NHAT_KY=%s/nk.log\nCAU_MA_TEP=%s/ma.json\nCAU_SSH_DK=%s/dk\nCAU_SSH_CONFIG=%s/cfg\n' "${CONG:?}" "$T" "$T" "$T" "$T" "$T" > "$A/kiem-env.txt"; : > "$A/kiem-log.txt"
open -n "$A/Jig.app"
echo "MO app thử: $A/Jig.app, cầu thử $E2E_URL, Host thử srv và srv2 (nhà giả $T/nha). Thoát app bằng ⌘Q để dọn."
sleep 5
for i in $(seq 1 $((4 * 3600 / 5))); do pgrep -f "$A/Jig.app/Contents/MacOS/Jig" >/dev/null || break; sleep 5; done
pkill -f "$A/Jig.app/Contents/MacOS/Jig" 2>/dev/null
defaults delete $ID 2>/dev/null; rm -rf "$HOME/Library/Caches/$ID" "$HOME/Library/WebKit/$ID" "$HOME/Library/HTTPStorages/$ID" "$HOME/Library/Application Support/$ID" "$HOME/Library/Saved Application State/$ID.savedState" 2>/dev/null
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -u "$A/Jig.app" 2>/dev/null
echo "ok   đã thoát app thử, dọn dữ liệu của $ID"
