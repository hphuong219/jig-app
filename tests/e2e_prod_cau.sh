# Nạp bằng `.` SAU tests/e2e_ws_cau.sh và tests/e2e_gop_cau.sh. Cho e2e PROD của Secrets (quyết định 26/11): AWS CLI giả để «Sign in to PROD…» chạy được
# (aws sso login, sts get-caller-identity, configure export-credentials), một profile prod trong AWS_CONFIG_FILE thử. Chỉ cài vào BẢN CHÉP của cầu.
prod_gia() {
cat > "$W/gia/aws" <<P
#!$PY
import json, sys, time
a = sys.argv[1:]
if a[:2] == ["sts", "get-caller-identity"]: print(json.dumps({"Arn": "arn:aws:sts::1:assumed-role/AWSReservedSSO_Admin_0123456789ab/e2e"}))
elif a[:2] == ["configure", "export-credentials"]: print(json.dumps({"Expiration": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() + 3600))}))
P
  chmod 700 "$W/gia/aws"; }
# <mã đã chép>: cầu dùng aws giả (ws_mo đặt CAU_AWS=/usr/bin/false cho mọi ca khác)
# cau/server.py Midnight không import cai_dat (prod_session gọi cai_dat.aws_cli() lúc chạy), nên bản vá tự import
prod_va() { printf '\n\nimport cai_dat  # e2e PROD: aws giả\ncai_dat.aws_cli = lambda: %s\n' "'$W/gia/aws'" >> "$1/cau/server.py"; }
prod_trang_thai() { printf '[profile prod-admin]\nsso_account_id = 111111111111\nsso_role_name = Admin\nsso_session = aeh\n' > "$1/aws-config"; }
