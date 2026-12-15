# Bẫy ở màn API

- 2026-12-08 [AC-384] Brute Force Detection: password grant sai lặp lại có thể khoá tài khoản Keycloak của realm.
  Tránh: phép kiểm C-PROD-1 không tự thử lại khi lỗi xác thực; memo lỗi tới khi lưu Settings / Check again.
- 2026-12-08 [AC-384] /api/cai lưu cả goc+bien+kc một lượt: form nào gửi thiếu goc/bien sẽ xoá chúng.
  Tránh: Setup muốn sửa Keycloak thì mở API settings, không làm form thứ hai.
