# Thư viện của lead (không tự nạp)
Mỗi dòng: mở khi nào → điều cần biết.

- Mở khi lại chạy cổng từ một máy Linux sang Mac → từng dùng `shield check --cmd "bash mac-check.sh <chủ-AC>"` (rsync sang Mac rồi make check); script chưa bao giờ vào repo.
- Mở khi do_1_1_mac hay mac.py nối sai chỗ → bản cũ tự ssh sang Mac; từ AC-737 chạy tại chỗ trừ khi đặt SAS_JIG_SSH/SAS_JIG_MAC.
- Mở khi phải viết lại lịch sử git → filter-branch dùng `-- nhánh ^main`; khoảng có main làm mất chữ ký, đổi hash.
- Mở khi guard_twin chặn Edit trong repo → từng gặp 03/12 khi repo nằm trong factory-agent; Authority tự ghi hoặc dời repo ra ngoài.
- Mở khi sửa đăng nhập GitLab trong tab SSH → quyết định ở docs/prds/prd-jig-ssh-gitlab-login-2026-12-15 (vòng 2 thay D-G1, 4, 7, 10); AC-667 còn nợ.
- Mở khi sửa tuyết đọng Frost → quyết định ở docs/prds/prd-jig-frost-tuyet-dong-2026-12-15; test mới để tệp riêng vì khung_storm ghim khung_midnight.
- Mở khi người dùng thấy PROD thiếu ở Secrets → có thể đang đứng nhầm workspace cùng tên Project (van-hanh.md, Máy Mac).
