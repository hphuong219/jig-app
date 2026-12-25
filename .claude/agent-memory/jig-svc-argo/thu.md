# Tự kiểm trước bàn giao — màn Argo

- Luôn chạy: `make check-tinh`, tests/bat_bien.py, ranh_gioi.py, luong_cau.py; chạm cầu thì thêm pham_vi.py. ⟨đọc CLAUDE.md⟩
- Test gắn với màn: danh sách ở man/argo/tests/TESTS và nguon/argo/TESTS; `make test-man MAN=argo` chạy cả bộ. ⟨đọc Makefile⟩
- docs/qc/ban-do-test.md mới có argo_cani_luot.py cho màn Argo (phần còn lại hẹn 2.4.9); tệp khác tra TESTS và scope ở units.toml. ⟨đọc ban-do-test.md⟩
- Nháp và bản chép để ở `../../jig-nhap/argo/` (từ gốc repo), `TMPDIR` cũng trỏ vào đó; không để ở chỗ khác. Xong thì xoá đúng thư mục con của mình, viết rõ đường dẫn.
- Chạm đăng nhập Argo: chạy man/argo/tests/argo_cua_so_rieng.py, argo_token_dem.py, tests/to_chuc.py, tests/keychain.py.
- Chạm đường Sync hay xoá: chạy tests/argo_sync.py và tests/argo_xoa.py.
- Chạm can-i, Why? hay đổi token: chạy man/argo/tests/argo_cani_luot.py.
- argo_lo.test.cjs: kèm `--test-force-exit --test-timeout=30000`, vì assert hỏng giữa lô làm node treo.
- Đỏ thì sửa mã rồi ghi cả kết quả lượt đầu; test cũ đỏ vì hành vi đổi đúng ý thì khai cho QC, không sửa test.
- pham_vi.py đỏ có thể do mã dở của màn khác chung cây (AC-748): xem tên hàm trong dòng đỏ trước.
- Chập chờn đã biết: tests/ssh_giu.py; tests/argo_log.py đỏ khi hai lần Download rơi vào hai phút. ⟨đọc tech-debt.md, bay.md của QC⟩
- tests/jk_argo_loi.py: trọn bộ hơn 15 phút, không nằm trong `make check`. Chỉ chạy khi sửa tệp nó cài lỗi; chọn ca bằng mã (`… C5 C6`). rc 124 là bị cắt, không phải đỏ. ⟨đo 2026-12-24⟩
- Báo xong test thì dò lại tiến trình của mình một lần: node con có thể còn sống sau khi test đã in kết quả (AC-778).
