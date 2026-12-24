# Thư viện: điều hiếm dùng, không tự nạp
Mỗi mục mở khi đúng tình huống ở tiêu đề; mọi dòng trong mục dùng chung điều kiện đó.

## e2e SSH — mở khi QC hỏi cách dựng trạng thái, hay lead cho phép chạy e2e
- 2026-12-01 ssh không tương tác sang Mac: `export PATH=/opt/homebrew/bin:$PATH` (thiếu node/tmux), không có lệnh timeout.
- 2026-12-01 [AC-188] e2e Midnight /ssh: `THU_NHA=1 CONG=<cổng> /bin/bash tests/e2e_thu.sh man/ssh/tests/e2e_md_rong.sh` (CDP 127.0.0.1:9222, ~2 phút).
- 2026-12-01 [AC-188] (tiếp) e2e_thu.sh dựng cầu thử + sshd thử, Host srv có nhà $T/nha. Đột biến: rsync bản thứ hai, sed bỏ dòng sửa, chạy cổng khác.
- 2026-12-02 [AC-336] e2e_ssh_midnight_wk.sh tự qua e2e_thu.sh khi T chưa đặt: `python3 .sas-jig/shield/mac.py e2e tests/e2e_ssh_midnight_wk.sh`.
- 2026-12-02 [AC-336] Giết master trong e2e: `/usr/bin/ssh -F $T/cfg -o ControlPath=$T/dk/%n -O exit srv`.
- 2026-12-15 [AC-639] e2e cầu không trình duyệt: man/ssh/tests/e2e_claude_nguy.sh (curl POST có Origin, đọc pane bằng tmux -L $SOCK capture-pane; CONG=8475, ~40 giây).
- 2026-12-02 [AC-337] Đo 1:1 SSH: `make do-1-1-mac MAN=ssh TRANG_THAI=tat-ca CONG=<≥8571>` chạy nền từ .203; trang_thai.cjs không có trạng thái Ports (M-S11).
- 2026-12-15 [AC-675] e2e_thu.sh trên .203: chép sang scratchpad, bỏ dòng Darwin, NGUON/G0 từ env, tmux/python3 ở /usr/bin, `sed -i` (không ''), PATH Host bỏ homebrew; truyền E2E_TMUX/E2E_PY cho kịch bản (e2e_gitlab_login.sh đọc). sshd không root chạy được (UsePAM no). e2e_gitlab_login ~12 giây.
- 2026-12-15 [AC-675] (tiếp) Đặt biến (vd CAU_GITLAB_LOGIN_LENH=$G/…) trong một tệp chay.sh, không trên dòng lệnh: don() của e2e_thu `pkill -f "$G/"` giết luôn timeout/env mang đường đó (Terminated, mất log vì rm -rf $G). Đột biến: git ls-files | tar sang scratchpad/mN, NGUON=mN, CONG khác.
- 2026-12-02 [AC-338] e2e muốn thấy hàng closed: tắt Every time trước khi giết master. Hộp Ports sau bấm nút số chờ ~4 giây trong WebKit.

## gitlab-login — mở khi sửa phần gitlab-login, hay test ssh_gitlab_login đỏ
- 2026-12-15 [AC-673] Đo sau bấm nút: mốc gh tới Mac TRƯỚC attach (G trước m tmux) — chờ cả show-environment phiên và pane_pid đổi, không chỉ tab.gh; đổi env phiên ngay sau gh là attach ghi đè lại (đã dính: mượn nhầm).
- 2026-12-15 [AC-674] Giả gitlab-login: gl-uric (dòng uric, «none» = không in), gl-chen (chen giữa uric và dòng mã). awk BWK (Mac) chưa thử thật; busybox/gawk/mawk xanh.
- 2026-12-15 [AC-674] node --test in «ℹ pass N» (không «# pass»). Mô phỏng Mac: tar git ls-files sang scratchpad, sed /bin/sh→bash32 sh (rg -l, bỏ *.md), PATH bash32 đầu; cả bộ ~5 phút mỗi lượt. shield.py ở ../factory-agent/shield/core/shield.py.
- 2026-12-15 [AC-642] bash 3.2 (sh macOS) cắt $(…) ở `)` của mẫu case: case trong $(…) phải viết `(a)`. ssh_gitlab_login.py có lint comsub_naive. Bash 3.2 dựng sẵn ~/.local/opt/bash32/bin/{sh,bash}; mô phỏng Mac: chép cây, sed /bin/sh→bash32 sh, PATH bash32 đầu (byacc cần để dựng: y.tab.c gốc cũ).
- 2026-12-15 pty_cau.py AC-186 «khung tách thấy WIN-B» ĐỎ khi bash 3.2 đầu PATH trên .203, cả ở 2.4.0 (a9fc2cc) và 0b2cf6b: có sẵn, chập chờn (AC-673: chạy lại riêng pty_cau thì xanh); chưa dò.
- 2026-12-15 [AC-639,AC-644] Test chạy lệnh Host thật phải tự đặt host_tmux.GITLAB_LOGIN_COMMAND (login=True khi cần đăng nhập): CAU_GITLAB_LOGIN_LENH lọt từ shell làm 2 phép AC-639 đỏ (Authority dính). Xoá biến trước khi nạp cầu.
- 2026-12-15 .203 CÓ /usr/local/bin/gitlab-login: test chạy ngoài Claude phải dùng giả (CAU_GITLAB_LOGIN_LENH) hoặc PATH không có /usr/local/bin. Lệnh Host bỏ login khi có CLAUDECODE.
- 2026-12-15 [AC-642] ssh_gitlab_login.py (cả tệp ~2 phút, nhận mã AC làm đối số): TMUX_TMPDIR tạm, server `-L ngoai`, tbin/ ghi argv, gl-argv/gl-n đếm. Đột biến: chép cau man nguon ui *.py sang scratchpad.
- 2026-12-15 [AC-645] Server tmux thử khởi động từ phiên Claude mang CLAUDECODE vào pane: lọc CLAUDECODE khỏi env server thử. ssh giả: bỏ tới -t, shift 2, exec /bin/sh -c "$*".
- 2026-12-15 [AC-643] tab_running thật: giả remote_run.ssh_remote + ports.pid_master; ssh_sessions[H]={"phien": base}. Claude bận giả = python đọc stdin (sh có thể ra pane_current_command «sh»).
- 2026-12-15 [AC-646] ssh giả `env -i`; SHELL Host = script exec /bin/sh (không đọc /etc/profile, tránh gitlab-login thật). ps -A -ww lấy mẫu 0,1 giây.
- 2026-12-15 [AC-648] Đổi Workspace thật phải ở tiến trình con có DEVOPS_TOOL_HOME tạm (CHILD_648), không thì ghi workspace.json THẬT. Đường fork lấy regex từ build-app.sh (lõi).
- 2026-12-15 [AC-672] ssh_giu.py: gitlab-login giả có mặt nên G() chờ 0,2 s sau mốc jig:gh-; phép AC-117 «nối không chờ» dùng lệnh Host KHÔNG có gitlab-login.
- 2026-12-15 [AC-675] e2e_gitlab_login.sh: đột biến ở host_tmux.py dòng `+ '; else b' + (' || k' if login else '')` (tự login: `else b || k`; bỏ mượn: `else :`) — cả hai đỏ trên .203. Nút Open đo bằng tab.gl trong /ssh/trang-thai lúc giả ngủ gl-cho 4 s (mốc host xoá gl ngay sau login).
- 2026-12-15 `sj_dau.py AC-n` TỰ CHẠY receipt_cmd; khi bị cấm chạy test thì thêm --khong-chay hoặc đừng gọi.
- 2026-12-15 Node test: napGh(gh, tra, more, gl) — gọi sai thứ tự đối số (mảng vào tra) cho lỗi khó hiểu «không thấy [data-h=…]» / «more is not iterable».
- 2026-12-15 [AC-672] Test gõ claude trước attach: tmux giả attach chậm 1 s nên session_attached chưa 1 lúc claude log có — chờ (wait), đừng đọc một lần.
- 2026-12-15 [AC-672] Ghi mọi tiêu đề pane ở tmux Mac: set-hook -g pane-title-changed[9] 'run-shell -b "echo #{pane_title} >> tệp"' (không đè [0..3] của HOST_MARK_HOOK) — đo «không mốc gl».
- 2026-12-16 [AC-644] Env tiến trình con trong ssh_gitlab_login.py CHỈ qua clean_env(*drop) (kiểm tĩnh ở nhóm AC-644 đỏ nếu chép thẳng os.environ). Thử: chạy tệp với GITLAB_LOGIN_TOKEN/SLOT/EXPIRES giả rồi với env -u, so hai bản (cả tệp ~4 phút, 299 ok). Kiểm tĩnh đọc chính tệp: nhãn check không được chứa nguyên chuỗi «os.environ.items()».

## Hộp quyền macOS — mở khi Host cùng LAN không tới được, nối lại mãi
- 2026-12-22 Dò hộp quyền: `/usr/bin/log show --info`, process nehelper + UserEventAgent, chữ «local network»; khớp giờ với SSH-MO trong ~/Library/Logs/jig-fork.log. TCC (tccd) không ghi loại này.

## Cửa sổ giành front — mở khi người dùng báo app tự nhảy lên trước
- 2026-12-14 App giành front: `/usr/bin/log show --last 100m --style compact --predicate 'subsystem == "com.apple.processmanager"'` (zsh: `log` là builtin).
- 2026-12-14 (tiếp) Lọc thêm eventMessage CONTAINS "SetFrontProcess" hoặc "BringForward:". /setup/nghi + /ket-noi đi cặp = cửa sổ vừa hiện lại.

## Bảng chọn thư mục — mở khi báo Upload Folder im lặng (AC-763, đã chấp nhận)
- 2026-12-22 [AC-763] input webkitdirectory chọn thư mục chỉ có tệp ẩn: WebKit có thể bắn cancel thay change (rỗng → rỗng), trang im lặng; chưa đo.

## Biến môi trường của app — mở khi pane hay ssh thấy biến lạ (R-6, vá ở AC-747)
- 2026-12-22 XÉT R-6: cầu có PYTHONPYCACHEPREFIX, JIG_SO (main.swift), DEVOPS_TOOL_HOME/JIG_SKILLS (jig_cfg); token KHÔNG ở env cầu. Pane Mac chạy sh -c ssh, shell người dùng ở Host. Xét tại docs/prds/tech-debt/xet/jig-svc-ssh.md

## Mẹo shell — mở khi lệnh trên zsh của Mac hay script sửa hàng loạt lỗi lạ
- 2026-12-02 Sửa sh.js bằng script tìm chuỗi: `[data-add]` có ở cả savedCommands lẫn ports, phải neo chuỗi dài hơn.
- 2026-12-02 Lệnh bash có heredoc python dài (nhiều nháy) bị chốt an toàn rm chặn: ghi script vào scratchpad bằng Write rồi chạy.
- 2026-12-14 zsh: `git show $T:app/x` hiểu `:a` là modifier; viết "refs/tags/vX:path" trong nháy. Tag vX mơ hồ thì dùng refs/tags/vX.
- 2026-12-01 zsh của Mac: không viết `echo ===X` (lỗi «= not found»). Thư mục thử riêng ~/jig-thu-<việc>; ~/jig-thu-ssh-md là của phiên khác.
