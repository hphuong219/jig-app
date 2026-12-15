# XÉT jig-svc-ssh — mở Claude chế độ dangerous (2026-12-15)

Lời người dùng: "check tính năng mở claude của tab ssh. thêm vào lệnh mở claude . phần tính năng mở chế độ dangerous được không"

## Hiện trạng
- Lệnh là hằng cố định `claude`: man/ssh/cau/host_tmux.py:105-108 (CLAUDE_COMMAND; AC-119 "không bao giờ ghép chuỗi người dùng nhập"; CAU_CLAUDE_LENH chỉ cho e2e).
- Host có tmux: host_tmux.py:86-92 `j send-keys -t "=$n:" -l {CLAUDE_COMMAND}; ... Enter` vào phiên tmux mới trên Host.
- Host không tmux: mac_tmux.py:241-263 claude_on_shell gõ CLAUDE_COMMAND vào pane bên Mac (dòng 261).
- Dựng tab: mac_tmux.py:225-238 claude_tab -> terminal.py:32-75 (cờ claude: bool). Tên tab "claude · <thư mục>" mac_tmux.py:219-222.
- Route: POST /ssh/tab {lam:'claude'} man/ssh/cau/__init__.py:143 -> mac_tmux.ssh_tabs 301-307. KHÔNG qua typed_write (__init__.py:80), không kiểm env.
- Ask Claude (FR-107/111) cùng đường: ask.py:36.
- Trang Midnight: sh.js:262-270 connect(name,cwd,claude); nút Ask Claude hàng tab sh.js:311/332; nút ✻ hàng cây sh.js:712/733; menu chuột phải "Open Claude in Folder" sh-lib.js:122 + sh.js:804; isClaudeTab sh-lib.js:196.
- 1.22 (/ssh/cu): js/lenh.js:107-124, js/lenh-shell.js:184; shell.html:1148 (không phải tệp SSH).
- Mẫu xác nhận sẵn có: mở Phiên PROD gõ PROD (sh.js:273); askWrite sh.js:36-43 + cầu confirm.typed (FR-171).

## PRD/DECISIONS
- grep dangerous/skip-permissions/bypassPermissions trong docs/, man/, sas-jig: rỗng. Chưa có quyết định.
- Ràng buộc có sẵn: AC-119 (FR-79) lệnh Claude cố định, không ghép chuỗi người dùng -> cờ mới phải là hằng thứ hai.
- Cần Authority chốt PROD: chặn hẳn hay gõ xác nhận.

## Rủi ro
- Claude tự chạy lệnh, sửa/xoá tệp trên Host không hỏi; PROD/PREPROD lệch tinh thần FR-171.
- Claude Code từ chối cờ khi chạy root/sudo (in lỗi, thoát về shell).
- Lần đầu Claude Code hỏi chấp nhận Bypass Permissions mode: người dùng tự bấm.
- Không áp cho Ask Claude: Jig dán nội dung log tự động, ghép với skip permissions là để log điều khiển Claude không ai duyệt.

## AC đề xuất (khuyên: PROD chặn hẳn, PREPROD gõ tên env, env thấp hộp danger)
AC-a (cầu): POST /ssh/tab nhận lam:'claude-nguy'; lệnh là hằng `claude --dangerously-skip-permissions`, gửi send-keys -l như MỘT đối số đã quote (host_tmux.py:91 và mac_tmux.py:261). Host PROD -> {loi}, không tạo tab; PREPROD thiếu/sai xac_nhan -> từ chối như confirm.typed. Tên tab "claude ⚠ · <dir>". activity SSH-CLAUDE-NGUY.
  Falsifier: ghép thu_muc/ten vào lệnh -> test py đỏ; bỏ kiểm env -> POST host PROD trả pane, test đỏ; cờ thành 2 đối số send-keys -> e2e claude giả (CAU_CLAUDE_LENH ghi argv) đỏ; lam:'claude' thường mang cờ -> đỏ.
AC-b (trang Midnight): mục "Open Claude in Folder (Skip Permissions)…" ở menu chuột phải cây và menu chuột phải nút Claude; hộp JIG.confirm danger, PREPROD typeToConfirm env, PROD mục mờ "Not allowed on production". Bấm trái nút Claude/✻ giữ chế độ thường.
  Falsifier: bỏ hộp -> test sh_nap thấy POST ngay; Huỷ vẫn POST; mục không mờ ở PROD.
Ngoài phạm vi: 1.22, Ask Claude.

## Cỡ / chạm
M. Không lõi, không chủ khác (bỏ qua 1.22 shell.html), không đổi stack.
