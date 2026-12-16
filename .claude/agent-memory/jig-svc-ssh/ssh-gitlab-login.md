# gitlab-login trong phiên SSH (FR-301, AC-641..649)

## Quyết định
- 2026-12-15 [AC-672] D-G17 thay AC-644: tab Claude/Skip gõ claude ngay; có token mượn thì W gõ sau respawn (respawn giết shell đầu). Q/CLAUDE_NOT_STARTED/CLAUDE_GITLAB_MAX đã xoá.
- 2026-12-15 [AC-647] Authority duyệt: chỉ báo hết hạn hiện cả ở tab mới; Host không tmux logout khi mọi kiểu tab chết (✕ không cuối, hết giờ cũng logout).
- 2026-12-15 [AC-673] AC-667 hết nợ: nút chạy lại lệnh tab login=True, token vào env phiên. AC-643 gộp vào AC-673 (đối số AC-643 của ssh_gitlab_login.py chạy nhóm ac673).
- 2026-12-15 Loạt 641..649 viết lúc Authority cấm agent chạy test; lần sửa test đỏ trên nhánh 2.4.1 thì Authority yêu cầu chạy. Theo đề bài lead từng lần.

- 2026-12-15 [AC-672] Mở tab KHÔNG login (D-G13), chỉ mượn (b). Pha login chỉ ở script_host_tmux/terminal_command/host_command_* login=True (cho nút AC-673): `b || k` + `k;` ở nhánh không tmux. Công tắc AC-641 gỡ hết (D-G16); nhóm test AC-641 nay kiểm «đã gỡ».

## Hợp đồng
- 2026-12-15 [AC-672] Đã gỡ: route POST /ssh/gitlab-login, gitlab_tat, menu Host (.sh-host không còn contextmenu), mục GitLab trong termMenu. termMenu vẫn slice(0,4) khoá bởi AC-298.
- 2026-12-15 [AC-645] @jig_gl_pha: terminal_command đặt 1; HOST_MARK_HOOK[1] lên 2 khi title jig:gl-bat-dau; [0] mốc host xoá pha + @jig_gl; [2] chép jig:gl-* vào @jig_gl khi pha=2. tab.gl {pha,uri,ma,het}.
- 2026-12-15 [AC-643] Mốc hạn jig:gh-<EXPIRES> (0 = không token, hàm G chỉ khi có L) trước mốc tmux → HOST_MARK_HOOK[3] → @jig_gh → tab.gh.
- 2026-12-15 [AC-673] Nút = POST /ssh/tab {lam:'gitlab-lai'} → {ok,lai}|{ok,ban,bao}|{loi}; nhật ký SSH-GITLAB-LAI ok|ban|loi. gh 0 → «Sign in to GitLab», gh qua → badge + «Sign in again». Cầu respawn-pane pane Mac với terminal_command(login=True) (thư mục theo workdir memo như Reconnect); không còn GITLAB_LOGIN_AGAIN/send-keys. Host không tmux: không mốc gh → không nút.
- 2026-12-15 [AC-673] Lệnh nút trên phiên có sẵn: y; V (EXPIRES > giờ) || { b || k; có e thì c=1; z (respawn sau attach); không thì e=$Y }. Mượn trước khi login cả khi bấm.
- 2026-12-15 [AC-647] POST /ssh/tat tren_host trả thêm gitlab ok|loi (không trường khi không có gì thu hồi); host_gitlab_logout chạy TRƯỚC lệnh kill (ssh_giu.py khoá thứ tự). Nhật ký SSH-GITLAB-THOAT.
- 2026-12-15 [ssh-gitlab-login] Tên phiên Host không phụ thuộc Workspace; jig-fork có mac_id riêng (CAU_SSH_DK theo build-app.sh) nên login riêng.
- 2026-12-15 [ssh-gitlab-login] Server `-L jig` chung mọi Mac cùng account (→ hop-dong.md): set-environment -g lộ token sang người khác.

## Bẫy
- 2026-12-15 Shell phiên Host do tmux server sinh (new-session -d): không kế thừa env sh ngoài. Attach từ client thiếu biến gỡ biến khỏi phiên (update-environment).
- 2026-12-15 /proc/<pid>/environ chỉ giữ env lúc exec. OSC 2 trong tmux Host không tới Mac (set-titles off): mốc chỉ phát ở sh ngoài, trước attach.
- 2026-12-15 [AC-642] Lệnh tmux KHỞI ĐỘNG server chép env client vào -g của `-L jig`: token chỉ ở biến không export `e`, export trong subshell attach (GITLAB_ATTACH).
- 2026-12-15 [AC-642] new-session chỉ đọc update-environment -g: set-option -t "=$n:" (đích `=$n` trần lỗi trên tmux 3.6), rồi attach ';' respawn-pane -k. Phiên nhận lại: y "$n", không respawn, không login.
- 2026-12-15 [AC-642] tests/ssh_giu.py khoá đúng 3 `m shell;` và `m "tmux…"` trước `j attach` ĐẦU TIÊN → hàm a() định nghĩa sau mốc tmux.
- 2026-12-15 [AC-645] tests/ssh_luu.py AC-32 cấm chữ có dấu trong chuỗi Python man/ssh/cau (cả awk). Lệnh Host cấm gạch chéo ngược (fish): newline bằng awk printf "%c.",10.
- 2026-12-15 [AC-645] Hook tmux: dùng #{!:#{m/r:…}} thay neo `$` (biến môi trường). set-hook không chỉ số xoá cả mảng: đặt [0] trước rồi [1],[2].
- 2026-12-15 [AC-645] gitlab-login thật in dòng mã/thời hạn như /usr/local/bin/gitlab-login:339-343 trên .203; bộ lọc h() phát gl-ma ở dòng mã với 300 giây, phát lại khi thời hạn khác.
- 2026-12-15 [AC-644] Lệnh Host có pha GitLab ~17 KB sau hai lớp nháy > PTY_COMMAND_MAX: đi qua tệp lenh-<hash> cả ở đường pty (pty_cau.py kiểm cả hai nhánh công tắc).
- 2026-12-15 [AC-644] respawn-pane xoá màn (tmux 3.6). Test gõ-không-chờ-pid xanh nhờ thắng race: tmux giả phải làm attach chậm 1 giây.
- 2026-12-15 [AC-647] Vòng nạp __init__→ask→copy_paste→host_tmux→mac_tmux: mac_tmux KHÔNG đọc hằng host_tmux ở mức module (ImportError cả màn).
- 2026-12-15 [AC-647] gitlab-login logout thật thoát 0 cả khi revoke lỗi, chỉ in «(HTTP n)» ra stderr: lệnh Host so chữ HTTP. logout cần stdout không phải tty.

- 2026-12-15 [AC-674] Mốc gl-ma mang LINK CÓ MÃ (không còn uri trần): awk đọc 2 dòng (dòng trước + dòng mã), h() giữ dòng trước ở `o`. Trang glLink ghép lại khi user_code lệch; cầu chỉ kiểm origin. Test cũ so mốc dùng GL_LINK.
- 2026-12-15 Login gõ trong tmux Host: không mốc gl tới Mac → không nút Open; terminal không có addon web-links (lý do AC-673 chạy lại lệnh tab thay vì gõ).

## Thử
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
