# Theme Storm: mưa và sét ở shell.html

- 2026-12-15 [AC-657] Mốc khối shell: mưa = `// AC-656 (theme Storm` … `// AC-657 (theme Storm`; sét = `// AC-657 (theme Storm` … `const hashMan`. (thay bản 15-12 AC-656)
- 2026-12-15 [AC-657] Thêm khối mới sau sét thì đổi mốc cuối của sét, không thì test cắt sai đoạn.
- 2026-12-15 [AC-656] Mưa xiên bằng rotate(): box-shadow cần ba bản (y, y−100, y−200) và x 0–118vw; hai bản cách 100vh hở theo pha.
- 2026-12-15 [AC-656] Test quét bộ chọn storm.css có data-troi phải bỏ khối @keyframes (0%/100% bị bắt như bộ chọn).
- 2026-12-15 [AC-657] tests/kiem_icon.py cấm chuỗi `<svg` trong shell.html ⇒ tia sét dựng bằng createElementNS (DOM giả không có, test tự gắn).
- 2026-12-15 [AC-657] Test cấm `.fr-tuyet…​.st-set` quét cả chú thích JS ⇒ đừng nhắc «.fr-tuyet» trong chú thích khối sét.
- 2026-12-15 [AC-657] Độ sáng sét = opacity khung stSet (0..1, trên .cu) × hằng lớp (.chop .12, svg stroke-opacity .35): đo theo tích này.
- 2026-12-15 [AC-658] vector-effect KHÔNG kế thừa: đặt trên path (svg viewBox 0–100, preserveAspectRatio none phóng nét ~12×).
- 2026-12-15 [AC-658] window.jigSetThu() trả true/false, bỏ nếu cú trước < 1 s (Date.now; test bật mock 'Date').
- 2026-12-15 [AC-659] Cầu chỉ-đọc không mở phiên SSH (không có .sh-xts): đo .sh-main, .sh-side, .sh-ex thay.
- 2026-12-15 [AC-659] Thử CSS ẩn ở SSH: đổi body.dataset.man='jenkins' → jigSetThu() → trả 'ssh' cùng tick.
