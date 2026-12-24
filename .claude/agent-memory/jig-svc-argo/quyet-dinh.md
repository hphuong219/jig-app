# Quyết định còn hiệu lực — màn Argo

- 2026-12-08 [D-18, Q-M10, AC-378] Token Argo PROD lưu bền trong Keychain (Setup lưu sau khi kiểm userinfo). ⟨đọc argo_token.py::read_token⟩
- 2026-12-08 [AC-381] Không còn phiên PROD hay gate_cluster; nút ghi theo trạng thái Argo PROD của prod_access. (thay AC-378) ⟨đọc argo.js::pgGate⟩
- 2026-12-08 [AC-378] Token sống khoảng 1 giờ, nên het_phien là ca thường, không phải lỗi. [?]
- 2026-12-08 [Q-E, Q2-a, AC-320] Trần lô 5 app chỉ khi env đúng chữ PROD; PREPROD trên cụm PROD KHÔNG trần. ⟨đọc argo.js::capped⟩
- 2026-12-08 [Q-A] Quyền null = nút BẬT kèm «Permission not checked»; học false từ 403 đầu tiên. ⟨đọc argo.py::quyen⟩
- 2026-12-08 [Q-B] Không spike, không chạy trên Argo thật ở phiên implement; Authority tự thử ở TEST. ⟨đọc PRD bỏ phiên PROD⟩
- 2026-12-02 [AC-322, lead] Trạng thái chỉ app có (hop-lo) thì proto KHÔNG mở hộp gần giống; không miễn chi_proto của hộp khác.
- 2026-12-23 [Authority] Chủ màn chạy phép tĩnh và test có sẵn trước bàn giao (thay luật cấm chạy test). ⟨đọc CLAUDE.md⟩
- 2026-12-23 [Authority] Gộp vai chưa đồng ý, còn bàn; lo trí nhớ của agent phình ra. ⟨đọc biên bản retro⟩
