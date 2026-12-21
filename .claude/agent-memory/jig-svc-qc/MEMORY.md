## Phản xạ
- 2026-12-21 [2.4.4] Bằng chứng check thật duy nhất là .shield/pack/1/CHECK.json (cmd, exit, ts, tree); so ts với git log để biết check có phủ commit không.
- 2026-12-21 [2.4.4] Lead ghi việc giao QC ở <PRD>/qc/giao-viec.md; đọc trước mọi phiên của đợt.
- 2026-12-21 [luat] Falsifier luôn kèm một đột biến giữ hành vi: test phải còn xanh (chống kiểm chữ).
- 2026-12-21 [thu] Thư mục nháp falsifier đặt tên theo mã AC (scratchpad/acNNN): phiên QC song song dùng chung scratchpad, ghi đè x/y.
- 2026-12-21 [dua] Đua song song: điểm hẹn Condition.wait_for(đủ người, timeout nhỏ) trong giả lập → mã cũ đỏ chắc chắn, mã vá chỉ tốn một trần.
- 2026-12-21 [hook] Lệnh Bash có chữ «commit» bị guard_commit.py chặn như git commit; ghi tệp chứa chữ đó bằng Write.

- 2026-12-21 [tang] Test .py dưới man/ khai trong TESTS tự vào make check (KT_MAN grep ^man/…\.py); tầng phát hành phải qua vỏ tests/e2e_*.sh.
- 2026-12-21 [check] Hash cây gồm mọi tệp (cả agent-memory, qc/check.md): ghi trí nhớ và check.md TRƯỚC shield check; sau check không ghi gì.

## Chỉ mục
- tầng phát hành: không có mục Makefile; dùng vỏ tests/e2e_*.sh nhắc AC-n → sj_dau.py phat-hanh bước e2e đòi biên bản mac.py xanh
- nhat-ky.md — ghi thô sau mỗi phiên
- thu.md — đo giờ, dựng bản nháp falsifier
- bay.md — bẫy quét AST, tệp mã bị tách
- docs/qc/ban-do-test.md — mở 2026-12-21

## Đang dở
- 2026-12-21 [2.4.4] CHECK lần 2 trên 1e94ce1 + 4 test sửa chưa commit (argo_cani, doi_chieu, ssh_gitlab_login, check_song); qc/check.md ghi trước check. Kết quả: xem CHECK.json.
- 2026-12-21 [AC-735] KIỂM ĐẠT: khối AC-735 cuối argo_cani_luot.py (16 ca), chưa commit; unit đề xuất ở qc/AC-735.md, chờ lead commit cùng argo.py/argo_xoa.py.
- 2026-12-21 [2.4.4] Còn: probe e2e_gop_cau.sh (AC-516), e2e Mac (AC-501, AC-717, các màn) trước CHẠY CHECK.
- 2026-12-21 [AC-730] KIỂM ĐẠT, test chưa commit (dem_the_he.py mục 11, luong_cau L5); chờ lead commit cùng cau/runner.py.
- 2026-12-21 [AC-731] KIỂM ĐẠT, test chưa commit (waiting_song_song.py mục 8, TESTS); receipt ở qc/AC-731.md.
- 2026-12-21 [AC-732] _that.py vào tầng phát hành qua vỏ tests/e2e_sm_sso_that_mac.sh (chưa commit); chưa có biên bản mac.py — cổng phat-hanh còn ✗ e2e AC-732.
- 2026-12-21 [AC-736] Xong, chưa commit: sj_dau.py phat-hanh kéo đơn vị có e2e theo scope đổi; test tests/sj_dau_phat_hanh.py (Makefile + tests/LOI). Lead commit.
