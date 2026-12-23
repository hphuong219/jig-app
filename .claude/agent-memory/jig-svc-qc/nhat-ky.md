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
- 2026-12-22 [tech-debt] XÉT 5 mục (docs/prds/tech-debt/xet/jig-svc-qc.md). AC-737 S; AC-717 còn thiếu vỏ _mac.sh (T unbound). AC-736 bỏ Makefile/CHANGELOG chỉ 115→112. TEP_DO đã sửa ở D-GH-4, còn sót =,nháy,./.
  ssh_giu/argo_log/pty_cau không tái hiện trên Mac (cả dưới tải); argo_log đỏ khi qua ranh phút (tên %H%M). tach_cau/tach_fe: mốc b1f37e6/63b1244 mất sau D-GH-3 → đề xuất retired.
- 2026-12-22 [AC-745] KIỂM ĐẠT: dem_the_he mục 12 (9 ca), HEAD đỏ 4. luong_cau đỏ L3 argo.py:585 do diff AC-741 song song (HEAD argo.py thì xanh) — không thuộc AC-745.
- 2026-12-22 [AC-737] LÀM (chủ=qc): mac.py tai_cho() trên Darwin; vỏ e2e_git_midnight_mac.sh (8751); receipt AC-717 đổi. tests/mac_tai_cho.py 11 ok, HEAD 8 HONG. Chưa chạy e2e AC-717 thật (git.js đang sửa dở).
- 2026-12-22 [AC-741] KIỂM: khối AC-741 cuối argo_cani_luot.py (11 dòng); sửa 3 dòng AC-735 (con giả trả câu token mới sau bo_dem). KHÔNG ĐẠT vì luong_cau L3 (_why_stamp ghi runner.memory, chưa miễn).
- 2026-12-22 [AC-738] KIỂM ĐẠT: 8 ca cuối cho_midnight.test.cjs (HEAD đỏ 7, giữ-hành-vi xanh). chay_test --man cho: cho_duyet đỏ 1 lần rồi xanh 3 (chủ khác sửa cau song song); waiting_song_song đỏ do diff jenkins; ranh_gioi đỏ man/git/cau/mr.py:48 (P4 git import man.cho).
- 2026-12-22 [AC-739] KIỂM ĐẠT: cho_duyet.py viết lại CR-Waiting-Close (gl.run giả) + 6 ca AC-739; falsifier 4 biến thể + 1 giữ hành vi. Đỏ của AC khác: ranh_gioi (AC-748 man/git/cau/mr.py:48), pham_vi + jenkins_prod_tu_choi (AC-742 jenkins_cfm _ME_OK).
- 2026-12-22 [AC-740] KIỂM ĐẠT S-2/S-4/S-7: mở rộng 3 tệp test Secrets; sửa ca AC-704 neo chữ. pham_vi/ranh_gioi đỏ do AC-742, AC-748 (xanh ở HEAD).
- 2026-12-22 [AC-748] KIỂM KHÔNG ĐẠT: hành vi P2/P4 đúng (test mới tests/git_quen_waiting.py 12 ca, git_midnight 4 test; falsifier HEAD 6+2 đỏ; 5 đột biến đỏ, 1 giữ xanh) nhưng ranh_gioi đỏ mr.py:48 nạp man.cho. Gợi ý: thế hệ trong nguon/gitlab drop_pages, hay móc lõi kiểu owner.on_change.
- 2026-12-22 [AC-744] KIỂM ĐẠT: man/jenkins/tests/ghi_bo_dem_bang.py (TESTS), 27 ok, falsifier đỏ 16. Hồi quy đỏ do AC khác: jenkins_prod_tu_choi, bang_mot_vong (jenkins_cfm AC-742/743), waiting_song_song F3-F5 (AC-743), ranh_gioi man/git/cau/mr.py:48 (AC-748/738).
- 2026-12-22 [AC-741] Vòng 2 ĐẠT: luong_cau xanh; HEAD đỏ 8; M1 bỏ new=True đỏ 3; M2 ghi thẳng đỏ L3; M3 giữ hành vi xanh; probe 8 luồng song song không treo (nháp, không vào check). f201b39 nay đỏ 6 AC-735 (vòng 1 ghi 7).
- 2026-12-22 [AC-743] KIỂM: P3 ĐẠT; P2 KHÔNG ĐẠT (tạo devops.env mẫu → bang_mot_vong đỏ). Test mới token_luong_chinh.py, replay_song_song mục 7, gia_jenkins api_than/job_than; chưa commit. waiting_song_song F3–F5 đỏ do AC-742.
- 2026-12-22 KIỂM AC-748 v2 + AC-750: ĐẠT. Bỏ ca board.forget ném (Git không gọi board), thêm 4 ca AC-750 chen giữa lượt. pham_vi đỏ do jenkins_cfm.py (không phải 748). Nháp scratchpad/ac748v2.
- 2026-12-22 [AC-743] KIỂM vòng 2 ĐẠT: falsifier 3 bản (trước AC, vòng 1 bỏ exists, đột biến is_file giữ); hồi quy 20 tệp Jenkins + ranh_gioi + luong_cau xanh. bien_lai từ chối tệp không chấm mã AC (bang_mot_vong).
- 2026-12-22 [AC-742] KIỂM KHÔNG ĐẠT: 403 → /me xác nhận đúng; falsifier HEAD đỏ 5+5, bỏ khoá đỏ 1+1, giữ hành vi xanh; pham_vi đỏ jenkins_cfm:158,160. Nháp scratchpad/ac742. Reset cache test theo dạng dict, không theo tên.
- 2026-12-22 [tech-debt] CHẠY CHECK trên 0e6ce22 (Mac); check.md ghi trước, kết quả ở CHECK.json.
- 2026-12-22 [tech-debt] CHECK lần 1 trên 0e6ce22: ĐỎ chỉ P-FIT-J-DO AC-746 (receipt grep); 721 s; mọi test khác xanh. Chờ lead sửa units.toml rồi check lần 2.
- 2026-12-22 [AC-747] KIỂM KHÔNG ĐẠT: scrub_server_env ở pty.py:470 chạy sau new-session → tab đầu Host mới trên server cũ còn biến 2.4.4. Thử chuyển scrub lên đầu try: xanh. Test mới ssh_bien_app.py; vá đồ giả ssh_luu.py. Nháp scratchpad/ac747.
- 2026-12-22 [FR-319] XÉT lập phiếu Upload Folder SSH: docs/prds/prd-jig-ssh-upload-folder-2026-12-22/qc/phieu.md. Kế: tests/gia_ssh.py (ssh giả exec sh tại chỗ, đếm lời gọi), wk_tab.swift thêm lệnh chon <dir> (delegate trả URL, WebKit thật duyệt cây), xin lõi vùng MARK: bang-chon.
- 2026-12-22 [AC-762] KIỂM ĐẠT: tests/bang_chon.swift (Mac, 2,8 s, 8 ca), falsifier HEAD/F1/F2/F3 đỏ, if/else xanh; dòng LOI thêm; chưa commit. Bộ lái cua_so_ws hỏng sẵn (SPUUpdater giả).
- 2026-12-22 [FR-319 đợt 2 trang] KIỂM: ssh_len_thu_muc.test.cjs 27 ca xanh, HEAD 27 đỏ, 12 đột biến đỏ, 3 giữ xanh (scratchpad/ac753/dot_bien.py). Hồi quy node màn SSH bị auto mode chặn — chưa chạy. Báo cáo qc/dot2-trang.md.
- 2026-12-22 [FR-319 đợt 1 cầu] KIỂM: 754/755/756/759 ĐẠT, 760 KHÔNG ĐẠT vì tests/ssh_luu.py AC-32 đỏ (chữ nhật ký tiếng Việt mới ở files.py ngoài LOG_FILE). Test mới ssh_len_thu_muc.py (220 ca, 4 shell, 4,9 s) + tests/gia_ssh.py; 18 đột biến đỏ, 2 giữ xanh (scratchpad/ac755/dot_bien.py). Báo cáo qc/dot1-cau.md.
- 2026-12-22 [AC-760 vòng 2] ĐẠT: chữ nhật ký sang tiếng Anh, sửa chữ kỳ vọng ssh_len_thu_muc.py, ssh_luu AC-32 xanh; đột biến scratchpad/ac760v2/db.py (ssh_luu ~43 s mỗi lượt: chạy nền).
- 2026-12-22 [FR-319 hồi quy] Authority cho chạy: 26 tệp node 552 xanh, 5 skip có sẵn (cong_cu_trang, Setup 1.22), ranh_gioi + 9 receipt xanh. hoi_quy.py không in skip: nhớ đếm riêng.
- 2026-12-22 [FR-319] CHẠY CHECK trên 0c74a4a; do.py chạy lẻ trước (vài giây) bắt lỗi units.toml sớm, đỡ một lượt 12 phút.
- 2026-12-22 [FR-319] CHECK lần 1 đỏ giả do máy ngủ 292 s; lần 2 chạy dưới caffeinate, kết quả ở CHECK.json.
- 2026-12-22 [AC-752] KIỂM e2e WebKit: KHÔNG ĐẠT (tệp ẩn mất im lặng); sha256, symlink, Cancel, nhật ký đạt; 500 tệp loopback ≈ 10,7 s. Nháp scratchpad/ac752e2e/db.py.
- 2026-12-22 [AC-763..767] KIỂM: 764, 766, 767 ĐẠT; 765 KHÔNG ĐẠT (ranh_gioi, hành vi đúng); 763 KHÔNG ĐẠT (bảng chọn thư mục chỉ có .env im lặng). Hồi quy 41 tệp TESTS ssh xanh; thêm co_lap.py nạp ở 10 test.
- 2026-12-22 [AC-765] KIỂM vòng 2 ĐẠT; e2e_tach_mac.sh hỏng sẵn trên HEAD, thay bằng kịch bản nháp 9/9 trên WebKit.
- 2026-12-22 [AC-768] KIỂM ĐẠT, tmux 3.8. Hở: Phiên mới mà bộ hẹn đọc hỏng cả 2 lần thì không có mốc, không tự đóng (trước AC thì có); báo lead. Phiếu qc/AC-768.md, nháp scratchpad/ac768.
- 2026-12-22 [AC-768] KIỂM vòng 3 ĐẠT: set-option -o chặn cả chuỗi trên tmux 3.8; mở Phiên 32 → 148 ms. Chưa thử ttyd thật. Nháp scratchpad/ac768v3 (db.py, do.py).
- 2026-12-22 [2.4.6] Lượt phát hành: 11 e2e đạt, 1 một phần, 11 đỏ hỏng sẵn (y hệt v2.4.5), 1 không chạy (Linux). Báo cáo prd-jig-ssh-han-phien-2026-12-22/qc/phat-hanh-2.4.6.md; check ở CHECK.json.
- 2026-12-23 [AC-769] Viết ssh_md_loc.py (WebKit, 59 kiểm); KHÔNG ĐẠT vì treo màn; bảo mật và falsifier xanh.
- 2026-12-23 [AC-769] Vòng 2 ĐẠT 66/66; hai đột biến lọt lượt đầu (localName, không gom chữ), đã thêm ca và hạ trần.
- 2026-12-23 [AC-456] Sửa 3 ca chập chờn, ĐẠT, chưa vào git. Đột biến «poll mãi» làm node --test treo: giới hạn số vòng trong đột biến. Phiếu prd-jig-ssh-loc-markdown-2026-12-23/qc/AC-456-ci.md.
- 2026-12-23 [AC-770..772] Viết sm_env_boc.py, thêm ca vào sm_dien.test.cjs; ĐẠT vòng đầu, 13 đột biến đỏ, 1 giữ hành vi xanh. Nháp scratchpad/ac770 (db.py, hq.py).
