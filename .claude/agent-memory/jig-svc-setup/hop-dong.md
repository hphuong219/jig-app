# Điều đã hứa với chủ khác

- 2026-12-09 [AC-364 Q-S2] prod_access.register(nguon, fn, nen=True), fn(ws)->C-PROD-1; one(ws,n,fresh,wait), put(), forget(nguon,ws); view(ws)->{ds,san_sang,tong,dau}. (thay bản 08-12)
- 2026-12-09 [AC-364] Keycloak (chủ API) nen=False: cache quá hạn trả nguyên, không kiem_lai; chủ API tự put/forget. Nguồn khác quá hạn trả bản cũ + kiem_lai.
- 2026-12-09 [AC-364] POST /setup/prod/kiem {nguon}: forget + one(fresh) chỉ nguồn đó; không nguon thì forget + view(fresh). (thay bản 08-12)
- 2026-12-08 [AC-372 Q-G] Hứa vo: GET /setup/nghi -> {ve_thap,nghi_phut,da_luu}, mặc định bật 15 phút.
- 2026-12-08 [AC-368] Đích 'c-prod' (chip cũ của shell) giữ trỏ hộp PROD access cho tới khi AC-368 bỏ chip.
- 2026-12-15 [AC-655 M-ST20 AC-661 AC-662] M-ST20 (MIEN setup_proto + tests/proto/mien_tru.json) phủ hàng Rain/Lightning, nhãn Q-S8, tip, toast. Đổi chữ thì sửa cả hai chỗ.
- 2026-12-15 [AC-661] themeMark(b, d) đọc rain/lightning từ detail jig-theme nếu là boolean, không thì lookRaw(); chủ phát sự kiện phải giữ khuôn detail đó.
- 2026-12-15 [AC-654] lookSet (setup.js) trộn thô jig-giao-dien, không qua gdSua. Khoá mới cập nhật từ cửa sổ khác cần theme-dau.js thêm vào chuỗi chống phát lại `moi`.
