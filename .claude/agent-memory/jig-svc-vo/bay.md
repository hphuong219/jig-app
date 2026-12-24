# Bẫy đã dính ở khung (shell.html, ui/**)

## CSS
- 2026-12-01 [AC-314] icon() không có width/height: svg mới phải được CSS ghim cỡ theo ngữ cảnh, không thì phình theo khung (đo 1136 px). ⟨đã đo⟩
- 2026-12-01 [AC-315] Luật ngữ cảnh cùng độ ưu tiên `.btn svg` mà đứng sau thì đè icon nút: dùng `>` (vd `.empty>svg`). ⟨đọc ui.css⟩
- 2026-12-01 [AC-316] Trang màn trong iframe nhận `body{overflow:hidden}`; `.view` chỉ cuộn nhờ `body>.view{height:100%}`. ⟨đọc ui.css⟩
- 2026-12-15 [AC-659] Thứ tự lớp: ui, man, theme; CSS không lớp ở shell.html thắng tất cả, nên đừng viết luật theme trùng ở shell. ⟨đọc pages.py⟩
- 2026-12-15 [AC-668] CSS không có đơn vị `min`: `animation:… 15min` bị bỏ cả khai báo, test chuỗi vẫn xanh; dùng 900s. ⟨đã đo⟩
- 2026-12-15 [AC-677] elementFromPoint bỏ qua phần tử pointer-events:none; đo che bằng hình học hay so pixel. ⟨đã đo⟩
- 2026-12-15 [AC-658] vector-effect không kế thừa: đặt trên path, không đặt trên svg. ⟨đọc storm.css⟩

## Nạp script
- 2026-12-02 chung.js chạy TRƯỚC module jig.js ở trang màn: window.JIG chỉ gọi lúc chạy, không gọi lúc nạp. [?]
- 2026-12-15 [AC-658] shell.html không nạp ui/chung.js nên không có gdDoc: đọc qua globalThis.JIG_THEME.doc() (thô, tự kẹp). ⟨đọc shell.html::giay⟩
- 2026-12-15 [AC-658] giao_dien.test chạy một đoạn shell không có `window`: khối shell dùng globalThis. [?]

## Khoá giao diện (jig-giao-dien)
- 2026-12-15 [AC-670] Khoá mới sửa ở: gdSua (chung.js), theme-dau.js (lớp html, chuỗi `moi`, detail), nhánh dự phòng jig.js. ⟨đọc theme-dau.js::ap⟩
- 2026-12-15 [AC-653] Thiếu ở `moi` thì bật/tắt không phát jig-theme; thiếu ở gdSua thì mất khi lưu khoá khác. ⟨đọc theme-dau.js::ap⟩
- 2026-12-15 [AC-670] Test ghim danh sách khoá: giao_dien (MAC), khung_storm (3 chỗ), khung_midnight (so detail). Nêu cho QC ở bàn giao. ⟨đọc test⟩
- 2026-12-15 [AC-660] khung_storm ghim frost.css và khung_midnight.test.cjs theo mốc 09a9a18: sửa frost.css phải xin Authority nới; ca mới để tệp riêng. ⟨đọc test⟩
- 2026-12-15 Keyframe Frost mới đặt ở ui/theme/frost.css. [?]

## Rail và phép tĩnh
- 2026-12-15 [AC-669] Nút rail mới: không dùng .rail-item, không `<i data-ico>` (test đếm và ghim); gắn icon bằng JS. Mẫu: .rail-nut. ⟨đọc giao_dien, chon_host⟩
- 2026-12-15 kiem_icon cấm `<svg` và data:image/svg trong shell.html; bộ LINE khoá đúng 54 icon. SVG trang trí dựng bằng createElementNS. ⟨đọc kiem_icon.py⟩
- 2026-12-15 [AC-676] kiem_mau cấm #hex, rgb() cả trong JS và mặt nạ: đọc token bằng getComputedStyle, độ mờ dùng globalAlpha. ⟨đọc kiem_mau.py⟩

## Khác
- 2026-12-16 [AC-683] focusKey(el) có nhãn lấy cả chữ trên màn; ghi vết hay log thì dùng focusKey(el,false) + aria-label. ⟨đọc jig.js::vetThe⟩
- 2026-12-15 [AC-676] Hook thử phải đi cùng đường với mã thật; hook tự dừng hẹn kiểu riêng đã che một lỗi. ⟨đã đo⟩
- 2026-12-02 Trong worktree, `git show HEAD:ui/x` hỏng: dùng `HEAD:./ui/x`. [?]
- 2026-12-15 Đừng nối lệnh git thừa sau test: `git stash -- <tệp>` từng cất mất sửa đổi.
- 2026-12-15 guard_commit bắt lệnh có git rồi chữ commit cùng dòng, kể cả `^{commit}`; message dùng `-m`, không `-F -`. ⟨đọc guard_commit.py⟩
