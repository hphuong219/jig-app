#!/bin/bash
# e2e_secret.sh — AC-190 (FR-92), chạy TRÊN MAC trong môi trường thử của tests/e2e_thu.sh (vỏ tests/e2e_secret_mac.sh, cổng 8601–8609).
# 1. Dữ liệu giả: tệp secret prod giả (value giả) ở $W/goc/resources/classforme/prod, kết quả so cũ $T/doi-chieu/prod.json chế độ main
#    (như máy Phương lúc 13:43, có ORD_PII_ENCRYPTION_KEY ở nhóm khong_mac_dinh), mã xác nhận thử.
# 2. Cầu thử 8601 dựng lại với DEVOPS_TOOL_HOME (config.ROOT) trong thư mục thử, script đối chiếu giả (CAU_DOI_CHIEU_PY) và skill
#    Jenkins giả (CAU_JENKINS_PY, chỉ trả bảng build), xuất LAN trỏ vào thư mục thử: không gọi AWS, GitLab, Jenkins thật.
# 3. Bấm thật trên Chrome headless của Mac (CDP 8607, hồ sơ riêng): tests/e2e_secret.cjs, chụp ảnh vào ANH.
# 4. Kiểm tệp: Save và Compare chế độ build ghi prod.build.json, tệp main cũ không đổi; tệp secret thật và ~/.config/fa-cau không đổi.
set -u
D=$(cd "$(dirname "$0")/.." && pwd)
case "${E2E_URL:-}" in "" | *:8301*) echo "VO thiếu E2E_URL hoặc đang trỏ cầu thật 8301"; exit 3 ;; esac
[ -n "${T:-}" ] && [ -n "${KHOI:-}" ] || { echo "VO thiếu T hoặc KHOI: chạy qua tests/e2e_secret_mac.sh"; exit 3; }
PY=/opt/homebrew/bin/python3; NODE=/opt/homebrew/bin/node; CONG=$(echo "$E2E_URL" | sed -E 's#.*:([0-9]+)/?$#\1#'); CONG_CDP=8607
W=$T/sd; G=$W/goc/resources/classforme/prod; DC=$T/doi-chieu
mkdir -p "$W/goc/.skills/jenkins/scripts" "$W/chrome" "$W/ra" "$G" "$DC"; chmod 700 "$DC"; export ANH=${ANH:-$HOME/jig-anh/AC-190}; rm -rf "$ANH"; mkdir -p "$ANH"
exec > >(tee "$ANH/e2e.log") 2>&1  # log đầy đủ nằm cạnh ảnh (mac.py chỉ giữ đuôi)
MA='Ma-E2E-190-chi-de-thu'
THAT=~/.config/fa-cau; dau_that() { ls -lT "$THAT"/ma.json "$THAT"/doi-chieu 2>/dev/null | md5; }; TRUOC=$(dau_that)
PG=""
don() { [ -n "$PG" ] && kill "$PG" 2>/dev/null; true; }
trap don EXIT
hong=0
kiem() { if [ "$2" = 0 ]; then echo "ok   AC-190 $1"; else echo "HONG AC-190 $1${3:+  ($3)}"; hong=$((hong + 1)); fi; }

# ── dữ liệu giả ──────────────────────────────────────────────────────────────────────────────────────────────────────
cat > "$G/aws_secrets_prod.json" <<'J'
[{"secret_key": "aeh-prod-order-fulfilment", "secret_value": {"DB_URL": "postgres://gia.local/ord", "ORD_FLAG": "", "ORD_REGION": "gia-region"}},
 {"secret_key": "aeh-prod-notification", "secret_value": {"SMTP_HOST": "smtp.gia.local"}}]
J
chmod 600 "$G/aws_secrets_prod.json"
cat > "$DC/prod.json" <<'J'
{"env": "prod", "tep": "aws_secrets_prod.json", "luc": "2026-11-18 13:43", "che_do": "main", "vang_key": [], "kiem_cheo": [], "khong_co_ma": [],
 "nguon": {"order-fulfilment": {"ref": "main", "sha": "abc1234", "luc": "2026-11-17", "doi_ref": false}, "notification": {"ref": "main", "sha": "def5678", "luc": "2026-11-10", "doi_ref": false}},
 "dich": {"order-fulfilment": {"so_ma": 5, "so_env": 3, "khong_mac_dinh": ["ORD_PII_ENCRYPTION_KEY", "ORD_FLAG"], "mac_dinh": ["HTTP_TIMEOUT = 30s"]},
          "notification": {"so_ma": 1, "so_env": 1}}}
J
chmod 600 "$DC/prod.json"; DAU_MAIN=$(md5 -q "$DC/prod.json")
# Script đối chiếu giả: đọc yêu cầu như doi_chieu_env.py, ghi kết quả có che_do; build ghi field khác main để thấy hai kết quả không lẫn.
cat > "$W/doi_chieu_gia.py" <<'PY'
import json, sys, time
v = json.load(sys.stdin)
m = v["che_do"]
print("Pulling code (gia)", file=sys.stderr, flush=True)
# SIT chậm: phép so sau Fetch xong cũng nạp lại Fill, nên phải xem Fill trước khi nó xong mới thấy được lỗi Fetch không nạp lại
time.sleep(30 if v["env"] == "sit" else 1)
ref = {r: (x[0] if x else "main") for r, x in (v.get("ref") or {}).items()}
nguon = {"order-fulfilment": {"ref": ref.get("order-fulfilment", "main"), "sha": "abc1234" if m == "main" else "fff9999", "luc": "2026-11-17" if m == "main" else "2026-11-15", "doi_ref": False},
         "notification": {"ref": ref.get("notification", "main"), "sha": "def5678", "luc": "2026-11-10", "doi_ref": False}}
dich = {"order-fulfilment": {"so_ma": 5, "so_env": 3, "khong_mac_dinh": ["ORD_PII_ENCRYPTION_KEY", "ORD_FLAG"] if m == "main" else ["ORD_BUILD_ONLY"], "mac_dinh": ["HTTP_TIMEOUT = 30s"]},
        "notification": {"so_ma": 1, "so_env": 1}}
open(v["ra"], "w").write(json.dumps({"env": v["env"], "tep": v["tep"].rsplit("/", 1)[-1], "luc": time.strftime("%Y-%m-%d %H:%M"), "che_do": m, "nguon": nguon, "dich": dich,
                                     "vang_key": [], "kiem_cheo": [], "khong_co_ma": []}))
PY
# Skill Jenkins giả: chỉ bảng build (prod lấy theo PREPROD); lệnh khác báo lỗi đọc.
cat > "$W/jk_gia.py" <<'PY'
import json, sys
a = sys.argv[1:]
if a and a[0] == "bang":
    print(json.dumps({r: {"PREPROD": {"rc": "v1.0.0-rc-1", "sha": "fff9999"}} for r in ("order-fulfilment", "notification")})); sys.exit(0)
print("JIG_LOI loi 0"); sys.exit(1)
PY
: > "$W/goc/.skills/jenkins/scripts/jenkins.py"
# Skill AWS SM giả (CAU_AWS_PY): Fetch SIT của lỗi «Fetch xong vào Fill không thấy tệp». locate, match, fetch như aws_sm.py, value giả; lệnh khác báo lỗi.
cat > "$W/sm_gia.py" <<'PY'
import json, os, sys
a = sys.argv[1:]; c = a[0] if a else ""
opt = lambda k: a[a.index(k) + 1] if k in a else ""
if c == "locate":
    print(f"RESULT=FOUND {opt('--env')}: gia-{opt('--env')}"); sys.exit(0)
if c == "match":
    env = opt("--env"); p = f"plans/{opt('--project')}/{env}/fetch_plan.json"; os.makedirs(os.path.dirname(p), exist_ok=True)
    json.dump({"env": env, "profile": opt("--profile"), "account": "000000000000", "items": [{"secret_key": f"aeh-{env}-order-fulfilment", "type": "json", "service": "order-fulfilment", "match": ["leaf==service"], "has_value": True}]}, open(p, "w"))
    print("match (gia)"); sys.exit(0)
if c == "fetch":
    plan = json.load(open(opt("--plan")))
    json.dump([{"secret_key": i["secret_key"], "secret_value": {"FETCH_GIA_A": "gia-a", "FETCH_GIA_B": "gia-b"}} for i in plan["items"]], open(opt("--out"), "w"))
    print("fetch (gia)"); sys.exit(0)
print("JIG_LOI loi 0"); sys.exit(1)
PY
# AC-386 (FR-238, D-78): không còn phiên PROD; ghi PROD chỉ đòi gõ «PROD» và mã. boto3 giả (CAU_AWS_BOTO_PY, lệnh who) trả lời sts cho C-PROD-1 của AWS PROD,
# lệnh boto3 khác chạy sm_boto.py thật; cấu hình AWS trong thư mục thử.
printf '[sso-session gia]\nsso_start_url = https://sso.invalid/start\nsso_region = ap-southeast-1\n[profile gia-prod]\nsso_session = gia\nsso_account_id = 000000000000\nsso_role_name = PowerUser\nregion = ap-southeast-1\n' > "$W/aws-config"
cat > "$W/aws-gia" <<'A'
#!/bin/sh
case "$1 $2" in "--version "*) echo "aws-cli/2.0.0 gia" ;; "sso login") exit 0 ;; "configure export-credentials") echo '{}' ;; *) exit 9 ;; esac
A
chmod +x "$W/aws-gia"
cat > "$W/boto-gia.py" <<B
import runpy, sys
if sys.argv[1:2] == ["who"]: print('{"Arn": "arn:aws:sts::000000000000:assumed-role/PowerUser/gia", "Account": "000000000000"}'); sys.exit(0)
sys.argv = ["$D/nguon/aws/sm_boto.py"] + sys.argv[1:]; runpy.run_path(sys.argv[0], run_name="__main__")
B
(cd "$D" && CAU_MA_TEP="$T/ma.json" DEVOPS_TOOL_HOME="$W/goc" "$PY" -c 'import sys, devops_cau as C; C.save_code(sys.argv[1])' "$MA")
kiem "đặt mã thử vào thư mục thử" "$([ -s "$T/ma.json" ]; echo $?)"

# ── cầu thử dựng lại: config.ROOT, đối chiếu, Jenkins, xuất LAN đều trong thư mục thử ────────────────────────────────────
dung_lai() {
  local pid; pid=$(/usr/sbin/lsof -ti "tcp:$CONG" -sTCP:LISTEN 2>/dev/null | head -1)
  [ -n "$pid" ] && kill "$pid" 2>/dev/null
  for i in $(seq 1 40); do curl -s -o /dev/null --max-time 1 "$E2E_URL" || break; sleep 0.25; done
  (env E2E_TOOL_HOME="$W/goc" CAU_DOI_CHIEU_PY="$W/doi_chieu_gia.py" CAU_JENKINS_PY="$W/jk_gia.py" CAU_AWS_PY="$W/sm_gia.py" CAU_AWS="$W/aws-gia" CAU_AWS_BOTO_PY="$W/boto-gia.py" AWS_CONFIG_FILE="$W/aws-config" \
     CAU_XUAT_TEP="$W/xuat.json" CAU_DEVOPS_RA="$W/ra/devops.json" /bin/bash "$KHOI" > /dev/null 2>&1 &)
  for i in $(seq 1 60); do curl -s -o /dev/null --max-time 1 "$E2E_URL" && return 0; sleep 0.25; done
  return 1
}
dung_lai; kiem "cầu thử dựng lại với thư mục gốc, đối chiếu và Jenkins giả" $?
GOC=$(curl -s -m 5 "${E2E_URL%/}/sm/truong?env=prod" | "$PY" -c 'import json,sys; k=json.load(sys.stdin); print(k.get("tep",""), k.get("loi",""))')
kiem "cầu thử đọc tệp secret giả (config.ROOT ở thư mục thử)" "$([ "$GOC" = "aws_secrets_prod.json " ]; echo $?)" "$GOC"

# ── bấm thật trên Chrome headless của Mac ────────────────────────────────────────────────────────────────────────────
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --remote-debugging-port=$CONG_CDP --user-data-dir="$W/chrome" --no-first-run --disable-gpu about:blank > /dev/null 2>&1 & PG=$!
for i in $(seq 1 40); do curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$CONG_CDP/json/version" && break; sleep 0.25; done
MA="$MA" CDP="http://127.0.0.1:$CONG_CDP" "$NODE" "$D/tests/e2e_secret.cjs"; kiem "lượt bấm trên trang (tests/e2e_secret.cjs)" $?
kill "$PG" 2>/dev/null; PG=""

# ── tệp sau lượt bấm ─────────────────────────────────────────────────────────────────────────────────────────────────
kiem "tệp so cũ prod.json (main) không bị đè sau Save và Compare build" "$([ "$(md5 -q "$DC/prod.json")" = "$DAU_MAIN" ]; echo $?)"
"$PY" -c 'import json,sys; k=json.load(open(sys.argv[1])); sys.exit(0 if k.get("che_do")=="build" and "ORD_BUILD_ONLY" in k["dich"]["order-fulfilment"]["khong_mac_dinh"] else 1)' "$DC/prod.build.json" 2>/dev/null
kiem "kết quả build ghi riêng prod.build.json" $? "$(ls "$DC")"
"$PY" -c 'import json,sys; v=json.load(open(sys.argv[1]))[0]["secret_value"]; sys.exit(0 if v.get("ORD_PII_ENCRYPTION_KEY")=="gia-khoa-e2e-190" and v["DB_URL"]=="postgres://gia.local/ord" else 1)' "$G/aws_secrets_prod.json"
kiem "Save ghi field ORD_PII_ENCRYPTION_KEY giả vào tệp thử, field cũ giữ nguyên" $?
"$PY" -c 'import json,sys; v=json.load(open(sys.argv[1]))[0]["secret_value"]; sys.exit(0 if v=={"FETCH_GIA_A":"gia-a","FETCH_GIA_B":"gia-b"} else 1)' "$W/goc/resources/classforme/sit/aws_secrets_sit.json" 2>/dev/null
kiem "Fetch SIT giả ghi tệp làm việc aws_secrets_sit.json trong thư mục thử" $? "$(ls "$W/goc/resources/classforme/sit" 2>&1)"
[ "$TRUOC" = "$(dau_that)" ]; kiem "~/.config/fa-cau thật (ma.json, doi-chieu) không đổi" $?
ls "$ANH"/*.png 2>/dev/null | sed 's#.*/#ảnh: #'
echo "e2e_secret: $hong HONG"
exit $((hong > 0))
