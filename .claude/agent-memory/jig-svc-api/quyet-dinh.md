# Quyết định Authority về màn API (còn hiệu lực)

- 2026-12-08 [AC-384] Keycloak: MỘT bộ/Project (server, client, user, pass, client_secret), chỉ realm theo env. ⟨đọc goi_api.py::default⟩
- 2026-12-08 [AC-384] user, pass, client_secret có thể là {{dich-vu.TRUONG}}; chỉ khi đó Keycloak PROD cần Fetch PROD. ⟨đọc goi_api.py::kc_form⟩
- 2026-12-08 [AC-387] Q-C(1): Keycloak chưa sẵn sàng chỉ tắt request/luồng dùng kc, không tắt cả màn. ⟨đọc api.js::kcGate⟩
- 2026-12-08 [AC-388] Q-C(2): PROD gõ «PROD» kèm mã; mã nhớ 15' hay Touch ID thay việc gõ mã. ⟨đọc goi_api.py::need_confirm⟩
- 2026-12-08 [AC-388] Q-C(3): luồng toàn GET ở PROD vẫn hỏi một lần. ⟨đọc goi_api.py::run_flow⟩
- 2026-12-11 [D-80, AC-415] Màn API luôn có PROD, một lần, ở cuối; không theo cờ Project hay nguồn. ⟨đọc api.py::envs⟩
