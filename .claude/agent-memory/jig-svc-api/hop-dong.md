# Hợp đồng với chủ khác

- 2026-12-08 [AC-369] jig-svc-vo: API gọi JIG.prodGate với C-PROD-1 Keycloak, KHÔNG có quyen; thiếu quyen là không áp dụng. ⟨đọc api.js::kcGate⟩
  API tự vẽ nút tắt và callout, không dùng prodBtn/prodNote: vo đổi khuôn hai hàm đó thì báo API. ⟨đọc api.js::kcAttr⟩
- 2026-12-08 [AC-365] jig-svc-setup: nút «Edit login» = top.location.hash='api/keycloak'. ⟨đọc setup.js::paFix⟩
  Màn API mở API settings, cuộn tới Keycloak, focus Realm PROD (Server khi còn rỗng), rồi setSub(''). ⟨đọc api.js::kcHash⟩
