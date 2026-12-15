# XÉT — jig-svc-ssh — PRD sấm sét Frost (2026-12-15)

Nhánh `feat/frost-tuyet-set`, đọc cả phần chưa commit (shell.html:54-55, frost.css:155). Chưa sửa mã.

## AC chạm màn SSH
- **AC-657** (D-S2, FR-305 vế «không vào vùng xterm ở màn SSH»). Ngoài ra không AC nào khác chạm `man/ssh/**`.

## Vùng xterm có để lộ shell không — KHÔNG (hôm nay)
Trang SSH trong #view có `html.jig-trong` (ui/theme-dau.js:29), nên ở Frost `html,body` của trang trong suốt (frost.css:149). Nhưng vùng terminal có ba lớp nền đục chồng nhau:
- `.sh-main{background:var(--bg)}`: man/ssh/trang/sh.css:169 (`--bg` = #0B0B0D, frost.css:11, đục).
- `.sh-xts{position:absolute;inset:0;background:var(--tm-background)}`: sh.css:242 (`--tm-background` = #0B0B0D, frost.css:83).
- Không luật Frost nào trong sh.css:306-… làm `.sh-main`, `.sh-body`, `.sh-xts`, `.sh-xt` trong suốt. sh.css:342 `.sh-body{isolation:isolate}`, sh.css:354 chỉ đổi padding của `.sh-xt`.

Vì vậy một lớp `.fr-set` ở **z-index 0 dưới `section.man` (z 1, shell.html:53)**, giống luật gốc của tuyết (frost.css:150), sẽ không lộ ra vùng xterm, kể cả tab tệp và editor (cùng nằm trong `.sh-main` đục).

Chỗ ở màn SSH mà nền shell CÓ lộ qua (không thuộc vùng xterm, cần Authority hiểu đúng chữ «vùng terminal»):
- Explorer `.sh-side` ở Frost có nền `color-mix(surface 80%, transparent)`: sh.css:316 (V2-SH). Chớp .12 dưới đó lộ khoảng 20 %, tức đổi sáng ≤ ~.024.
- Thanh tab `.sh-tabs` dùng `--fr-header-bg` #131316CC (frost.css:124), nhưng nằm trên `.sh-main` đục nên không lộ.
- Cột Explorer cấp shell `#ssh-nav` (shell.html:66, fixed, ngoài #view) chỉ bị ảnh hưởng nếu vo cho `.fr-set` phủ ngoài #view.

## Bẫy lớn nhất: luật SSH của tuyết
shell.html:55 `html[data-theme="frost"] body[data-man=ssh] .fr-tuyet{z-index:2;pointer-events:none}` đưa tuyết LÊN TRÊN iframe SSH. Nếu vo gộp selector (vd `.fr-tuyet,.fr-set`) hoặc chép luật này cho sét, chớp sẽ phủ thẳng lên xterm và vi phạm AC-657. Sét KHÔNG được thừa hưởng luật này.

## Cửa sổ tách /ssh/tach
- tach.html chỉ có `__CSS__`, `__TACH_CSS__`, `__SSH_TERM__`, `__CHUNG__`, `__TACH_JS__` (man/ssh/trang/tach/tach.html:1-12), không nạp shell.html. `.fr-set` do script của shell.html tạo (khối tuyết ở :365-377), nên cửa sổ tách không có sét. Cửa sổ tách cũng không ở trong #view nên không có jig-trong, và body có nền `--tm-background` (tach.css:2). Không cần làm gì.
- Lưu ý cho vo: đừng đặt mã tạo `.fr-set` vào ui/chung.js hay ui/theme-dau.js, vì hai tệp đó CÓ nạp vào /ssh/tach (qua `__CHUNG__`) và vào mọi iframe màn.

## Đề xuất cách đặt lớp (việc của vo, SSH không sửa)
- **A (khuyên dùng).** Ẩn hẳn sét ở SSH: `html[data-theme="frost"] body[data-man=ssh] .fr-set{display:none}`. Tốt hơn nữa là không hẹn cú nào khi `body.dataset.man==='ssh'`: khỏi phụ thuộc độ đục do SSH giữ, khỏi tốn timer, và Explorer 80 % cũng không chớp. Chuyển sang SSH giữa một cú thì gỡ hoặc ẩn ngay.
- **B.** Giữ sét ở z 0 dưới iframe như mọi màn. Hôm nay đúng nhờ sh.css:169/242, nhưng phụ thuộc vào việc SSH giữ hai nền đục đó. Explorer sẽ chớp mờ (≤ .024). Nếu chọn B thì SSH thêm một test tĩnh giữ độ đục (xem dưới).

Cả hai cách: không chép luật z-index:2 của tuyết (shell.html:55) cho sét.

## Falsifier và cách kiểm ảnh (cho e2e của vo)
1. Cần một móc ép cú sét có tất định, vì cú thật ngẫu nhiên 25–60 s (AC-656). Ví dụ một hàm thử, hoặc thuộc tính giữ `.fr-set` ở opacity đỉnh. Thiếu móc này thì e2e phải chờ ≥ 60 s và vẫn có thể hụt cú.
2. Frost, Lightning bật, Full, mở #ssh có một tab terminal đang chạy (e2e_thu.sh, Host srv). Chụp ảnh CDP vùng `.sh-xts.getBoundingClientRect()` cộng offset của iframe `#ssh-khung iframe`, ở trạng thái thường và ở đỉnh cú ép. Yêu cầu **0 px khác** trong vùng đó. Con trỏ xterm nhấp nháy sẽ gây nhiễu, nên đặt `cursorBlink` tắt hoặc che ô con trỏ khi so ảnh.
3. Đột biến phải làm test đỏ:
   - (a) thêm `body[data-man=ssh] .fr-set{z-index:2}` vào shell.html;
   - (b) chỉ với cách B: sửa sh.css:242 thành `.sh-xts{background:transparent}` và sh.css:169 thành `.sh-main{background:transparent}`.
4. Kiểm phụ, chỉ với cách A: ở #ssh, `getComputedStyle(.fr-set).display==='none'` hoặc không có `.fr-set`/timer. Đột biến: bỏ luật ẩn thì đỏ.
5. /ssh/tach: `document.querySelector('.fr-set')===null`.

## Có cần AC cho jig-svc-ssh không
- Cách A: **không**. AC-657 vẫn giao vo, SSH không sửa mã.
- Cách B: một AC nhỏ cho SSH, cỡ **S**. Thêm test tĩnh trong `man/ssh/tests/` khẳng định ở Frost `.sh-main` và `.sh-xts` có nền đục (không luật `html[data-theme="frost"]` nào đè chúng thành trong suốt hay có alpha). Falsifier: đột biến 3(b).

## Cỡ
SSH: 0 với cách A, S với cách B. Không chạm lõi, không cần chủ khác đổi gì cho SSH, không cần thêm stack.
