#!/bin/bash
# Vỏ cho mac.py, tầng phát hành: AC-732 (review 2.4.4 S-1) với botocore THẬT trong venv Jig. Chạy man/secret/tests/sm_sso_mot_lan_that.py:
# probe 8 profile và 4 tiến trình `who` song song làm mới token SSO đúng một lần mỗi sso-session (khoá tệp), cache ~/.aws/sso/cache
# mà boto3 đọc lại; khoá bị giữ thì `who` chờ ≤ 5 s < STS_LIMIT. Bản botocore giả (sm_sso_mot_lan.py) nằm ở check.
#   python3 .sas-jig/shield/mac.py e2e tests/e2e_sm_sso_that_mac.sh     (sj_dau.py phat-hanh đòi biên bản xanh khi commit sau mốc nhắc AC-732)
#   bash tests/e2e_sm_sso_that_mac.sh                                    (chạy thẳng trên Mac, ~8 s)
# Cần python có botocore: mặc định venv Jig ~/Library/Application Support/Jig/devops/.venv/bin/python, đổi bằng JIG_BOTO_PY.
# Thiếu botocore thì ĐỎ (HONG, exit 1), không bỏ qua: Mac phát hành luôn có venv Jig; bỏ qua lặng lẽ là mất đảm bảo mà không ai biết.
# HOME, AWS_CONFIG_FILE, khoá SSO đều ở thư mục tạm; AWS giả trên 127.0.0.1 (man/secret/tests/gia_aws_sso.py). Không gọi AWS thật.
cd "$(dirname "$0")/.." || exit 2
exec python3 man/secret/tests/sm_sso_mot_lan_that.py
