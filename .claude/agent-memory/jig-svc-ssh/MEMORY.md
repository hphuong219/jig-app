# Bộ não jig-svc-ssh (SSH)

## Phản xạ
- 2026-12-01 [AC-188] Midnight /ssh không đi qua mã 1.22: sửa hành vi phải làm ở sh.js/sh.css và đo cả trang Midnight → bay.md
- 2026-12-02 [AC-318] WS CONNECTING bỏ lệnh resize: fit trước connect(), onopen gửi lại cỡ → bay.md
- 2026-12-02 [AC-337] Ports: Forwarded là .sh-pt, Listening là .sh-pn; badge đếm cả tunnel đứt, hỏi kiem=1 → hop-dong.md
- 2026-12-14 Cổng chờ theo Date.now() trong setTimeout lệch 1 ms dưới tải → bay.md
- 2026-12-15 [AC-639] Lệnh Claude gõ ở 2 chỗ, script Host phải q() → bay.md
- 2026-12-15 [D-122] Skip Permissions chỉ ở SSH, một hộp danger cho mọi Host → quyet-dinh.md
- 2026-12-15 [D-F3] Frost: tuyết ĐÈ terminal ở SSH; Storm: SSH không mưa, không sét → quyet-dinh.md
- 2026-12-15 /ssh/tach không nạp shell.html: lớp phủ trong ui/chung.js sẽ lọt vào cửa sổ tách → hop-dong.md
- 2026-12-15 Mac /Users/phuonglh/jig-app chạy e2e tại chỗ, không có shield.py → thu.md
- 2026-12-15 [AC-675] e2e cầu thử (e2e_thu.sh) chạy ĐƯỢC trên .203 bằng bản sửa Linux trong scratchpad; pkill -f "$G/" giết cả lệnh gọi mang đường $G → thu.md
- 2026-12-01 guard_commit: viết `commit -q -m`, không `-qm` → thu.md
- 2026-12-02 Harness sh_nap: W dùng chung, trả lại webkit/JIG_TERM trong finally → thu.md
- 2026-12-14 Telex mặc định macOS + terminal_ime.js nuốt 229; mất focus: FR-312, hỏi số bản trước → ime-focus.md
- 2026-12-15 ✕ tab cuối = End on Host; Detach/Disconnect giữ phiên → bay.md
- 2026-12-15 [AC-672] Test chạy lệnh Host thật: tự đặt GITLAB_LOGIN_COMMAND (đừng đọc env); cần pha đăng nhập thì login=True (tham số gitlab= đã bỏ) → ssh-gitlab-login.md
- 2026-12-15 [AC-642] Lệnh Host phải chạy được bằng bash 3.2 (sh Mac): case trong $(…) viết mẫu `(a)` → ssh-gitlab-login.md
- 2026-12-16 [AC-644] Test gitlab-login: env con chỉ qua clean_env(); phiên Claude có GITLAB_LOGIN_* thật làm đỏ giả → ssh-gitlab-login.md

## Chỉ mục
- goc-nhin.md — góc nhìn của bạn; đọc đầu mọi phiên
- mang.json — lỗi khó hay nhiều cách làm: `python3 .claude/nao/nao.py goi-y --agent jig-svc-ssh --ca <mã> "<tình huống>"`, rồi `du-doan` trước khi thử (xem -h)
- thu-vien.json — điều đã cất (đã vá, ít dùng); `goi-y` tự mở khi hết giả thuyết, đừng đọc trước
- quyet-dinh.md — quyết định Authority còn hiệu lực (AC-188, AC-353/354, D-122, D-F3, Storm); mở trước khi đề xuất AC
- bay.md — bẫy đã dính ở sh.js/sh-term.js/Ports/Claude/tmux; mở mọi phiên LÀM
- hop-dong.md — hứa với vo/lõi: Ports DOM, badge, activity log, lớp theme, tmux -L jig; mở khi sửa chỗ chủ khác dựa vào
- thu.md — e2e trên Mac, harness sh_nap, đột biến nhanh, log Jig thật; mở trước khi chạy test hay thử tay
- ime-focus.md — bộ gõ Telex trong terminal, lỗi mất focus; mở khi lỗi gõ hay focus
- ssh-gitlab-login.md — FR-301 AC-641..649: quyết định, hợp đồng mốc/route, bẫy tmux/env, cách thử; mở khi việc gitlab-login hay tab Claude ở SSH
- nhat-ky.md — ghi thô chưa xếp; không cần đọc, gộp khi quá 30 dòng

## Đang dở
- 2026-12-03 [AC-353] Midnight chưa có khối «This terminal is in a separate window / Bring back» (1.22 cua-so.js:103) khi mọi tab Host đã tách; e2e hai cửa sổ chưa chạy.
- 2026-12-15 [AC-641..675] Làm ở worktree ~/projects/phuonglh/jig-app-gl-241 (nhánh feat/ssh-gitlab-login-2.4.1 từ release/2.4.1); PRD docs/prds/prd-jig-ssh-gitlab-login-2026-12-15/ (vòng 2: §6, plan §Vòng 2). AC-674/672/673/675 xong; e2e_gitlab_login.sh xanh trên .203 (giả Linux), chờ Authority chạy trên Mac.
- 2026-12-16 [AC-193] make check (Makefile:72) chỉ chạy entry `man/*/tests/TESTS` có đường dẫn `man/…py`; entry `tests/…py` trong TESTS chỉ chạy qua make test-man MAN=ssh / chay_test.py. tests/ssh_go_lai.py đã khai trong TESTS nhưng make check không chạy nó.
- 2026-12-16 [AC-193] tests/ssh_go_lai.py: tmux socket riêng `g193` trong TMUX_TMPDIR tạm; 28 kiểm, chạy khoảng vài phút, không HONG khi xanh.
- 2026-12-22 [FR-319] Đợt 1 cầu + đợt 2 trang xong (chưa commit, chờ QC): bàn giao ban-giao/dot1-cau.md, dot2-trang.md của PRD upload-folder.
- 2026-12-22 [AC-763..767] Làm xong, chưa commit, chờ QC: ban-giao/AC-763.md (PRD upload-folder), ban-giao/AC-764-767.md (PRD han-phien).
- 2026-12-22 [AC-768] Vòng 3 (Phiên mới mất mốc: cầu đặt lại) xong, chưa commit, chờ QC: ban-giao/AC-768.md (PRD han-phien).
- 2026-12-23 [AC-769] Xong, QC ĐẠT. Nợ ở docs/prds/tech-debt.md: md nhiều chú thích HTML, link thường không target, heading không id.
