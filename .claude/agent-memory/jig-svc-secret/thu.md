# Thử nhanh màn Secrets — lệnh, cổng, thư mục

## Chạy ở đâu
- 2026-12-02 [lead] shield check chạy trên .203; test lẻ và e2e chạy trên Mac qua scratchpad mac-check.sh <nhãn> <lệnh>. (thay bản 01-12)
- 2026-12-02 [lead] make check trên Mac hỏng ở tests/do_may.py AC-170 (Mac có brew thật) → đừng chạy make check trên Mac.
- 2026-12-02 [AC-339] mac.py e2e chỉ nhận tests/e2e_*; e2e của màn chạy: mac-check.sh `<nhãn> CONG=8497 CHUP=/tmp/x /bin/bash man/secret/tests/e2e_sm_loc_wk.sh`.
- 2026-12-02 [AC-351] Thử falsifier e2e nhanh: sau một lần mac-check, ghi đè tệp trong ~/jig-check/<nhãn>/ qua ssh rồi chạy lại script ở đó.
- 2026-12-02 [AC-341] Đo 1:1: `MAN=secret TRANG_THAI=tat-ca CONG=8574 bash tests/proto/do_1_1_mac.sh` chạy TỪ .203 (tự ssh Mac), ~3+ phút; không bọc mac-check.
- 2026-12-03 [PR #7] Thử test một nhánh khác: `git archive <nhánh> | tar -x -C <scratch>` rồi node --test/python3 ở .203.

## Không cần cầu
- 2026-12-01 [D-76] rsync bản sao vào ~/jig-<việc>, `CAU_AWS_PY=<bản sao>/bo-skill/aws-sm/scripts/aws_sm.py /usr/bin/python3 -I`, gọi `midnight.profiles()`.
- 2026-12-01 [D-76] Mac không có `timeout`. Thiếu CAU_AWS_PY thì skill không thấy; trang báo loi_do theo env.

## aws giả và dữ liệu thật
- 2026-12-08 [PLAN] Test AC-294 (Sign in device code) nằm ở man/secret/tests/sm_midnight.py, KHÔNG có tests/sm_dang_nhap.py.
- 2026-12-09 [AC-355] aws giả (sm_midnight.py): AWS_STS mặc định het (rc 255); ok ghi lại cache +60 kèm refreshToken; ok-giu không ghi (thử memo).
- 2026-12-01 [D-76] Dữ liệu thật: profile default (SIT/PT/UAT), aeh-preprod (PREPROD), aeh-prod-saas; locate bỏ profile SSO hết hạn, ~12 giây cho 4 env.
- 2026-12-02 [XÉT lọc env] Profile default gom SIT/PT/UAT nên tab Secrets không lọc env thì trộn 3 env trong một danh sách.
- 2026-12-01 [D-76 S6] Trên Mac workspace e1c39cf9 gán cả 4 env = default.

## AWS giả qua HTTP (không gọi AWS thật)
- 2026-12-21 [S-1] Chạy sm_boto.py thật với HOME giả + AWS_ENDPOINT_URL=http://127.0.0.1:<cổng> (botocore 1.44 nhận cho sso, sso-oidc, sts, secretsmanager). Venv: ~/Library/Application Support/Jig/devops/.venv.
- 2026-12-21 [S-1] Mẫu fake_aws.py/chay.sh (xoay refresh token, trễ CreateToken) xem /tmp/jig-svc-secret-xet.md; scratchpad có thể mất.

## Repo giả cho bộ quét
- 2026-12-23 [AC-770] Repo giả phải chép shared/env.go thật (có DocCo); thiếu định nghĩa thì co.Co("X") cố ý không được nhận.
