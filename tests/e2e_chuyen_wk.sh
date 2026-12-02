#!/bin/bash
# e2e_chuyen_wk.sh — FR-140, AC-211 trên Mac: máy giả còn dữ liệu ở ~/Documents/devops-tool-skill, mở cầu thử như app thật mở
# (KHÔNG đặt DEVOPS_TOOL_HOME), rồi kiểm: NEW đủ tệp; Fill đọc đúng tệp secret giả; Setup (WebKit thật) có dòng đã chuyển;
# OLD không đổi một byte; mở lần hai không chuyển lại; token của devops.env mới vào kho token thử, tệp cũ giữ nguyên.
#   TRÊN MAC: CHUP=<thư mục ảnh> /bin/bash tests/e2e_chuyen_wk.sh
# HOME giả ở $G/nha (G mặc định /tmp/jigV-m/e2e), cổng CONG (mặc định 8911) cho cầu, CONG+2 cho SSH của cầu: dùng 8911–8913.
# Không đụng ~/Documents, ~/Library/Application Support/Jig, Keychain (cổng khác 8301: token ở tệp thử), cầu 8301, tmux thật
# (SSH_SOCK đổi ở bản chép, CAU_TMUX=false), GitLab, Jenkins, AWS, Argo. Mỗi ca một dòng ok/HONG; thoát 0 khi không có HONG. Tự dọn kể cả khi lỗi.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); CONG=${CONG:-8911}; G=${G_THU:-/tmp/jigV-m/e2e}
[ "$CONG" != 8301 ] || { echo "Không trỏ cầu thật 8301"; exit 3; }
[ "$(uname)" = Darwin ] || { echo "Chỉ chạy trên Mac"; exit 3; }
case "$G" in /tmp/*) ;; *) echo "G_THU phải nằm dưới /tmp"; exit 3 ;; esac
PY=$(command -v /opt/homebrew/bin/python3 || command -v python3)
if curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$CONG/phien-ban"; then echo "HONG cổng $CONG đang có người dùng"; exit 3; fi
rm -rf "$G"; W=$G/w; N=$G/nha; OLD=$N/Documents/devops-tool-skill; NEW="$N/Library/Application Support/Jig/devops"; C=${CHUP:-$G/anh}
mkdir -p "$W/t" "$W/dk" "$C"; chmod 700 "$W/dk"
CAU=""; WK=""
don() { [ -n "$WK" ] && kill "$WK" 2>/dev/null; tat; rm -rf "$G"; }
trap don EXIT; trap 'exit 130' INT TERM HUP
hong=0; kiem() { if [ "$3" = 1 ]; then echo "ok   $1 $2"; else echo "HONG $1 $2 ${4:-}"; hong=$((hong+1)); fi; }
. "$D/tests/e2e_ws_cau.sh"  # ws_chep: chép mã, đổi SSH_SOCK ở bản chép
ws_chep "$D" "$W/src" || { echo "HONG không chép được mã thử"; exit 4; }

# ── Máy giả: thư mục cũ đủ khuôn của máy Phương (skill riêng, venv, dữ liệu), value giả ──
mkdir -p "$OLD/.skills/jenkins/scripts" "$OLD/.venv/bin" "$OLD/resources/classforme/sit" "$OLD/plans/classforme/sit" "$OLD/.jig" "$N/Library/Logs"
echo "print('skill cu')" > "$OLD/.skills/jenkins/scripts/jenkins.py"; : > "$OLD/.venv/pyvenv.cfg"
printf 'GITLAB_URL=http://127.0.0.1:9\nJENKINS_NONPROD_TOKEN=phuong:%s\n' "$(printf 'f6%.0s' 1 2 3 4 5 6 7 8 9 10 11 12)" > "$OLD/devops.env"
printf '[{"secret_key": "aeh-sit-notification", "secret_value": {"SMTP_HOST": "smtp.gia.local", "SMTP_PORT": "2525", "SMTP_PASS": "GIA-E2E-0001"}}]\n' > "$OLD/resources/classforme/sit/aws_secrets_sit.json"
touch -t 202611200930 "$OLD/resources/classforme/sit/aws_secrets_sit.json"
echo '{"keys": ["SMTP_HOST"]}' > "$OLD/plans/classforme/sit/fetch_plan.json"; echo '{"bo_qua": []}' > "$OLD/.jig/ignore.json"
echo '{"dang": "classforme", "ds": []}' > "$OLD/du-an.json"
chmod 644 "$OLD/devops.env"
anh() { (cd "$OLD" && find . -print0 | sort -z | xargs -0 stat -f '%N %HT %Lp %m %z' && find . -type f -print0 | sort -z | xargs -0 shasum -a 256); }
anh > "$W/old.truoc"

mo() { (cd "$W/src" && exec env -i HOME="$N" PATH=/usr/bin:/bin:/usr/sbin:/sbin LANG=en_US.UTF-8 TMPDIR="$W/t" CAU_PORT="$CONG" CAU_SSH_CONG=$((CONG + 2)) CAU_SSH_GIU=0 CAU_TERM= \
    CAU_TMUX=/usr/bin/false CAU_TTYD=/usr/bin/false CAU_SSH_BIN=/usr/bin/false CAU_SSH_CONFIG="$W/ssh_config" CAU_SSH_DK="$W/dk" CAU_VAI_MAC_DINH=ops CAU_MA_TEP="$W/t/ma.json" \
    CAU_VAI_TEP="$W/t/vai.json" CAU_KHOA_APP_TEP="$W/t/khoa-app" CAU_NHAT_KY="$W/t/nk.log" CAU_THAO_TAC="$W/t/tt.jsonl" CAU_CONG_CU_TEP="$W/t/cong-cu.json" CAU_TO_CHUC_TEP="$W/t/to-chuc.json" \
    CAU_XUAT_TEP="$W/t/xuat.json" CAU_DEVOPS_RA="$W/t/devops.json" CAU_ARGO_TOKEN="$W/t/argo.token" CAU_PHIEN_PROD_TEP="$W/t/pp.json" CAU_NGUON="$W/t/nguon" CAU_PBCOPY=/usr/bin/false \
    CAU_CLAUDE_LENH=/usr/bin/false CAU_AWS=/usr/bin/false CAU_BREW=/usr/bin/false CAU_JENKINS_PY="$W/khong-co.py" CAU_DOI_CHIEU_PY="$W/khong-co.py" CAU_AWS_PY="$W/khong-co.py" \
    GITLAB_URL=http://127.0.0.1:9 JENKINS_NONPROD_URL=http://127.0.0.1:9 JENKINS_PROD_URL=http://127.0.0.1:9 ARGO_URL=http://127.0.0.1:9 ARGO_NONPROD_URL=http://127.0.0.1:9 \
    AWS_ENDPOINT_URL_SSO=http://127.0.0.1:9 AWS_CONFIG_FILE="$W/aws-config" "$PY" "$W/src/devops_cau.py") >> "$W/cau.out" 2>&1 & CAU=$!
  for _ in $(seq 1 80); do curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$CONG/phien-ban" && return 0; kill -0 "$CAU" 2>/dev/null || break; sleep 0.25; done
  echo "HONG cầu thử không mở cổng $CONG"; tail -5 "$W/cau.out"; return 5; }
tat() { [ -n "$CAU" ] || return 0; kill "$CAU" 2>/dev/null; for _ in $(seq 1 20); do kill -0 "$CAU" 2>/dev/null || break; sleep 0.1; done; kill -9 "$CAU" 2>/dev/null; wait "$CAU" 2>/dev/null; CAU=""; }
: > "$W/ssh_config"

# ── Lần mở đầu ──
mo || exit 5
sleep 1  # migrate_tokens (FR-100) chạy ở luồng nền ngay khi cầu mở
"$PY" - "$OLD" "$NEW" "$W/t/keychain-thu.json" > "$W/so.txt" 2>&1 <<'P'
import hashlib, json, os, stat, sys
old, new, kc = sys.argv[1:4]
def tep(g):
    out = {}
    for dp, dn, fn in os.walk(g):
        if dp == g:
            dn[:] = [d for d in dn if d not in (".skills", ".venv")]
        for f in fn:
            p = os.path.join(dp, f)
            out[os.path.relpath(p, g)] = (hashlib.sha256(open(p, "rb").read()).hexdigest(), os.stat(p).st_mtime_ns, stat.S_IMODE(os.stat(p).st_mode))
    return out
a, b = tep(old), tep(new)
mark = json.load(open(os.path.join(new, ".da-chuyen.json")))
b.pop(".da-chuyen.json")
same = sorted(k for k in a if k != "devops.env" and a[k][:2] == b.get(k, ("",))[:2])
envn = open(os.path.join(new, "devops.env")).read()
k = json.load(open(kc)) if os.path.exists(kc) else {}
print(json.dumps({"tep_cu": sorted(a), "tep_moi": sorted(b), "giong": same, "so_tep": mark["so_tep"], "nguon": mark["nguon"], "quyen": sorted({v[2] for v in b.values()}),
                  "goc": oct(stat.S_IMODE(os.stat(new).st_mode)), "skills": os.path.exists(os.path.join(new, ".skills")), "venv": os.path.exists(os.path.join(new, ".venv")),
                  "env_moi_token": "JENKINS_NONPROD_TOKEN" in envn, "env_moi_url": "GITLAB_URL=http://127.0.0.1:9" in envn,
                  "kc": bool(k.get("JENKINS_NONPROD_TOKEN")), "tam": sorted(x for x in os.listdir(os.path.dirname(new)) if x.startswith(".devops-chuyen-tam"))}))
P
S=$(tail -1 "$W/so.txt")
q() { echo "$S" | "$PY" -c "import json,sys; k=json.load(sys.stdin); print(1 if ($1) else 0)" 2>/dev/null; }
kiem AC-211 "NEW đủ tệp của OLD trừ .skills, .venv; cùng sha256, cùng giờ sửa; dấu đếm đúng; không sót thư mục tạm" \
  "$(q "k['tep_cu']==k['tep_moi'] and len(k['giong'])==len(k['tep_cu'])-1 and k['so_tep']==len(k['tep_cu']) and not k['tam'] and not k['skills'] and not k['venv']")" "$S"
kiem AC-211 "NEW 700, tệp 600" "$(q "k['goc']=='0o700' and k['quyen']==[384]")" "$S"
kiem FR-100 "devops.env mới: token vào kho token thử rồi bị gỡ khỏi tệp, dòng khác còn" "$(q "k['kc'] and not k['env_moi_token'] and k['env_moi_url']")" "$S"
F=$(curl -s --max-time 10 "http://127.0.0.1:$CONG/sm/truong?env=sit")
FILL=$(echo "$F" | "$PY" -c "import json,sys; k=json.load(sys.stdin); print(k.get('loi') or '%s|%s|%s|%s' % (k.get('tep',''), k.get('sua_luc'), [x['ten'] for x in k.get('service',[])], sorted(f['ten'] for x in k.get('service',[]) for f in x['truong'])))" 2>&1)
LUC=$(date -j -f %Y%m%d%H%M%S 20261120093000 +%s)  # đủ giây: date -j lấy giây hiện tại cho phần không ghi
kiem AC-211 "Fill đọc đúng tệp secret giả ở thư mục mới: tệp, service, ba field, giờ sửa giữ từ tệp cũ" \
  "$([ "$FILL" = "aws_secrets_sit.json|$LUC|['notification']|['SMTP_HOST', 'SMTP_PASS', 'SMTP_PORT']" ] && echo 1)" "$FILL"
kiem AC-211 "cầu đọc thư mục mới, không đọc thư mục cũ (Setup: goc)" "$(curl -s --max-time 10 "http://127.0.0.1:$CONG/cai-dat/trang-thai" | "$PY" -c "import json,sys; k=json.load(sys.stdin); print(1 if k['goc']==sys.argv[1] and k['chuyen']['ok'] else 0)" "$NEW")"

# Setup Midnight trên WebKit thật: callout đã chuyển (man/setup/trang/setup.js, L2 của FR-140) ở General
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"; cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
echo "window.__loi=[];addEventListener('error',e=>__loi.push(e.message));" > "$W/bat.js"
DONG="(()=>{const p=[...document.querySelectorAll('.callout')].find(c=>/Data moved/.test(c.textContent));return p?[p.textContent.trim(),p.classList.contains('err')?'err':'ok',!!p.querySelector('svg'),(window.__loi||[]).join('/')].join('|'):'khong-co|'+(window.__loi||[]).join('/')})()"
{ echo "ngu 3000"; echo "theme dark"; echo "js $DONG"; echo "chup $C/setup-chuyen.png"; echo "het"; } > "$W/kb.txt"  # D-26: app chỉ tối
"$W/wk" "http://127.0.0.1:$CONG/cai-dat" "$W/src" "$W/bat.js" < "$W/kb.txt" > "$W/wk.txt" 2>&1 & WK=$!; wait "$WK"; WK=""
J=$(grep '^js = ' "$W/wk.txt" | head -1 | sed -e 's/^js = //' -e 's/ *$//')
HOM=$(date +%Y-%m-%d)
kiem AC-211 "Setup Midnight (WebKit): callout «Data moved from ~/Documents/devops-tool-skill on $HOM. Jig no longer reads that folder.» có icon, không phải lỗi, không lỗi JS" \
  "$([ "$J" = "Data moved from ~/Documents/devops-tool-skill on $HOM. Jig no longer reads that folder.|ok|true|" ] && echo 1)" "$J"

# ── Mở lần hai ──
M1=$(shasum -a 256 "$NEW/.da-chuyen.json" | cut -d' ' -f1)
echo '{"sau": "lan-1"}' > "$NEW/plans/sau-lan-1.json"
tat; mo || exit 5; sleep 1
M2=$(shasum -a 256 "$NEW/.da-chuyen.json" | cut -d' ' -f1)
kiem AC-211 "mở lần hai không chuyển lại: dấu không đổi, tệp ghi ở NEW sau lần 1 còn, không thư mục tạm" \
  "$([ "$M1" = "$M2" ] && [ -f "$NEW/plans/sau-lan-1.json" ] && [ -z "$(ls -A "$(dirname "$NEW")" | grep '^\.devops-chuyen-tam')" ] && echo 1)" "$M1 $M2"
F2=$(curl -s --max-time 10 "http://127.0.0.1:$CONG/sm/truong?env=sit" | grep -c SMTP_HOST)
kiem AC-211 "lần hai Fill vẫn đọc tệp ở thư mục mới" "$([ "$F2" -ge 1 ] && echo 1)"
tat
anh > "$W/old.sau"
kiem AC-211 "OLD không đổi một byte (tên, kiểu, quyền, giờ sửa, cỡ, sha256 từng tệp), kể cả devops.env còn dòng token" \
  "$(diff -q "$W/old.truoc" "$W/old.sau" > /dev/null && grep -q JENKINS_NONPROD_TOKEN "$OLD/devops.env" && echo 1)" "$(diff "$W/old.truoc" "$W/old.sau" | head -5)"
kiem AC-211 "cầu không ghi lỗi chuyển, không ghi nhật ký value" "$([ ! -f "$(dirname "$NEW")/.devops-chuyen-loi.json" ] && ! grep -q "GIA-E2E-0001\|f6f6f6f6" "$W/cau.out" "$W/t/nk.log" 2>/dev/null && echo 1)"
echo "$([ $hong = 0 ] && echo XANH || echo "HONG $hong")"
exit $([ $hong = 0 ] && echo 0 || echo 1)
