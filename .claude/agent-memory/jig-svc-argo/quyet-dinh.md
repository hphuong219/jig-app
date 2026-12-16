# Quyết định còn hiệu lực — màn Argo

- 2026-12-08 [D-18, Q-M10, AC-378] Token Argo PROD bền trong Keychain ARGO_PROD_TOKEN (Setup lưu sau userinfo); read_token('prod') đọc biến phiên rồi Keychain.
- 2026-12-08 [AC-378] Chặn PROD chỉ do gate_cluster. Token là id_token Azure ~1 h, nên het_phien là ca thường, không phải lỗi.
- 2026-12-08 [Q-E, Q2-a, AC-320] Trần lô 5 app chỉ khi JIG.env === 'PROD' đúng chữ; PREPROD (cụm PROD) KHÔNG trần. (thay bản 02-12, gộp)
- 2026-12-08 [Q-A] Quyền null = nút BẬT kèm «Permission not checked» (không tắt); học false từ 403 đầu.
- 2026-12-08 [Q-B] Không spike, không chạy gì trên Argo thật ở phiên implement; Authority tự thử ở TEST.
- 2026-12-02 [AC-322] Lead chốt: đo 1:1 trạng thái chỉ app có (hop-lo) thì proto KHÔNG mở hộp gần giống; không miễn chi_proto của hộp khác.
- 2026-12-02 [AC-322] Hộp lô chỉ cần một regex M-A12 «lớp phủ div.danger.modal».
