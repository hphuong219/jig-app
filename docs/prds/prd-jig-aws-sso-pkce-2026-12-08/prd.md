---
title: "Jig: Secrets › Sign in AWS không cần mã xác nhận (PKCE)"
status: Authority duyệt 2026-12-08 («các việc đề xuất đều oke»; sửa FR-201 / AC-294)
created: 2026-12-08
---
# PRD (làn nhanh): Secrets › Sign in AWS bằng PKCE, bỏ mã device code

**Cho ai:** Persona 1, 2. **Mã:** FR-229, AC-357 (jig-svc-secret). Cỡ S. Không chạm lõi, không đổi stack. **Sửa FR-201 / AC-294** (`prd-jig-midnight-prototype-2026-11-30/prd.md:417`, `:557`) nên cần Authority gật. Nên làm sau FR-228.

## Hiện trạng
Có ba đường đăng nhập AWS và chúng không giống nhau:
- Secrets › Sign in: `nguon/aws/sso.py:80-131` chạy `--use-device-code`, mã XXXX-XXXX hiện ở `man/secret/trang/sm.js:203-240`. Người dùng phải đối chiếu mã trên web, thêm một bước.
- Setup › AWS (`cai_dat.py:325-341`) đã dùng PKCE, không có mã.
- AWS CLI từ 2.22 mặc định dùng PKCE (Mac người dùng: 2.43.3). PKCE an toàn hơn device code, vì device code là đường phishing đã biết.

## FR-229
Secrets › Sign in chạy `aws sso login --sso-session <s>` không kèm `--use-device-code`. Trang bỏ thẻ mã, chỉ còn «Finish sign-in in your browser». AWS CLI < 2.22 (đo bằng `aws --version`) thì giữ device code như cũ. Phần còn lại của AC-294 vẫn giữ: output không ra đĩa hay log, Cancel được, quá 300 giây thì dừng.

| AC | Chủ | Điều phải đúng | Falsifier |
|---|---|---|---|
| AC-357 | jig-svc-secret | CLI ≥ 2.22: argv không có `--use-device-code`, trang không hiện thẻ mã; CLI < 2.22: argv có `--use-device-code` và trang hiện mã như AC-294 | aws giả ghi argv và trả `--version` 2.43.3: argv có `--use-device-code` hoặc trang còn thẻ mã thì sai; aws giả trả 2.15: argv thiếu `--use-device-code` thì sai; test AC-294 ở `man/secret/tests/sm_midnight.py:322-364` đỏ ở phần Cancel/300 giây thì sai |

## Cần Authority quyết
- Đổi FR-201 từ «Sign in bằng device code» thành «Sign in bằng PKCE, device code khi CLI cũ». Gật thì cập nhật dòng AC-294 trong PRD Midnight cho khớp.
