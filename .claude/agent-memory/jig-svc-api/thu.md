# Tự kiểm ở màn API (luật 23/12: chủ màn chạy test có sẵn, không viết, không sửa)

- 2026-12-23 Luôn chạy: make check-tinh, tests/bat_bien.py, tests/ranh_gioi.py, tests/luong_cau.py; chạm cầu thêm tests/pham_vi.py. ⟨đọc CLAUDE.md mục 2⟩
- 2026-12-23 Test của màn: ba tệp api_* trong man/api/tests/TESTS và tests/cong_cu_moi.py; tệp .sh ở đó là e2e, không chạy. ⟨đọc TESTS⟩
- 2026-12-23 Sửa luật xác nhận hay đường gửi ghi thì thêm tests/ma_nho.py, tests/xac_nhan.py. ⟨đọc hai tệp đó⟩
- 2026-12-23 docs/qc/ban-do-test.md chưa có test màn API: chọn theo TESTS và scope trong units.toml. ⟨đọc ban-do-test.md⟩
- 2026-12-24 Nháp và TMPDIR khi chạy test: ../../jig-nhap/api/ (tính từ gốc repo). Người dùng dặn không lưu gì của Jig ở chỗ khác.
