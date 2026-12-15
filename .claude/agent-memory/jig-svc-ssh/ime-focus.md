# Bộ gõ và focus trong terminal SSH
- 2026-12-14 Người dùng gõ bằng Vietnamese (Telex) MẶC ĐỊNH của macOS, không dùng EVKey/OpenKey.
- 2026-12-14 terminal_ime.js nuốt composition* (dòng 64-67) và keydown 229 (dòng 39): xterm không tự xoá ô nhập ẩn.
- 2026-12-14 (tiếp) Ô nhập ẩn chỉ được xoá ở phím không phải chữ (dòng 47). Nghi vấn kẹt marked text chưa kiểm chứng.
- 2026-12-14 «Mất focus terminal ~15 phút» (2.2.2): sh.js/sh-term.js/phim.js/terminal_ime.js/shell.html không có nhịp nào lấy focus khỏi xterm.
- 2026-12-14 (tiếp) Log: lúc đó không có WS pty mới, không tải lại trang. Chưa rõ nguyên nhân; đã đề xuất AC ghi dấu blur. Đừng dò lại từ đầu.
- 2026-12-14 [AC-372] /ssh và /ssh/tach có __CHUNG__ (nghiKiem, ngThao keydown capture → top.jigThaoTac) nhưng envDs undefined: nghiKiem trả false.
- 2026-12-14 [AC-372] (tiếp) AC-372 không chuyển gì ở SSH. Cửa sổ tách: top là chính nó, gõ ở đó không chạm mốc của cửa sổ chính.
