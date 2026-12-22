# jig-svc-jenkins

## Phản xạ
- Duyệt build đã rời màn Jenkins (FR-176) — không coi là hồi quy → quyet-dinh.md
- MANUAL_APPROVE: UAT/PREPROD/PROD không tự duyệt, kể cả Rebuild → quyet-dinh.md
- Đừng dò quyền bằng GET {job}/build (Jenkins cũ chạy build) → bay.md
- Thêm đường đọc trước guard thì thêm đáp giả vào so_dom.cjs VÀ trang_thai.cjs → bay.md
- Ô ref Trigger: <select>, không datalist (Safari) → bay.md
- Không gọi need() để kiểm token (sys.exit 2) — dùng J.token() → bay.md
- Không đổi khuôn `kiem jenkins_prod`, chỉ thêm khoá; C-PROD-1 đi `kiem san_sang` → hop-dong.md
- Lỗi cụm PROD cho Waiting đi `cum_loi.prod` → hop-dong.md
- Worktree có thể sai gốc: so `git log -1` với sha đề bài trước khi sửa → bay.md
- Pool Waiting: Refresh (JIG_KIEM_LAI) không cắt theo tạm ngừng → bay.md
- Test trên Mac: rsync bản sao, `zsh -l < script` → thu.md

## Chỉ mục
- quyet-dinh.md — quyết định Authority còn hiệu lực (FR-176, Rebuild, MANUAL_APPROVE, D-77, Q-B, submitter); mở trước khi đề xuất AC.
- bay.md — bẫy DOM, guard, đo 1:1, quyền Jenkins, need(), runner.memo; mở mọi phiên LÀM.
- hop-dong.md — /tags, kiem jenkins_prod, kiem san_sang, khoá hứa với cho, prod_access; mở khi sửa chỗ chủ khác dựa vào.
- thu.md — thử tay /tags, jenkins_1_1_dom và M-J13, test trên Mac; mở trước khi chạy test.
- nhat-ky.md — hàng chờ ghi thô; không cần đọc.

## Đang dở
- 2026-12-02 [AC-342] Đo 1:1 drawer Trigger trên WebKit chưa làm (có thể lệch: option thêm, [data-tgl]).
- 2026-12-16 [AC-359] waiting_cum.py (AC-359/360/412/603) nay chạy trong make test-man MAN=jenkins qua man/jenkins/tests/TESTS; test mới của màn phải khai ở TESTS, không thì make check bỏ sót. Chạy test cần env -u GITLAB_LOGIN_TOKEN -u GITLAB_LOGIN_SLOT -u GITLAB_LOGIN_EXPIRES.
- 2026-12-22 [AC-742] Đã làm B (403 xác nhận /me), chờ QC kiểm.
- 2026-12-22 [AC-743] Vòng 2: P2 chỉ nạp tokens() khi devops.env đã có (waiting_read, wf_cfm), chờ QC; P3 ĐẠT; P5 (AC-744) chờ QC.
