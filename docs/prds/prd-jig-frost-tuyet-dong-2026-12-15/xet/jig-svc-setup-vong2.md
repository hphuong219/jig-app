# XÉT jig-svc-setup, vòng 2: lớp đọng TRÊN nội dung (D-T14, AC-677) và màn Setup (2026-12-15)

Kết luận: **savebar của Setup không bị dải 24 px ở đáy che**, vì đáy của nó luôn cách đáy iframe 32 px. Setup không cần sửa mã. AC-677 về phía Setup chỉ cần một test chặn hồi quy, cỡ S.

## 1. `.st-savebar`: vị trí, chiều cao, lúc nào hiện
- CSS `man/setup/trang/setup.css:65`: `position:sticky; bottom:0; z-index:5; margin-top:var(--s-6)`, padding 8 px trên và dưới. Frost: `--h-btn` 38 px (`ui/theme/frost.css:139`). Thanh cao khoảng 56 px.
- DOM `man/setup/trang/setup.js:179`: thanh nằm trong `.st-body`, sau `.st-pane` (`setup.js:174`). Có sẵn ở mọi tab với `hidden`. Thanh chỉ hiện khi tab đang mở có thay đổi chưa lưu (`refreshDirty`, `setup.js:192-194`). Bấm Save hoặc Revert thì `draw()` vẽ lại và thanh ẩn.
- Vùng cuộn của trang là `main.view#view` trong iframe (`setup.html:4`, `setup.css:6`). Frost đặt `body>.view:not(.full){padding:32px}` (`ui/ui.css:312`). Midnight dùng `--s-9` = 32 px (`ui/ui.css:48`), nhưng Midnight không có tuyết.
- Đo trên Chromium headless 1259, bằng trang tái dựng đúng các luật trên (viewport cao 700, `.view` có padding đáy 32, grid `.st-wrap`, `.st-body` dài 1500 px, thanh 56 px):
  - Khi cuộn lên đầu, tức lúc thanh đang dính: thanh nằm ở `top 612 / bottom 668`, nút Save ở `621..659`.
  - Khi cuộn xuống đáy: số đo giống hệt.

  Như vậy sticky `bottom:0` tính từ mép trong padding của vùng cuộn: **đáy thanh cách đáy iframe 32 px**. Dải tuyết cao tối đa 24 px nằm ở `676..700`. Còn khe hở 8 px, không chạm viền thanh. Riêng bóng `--fr-hi-shadow` (`setup.css:372`) của thanh tràn xuống dải tuyết, chỉ là vẻ ngoài, chấp nhận được.
- Iframe lấp đầy `#view` của shell (`shell.html:46-47`), nên đáy iframe trùng đáy lớp đọng. Chưa đo trên WKWebView (app Mac). Theo đặc tả CSS Position 3, sticky tính theo scrollport trừ padding, và WebKit làm giống Chromium. Vẫn nên xác nhận bằng ảnh QA trên Mac (xem mục 4).

## 2. Thứ khác của Setup ở 24 px đáy
- Trong `setup.css` không còn phần tử fixed hay sticky đáy nào khác. `.st-nav` dính trên (`:14`). `.modal-foot` dính đáy, nhưng là đáy **bên trong hộp thoại** (`:115`). Hộp thoại nằm giữa màn với `max-height:86vh` (`ui/ui.css:150`), nên đáy hộp cách đáy ≥ 7vh, tức khoảng 49 px ở 700 px. Chỉ khi cửa sổ thấp hơn khoảng 340 px thì đáy hộp mới vào dải 24 px.
- **Toast không phải của Setup, nhưng bị chạm.** `JIG.toast` (`ui/jig.js:408`) tạo `.toasts` trong tài liệu iframe, ở `position:fixed; bottom:var(--s-7)` = 20 px (`ui/ui.css:185`). Dải 24 px đè 4 px đáy của toast: viền cộng một phần padding 8 px của Frost (`ui/ui.css:292`). Chữ bắt đầu khoảng 29 px tính từ đáy, nên không bị đè. Toast dùng chung cho mọi màn, chủ là vo/loi, không phải Setup. Nếu muốn sạch hẳn, vo nâng `.toasts` ở Frost lên ≥ 28 px, hoặc thêm toast vào danh sách thanh cần né của AC-677.

## 3. Ba cách, ý kiến của Setup
- **(c) Setup tăng đệm đáy.** Đã đúng sẵn: đệm 32 > 24. Không cần làm thêm. Tôi chọn cách này, kèm test giữ bất biến «đệm đáy vùng cuộn Frost ≥ trần lớp đọng + 4».
- **(a) Shell ẩn hay hạ tuyết ở Setup.** Không cần. Cách này còn làm lệch hành vi của Setup so với các màn khác, và Authority muốn tuyết «thấy rõ».
- **(b) Setup báo chiều cao thanh cho shell.** Không cần. Cách này thêm một hợp đồng postMessage giữa hai chủ chỉ để giải một vấn đề không có. Nếu Git hay Argo cần (b), Setup không tham gia.
- Ràng buộc gửi vo (AC-676/677): **trần canvas phải giữ ≤ 24 px**, và không được vẽ cao hơn `#view` trừ 32. Đổi padding Frost ở `ui/ui.css:312` xuống dưới 28 px thì Setup bị che. Nên ghi điều này thành falsifier của AC-677: «padding đáy `body>.view` ở Frost < trần + 4».

## 4. AC-677 phần Setup: đề xuất và falsifier
- AC: ở Frost + Snowfall + Settled snow, đẩy lớp đọng lên trần 24 px, làm Setup có thay đổi chưa lưu (thanh hiện), cuộn ở giữa trang. `elementFromPoint` tại tâm nút Save và tại điểm cách đáy thanh 2 px đều trả phần tử trong `.st-savebar`, không trả canvas hay iframe của shell. Ảnh QA không có tuyết đè chữ hay nút của thanh.
- Falsifier:
  - thanh dính sát đáy iframe (`bar.bottom > view.bottom − 24`);
  - padding đáy Frost < 28 px;
  - canvas `.fr-dong` cao > 24 px;
  - `elementFromPoint` ở nút trả canvas.
- Test: thêm một ca tĩnh trong test của Setup (`man/setup/tests/`, cùng khuôn đọc CSS như các ca M-ST). Ca này khẳng định `.st-savebar` là `sticky; bottom:0` (không âm) và đệm đáy Frost của `body>.view` ≥ 28. Ca đo `elementFromPoint` đặt ở QA hoặc e2e của vo, vì shell và iframe cần đủ cầu. Chạy `tests/e2e_gd_wk.sh` (đã có savebar) trên Mac sau khi vo làm canvas.
- Cỡ phía Setup: **S** (chỉ test, không sửa mã). Không chạm lõi. Không cần thêm gì ngoài stack. Không cần chủ khác làm trước, trừ ghi chú về toast (vo) ở mục 2.
