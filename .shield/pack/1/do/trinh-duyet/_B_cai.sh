#!/bin/bash
# Lát B, loại cai (chạy TRÊN MAC từ /tmp/jigB-src): máy mới giả như tests/e2e_cai_dat.sh nhưng ở cổng riêng của lát B.
# HOME trống, cầu từ bản dựng Jig.app (dựng bởi _B_dung.sh, nhớ theo băm), Jenkins, GitLab, Argo, AWS SSO là dịch vụ giả tests/e2e_cai_dat_gia.py
# chép ra thư mục thử và đổi cổng 8398 -> 8731; cầu thử cổng 8733; aws, brew là script giả. Không chạm tài khoản, token hay ~/.config thật.
set -u
D=$(cd "$(dirname "$0")/../../../../.." && pwd); cd "$D" || exit 3
K=.shield/pack/1/do/trinh-duyet
REL=$(UNIT=DUNG /bin/bash $K/_B_dung.sh | sed -n 's/^REL=//p'); CAU="$REL/Contents/Resources/cau"
[ -f "$CAU/skills/jenkins/scripts/jenkins.py" ] || { echo "KHONG-DO bản dựng không có skill ($REL)"; exit 3; }
T=$(mktemp -d /tmp/jigB-cai.XXXXXX); case "$T" in /tmp/jigB-cai.*) ;; *) exit 3;; esac
PC=""; PS=""
don() { for p in $PC $PS; do kill "$p" 2>/dev/null; done; sleep 0.3; pkill -f "$T/" 2>/dev/null; rm -rf "$T"; }
trap don EXIT
mkdir -p "$T/h/Library/Logs" "$T/tmux" "$T/bin"
sed 's/8398/8731/g' tests/e2e_cai_dat_gia.py > "$T/gia.py"
cat > "$T/bin/brew" <<B
#!/bin/sh
[ "\$1 \$2" = "install awscli" ] || exit 9
sleep 1; cp "$T/bin/aws-mau" "$T/bin/aws"; chmod +x "$T/bin/aws"
B
cat > "$T/bin/aws-mau" <<'B'
#!/bin/sh
[ "$1 $2 $3" = "sso login --sso-session" ] || exit 9
echo "MA-THIET-BI-GIA-ABCD"
mkdir -p "$HOME/.aws/sso/cache"
H=$(printf %s "$4" | shasum -a 1 | cut -d' ' -f1)
printf '{"accessToken":"gia-sso","expiresAt":"2099-01-01T00:00:00Z","region":"us-east-1"}' > "$HOME/.aws/sso/cache/$H.json"
B
chmod +x "$T/bin/brew"
# Trạng thái HOME trước khi cầu chạy, tuỳ đơn vị (chuẩn bị bằng tệp, như máy người dùng đã có sẵn)
case $UNIT in
  AC-62) G="$T/h/Library/Application Support/Jig/devops"; mkdir -p "$G"; printf '# vi du: GITLAB_PAT=glpat-abc\nGITLAB_URL=http://127.0.0.1:8731\nGITLAB_PAT=\nJENKINS_NONPROD_TOKEN=cu:1234\n' > "$G/devops.env"; chmod 644 "$G/devops.env";;
  AC-64|AC-61) mkdir -p "$T/h/.aws"; printf '[profile cua-toi]\nsso_session = khac\nsso_account_id = 111111111111\nsso_role_name = R\n\n[sso-session aeh]\nsso_start_url = https://khac\nsso_region = us-east-1\n' > "$T/h/.aws/config";;
esac
/opt/homebrew/bin/python3 "$T/gia.py" > "$T/gia.log" 2>&1 & PS=$!
env -i PYTHONDONTWRITEBYTECODE=1 HOME="$T/h" PATH=/usr/bin:/bin TMUX_TMPDIR="$T/tmux" CAU_TERM=ttyd CAU_PORT=8733 CAU_SSH_CONG=8736 CAU_TMUX=/usr/bin/false CAU_TTYD=/usr/bin/false CAU_AWS="$T/bin/aws" CAU_BREW="$T/bin/brew" \
  GITLAB_URL=http://127.0.0.1:8731 JENKINS_NONPROD_URL=http://127.0.0.1:8731 ARGO_URL=http://127.0.0.1:8731 ARGO_NONPROD_URL=http://127.0.0.1:8731 AWS_ENDPOINT_URL_SSO=http://127.0.0.1:8731 \
  /opt/homebrew/bin/python3 "$CAU/devops_cau.py" > "$T/cau.log" 2>&1 & PC=$!
for i in $(seq 1 60); do curl -s -o /dev/null --max-time 1 http://127.0.0.1:8731/e2e/post && curl -s -o /dev/null --max-time 1 http://127.0.0.1:8733/phien-ban && break; sleep 0.25; done
curl -s -o /dev/null --max-time 2 http://127.0.0.1:8733/ || { echo "KHONG-DO cầu thử 8733 không lên"; tail -5 "$T/cau.log"; exit 3; }
UNIT="$UNIT" HOME_THU="$T/h" T="$T" URL_CAU=http://127.0.0.1:8733/ GIA=http://127.0.0.1:8731/ /opt/homebrew/bin/node "$K/_B_cai.cjs"; rc=$?
case $rc in 0|1) exit $rc;; *) echo "KHONG-DO mã $rc"; exit 3;; esac
