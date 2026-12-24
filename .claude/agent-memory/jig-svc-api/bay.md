# Bẫy ở màn API

- 2026-12-08 [AC-384] Password grant sai lặp lại có thể khoá tài khoản Keycloak của realm (Brute Force Detection).
  Tránh: giữ chốt ở PROD: bị từ chối thì không gọi lại tới khi lưu Settings, Check again hay đổi thông tin đăng nhập. ⟨đọc goi_api.py::kc_login⟩
- 2026-12-08 [AC-384] /api/cai lưu cả goc+bien+kc một lượt: gửi thiếu phần nào là xoá phần đó, trừ pass và client_secret. ⟨đọc goi_api.py::save_settings⟩
  Tránh: Setup muốn sửa Keycloak thì mở API settings, không làm form thứ hai.
- 2026-12-11 [AC-415] Định đổi nguồn danh sách env của màn thì soát save_settings trước: nó chỉ giữ env có trong danh sách. ⟨đọc goi_api.py::save_settings⟩
