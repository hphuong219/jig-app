# jig-svc-api — trí nhớ màn API

- 2026-12-08 [AC-384] Keycloak cấu hình MỘT bộ/Project (server, client, user, pass, client_secret), chỉ realm theo env; user/pass có thể là {{dich-vu.TRUONG}} từ tệp secret đã Fetch → «Keycloak PROD» phụ thuộc Fetch PROD.
- 2026-12-08 [AC-384] Password grant sai lặp lại có thể khoá tài khoản (Brute Force Detection của realm): phép kiểm C-PROD-1 không được tự thử lại khi lỗi xác thực; memo lỗi tới khi lưu Settings / Check again.
- 2026-12-08 [AC-384] /api/cai lưu cả goc+bien+kc một lượt: form khác gửi thiếu goc/bien sẽ xoá chúng. Setup sửa Keycloak thì mở API settings, đừng làm form thứ hai.
- 2026-12-08 [AC-366] Hứa với jig-svc-vo: API dùng thành phần nút ghi với C-PROD-1, KHÔNG có quyen (C-PROD-2 không áp ở API); thành phần phải coi thiếu quyen là không áp dụng.
- 2026-12-08 [AC-386] tests/cong_cu_moi.py (chu.py báo MỒ CÔI nhưng nằm trong man/api/tests/TESTS) khẳng định PROD không hỏi mã (:179-183) → API nhận sửa khi làm AC-386.
- 2026-12-08 [AC-385] Cần jig-svc-setup đổi cau/confirm.py:23 /api/gui,/api/luong sang luật «mã ở mọi env trừ PREPROD»; JIG.guard (ui/jig.js:278) đã có ô env + mã + Touch ID, không cần đổi ui/jig.js.
- 2026-12-08 XÉT PRD bỏ phiên PROD: docs/prds/prd-jig-bo-phien-prod-2026-12-08/xet/jig-svc-api.md (Q-API-1..5 chờ Authority).
