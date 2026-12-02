#!/bin/bash
# e2e_cai_dat.sh: chạy TRÊN MAC. Máy mới giả: HOME trống, cầu từ bản dựng build/Jig.app, Jenkins, GitLab, Argo, AWS SSO đều là dịch vụ giả ở 127.0.0.1:8398.
# Không chạm tài khoản thật: aws và brew là script giả qua CAU_AWS, CAU_BREW. pip cài boto3 thật vào venv trong HOME tạm.
set -eu
D="$(cd "$(dirname "$0")/.." && pwd)"; CAU="$D/build/Jig.app/Contents/Resources/cau"; RA="${RA:-$D/build/e2e-cai-dat}"
[ -f "$CAU/skills/jenkins/scripts/jenkins.py" ] || { echo "Chưa dựng bản có skill: $CAU"; exit 3; }
T=$(mktemp -d /tmp/jig-cd.XXXXXX); case "$T" in /tmp/jig-cd.*) ;; *) exit 3;; esac
PC=""; PG=""; PS=""
don() { for p in $PC $PG $PS; do kill "$p" 2>/dev/null || true; done; sleep 0.3; rm -rf "$T"; }
trap don EXIT
mkdir -p "$T/h/Library/Logs" "$T/tmux" "$T/bin" "$RA"
cat > "$T/bin/brew" <<B
#!/bin/sh
[ "\$1 \$2" = "install awscli" ] || exit 9
sleep 1; cp "$T/bin/aws-mau" "$T/bin/aws"; chmod +x "$T/bin/aws"
B
cat > "$T/bin/aws-mau" <<'B'
#!/bin/sh
[ "$1 $2 $3" = "sso login --sso-session" ] || exit 9
mkdir -p "$HOME/.aws/sso/cache"
H=$(printf %s "$4" | shasum -a 1 | cut -d' ' -f1)
printf '{"accessToken":"gia-sso","expiresAt":"2099-01-01T00:00:00Z","region":"us-east-1"}' > "$HOME/.aws/sso/cache/$H.json"
B
chmod +x "$T/bin/brew"
/opt/homebrew/bin/python3 "$D/tests/e2e_cai_dat_gia.py" & PS=$!
# FR-109: máy mới chưa chọn vai thì shell mở Setup bước Your role (đo ở e2e_vai_wk). Kịch bản này đo đường Jenkins › Open Setup nên coi như đã chọn DevOps.
env -i HOME="$T/h" PATH=/usr/bin:/bin CAU_VAI_MAC_DINH=ops TMUX_TMPDIR="$T/tmux" CAU_MA_TEP="$T/h/.config/fa-cau/ma.json" CAU_TERM=ttyd CAU_PORT=8399 CAU_TMUX=/usr/bin/false CAU_TTYD=/usr/bin/false CAU_AWS="$T/bin/aws" CAU_BREW="$T/bin/brew" \
  GITLAB_URL=http://127.0.0.1:8398 JENKINS_NONPROD_URL=http://127.0.0.1:8398 ARGO_URL=http://127.0.0.1:8398 ARGO_NONPROD_URL=http://127.0.0.1:8398 AWS_ENDPOINT_URL_SSO=http://127.0.0.1:8398 \
  /opt/homebrew/bin/python3 "$CAU/devops_cau.py" > "$T/cau.log" 2>&1 & PC=$!
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --remote-debugging-port=9233 --user-data-dir="$T/chrome" --no-first-run --disable-gpu about:blank > /dev/null 2>&1 & PG=$!
for i in $(seq 1 40); do curl -s -o /dev/null --max-time 1 http://127.0.0.1:9233/json/version && curl -s -o /dev/null --max-time 1 http://127.0.0.1:8399/phien-ban && break; sleep 0.25; done
rc=0; HOME_THU="$T/h" RA="$RA" /opt/homebrew/bin/node "$D/tests/e2e_cai_dat.cjs" || rc=$?
echo "--- dang nhap Argo tren WKWebView"
{ printf 'import Cocoa\nimport CommonCrypto\nimport Security\nimport SQLite3\nimport LocalAuthentication\nimport WebKit\n'; sed -n '/MARK: argo-dang-nhap/,/MARK: het-argo-dang-nhap/p;/MARK: dat-lai-ma/,/MARK: het-dat-lai-ma/p' "$D/app/main.swift"; } > "$T/argo.swift"
swiftc -swift-version 5 -parse-as-library -framework Cocoa -framework WebKit -framework LocalAuthentication -lsqlite3 "$D/tests/wk_argo.swift" "$T/argo.swift" -o "$T/wk-argo" 2>&1 | grep error: | cut -c1-200
"$T/wk-argo" http://127.0.0.1:8399 http://127.0.0.1:8398 "$T/chrome-gia" "$D/tests/wk_argo_chrome.py" "$T/h/.config/fa-cau/keychain-thu.json" "$T/h/.config/fa-cau/cau-app.khoa" || rc=1
echo "--- tep trong HOME gia"; G="$T/h/Library/Application Support/Jig/devops"
stat -f '%Lp %N' "$G/devops.env" "$T/h/.aws/config" | sed "s#$T/h#~#"
grep -c '=' "$G/devops.env" | sed 's/^/so dong devops.env: /'; sed -E 's/=.*/=…/' "$T/h/.aws/config"
if grep -rq 'jig-gia-token\|JigCode' "$T/h/Library/Logs" "$T/cau.log"; then echo "SAI value lo vao nhat ky"; rc=1; else echo "OK khong co value trong nhat ky"; fi
ls "$T/h/Documents" 2>/dev/null | head -3; [ -e "$T/h/cfm-bmv" ] && { echo "SAI tao ~/cfm-bmv"; rc=1; }
tail -3 "$T/cau.log" | cut -c1-160 | sed "s#$T#~#g"
exit $rc
