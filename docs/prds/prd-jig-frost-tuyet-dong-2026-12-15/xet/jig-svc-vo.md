# XÉT 2 jig-svc-vo: tuyết rơi xuống «đất» rồi dày dần, thêm nút xoá ở trên Find (2026-12-15)

## Hiện trạng liên quan
- Tuyết: shell.html:365-379 (veTuyet) tạo div.fr-tuyet trong #view (z 0, dưới section.man z 1 ở shell.html:53; ở SSH thì z 2, shell.html:55).
- Mặt nạ --fr-snow-mask (frost.css:131): hạt mờ hết từ 84% đến 100% chiều cao, nên hôm nay hạt tan cách đáy khoảng 120 px (#view cao 752) và không bao giờ "chạm đất".
- Trang màn ở Frost có nền trong suốt (html.jig-trong, theme-dau.js:41). .view đệm dưới --s-9 = 32 px (ui.css:48, midnight.css:93), nên đáy mỗi màn có một dải trống 32 px, không có thẻ.
- Thanh dính đáy trong màn: Setup .st-savebar (setup.css:65), Git .gl-bulk (git.css:67), Argo .ag-jump (argo.css:171). Lớp đọng nằm DƯỚI iframe thì không che những thanh này.
- Nút «Find»: shell.html:158 a#rail-tim (rail, chủ jig-svc-vo), đứng sau .rail-sep (shell.html:157, flex:1, ui.css:43), trước Setup :159; onclick ở shell.html:1370. (Nút Find ở Explorer SSH, shell.html:163, là nút khác. Hiểu «nút find» là mục rail.)

## Các phương án
(0) Chỉ nới mặt nạ để hạt rơi tới gần đáy (ghi đè --fr-snow-mask trên .fr-tuyet trong khối Frost của shell.html, không sửa frost.css). Cỡ S. Không "dày lên". Chỉ là bước phụ của (1).
(1) ĐỀ XUẤT. Một lớp tuyết đọng ở đáy #view, đặt trong shell:
  - div.fr-dong cùng cấp với .fr-tuyet, do veTuyet tạo và gỡ cùng lúc (cùng điều kiện: Frost, không data-troi, snow bật, không Calm, không reduced-motion).
  - Nằm z 0 dưới iframe. Thấy được ở dải đệm 32 px và ở khe giữa các thẻ. Cao tối đa 24 px (< 32 px đệm), nên không bao giờ che thẻ, nút hay thanh dính.
  - Hình: 2 gò lượn bằng radial-gradient (KHÔNG dùng data:image/svg, vì kiem_icon.py cấm trong shell.html). Gò sau mờ .5, gò trước .82, giống rim.
  - Dày dần: keyframe frDong, transform scaleY từ 0.04 lên 1, transform-origin bottom, 15 phút, forwards. Hai gò lệch thời gian để mặt tuyết không đều. Lên trần thì giữ nguyên (không tan theo vòng).
  - Mặt nạ hạt nới tới ~96%, để hạt rơi "chìm" vào lớp đọng (lớp đọng đứng sau .fr-tuyet trong DOM).
  - Tệp sẽ sửa: shell.html:48-55 (CSS, khối Frost unlayered), shell.html:371-375 (veTuyet tạo/gỡ .fr-dong), keyframe đặt ở shell.html hoặc khối Frost của ui/ui.css (~:268+). KHÔNG sửa ui/theme/frost.css.
  - Cỡ S-M. Không chạm lõi, không chạm chủ khác, không đổi stack, không thêm khoá giao diện (đi theo công tắc Snowfall có sẵn, nên không đụng gdSua/MAC/Setup).
  - Hiệu năng: thêm 1 lớp composited cỡ rộng×24 px. Animation chỉ chạy transform trong 15 phút rồi đứng yên. Không JS hẹn giờ, chi phí không đáng kể so với tuyết đang chạy vô hạn.
  - reduced-motion và Calm: không tạo (luật cũ ở frost.css:155-156 không phủ .fr-dong, nên thêm luật ẩn cùng chỗ trong shell). Lưu ý: luật 1 ms của ui.css:~ reduced-motion sẽ làm đọng đầy ngay, nhưng phần tử không tồn tại nên không sao.
  - Storm và Midnight: không có phần tử (JS chặn data-troi và theme khác). Thêm luật phòng thủ `html[data-troi] .fr-dong, html:not([data-theme="frost"]) .fr-dong {display:none}` trong shell, không đụng storm.css (test AC-654 quét bộ chọn data-troi ở storm.css).
  - SSH: iframe terminal đục, z 0 thì không thấy gì. Không nâng lên z 2 như hạt, vì sẽ che dòng prompt cuối. Đề xuất ẩn hẳn ở SSH nhưng vẫn giữ tiến độ: dùng visibility, không gỡ, để quay lại màn khác vẫn còn độ dày.
(1b) Như (1) nhưng đặt TRÊN iframe (z 2, pointer-events none) để thấy cả ở màn có bảng kín đáy. Cỡ S-M, nhưng che 24 px đáy: .st-savebar, .gl-bulk, dòng cuối bảng, prompt SSH. Không đề xuất.
(2) Đọng trên mép trên thẻ của từng màn (.card trong iframe). Cỡ L.
  - Mỗi iframe tự tích riêng, lệch giờ, và nạp lại màn thì mất.
  - Thẻ đã có rim tĩnh qua background-image (ui.css:274). Muốn rim cao dần phải animate background-size hoặc thêm pseudo, tức repaint mọi thẻ hoặc đụng ::before/::after mà nhiều màn đã dùng (chạm chủ màn).
  - Vô lý về vật lý: hạt rơi SAU thẻ (V2-3) mà tuyết lại đọng trên đầu thẻ.
  - Không đề xuất.

## Nút xoá tuyết đọng (ở trên Find)
- Vị trí: <button id="rail-tuyet"> chèn giữa .rail-sep (shell.html:157) và #rail-tim (:158). Chủ: jig-svc-vo, không chạm ai khác.
- KHÔNG dùng lớp .rail-item cho nút này:
  - tests/giao_dien.test.cjs:127-128 đếm `.rail-item, .rail-sep` và đòi đúng [..., '|', 'Find', 'Setup'] (cả :135 đòi length 10);
  - tests/khung_midnight.test.cjs:205 đòi sau vạch ngăn chỉ có find, setup.
  Dùng lớp riêng (vd .rail-nut.fr-quet), cỡ gọn: chỉ icon 32×32, title/aria-label «Clear settled snow».
- Icon: dùng icon có sẵn (vd 'trash' hoặc 'sparkle', ui/jig.js:44/:73). KHÔNG thêm icon mới: khung_midnight.test.cjs:33 ghim LINE đúng 54 icon theo prototype.
- Khi nào hiện: chỉ khi .fr-dong tồn tại (Frost + Snowfall bật + không Calm/reduced-motion/Storm) và không ở màn SSH.
  - Bật/tắt hidden ngay trong veTuyet, và khi đổi màn (body.dataset.man).
  - Không chờ tới khi "đủ dày", vì phải có hẹn giờ. Có thể nâng cấp sau bằng animationend.
- Bấm: gỡ và tạo lại .fr-dong, nên animation chạy lại từ 0 và tích lại 15 phút. Tuỳ chọn tan nhanh: opacity 300 ms trước khi gỡ.
  - Focus giữ trên nút. Không chuyển màn, không ăn ⌘⇧P.
  - Thêm lệnh «Clear settled snow» vào bảng lệnh (Find any action), chỉ có khi nút hiện.
- Lưu trạng thái: KHÔNG lưu.
  - Độ dày chỉ ở bộ nhớ của shell. Mở lại app, tắt/bật Snowfall hay đổi theme thì về 0.
  - Không ghi localStorage, nên không thêm khoá jig-giao-dien (tránh bẫy gdSua/MAC, AC-653).
  - Nếu Authority muốn giữ qua lần nạp lại shell: sessionStorage 'jig-tuyet-dong' = mốc bắt đầu, animation-delay âm. Cỡ vẫn S.

## AC đề xuất (gộp, cỡ M, một chủ jig-svc-vo)
AC-x1 Tuyết đọng ở đáy #view:
  - Frost, Snowfall bật: có đúng 1 .fr-dong trong #view, sau .fr-tuyet; computed z-index 0, pointer-events none, bottom 0, max-height 24 px.
  - Lúc tạo thì cao ≤ 2 px. Sau 15 phút (mock/currentTime) đạt 24 px ±1 và playState 'finished'.
  - elementFromPoint ở đáy #view (y = đáy − 10) trả iframe, không trả .fr-dong.
  - Hạt rơi tới ≥ 94% chiều cao (mặt nạ nới).
  Falsifiers:
  - có .fr-dong ở Midnight, Storm, Calm, jig-tuyet-tat hoặc reduced-motion;
  - .fr-dong ở z ≥ 1 hoặc bắt chuột;
  - đầy ngay lúc tạo, hoặc vẫn "running" sau 15 phút;
  - ở SSH nhìn thấy (visibility khác hidden);
  - rời SSH quay lại mà độ dày về 0;
  - `git diff 09a9a18 -- ui/theme/frost.css` khác rỗng;
  - shell.html có data:image/svg hoặc `<svg`.
AC-x2 Nút xoá tuyết đọng trên Find:
  - button#rail-tuyet nằm ngay trước #rail-tim, trong #rail. Hiện khi và chỉ khi có .fr-dong và màn khác SSH.
  - Bấm thì .fr-dong mới (phần tử khác), cao ≤ 2 px, rồi tích lại. localStorage và sessionStorage không đổi. #rail-tim, Setup và thứ tự Tab giữ nguyên.
  - Bảng lệnh có «Clear settled snow» khi nút hiện, không có khi nút ẩn.
  Falsifiers:
  - nút hiện ở Midnight, Storm, Snowfall tắt, Calm hoặc SSH;
  - bấm mà độ dày không về 0, hoặc không tích lại;
  - bấm ghi storage;
  - giao_dien.test.cjs:127 hay khung_midnight.test.cjs:205 đổi kết quả;
  - icon mới làm LINE ≠ 54.
Test: thêm ca trong tests/khung_midnight.test.cjs hoặc tệp test mới (tests/** là ngoài). Chạy giao_dien.test.cjs (shell chạy không window: dùng globalThis), khung_storm (AC-660), kiem_icon.py. QA ảnh và video trên .203 (cầu chỉ-đọc), có currentTime để tua 15 phút.

## Vướng test
- AC-660 (khung_storm.test.cjs:524) chỉ diff frost.css so 09a9a18. Phương án (1) không sửa frost.css nên test vẫn xanh. Nhưng FR-305 «Frost 0 px so với mốc» sẽ không còn đúng về hình (mặt nạ nới, có lớp đọng), nên Authority cần xác nhận FR-305 chỉ ràng buộc đợt Storm.
- khung_midnight.test.cjs:322-349 ghim chuỗi .fr-tuyet ở frost.css/shell: giữ nguyên các chuỗi đó, chỉ THÊM luật.
- khung_storm.test.cjs:118 ghim chuỗi điều kiện veTuyet: giữ nguyên đoạn `h.dataset.theme === 'frost' && !h.dataset.troi &&`.
