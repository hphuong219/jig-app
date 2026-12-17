# XÉT PRD Autumn — jig-svc-ssh · 2026-12-17

## 1. AC chạm màn SSH
- AC-728 (D-A8, D-A9, Q-A3). Gián tiếp: AC-725 (lá có ở SSH), AC-726/727 (đọng + công nhân ẩn ở SSH), AC-729 (Midnight/Frost/Storm ở SSH giữ 0 px).

## 2. D-A8 có ổn không — ỔN, đề xuất giữ (a): lá nổi trên terminal, ẩn đọng + công nhân
Đã có tiền lệ đúng khuôn, đang chạy:
- Tuyết nổi trên terminal: `shell.html:59` (`body[data-man=ssh] .fr-tuyet{z-index:2;pointer-events:none}`); mưa/sét: `shell.html:60` (AC-663 đảo D-S14/D-S7).
- Tuyết ĐỌNG ẩn ở SSH: `shell.html:66` (`body[data-man=ssh] .fr-dong{visibility:hidden}`) — đúng khuôn cho dải lá đọng + công nhân.
Soát từng mối lo:
- Che dòng lệnh: dải đáy ≤ 28 px nằm đáy `#view` = đáy iframe SSH = dòng prompt cuối của xterm (`.sh-xts{position:absolute;inset:0}` `man/ssh/trang/sh.css:245`). Đọng/công nhân PHẢI ẩn ở SSH (đồng ý D-A8). Lá rơi thưa, mờ, đi qua — chấp nhận được như tuyết.
- IME/focus xterm: lớp phủ ở shell, `pointer-events:none`, không có phần tử focus được → không lấy focus, không chen vào chuỗi composition của `app/terminal_ime.js`. Điều kiện: JS lá/công nhân KHÔNG gọi `.focus()`/`blur`, không gắn `keydown`/`compositionstart` ở document shell. Chọn chữ bằng chuột trong xterm vẫn xuyên (đã chứng ở tuyết/mưa).
- Explorer: cây tệp `.sh-ex` và trình xem CodeMirror nằm TRONG iframe (`man/ssh/trang/sh.js:52-57`) → lá cũng rơi trên cây/trình đọc; chấp nhận như tuyết. `#ssh-nav` của shell là `position:fixed` ngoài `#view` (`shell.html:84,87`) → lớp phủ trong `#view` không phủ nó. Không cần luật riêng.
- Cửa sổ tách: `/ssh/tach` (`man/ssh/trang/tach/tach.html`) không nạp shell.html, chỉ `__CHUNG__` → lớp lá + JS PHẢI nằm trong shell.html (hoặc tệp chỉ shell nạp), KHÔNG đặt trong `ui/chung.js`/`ui/theme-dau.js`, nếu không sẽ lọt vào cửa sổ tách. `autumn.css` tự nạp vào tach (cau/pages.py) chỉ vô hại khi không có DOM lá ở đó.
- Hiệu năng: lá SVG xoay+lắc trên canvas xterm → thêm lớp compositing. Chỉ transform/opacity (D-A3) là đủ; 14 lá ít hơn tuyết. Không lo.

## 3. SSH có phải sửa tệp nào không — KHÔNG
vo làm đủ ở `shell.html` (thêm luật cạnh dòng 59-60 và 66). `sh.css`/`sh.js` không cần đổi; đừng thêm lớp phủ ở `sh.css` (hợp đồng AC-659). Gợi ý cho vo:
- `html[data-troi="autumn"] body[data-man=ssh] .<lớp lá>{z-index:2;pointer-events:none}`
- `html[data-troi="autumn"] body[data-man=ssh] .<dải đọng>, … .<công nhân>{visibility:hidden}` (hoặc display:none — xem Q-SSH-1).

## 4. Falsifier AC-728 đo được không — được, nhưng phải chỉnh bộ chọn
- `.sh-xts` nằm TRONG iframe → «đọng/công nhân che `.sh-xts`» đo bằng: rect iframe màn SSH trong shell + rect `.sh-xts` trong iframe, so với rect dải đọng/công nhân; dễ hơn và chắc hơn: ở `body[data-man=ssh]` khẳng định `getComputedStyle(<dải đọng>).visibility==='hidden'` (và công nhân), như AC-676 đo `.fr-dong`.
- Vế «lá nổi trên terminal»: `getComputedStyle(<lớp lá>).zIndex==='2'` và `pointerEvents==='none'` ở SSH; click/gõ thử: `elementFromPoint` tại tâm vùng terminal trả về iframe màn SSH, không phải phần tử lá.
- Vế `/ssh/tach`: mở `/ssh/tach?...` ở theme autumn → `document.querySelector(<lớp lá>, <dải>, <công nhân>) === null` và không có hẹn giờ công nhân (hook `jigDonLa` không tồn tại).
- Đột biến nên có: bỏ luật ẩn đọng ở SSH → test đỏ; chuyển JS lá vào ui/chung.js → ca tach đỏ.

## 5. Câu hỏi mở thêm
- Q-SSH-1: Ở SSH lá vẫn rơi → chạm đáy có ĐỌNG (ẩn, tích ngầm) không? Đề xuất: lá ở SSH không đọng (rơi hết rồi tan), dải giữ nguyên lúc rời màn khác; công nhân không ra khi đang ở SSH (hoãn tới khi rời SSH). Tránh: quay về màn khác thấy đầy lá/công nhân đang đi giữa chừng. Nếu dùng visibility:hidden (như .fr-dong) thì phải chốt hành vi này rõ trong AC-726/727.
- Q-SSH-2: Đang có công nhân đi thì chuyển sang SSH → ẩn ngay (đề xuất) hay cho đi nốt?
- Q-SSH-3: Ẩn hết lá ở SSH (phương án b của Q-A3) chỉ cần nếu Authority thấy lá che chữ khi đọc log dài; với tiền lệ tuyết/mưa đã chốt «đè» (D-F3, AC-663) thì (a) nhất quán hơn.
- Cỡ phần SSH: 0 (chỉ xác nhận); AC-728 cỡ S cho vo.
