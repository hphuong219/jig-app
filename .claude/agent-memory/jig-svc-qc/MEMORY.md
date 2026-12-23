## Phản xạ
- 2026-12-22 [nao] KIỂM xong ca có dự đoán: chấm bằng `nao.py ghi --agent <chủ> --nguoi-cham jig-svc-qc`, trước shield check. Không tự chấm mình.
- 2026-12-22 [AC-737] Trên Mac, mac.py e2e chạy tại chỗ (không ssh) trừ khi đặt SAS_JIG_SSH/SAS_JIG_MAC; biên bản có may.
- 2026-12-21 [2.4.4] Bằng chứng check thật duy nhất là .shield/pack/1/CHECK.json (cmd, exit, ts, tree); so ts với git log để biết check có phủ commit không.
- 2026-12-21 [2.4.4] Lead ghi việc giao QC ở <PRD>/qc/giao-viec.md; đọc trước mọi phiên của đợt.
- 2026-12-21 [luat] Falsifier luôn kèm một đột biến giữ hành vi: test phải còn xanh (chống kiểm chữ).
- 2026-12-21 [thu] Thư mục nháp falsifier đặt tên theo mã AC (scratchpad/acNNN): phiên QC song song dùng chung scratchpad, ghi đè x/y.
- 2026-12-21 [dua] Đua song song: điểm hẹn Condition.wait_for(đủ người, timeout nhỏ) trong giả lập → mã cũ đỏ chắc chắn, mã vá chỉ tốn một trần.
- 2026-12-21 [hook] Lệnh Bash có chữ «commit» bị guard_commit.py chặn như git commit; ghi tệp chứa chữ đó bằng Write.

- 2026-12-21 [tang] Test .py dưới man/ khai trong TESTS tự vào make check (KT_MAN grep ^man/…\.py); tầng phát hành phải qua vỏ tests/e2e_*.sh.
- 2026-12-21 [check] Hash cây gồm mọi tệp (cả agent-memory, qc/check.md): ghi trí nhớ và check.md TRƯỚC shield check; sau check không ghi gì.

- 2026-12-22 [d129] Mã màn chạm runner.memory/Thread/pool: luôn chạy tests/luong_cau.py trong hồi quy (L3 cần dòng MIEN).

- 2026-12-22 [ranh_gioi] Mọi KIỂM có mã chạm man/*/cau: chạy tests/ranh_gioi.py trong hồi quy (AC-748 nạp man.cho lười vẫn đỏ; quét cả chuỗi importlib).

- 2026-12-22 [co_lap] Test nạp cau phải `import co_lap` (tests/) TRƯỚC: Authority luôn mở Jig và jig-fork; thiếu nó là ghi log thật hay chạm socket fa-cau thật.
- 2026-12-22 [thu] Mac không có timeout: chạy lệnh qua script subprocess timeout=300 trong scratchpad (vd scratchpad/ac741/chay.py).
- 2026-12-22 [loai_tru] Test đỏ hay lỗi khó: nêu ≥ 3 giả thuyết, loại bằng bằng chứng; cái còn lại, dù khó tin, là điều phải kiểm tiếp, chưa phải sự thật. Các bước: quyet-dinh.md.

## Chỉ mục
- quyet-dinh.md — quyết định Authority: chẩn đoán bằng loại trừ
- tests/gia_ssh.py: ssh giả chạy script Host tại chỗ (sh/bash/dash/zsh), đếm lời gọi, env từng lần — dùng cho mọi test script Host
- upload thư mục SSH: script Host test tại chỗ bằng ssh giả (config.SSH_BIN) chạy sh; bảng chọn WebKit thay bằng delegate trả URL
- goc-nhin.md — góc nhìn của bạn; đọc đầu mọi phiên
- mang.json — lỗi khó hay nhiều cách làm: `python3 .claude/nao/nao.py goi-y --agent jig-svc-qc --ca <mã> "<tình huống>"`, rồi `du-doan` trước khi thử (xem -h)
- thu-vien.json — điều đã cất (đã vá, ít dùng); `goi-y` tự mở khi hết giả thuyết, đừng đọc trước
- tầng phát hành: không có mục Makefile; dùng vỏ tests/e2e_*.sh nhắc AC-n → sj_dau.py phat-hanh bước e2e đòi biên bản mac.py xanh
- nhat-ky.md — ghi thô sau mỗi phiên
- thu.md — đo giờ, dựng bản nháp falsifier
- bay.md — bẫy quét AST, tệp mã bị tách
- docs/qc/ban-do-test.md — mở 2026-12-21

## Đang dở
- 2026-12-23 [AC-770..772] KIỂM ĐẠT, chưa vào git; còn: shield check, Compare order-fulfilment thật với main; dự đoán dot-bien-giu-hanh-vi 65% chờ lead chấm.
- 2026-12-23 [AC-456] Sửa test chập chờn CI ĐẠT trên Mac, chưa vào git; còn: shield check, xem CI xanh sau push; dự đoán của QC chờ lead chấm.
- 2026-12-23 [AC-769] KIỂM vòng 2 ĐẠT, chưa vào git; còn: thêm unit, shield check, bấm link _blank trên app đã dựng.
- 2026-12-22 [2.4.6] CHECK lần 2 XANH trên 4e3c92e. Cổng còn: 7 AC chờ người dùng ký, AC-405 và AC-747 thiếu nối PRD, AC-391 đòi 3 e2e chưa chạy.
- 2026-12-22 [2.4.6] Chờ Authority: AC viết lại 11 bộ lái e2e trang 1.22; ca Keychain của capnhat_mang (400, 401, 625, 628) chưa chạy; sửa mốc của sj_dau phat-hanh.
- 2026-12-22 [AC-765] Việc riêng QC: ranh_gioi_loi.py ca setup thiếu docs trong bản chép (SKIP).
- 2026-12-22 [tech-debt] CHECK lần 1 (0e6ce22) ĐỎ: chỉ AC-746 receipt grep (units.toml:5709). Chờ lead sửa rồi CHẠY CHECK lần 2; check.md ghi trước.
- 2026-12-22 [AC-737] Đã commit; còn chạy e2e AC-717 thật (mac.py e2e tests/e2e_git_midnight_mac.sh) sau commit, rồi e2e AC-732.
- 2026-12-21 [2.4.4] Còn: probe e2e_gop_cau.sh (AC-516), e2e Mac (AC-501, AC-717, các màn) trước CHẠY CHECK.
- 2026-12-21 [AC-732] _that.py vào tầng phát hành qua vỏ tests/e2e_sm_sso_that_mac.sh (chưa commit); chưa có biên bản mac.py — cổng phat-hanh còn ✗ e2e AC-732.
- 2026-12-22 [tech-debt] XÉT xong 5 mục nợ QC, chờ Authority chọn: docs/prds/tech-debt/xet/jig-svc-qc.md. mac.py/sj_dau.py/bo_do.py nay của qc (chu.toml [qc] tep).
