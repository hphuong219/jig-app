# Tự kiểm và thử màn Git

## Trước bàn giao (chỉ chạy; ghi kết quả lượt đầu kể cả đỏ)
- 2026-12-23 [luật mới] Luôn chạy make check-tinh, tests/bat_bien.py, tests/ranh_gioi.py, tests/luong_cau.py; chạm cầu thêm tests/pham_vi.py (14 s) ⟨đọc CLAUDE.md⟩
- 2026-12-23 `make test-man MAN=git` chạy ranh_gioi rồi test của màn và của nguon mà màn nạp ⟨đọc Makefile::test-man⟩
- 2026-12-24 git.js → man/git/tests/git_midnight.test.cjs (6 s). ws_trang chạy 1/63 ca, gop_jenkins 0/46: thoát 0 không phải bằng chứng (thay bản 23-12)
- 2026-12-24 Ca nháp có phím tắt: đặt `nghe.keydown = []` trước, trình nghe của ca trước còn sót làm xanh oan ⟨đọc git_midnight.test.cjs::nghe⟩
- 2026-12-24 Toast trong DOM giả tắt sau 5 ms (JIG.TOAST_MS): bọc JIG.toast để lấy chữ, đừng đọc .toast sau khi chờ
- 2026-12-23 gl_cmd.py → man/git/tests: gl_lenh.py (16 s), mr_nhan.py (5 s), mr_ngoai_nhom.py (2 s) ⟨đọc qc/AC-748.md⟩
- 2026-12-23 cau/mr.py → man/git/tests: mr_gop.py (28 s từ AC-787), mr_dong.py, tag.py, mr_nhan.py; tests/git_quen_waiting.py, tests/gop.py (3 s mỗi tệp) ⟨đọc qc/AC-748.md⟩
- 2026-12-23 client.py → cả hai dòng trên, thêm man/cho/tests/cho_duyet.py (12 s) vì Waiting dùng chung ⟨đọc qc/AC-748.md⟩

## Đo
- 2026-12-02 [AC-347] GitLab giả có GL_TRE (giây mỗi lời gọi) để đo đọc song song; test dùng 0,4 s, ngưỡng 4× ⟨đọc mr_nhan.py⟩
- 2026-12-24 Bố cục không cần cầu: Chromium headless có sẵn, page.route trả git.html ghép tay (theme + ui.css + git.css + git.js). Dưới ~700 px cột tên về 0 từ trước
- 2026-12-24 Dữ liệu GitLab đổi giữa lô: nối GL_DOI vào skill giả, lần đọc thứ n trả thân khác (retro-ban-goc/nhap-nham-mr/git/ca-AC-787-gui.py)
- 2026-12-24 Không chạy hai lượt test cùng lúc trên một bản chép: đột biến của lượt này làm bẩn lượt kia, mất công chạy lại
- 2026-12-24 Lượt đột biến dài thì chạy nền: hết giờ giữa chừng là bản chép còn mã đột biến, phải dựng lại (đã dính hai lần)
- 2026-12-24 Mã thoát: `rc=$?` ngay sau lệnh. `echo "$(basename x) $?"` in mã của basename, luôn 0 (tôi đã báo sai cách này hai AC)
- 2026-12-24 Nháp để ở `../../jig-nhap/git/` (tính từ gốc repo), không chỗ nào khác; chạy test thì `TMPDIR` cũng trỏ vào đó. Xong thì xoá, trừ ca và diff cần giữ
- 2026-12-24 Dựng, xoá nháp bằng đường dẫn đầy đủ, đừng `BIẾN=…;` ở đầu lệnh: hook rtk có thể làm biến rỗng. Nhìn thư mục trước khi xoá
- 2026-12-24 Đồng hồ giả cho cầu: thay `mr.time` bằng đối tượng có monotonic, sleep tự đẩy giờ (retro-ban-goc/nhap-nham-mr/git/ca-AC-787-tran.py)
- 2026-12-24 Đột biến chỉ tính là bị bắt khi bản nền XANH đủ mọi ca đang chạy; ca đỏ sẵn làm đột biến sống sót trông như bị bắt
- 2026-12-24 DOM giả giữ lớp .backdrop của hộp vừa đóng: gỡ đi trước khi gọi show(), không thì nó không đọc
