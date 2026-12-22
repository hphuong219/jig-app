# Bộ gõ và focus trong terminal SSH
- 2026-12-14 Người dùng gõ bằng Vietnamese (Telex) MẶC ĐỊNH của macOS, không dùng EVKey/OpenKey.
- 2026-12-14 terminal_ime.js nuốt composition* (dòng 64-67) và keydown 229 (dòng 39): xterm không tự xoá ô nhập ẩn.
- 2026-12-14 (tiếp) Ô nhập ẩn chỉ được xoá ở phím không phải chữ (dòng 47). Nghi vấn kẹt marked text chưa kiểm chứng.
- 2026-12-22 [FR-312] Mất focus: từ 2.4.3 chặn khung ẩn (AC-681) và cây tệp trang cũ (AC-682). Còn hở: sh.js:909 focus cây sau khi tạo/đổi tên. PRD prd-jig-ssh-mat-focus-2026-12-16 (thay bản 14-12).
- 2026-12-22 [AC-683] Còn báo mất focus: hỏi số bản, xin «Copy Focus Trace» (bảng lệnh) TRƯỚC khi đọc mã. Vết chỉ ở bộ nhớ, tải lại là mất.
- 2026-12-14 [AC-372] /ssh và /ssh/tach có __CHUNG__ (nghiKiem, ngThao keydown capture → top.jigThaoTac) nhưng envDs undefined: nghiKiem trả false.
- 2026-12-14 [AC-372] (tiếp) AC-372 không chuyển gì ở SSH. Cửa sổ tách: top là chính nó, gõ ở đó không chạm mốc của cửa sổ chính.
