# Nạp bằng `.` SAU tests/e2e_ws_cau.sh và tests/e2e_gop_cau.sh. Cho e2e PROD của Secrets (quyết định 26/11; D-78: không còn đăng nhập riêng cho PROD):
# AWS CLI giả và boto3 giả (lệnh who) để phép kiểm AWS PROD (nguon/aws/sso.py sts, AC-355; nguon/aws/prod.py, AC-382) ra san_sang, một profile prod trong AWS_CONFIG_FILE thử
# và profile PROD gán ở Setup › Workspaces (aws-env.json trong HOME thử). Chỉ cài vào BẢN CHÉP của cầu.
# AC-390 (D-78): tệp viết lại, chỉ dựng AWS PROD giả; không dựng đăng nhập riêng hay kho phiên nào cho PROD.
prod_gia() {
cat > "$W/gia/aws" <<P
#!$PY
import json, sys, time
a = sys.argv[1:]
if a[:2] == ["configure", "export-credentials"]: print(json.dumps({"Expiration": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() + 3600))}))
P
  chmod 700 "$W/gia/aws"
cat > "$W/gia/boto.py" <<P
import json, sys
a = sys.argv[1:]
if a[:1] == ["who"]: print(json.dumps({"Account": "111111111111", "Arn": "arn:aws:sts::111111111111:assumed-role/AWSReservedSSO_Admin_0123456789ab/e2e"}))
elif a[:1] == ["probe"]:  # AC-516 (E-S21): dò env một lần; prod-admin ok, không secret env thấp nào (PROD không dò)
  envs = [e for e in a[a.index("--envs") + 1].split(",") if e]
  print(json.dumps({"p": {a[i + 1]: {"st": "ok" if a[i + 1] == "prod-admin" else "sso", "arn": "arn:aws:sts::111111111111:assumed-role/AWSReservedSSO_Admin_0123456789ab/e2e" if a[i + 1] == "prod-admin" else "",
                                     "account": "111111111111" if a[i + 1] == "prod-admin" else "", "envs": {e: 0 for e in envs}} for i, x in enumerate(a) if x == "--profile"}}))
else: sys.exit(1)
P
}
# <mã đã chép>: cầu dùng aws giả (ws_mo đặt CAU_AWS=/usr/bin/false cho mọi ca khác).
# nguon/aws/sso.py gọi cai_dat.aws_cli() và đọc sso.BOTO_PY lúc chạy; cau/server.py không import chúng, nên bản vá tự import (chỉ ở bản chép, mã thật không đổi).
prod_va() { printf '\n\nimport cai_dat  # e2e PROD: aws giả, boto3 giả\ncai_dat.aws_cli = lambda: %s\nfrom nguon.aws import sso as _sso\n_sso.BOTO_PY = %s\n' "'$W/gia/aws'" "'$W/gia/boto.py'" >> "$1/cau/server.py"; }
# <thư mục trạng thái>: profile prod-admin trong AWS_CONFIG_FILE thử; Setup › Workspaces gán prod-admin cho PROD của All projects (khoá '', HOME thử).
prod_trang_thai() { printf '[profile prod-admin]\nsso_account_id = 111111111111\nsso_role_name = Admin\nsso_session = aeh\n' > "$1/aws-config"
  mkdir -p "$1/nha/.config/fa-cau"; printf '{"": {"PROD": "prod-admin"}}\n' > "$1/nha/.config/fa-cau/aws-env.json"; }
