#!/bin/bash
# Check for Updates… qua mạng (FR-250, D-90, D-91), đi hết đường thật của Sparkle tới một feed cục bộ. Chạy trên Mac, trong thư mục thử.
# Không đụng /Applications, cầu thật hay cài đặt của Jig thật: bundle id riêng, cổng riêng (cầu 8386, feed 8387, SSH 8388), không mở cửa sổ trên màn hình.
# Chọn ca: CA=400 (mặc định chạy hết). CHO_NEN: số giây chờ xem app có tự gọi feed khi chưa bấm không, mặc định 300 (đúng falsifier PRD); thử tay thì đặt thấp hơn.
# Ca AC-401..AC-404, AC-406 thêm vào kịch bản này khi làm các AC đó.
set -u
D="$(cd "$(dirname "$0")/.." && pwd)"; X=$HOME/.cache/pt-promote/capnhat-mang; ID=vn.classforme.jig.thu-mang
CONG=8386; FEED_CONG=8387; SSH_CONG=8388; CHO_NEN=${CHO_NEN:-300}; CA=${CA:-400}
FEED_THAT=https://github.com/hphuong219/jig-app/releases/latest/download/appcast.xml  # D-90
LS=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister; PB=/usr/libexec/PlistBuddy
hong=0; kiem() { if [ "$3" = 1 ]; then echo "ok   $1 $2 ${4:-}"; else echo "HONG $1 $2 ${4:-}"; hong=$((hong+1)); fi; }
co_ca() { [[ ",$CA," == *",$1,"* ]]; }
dung_jig() { pkill -f 'pt-promote/capnhat-mang/run/Jig' 2>/dev/null; sleep 1; pkill -9 -f 'pt-promote/capnhat-mang/run/Jig' 2>/dev/null; true; }
dung_feed() { [ -n "${FEED_PID:-}" ] && kill "$FEED_PID" 2>/dev/null; FEED_PID=; true; }
rm -rf "$X"; mkdir -p "$X/feed" "$X/tool" "$X/dk" "$X/bk"; cd "$X"

# Giữ bản đang có trong build/ của thư mục dựng (có thể là jig-fork đang dùng để nghiệm thu), trả lại khi thoát.
for t in Jig jig-fork; do [ -d "$D/build/$t.app" ] && mv "$D/build/$t.app" "$X/bk/$t.app"; done
don() {
  dung_jig; dung_feed
  for t in Jig jig-fork; do rm -rf "$D/build/$t.app"; [ -d "$X/bk/$t.app" ] && mv "$X/bk/$t.app" "$D/build/$t.app"; done
  for b in run b100; do $LS -u "$X/$b/Jig.app" 2>/dev/null; done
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

dung() { (cd "$D" && JIG_FEED=http://127.0.0.1:$FEED_CONG/appcast.xml JIG_ID=$ID JIG_PHIEN_BAN=$1 JIG_SO=$2 zsh build-app.sh --kiem) >/dev/null || exit 3
  mkdir -p "$X/b$2"; rm -rf "$X/b$2/Jig.app"; mv "$D/build/Jig.app" "$X/b$2/Jig.app"; }
chay() { dung_jig; rm -rf run; mkdir run; ditto "b$1/Jig.app" run/Jig.app; : > run/kiem-log.txt
  printf 'CAU_PORT=%s\nCAU_SSH_CONG=%s\nDEVOPS_TOOL_HOME=%s/tool\nCAU_NHAT_KY=%s/nk.log\nCAU_VAI_MAC_DINH=ops\nCAU_MA_TEP=%s/ma.json\nCAU_KHOA_APP_TEP=%s/khoa-app\nCAU_SSH_DK=%s/dk\nCAU_SSH_CONFIG=%s/cfg\nJIG_KEYCHAIN_SERVICE=%s\n' \
    $CONG $SSH_CONG "$X" "$X" "$X" "$X" "$X" "$X" $ID > run/kiem-env.txt; echo '{}' > ma.json; : > cfg
  open -g -n "$X/run/Jig.app"; for i in $(seq 1 30); do sleep 1; [ "$(curl -s -m 1 -o /dev/null -w '%{http_code}' 127.0.0.1:$CONG/phien-ban)" = 200 ] && break; done; }
cho() { for i in $(seq 1 ${2:-45}); do sleep 1; grep -qE "$1" run/kiem-log.txt && { sleep 2; return 0; }; done; return 1; }
pid_jig() { pgrep -f 'pt-promote/capnhat-mang/run/Jig.app/Contents/MacOS/Jig' | head -1; }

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
  (cd "$D" && zsh build-app.sh) >/dev/null || exit 3; I="$D/build/Jig.app/Contents/Info.plist"
  kiem AC-400 'bản phát hành: SUFeedURL đúng D-90' "$([ "$($PB -c 'Print SUFeedURL' "$I" 2>/dev/null)" = "$FEED_THAT" ] && echo 1)" "$($PB -c 'Print SUFeedURL' "$I" 2>&1)"
  kiem AC-400 'bản phát hành: không tự kiểm, không tự cài' "$([ "$($PB -c 'Print SUAllowsAutomaticUpdates' "$I" 2>/dev/null)" = false ] && [ "$($PB -c 'Print SUEnableAutomaticChecks' "$I" 2>/dev/null)" = false ] && echo 1)"
  kiem AC-400 'bản phát hành: JIG_FEED không đổi được feed' "$(rm -rf "$D/build/Jig.app"; (cd "$D" && JIG_FEED=http://127.0.0.1:1/x.xml zsh build-app.sh) >/dev/null && [ "$($PB -c 'Print SUFeedURL' "$I" 2>/dev/null)" = "$FEED_THAT" ] && echo 1)"
  rm -rf "$D/build/Jig.app"
  (cd "$D" && zsh build-app.sh --fork) >/dev/null || exit 3
  kiem AC-400 'bản --fork: không có SUFeedURL' "$($PB -c 'Print SUFeedURL' "$D/build/jig-fork.app/Contents/Info.plist" >/dev/null 2>&1 || echo 1)"
  rm -rf "$D/build/jig-fork.app"
fi

[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong
