- 2026-12-21 [2.4.4] XÉT tình trạng QC 2.4.4 (chỉ đọc). Kết luận: chưa sẵn sàng. Thiếu: shield check trên cây d7226bb, test + đơn vị AC-720,
  sm_xuat_nen ca (e) chưa quét xuat_nen.py, e2e_gop_cau.sh chưa có probe (AC-516), e2e Mac (AC-501, AC-717, Git/Argo/Setup/Secrets/Waiting) chưa có bằng chứng.
  Bằng chứng hiện có: qc/thoi-gian-test-lead.tsv (27 tệp xanh, 230 s, lead tự chạy, không phải QC).
- 2026-12-21 [2.4.4] KIỂM AC-720 (test mới argo_cani.py) + sửa ca (e) AC-703: cả hai ĐẠT, falsifier trên bản archive. Ghi qc/AC-720.md, qc/AC-703.md, mở docs/qc/ban-do-test.md.
  Còn: lead dán unit AC-720; probe e2e_gop_cau.sh (AC-516); e2e Mac; rồi CHẠY CHECK.
- 2026-12-21 [AC-733] KIỂM ĐẠT: mở rộng sm_ds_nho.py (5 ca), falsifier bỏ midnight.py:324 → 5 đỏ; đột biến memory.pop giữ xanh; cũng xanh với runner HEAD.
- 2026-12-21 [AC-734] KIỂM ĐẠT: test mới man/argo/tests/argo_cani_luot.py (20 ca, 0,07 s), thêm vào TESTS. Falsifier 2d87e0e → 12 đỏ; bỏ `is` → 10; bỏ id(dem) → 3; đột biến id()!= giữ xanh. Chưa vào git; chờ lead dán unit.
- 2026-12-21 [AC-730] KIỂM ĐẠT: dem_the_he.py mục 11 (khe bọc runner._settle, tranh guard thật 30 lần, R-2), bỏ ca «drop_memory không dọn _the_he»; luong_cau L5 thêm _bump_mau.
  Falsifier 2d87e0e → 11 đỏ; 3 đột biến quá tay/R-2 đỏ đúng ca; đột biến giữ hành vi xanh. Receipt: bien_lai AC-730 tests/dem_the_he.py.
- 2026-12-21 [AC-731] KIỂM ĐẠT: waiting_song_song.py mục 8 (F1–F5, golden tuần tự cùng JIG_KIEM_LAI). 2d87e0e → F1, F2 đỏ; held=False → F3 đỏ; đột biến giữ xanh. 29 s.
- 2026-12-21 [AC-732] KIỂM ĐẠT: sm_sso_mot_lan.py (13 ca, check 0,9 s, botocore giả + điểm hẹn) và sm_sso_mot_lan_that.py (6 ca, phát hành 7,8 s, botocore thật venv Jig + gia_aws_sso.py). Falsifier 2d87e0e → 10/13 và 6/6 đỏ; đột biến giữ xanh.
- 2026-12-21 [AC-735] KIỂM ĐẠT: mở rộng argo_cani_luot.py (khối AC-735, 16 ca, biến AC đổi nhãn check). Falsifier f201b39 → 6 đỏ; m1 nạp lại ở open_plan 4; bỏ dem=dem 3; chụp sau con 3; ghi app ngoài 1; đột biến giữ hành vi xanh. Hồi quy 6 tệp xanh (argo_xoa.py 16,7 s).
- 2026-12-21 [CHECK] Receipt 41 AC + 3 chung xanh trừ AC-717 (e2e tailscale, môi trường). ranh_gioi đỏ do argo_cani.py (QC) nạp man.argo → sửa qua khoá runner. Giữ 2 sửa test Mac (/srv, HOME tạm).
- 2026-12-21 [CHECK] Lần 1 đỏ check_song.py (make 3.81, có từ trước) → sửa test, chạy lần 2.

- 2026-12-21 [AC-732] Đưa sm_sso_mot_lan_that.py vào phát hành: vỏ tests/e2e_sm_sso_that_mac.sh + dòng TESTS secret mục e2e; vỏ xanh 7,9 s, JIG_BOTO_PY=/usr/bin/python3 đỏ exit 1; buoc_e2e AC-732 = ✗ «chưa chạy». Hạn chế: cổng chỉ đòi khi commit sau mốc nhắc AC-732.
- 2026-12-21 [AC-736] LÀM AC-736 (chủ = qc): sj_dau.py phat-hanh. Từ mốc 2.4.3 cổng mới kéo 115 đơn vị, 60 ✗ e2e — đã nêu lead quyết thu hẹp.
