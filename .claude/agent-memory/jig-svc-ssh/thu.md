# Thử SSH: tự kiểm trước bàn giao, thử nhanh, log
## Trước bàn giao (CLAUDE.md, «Cách làm từ bản sau 2.4.7», phần 2)
- Chạy phép tĩnh ở đó và test tra theo `scope` trong units.toml, docs/qc/ban-do-test.md. Không viết, không sửa test; không e2e, không shield check.
- Sửa man/ssh/cau thì chạy thêm tests/ssh_luu.py: tra scope của files.py không ra nó, mà nó bắt lỗi AC-760.
- tests/ssh_giu.py từng chập chờn (tech-debt.md): đỏ thì chạy riêng lại một lần, ghi cả hai kết quả vào bàn giao.
- Dòng nhớ nào còn ghi «do QC chạy» (cả trong mang.json) thì hiểu theo luật mới: chủ màn chạy trước, QC kiểm lại.
- Sửa sh.js xong: `nao.py bay --agent jig-svc-ssh`, đọc lại ghi chú có mã vừa đổi. 24/12 nó chỉ ra hai dòng phải soát.
- tests/ssh_go_lai.py (AC-193) có trong make check; chạy vài phút, tmux socket riêng ⟨đọc Makefile⟩

## Thử nhanh
- Nháp chỉ để ở ../../jig-nhap/ssh/ (tính từ gốc repo), TMPDIR khi chạy test cũng trỏ vào đó. Không ~/.cache, không /tmp (người dùng dặn 2026-12-24).
- 2026-12-24 TMUX_TMPDIR trỏ vào thư mục không có thì tmux dùng socket thật của người dùng: tạo thư mục trước, kiểm có rồi mới gọi tmux, nhất là trong hàm dọn.
- 2026-12-24 [AC-791] Chụp thứ đè lên terminal: cho terminal đầy chữ tới đáy, màn trống che mất lỗi nền trong. Storm là data-theme=frost + data-troi=storm.
- 2026-12-24 [AC-791] Đo chữ gõ vào Host nào: Chromium, trang thật xuất từ ROUTES[/ssh], routeWebSocket ghi byte theo host; DOM giả không trả lời được. Bản chép để chạy kiem_icon, khung_midnight phải có docs/.
- 2026-12-24 [AC-776] Giả lệnh Host bằng PATH thì busybox sh bỏ qua (dùng lệnh dựng sẵn): bọc bằng hàm shell.
- 2026-12-24 [AC-789] Ca có hộp Delete: chờ nút hết disabled, đừng chờ cứng 650 ms; đỏ mà nút kẹt mờ là lỗi cũ ở bay.md, không phải mã mới.
- 2026-12-24 [AC-789] Hết hạn mức đĩa («Disk quota exceeded») làm kết quả sai lặng. Đột biến ra 0 đỏ thì xem log trước khi tin; bản chép chỉ lấy phần cần.
- 2026-12-24 [AC-775] Máy Linux, HOME giả: shim node của mise hỏng, đặt thư mục node thật vào PATH; biome phải có ở $HOME/.local/bin/biome-2.6.4 (symlink) thì make check-tinh mới chạy.
- 2026-12-24 [AC-775] Tệp .test.cjs nháp để trong man/ssh/tests của bản chép làm ranh_gioi đỏ: đặt ở bản chép thứ hai (ui, man/ssh, tests/dom_gia.cjs).
- 2026-12-15 Đột biến trang: chép ui/ + man/ vào thư mục nháp (sh_nap chỉ cần hai thư mục), sửa sh.js bản chép, node --test (~4 giây).
- 2026-12-03 sh_nap: W dùng chung giữa các test; ai đặt W.webkit/JIG_TERM phải trả lại trong finally.
- 2026-12-02 [AC-318] sh_nap để JIG_TERM='' (không xterm): test sh-term.js theo mẫu napTerm() ở ssh_midnight.test.cjs ⟨đọc ssh_midnight.test.cjs⟩
- 2026-12-03 Lệnh shell giả: S.W.dispatchEvent({type:'message',origin,source:S.W.parent,data:{jig:'lenh',k}}). Chờ tách 3 giây: giả Date.now.
- 2026-12-22 Hẹn tắt thật không cần Host: TMUX_TMPDIR phải ngắn (đường socket có trần): đặt tên ngắn ngay dưới thư mục nháp; SSH_BIN giả.
- 2026-12-01 Hook guard_commit đọc `-m` tách rời: viết `commit -q -m "..."`, nhiều `-m`; `-qm` và `-F -` bị chặn.

## Log Jig thật
- 2026-12-14 ~/Library/Logs/fa-cau-jenkins.log có giờ (SSH-MO/TAT/NOI-LAI/DOI-MANG); jig-thao-tac.jsonl chỉ việc ghi.
- 2026-12-14 fa-devops-console.err là access log cầu, KHÔNG giờ. Không nơi nào ghi phím hay nội dung terminal.
