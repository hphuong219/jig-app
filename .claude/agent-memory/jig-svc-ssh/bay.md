# Bẫy ở SSH
Dòng có ⟦… | tệp::neo⟧ do nao.py bay kiểm: sửa chữ là phải xác nhận lại.

## Có neo mã
- 2026-12-01 [AC-188] Midnight /ssh vẽ Preview md bằng article.sh-md (sh.js), không qua moCss() 1.22 (js/tep.js): sửa hành vi 1.22 phải làm lại ở sh.css/sh.js. ⟦bẫy | man/ssh/trang/sh.js::<article class="sh-md"> | man/ssh/trang/js/tep.js::const moCss = () =>⟧
- 2026-12-02 [AC-318] Lệnh {t:'r'} bị BỎ khi WS còn CONNECTING; fit phải chạy trước connect(), onopen gửi lại cỡ. sh-term.js đã vá; js/pty.js (cửa sổ tách, /ssh/cu) onopen CHƯA gửi lại. ⟦còn mở | man/ssh/trang/sh-term.js::ws.onopen = () => { | man/ssh/trang/js/pty.js::ws.onopen = () => {⟧
- 2026-12-02 [AC-318] sh.js bật .on cho .sh-xt TRƯỚC x.show() nên refit trong show() có cỡ thật; đảo thứ tự là mất cỡ. ⟦bẫy | man/ssh/trang/sh.js::y.el.classList.toggle('on', y === x)⟧
- 2026-12-02 [AC-337] Bảng Listening dùng lớp .sh-pn (KHÔNG .sh-pt): test/e2e AC-336 chọn `.sh-pt thead th`/`.sh-pt tbody` lấy bảng Forwarded. ⟦bẫy | man/ssh/trang/sh.js::<table class="sh-pn">⟧
- 2026-12-02 [AC-338] Cầu tự mở lại tunnel ĐÃ LƯU khi Phiên nối lại (chỉ khi hàng cũ đã dut): ~3 giây sau ssh -O exit là mở lại. ⟦bẫy | man/ssh/cau/workspace.py::if old and old["dut"]⟧
- 2026-12-03 [AC-354] Nhấp đúp nhãn tab phải bắt ở box.ondblclick (hàng tab) vì select() vẽ lại nút tab. ⟦bẫy | man/ssh/trang/sh.js::box.ondblclick = (e) =>⟧
- 2026-12-14 (tiếp) Dính ở hộp Delete của sh.js: nút có thể kẹt mờ (ssh_tac_vu.test.cjs từng chập chờn). Falsifier: preload rút timer 600→595 ms. S.bam bỏ qua im lặng nút disabled. ⟦còn mở | man/ssh/trang/sh.js::ready = now(); setTimeout(⟧
- 2026-12-15 [AC-639] Lệnh Claude lấy từ MỘT nguồn host_tmux.claude_command(); hai nơi gõ (script Host, mac_tmux.claude_on_shell) đều gọi nó. Thêm cờ thì sửa ở đó. ⟦đã vá | man/ssh/cau/host_tmux.py::def claude_command( | man/ssh/cau/mac_tmux.py::host_tmux.claude_command(⟧
- 2026-12-15 [AC-639] Ở script Host phải q() từng đối: tmux send-keys -l a b nối liền KHÔNG dấu cách. ⟦bẫy | man/ssh/cau/host_tmux.py::send-keys -l a b nối liền⟧
- 2026-12-15 Nút [data-claude] nhãn «Ask Claude» chỉ mở tab claude thường ở X().root, KHÔNG phải hoiClaude FR-107. Dễ lẫn khi đọc PRD. ⟦bẫy | man/ssh/trang/sh.js::const cl = box.querySelector('[data-claude]')⟧
- 2026-12-15 e2e_gon2.cjs so khớp nguyên dòng «JIG-CLAUDE-GIA cwd=<dir>» của e2e_thu.sh: muốn đo thêm gì thì in DÒNG RIÊNG (argv đã có dòng JIG-CLAUDE-ARGV). ⟦bẫy | tests/e2e_gon2.cjs::dong === 'JIG-CLAUDE-GIA cwd=' | tests/e2e_thu.sh::JIG-CLAUDE-GIA cwd=⟧
- 2026-12-15 Test script_host_tmux với tmux giả: lọc lệnh của j() bằng c[5] (bind ... send-keys -X của o() cũng chứa send-keys). ⟦bẫy | man/ssh/tests/ssh_claude_nguy.py::c[5:6] == ["send-keys"]⟧
- 2026-12-15 files.valid_path nhận /srv/../etc (không chặn .. giữa đường). ⟦bẫy | man/ssh/cau/files.py::def valid_path(⟧
- 2026-12-15 [AC-640] connect(h,cwd,'nguy') kiểm PHIEN() cả TRƯỚC và SAU hộp danger, để Phiên đóng giữa chừng không rơi sang /ssh/mo. ⟦bẫy | man/ssh/trang/sh.js::if (claude === 'nguy')⟧
- 2026-12-15 [AC-640] receipt trong units.toml từng ghi tests/ssh_midnight.test.cjs; nay trỏ đúng man/ssh/tests/. ⟦đã vá | .shield/units.toml::--test-name-pattern='AC-640'⟧
- 2026-12-15 ✕ tab cuối = End on Host (close() trong sh.js); Detach hay Disconnect tab cuối giữ phiên Host (detach(), disconnect()). ⟦bẫy | man/ssh/trang/sh.js::// Tab cuối của host: đóng cửa sổ tmux cuối | man/ssh/trang/sh.js::async function detach(s)⟧
- 2026-12-22 [R-6] Pane tmux mới lấy env TOÀN CỤC của server, chụp lúc server khởi động; sửa child_env không sạch server cũ. Đã vá ở AC-747: terminal.scrub_server_env (set-environment -gu), so giá trị qua remote_run.app_value vì bản cũ có JIG_SO/pyc khác số ⟦đã vá | man/ssh/cau/pty.py::terminal.scrub_server_env() | man/ssh/cau/terminal.py::def scrub_server_env()⟧

## Trang
- 2026-12-01 [AC-188] Test chỉ đo /ssh/cu thì xanh dù Midnight hồi quy: mọi AC hành vi phải đo cả trang Midnight. ⟦bẫy⟧
- 2026-12-14 setTimeout(N) có thể chạy khi Date.now() mới lệch N-1: đừng kiểm `now()-ready>=N` đúng một lần trong timer. ⟦bẫy⟧
- 2026-12-23 Hàm có await: lấy Host một lần trước await rồi truyền xuống; bàn giao liệt kê chỗ hỏi lại tab đang chọn sau await, hoặc «không có».
- 2026-12-22 [AC-313] tach.js: tên mới ở cột 0 làm ranh_gioi đỏ, đặt vào `const JIG = { ssh: … }`. Dính lại 28/12 ở js/xem.js: hàm phụ đặt bên trong hàm đang có. Giữ const: gán window.JIG thì chung.js đổi nhánh.
- 2026-12-22 [FR-319] pumpRun lấy hàng 'up' đầu tiên: Cancel hàng thư mục phải đổi st thành 'cancel', kẻo chặn cả hàng đợi ⟨đọc sh.js::pumpRun⟩
- 2026-12-22 [FR-319] Thêm mục menu chuột phải là ssh_midnight.test.cjs đỏ (so nguyên danh sách): nêu trong bàn giao để QC sửa test.
- 2026-12-23 [AC-769] Lọc Preview md: form bị input con đè mọi thuộc tính DOM, nhận bằng instanceof, đi bằng TreeWalker; đo trên WebKit ⟨đọc sh.js::sanitize⟩
- 2026-12-23 [AC-769] WebKit chậm bậc hai khi Range còn sống lúc sửa DOM, hay có nhiều nút chữ liền nhau: dựng cây mới, gom chữ ⟨đã đo⟩
- 2026-12-23 [AC-769] /ssh là iframe: link trong Preview chỉ ra trình duyệt khi có target=_blank ⟨đọc sh.js::mdEl⟩
- 2026-12-28 [AC-793] Dựng thứ có thể hỏng thì làm trước khi đụng DOM trong drawEditor: hỏng thì trình soạn đang hiện còn nguyên con trỏ, cuộn ⟨đã đo WebKit⟩
- 2026-12-28 [AC-793] Bộ đếm tầng của Preview chỉ được sai về phía đếm dư. Muốn bớt đếm một loại thẻ thì chạy lại parse5 trước; suy ra thẻ khác cũng đóng là lọt ⟨đã đo⟩
- 2026-12-28 [AC-793] Không duyệt n.attributes khi lọc: WebKit chậm bậc hai theo số thuộc tính. Hỏi getAttribute theo tên; thêm tên được giữ thì sửa cả mdAttr và MD_NAMES ⟨đã đo⟩
- 2026-12-28 [AC-793] Dải báo mới ở tab tệp không dùng lớp .sh-chg: drawEditorBanner thấy lớp đó là thôi vẽ dải «changed on» ⟨đọc sh.js::drawEditorBanner⟩
- 2026-12-24 [AC-789] Đổi chữ ký hàm trong sh.js: grep cả JIG.ssh.*, LENH, Object.assign(W…). Hai lối ở đó hỏng mà 246 test vẫn xanh.
- 2026-12-24 [AC-791] Sau hộp hỏi: giữ chính đối tượng tab (stillOpen), không giữ số thứ tự. «Terminal cuối của Host» phải đếm theo PHIEN()[h].tabs (có cửa sổ riêng), không theo termTabs() ⟨đã đo⟩

## Cầu, tmux, Host
- 2026-12-22 [AC-32] Chuỗi mới trong man/ssh/cau, kể cả chữ nhật ký, phải tiếng Anh (trừ docstring); không nới LOG_FILE ⟨đọc tests/ssh_luu.py::LOG_FILE⟩
- 2026-12-22 [FR-319] Script Host: `cd -- -` (bash) nhảy OLDPWD dù có `--`: viết `./$n`. echo của dash đọc `\` trong tên: dùng printf '%s\n'.
- 2026-12-22 [FR-10] Mốc Phiên chỉ ở tmux @jig_het, cầu giữ bản sao; gia hạn = N giờ TÍNH TỪ BÂY GIỜ ⟨đọc mac_tmux.py::script_timer⟩
- 2026-12-22 [AC-768] Đặt @jig_het từ cầu mà không phải Extend: `set-option -o` (không -q) cùng chuỗi `;` với bộ hẹn, giữ ssh_lock ⟨đọc mac_tmux.py::place_hook⟩
- 2026-12-22 [AC-765] End on Host: kill làm Phiên mất trước ssh_close; cờ k["tu_tat"] giữ đó là người dùng tự tắt ⟨đọc sessions.py::ssh_end_on_host⟩
- 2026-12-22 [jig-fork] «Hỏi quyền terminal» = hộp Local Network của macOS, tính cho app cha. Don't Allow: ssh báo không tới được, Jig nối lại vô ích.
- 2026-12-24 [AC-776] Đặt tệp lên Host mà không ghi đè: `ln -n` (tên có rồi thì hỏng), thiếu hard link thì `set -C`; `mv` và kiểm trước rồi ghi đều hở ⟨đo ở sh, bash, dash, busybox; macOS chưa⟩
- 2026-12-28 Regex bắt đầu bằng ^ vẫn có thể bị JavaScriptCore dò hết chuỗi khi khớp hỏng; thêm cờ y thì dừng ở đầu. Đo bằng jsc, node không lộ.
- 2026-12-28 marked so đúng đối tượng regex gốc (paragraph, tag, autolink, text nội dòng): thay chúng thì đổi kết quả hay mất đường nhanh. Trước khi vá quy tắc thì tìm `===` trong nguồn của nó.
