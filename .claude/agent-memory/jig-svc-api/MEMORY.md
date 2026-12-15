# jig-svc-api — trí nhớ màn API

- 2026-12-08 [AC-384] Keycloak cấu hình MỘT bộ/Project (server, client, user, pass, client_secret), chỉ realm theo env; user/pass có thể là {{dich-vu.TRUONG}} từ tệp secret đã Fetch → «Keycloak PROD» phụ thuộc Fetch PROD.
- 2026-12-08 [AC-384] Password grant sai lặp lại có thể khoá tài khoản (Brute Force Detection của realm): phép kiểm C-PROD-1 không được tự thử lại khi lỗi xác thực; memo lỗi tới khi lưu Settings / Check again.
- 2026-12-08 [AC-384] /api/cai lưu cả goc+bien+kc một lượt: form khác gửi thiếu goc/bien sẽ xoá chúng. Setup sửa Keycloak thì mở API settings, đừng làm form thứ hai.
- 2026-12-08 [AC-369] Hứa với jig-svc-vo: API dùng thành phần nút ghi với C-PROD-1, KHÔNG có quyen (C-PROD-2 không áp ở API); thành phần phải coi thiếu quyen là không áp dụng.
- 2026-12-08 [AC-388] tests/cong_cu_moi.py (chu.py báo MỒ CÔI nhưng nằm trong man/api/tests/TESTS) khẳng định PROD không hỏi mã (:179-183) → API sửa trong AC-388.
- 2026-12-08 [AC-366] Setup thêm mức "low+prod" ở cau/confirm.py cho /api/gui,/api/luong; JIG.guard (ui/jig.js:278) đã có ô env + mã + Touch ID, không cần đổi ui/jig.js.
- 2026-12-08 XÉT PRD bỏ phiên PROD: docs/prds/prd-jig-bo-phien-prod-2026-12-08/xet/jig-svc-api.md (Q-API-1..5 chờ Authority).
- 2026-12-08 PRD bỏ phiên PROD đã ĐÁNH SỐ LẠI AC: API = AC-387 (Keycloak C-PROD-1), AC-388 (gửi PROD low+prod, liệt kê bước, Activity), AC-390 phần test. Plan: docs/prds/prd-jig-bo-phien-prod-2026-12-08/plan/jig-svc-api.md.
- 2026-12-08 [AC-387] Q-C chốt: Keycloak chưa sẵn sàng chỉ tắt request/luồng dùng kc; mã nhớ 15'/Touch ID thay gõ mã ở PROD nhưng vẫn gõ «PROD»; luồng toàn GET ở PROD vẫn hỏi.
- 2026-12-08 [AC-387] Quyết trong Plan: đăng ký C-PROD-1 từ man/api/cau/__init__.py (man.*.cau nạp ở cau/routes.py:29), KHÔNG làm nguon/api/. Đề nghị Setup: fn(ws, fresh=False), fresh=False không gọi mạng (chua_kiem).
- 2026-12-08 [AC-365] Hứa với jig-svc-setup: nút «Edit login» = top.location.hash='api/keycloak'; màn API mở API settings, cuộn tới Keycloak, focus Realm PROD, rồi setSub('').
- 2026-12-08 Kiểu test: tools/bien_lai.py chạy .cjs chỉ test có tên chứa mã AC; .py phải có mã AC trong check() → đặt tên phép thử mang AC-387/AC-388.
