# XÉT PRD jig-svc-ssh — Claude Skip Permissions (AC-639, AC-640) — 2026-12-15

Theo D-122: chỉ trong màn SSH, không kiểm env, một hộp danger cho mọi Host, không Ask Claude, không 1.22.
Mã đọc ở /Users/phuonglh/jig-app (main, 9ffe8db).

## 1. AC/falsifier: sai, thiếu, đo không được

### AC-639 (cầu): cỡ M
Sai hoặc mơ hồ:
- **«Ghi Activity SSH-CLAUDE-NGUY» mơ hồ.** Cầu có hai nhật ký:
  - `activity.log_event` ghi nhật ký cầu `fa-cau-jenkins.log`, đổi được qua `CAU_NHAT_KY`. SSH đang dùng cái này cho SSH-MO, SSH-GHI, SSH-TAO… (sessions.py:67, files.py:143).
  - `activity.log_action` ghi màn Activity `jig-thao-tac.jsonl`. Nó chỉ nhận tên nằm trong `STATUS_KIND` (cau/activity.py:45, lõi), và nhãn hiện ở shell.html:1292 `HD_TT` (vo).

  Theo D-122 thì sửa thành: «ghi nhật ký cầu `activity.log_event("SSH-CLAUDE-NGUY", host, thu_muc)` sau khi tạo tab thành công». Muốn hiện ở màn Activity thì phải chạm lõi và vo (xem §4).
- **Falsifier «cờ tách hai đối số → e2e đỏ» chưa đo được.**
  - claude giả hiện chỉ in `JIG-CLAUDE-GIA cwd=$(pwd)` (tests/e2e_thu.sh:32), không in argv.
  - Không đổi dòng đó được, vì tests/e2e_gon2.cjs:56 so khớp đúng nguyên dòng `'JIG-CLAUDE-GIA cwd=' + dgE`.
  - Cách làm: thêm một dòng riêng `echo "JIG-CLAUDE-ARGV $#:$*"`. e2e kiểm đúng `1:--dangerously-skip-permissions`.
  - Lưu ý: tmux `send-keys -l a b` nối liền không có dấu cách. Nếu tách hai đối số thì Host gõ `claude--dangerously-skip-permissions` (không tìm thấy lệnh), dòng ARGV không xuất hiện, e2e đỏ. Đây đúng là lỗi cần chặn.
  - Hiện host_tmux.py:91 gõ `-l {CLAUDE_COMMAND}` không có nháy. Lệnh mới bắt buộc phải qua `q(...)`.
- Nhánh Host không tmux (mac_tmux.py:261) gửi argv dạng list của Python nên không tách được. e2e (Host có tmux) không đi nhánh này, nên chỉ đo bằng test py.

Thiếu (mỗi mục kèm falsifier):
- **a.** `lam:'claude-nguy'` qua cùng các bước kiểm như `claude`: Phiên đã đóng, đường sai, quá `SSH_MAX_TABS` (mac_tmux.py:296-305).
  Falsifier: bỏ nhánh kiểm thì POST `thu_muc:"../x"` ra pane chứ không ra `loi`.
- **b.** Ask Claude (ask.py:36) vẫn gửi `"claude"`.
  Falsifier: đổi ask.py sang nguy thì tests/hoi_claude.py đỏ.
- **c.** Với `CAU_CLAUDE_LENH`, lệnh nguy phải là `<đường giả> --dangerously-skip-permissions`, tức cờ là hằng ghép sau CLAUDE_COMMAND. Nếu không thì e2e sẽ chạy Claude Code thật.
  Falsifier: hằng viết cứng `claude --…` thì test py AC-182 kiểu mới đỏ.
- **d.** Tên tab `claude ⚠ · <dir>` phải giữ `L.isClaudeTab` đúng (sh-lib.js:196, `/^claude\b/`) và không vượt 40 ký tự (`TAB_NAME_MAX`).
  Falsifier: tên `⚠ claude · …` thì tab mất ✻.
- **e.** Tệp lệnh `host_command_file` đặt tên theo hash nội dung, nên claude và nguy tự ra hai tệp khác nhau. Không cần làm gì thêm, chỉ ghi lại để không ai «tối ưu» gộp hai tệp.

Tách hay gộp: giữ một AC. Phần cầu là một tham số đi xuyên ba mô-đun; tách nhỏ hơn thì không AC nào tự đứng được.

### AC-640 (trang Midnight): cỡ S
Sai hoặc mơ hồ:
- **«Menu chuột phải của nút Claude» hiện chưa có.**
  - Nút ✻ trên hàng cây (sh.js:712) khi bấm chuột phải thì nổi bọt lên `tree.oncontextmenu` (sh.js:737) và mở menu cây. Như vậy menu cây đã phủ nút này.
  - Nút trên hàng tab `[data-claude]` (sh.js:311, 332) **có nhãn «Ask Claude» nhưng thực ra là mở tab Claude thường** ở `X().root` (`connect(..., true)`), không phải FR-107. Nút này chưa có oncontextmenu.
  - Hiểu đề xuất: thêm menu chuột phải, và Shift+F10 / phím ContextMenu như tab (sh.js:317), cho `[data-claude]`, gồm hai mục:
    - «Open Claude in Folder»;
    - «Open Claude in Folder (Skip Permissions)…» (thư mục = `X().root`).
- **«Ask Claude không có mục này» va với nhãn nút trên.** Cần ghi rõ «Ask Claude» ở đây là FR-107/111: `hoiClaude`, sh.js:1495, POST `/ssh/hoi-claude`. Không phải nút `[data-claude]` của hàng tab.
  Falsifier: `/ssh/hoi-claude` không bao giờ mang nguy (test cầu b), và hộp «Ask Claude» (sh.js:1505) không có nút Skip Permissions.
- Test hiện có ssh_midnight.test.cjs:384 và :387 so khớp đúng danh sách mục menu. AC phải ghi vị trí mục mới: ngay sau «Open Claude in Folder», mục thường (không đỏ), có dấu «…».
  Falsifier: đặt sai chỗ thì test đỏ.

Thiếu:
- **f.** Nội dung hộp: `JIG.confirm({ danger:true })`, không có `typeToConfirm`; tiêu đề có tên Host và thư mục; nút xác nhận ghi rõ chữ, ví dụ «Open with Skip Permissions»; thân nói Claude sẽ chạy lệnh, sửa và xoá tệp trên Host mà không hỏi, và Claude từ chối cờ này khi chạy bằng root.
  Falsifier: hộp không ghi Host thì test đỏ.
- **g.** Phiên đã đóng giữa lúc mở menu và lúc bấm đồng ý: không được rơi sang đường `/ssh/mo`. Hiện `connect()` (sh.js:262-270) bỏ qua cờ claude khi `!k`, tức là mở Phiên thường.
  Falsifier: sau khi đồng ý mà không có Phiên thì vẫn POST `/ssh/mo`.
- **h.** Các mục mới không có ở `/ssh/cu` (1.22) và `/ssh/tach`. Chỉ ghi để khoanh phạm vi, không cần test.

## 2. Chạm ngoài man/ssh/** hay chủ khác
- **Không sửa tệp của chủ khác.**
- Chỉ GỌI hàm dùng chung:
  - `JIG.confirm` (ui/chung.js, vo);
  - `activity.log_event` (cau/activity.py, lõi).
- Không gọi `log_action`, vì gọi nó phải thêm `STATUS_KIND` (lõi) và `HD_TT` (vo).
- Test nằm ở `tests/**`, thuộc «ngoai» trong chu.toml nên sửa được cùng đơn vị:
  - tests/ssh_giu.py;
  - tests/e2e_thu.sh (thêm dòng ARGV cho claude giả; mọi e2e dùng chung tệp này nhưng thêm dòng thì không phá ai);
  - tests/hoi_claude.py nếu cần.
- PRD §5 nên thêm:
  - `terminal.py` có trong danh sách rồi;
  - `__init__.py` **không cần sửa**: route `/ssh/tab` truyền `lam` thẳng vào (__init__.py:143);
  - `sh-lib.js` cần sửa (ctxSpec).

## 3. Tệp:dòng, test, e2e (dùng làm Plan)

### AC-639
Sửa:
- host_tmux.py
  - :105-108: thêm hằng `CLAUDE_SKIP = CLAUDE_COMMAND + " --dangerously-skip-permissions"`. Không ghép gì khác.
  - :64 `script_host_tmux(..., claude)`: đổi `claude` thành chế độ `""|"claude"|"nguy"`, hoặc thêm `nguy: bool`.
  - :91: `-l {q(lệnh)}` (lệnh thường dùng q() cũng được, vẫn là một đối số).
- terminal.py :32, :37, :54, :65-66, :75: truyền chế độ qua `host_command_text`, `host_command_file`, `terminal_command`.
- mac_tmux.py
  - :219-222: `claude_tab_name(dir, nguy)` ra `claude ⚠ · base`.
  - :225-238: `claude_tab(..., nguy)`, gọi `log_event` khi `ok`.
  - :241-263: `claude_on_shell(pane, wait, lenh)` ở dòng 261.
  - :301, :306: nhận `"claude-nguy"`.

Test py, mở rộng tests/ssh_giu.py khối AC-119/AC-182 (:422-445):
- hằng đúng chữ;
- script nguy chứa `-l 'claude --dangerously-skip-permissions';`;
- script thường không chứa cờ;
- odd_dir không lọt vào sau `-l`;
- `CAU_SSH_GIU=0` thì nguy cũng dùng đúng lệnh tab thường;
- `claude_on_shell` gửi một đối số có cờ (giả tmux);
- `ssh_tabs` với lam lạ, đường sai, Phiên đóng thì ra `loi`;
- `log_event` được gọi với `SSH-CLAUDE-NGUY`;
- tên tab và độ dài 40;
- `CAU_CLAUDE_LENH` + nguy.

Thêm vào tests/hoi_claude.py: ask vẫn gửi `"claude"`.

e2e: tệp mới `man/ssh/tests/e2e_claude_nguy.sh`, đi qua e2e_thu.sh như e2e_ssh_midnight_wk.sh (THU_NHA=1, sshd thử, Host có tmux):
- POST `/ssh/tab lam:claude-nguy`, rồi đọc pane thấy `JIG-CLAUDE-ARGV 1:--dangerously-skip-permissions` và `cwd=` đúng;
- `lam:claude` thấy `JIG-CLAUDE-ARGV 0:`;
- `$T/nk.log` có `SSH-CLAUDE-NGUY`.

Thêm dòng ARGV vào claude giả ở tests/e2e_thu.sh:32.

Đột biến kiểm falsifier:
- bỏ `q()` ở :91 thì ARGV không xuất hiện;
- gắn cờ vào `claude` thì `0:` thành `1:`.

### AC-640
Sửa:
- sh-lib.js :115-127 ctxSpec: thêm `{ id:'claude-nguy', l:'Open Claude in Folder (Skip Permissions)…', dir }` sau `claude`.
- sh.js
  - :262-270 `connect(name, cwd, claude)`: `claude` nhận `'nguy'`. Nhánh nguy hỏi `JIG.confirm` danger TRƯỚC khi đặt `expectNew` và POST `lam:'claude-nguy'`. Không có Phiên thì toast, không gọi `/ssh/mo`.
  - :799-806 ctxItems: `'claude-nguy': (it) => connect(x.host, it.dir, 'nguy')`.
  - :311/:332: thêm oncontextmenu và Shift+F10 cho `[data-claude]`, mở `menu()` hai mục.

Test cjs, man/ssh/tests/ssh_midnight.test.cjs (harness sh_nap):
- sửa danh sách :384/:387;
- chọn mục mới thì hộp danger hiện ra, chưa có POST;
- Huỷ thì không POST `/ssh/tab`;
- đồng ý thì POST `lam:'claude-nguy'` đúng `thu_muc`;
- bấm trái `[data-claude]` và ✻ (:733) thì gửi `'claude'`;
- chuột phải `[data-claude]` có hai mục;
- không có Phiên thì không POST `/ssh/mo`;
- hộp `hoiClaude` không có chữ Skip Permissions.

e2e: mở rộng e2e_ssh_midnight_wk.sh (WebKit), hoặc gộp vào e2e_claude_nguy.sh ở trên bằng CDP:
- chuột phải thư mục, chọn mục, Huỷ: số tab không đổi;
- chọn lại, đồng ý: tab `claude ⚠ · <dir>` có ✻, và pane có dòng ARGV.

Chạy `python3 .sas-jig/shield/mac.py e2e <tệp>`.

## 4. Câu còn mở cho Authority
1. Nhật ký: chỉ nhật ký cầu (`log_event`, không hiện trên màn Activity) là đủ chưa? Muốn hiện ở màn Activity thì phải thêm `STATUS_KIND` (lõi) và `HD_TT` (vo), trái D-122. Khuyên: chỉ `log_event`.
2. «Nút Claude» là nút nào? Khuyên: thêm menu chuột phải cho nút hàng tab `[data-claude]`; nút ✻ trên cây đã có sẵn menu cây. Nhân tiện có đổi nhãn «Ask Claude» của nút hàng tab thành «Claude» để khỏi lẫn với FR-107 không? Khuyên: không đổi ở PRD này, vì nhiều test đang khớp nhãn này.
