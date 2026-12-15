# XÉT vòng 2: màn Git với lớp đọng nằm TRÊN nội dung (D-T14, AC-677)
jig-svc-git, 2026-12-15, worktree td-241 (feat/frost-tuyet-dong-2.4.1). Chỉ đọc, không sửa mã.

## 1. `.gl-bulk`: vị trí, chiều cao, lúc nào hiện
- Khai ở `man/git/trang/git.js:252`: `<div class="gl-bulk" data-bulk hidden>`, con cuối của thân tab MR, nằm sau `.gl-card`.
- Hiện khi có ít nhất một MR được tick: `bulk()` ở `git.js:325-341`. Bỏ tick hết thì thêm `.out` rồi `hidden` sau 180 ms (`git.js:330`). Tab Tags không có thanh này.
- CSS ở `git.css:67`: `position:sticky; bottom:0; z-index:5`. Đệm 8 px trên dưới, nút `.btn.sm` cao 26 px (`--h-btn-sm`, `ui/theme/midnight.css:95`), viền 1 px, tổng cao **44 px**. Frost chỉ đổi bo góc và nền (`git.css:178`).
- Vùng cuộn là `body>.view` trong iframe màn (`ui/ui.css:48,51`): `overflow:auto`, **đệm đáy `--s-9` = 32 px**. Frost không đổi đệm này.
- Đo bằng Chromium headless, khung dựng tối giản giống CSS trên, viewport 600 px, đệm `.view` 20/24/32:
  - Danh sách dài, cuộn đầu hay cuộn cuối: thanh nằm ở 524..568, nút ở 533..559. Mép dưới thanh cách đáy iframe **32 px**: Chromium trừ đệm của vùng cuộn khi tính sticky `bottom:0`.
  - Danh sách ngắn: thanh nằm trong dòng chảy ngay dưới thẻ, xa đáy.
  - Kết luận trên Chromium: **thanh không vào dải 24 px**, còn hở 8 px.
- **Chưa đo trên WKWebView**, tức app Mac. Nếu WebKit không trừ đệm khi tính sticky thì mép dưới thanh nằm ở 0 px. Khi đó nút (cách đáy 9..35 px) bị che phần dưới, kể cả chữ, lúc lớp đọng đầy 24 px. Phải đo trên Mac trước khi chốt.

## 2. Thứ khác của Git trong 24 px đáy
- Ngăn kéo MR (`git.js:530`, dùng `JIG.drawer` của `ui/ui.css:178-184`):
  - Các nút Approve, Merge, Close, Open nằm ở `.drawer-head`, trên đỉnh, nên an toàn.
  - `.drawer-body` có đệm đáy 16 px < 24. Khi cuộn tới cuối, khoảng 8 px của khối cuối có thể nằm dưới tuyết. Khối cuối là nội dung đọc, không có nút.
  - Ngăn kéo và lớp nền tối nằm trong iframe, nên lớp đọng của shell đè lên cả hai.
- Toast (`ui/jig.js:408`, `ui/ui.css:185`): fixed, cách đáy 20 px (`--s-7`). Viền dưới và đệm 12 px của toast chồng dải 24 px khoảng 4 px, chữ không bị che. Toast là của jig-svc-vo, không phải của Git.
- Modal: `JIG.confirm` và `JIG.modal` đặt giữa màn, `max-height:86vh`, nên an toàn khi viewport cao từ khoảng 343 px.
- Tab Tags: không có gì sticky hay fixed. Nút «Create tags» nằm trong dòng chảy, nên khi cuộn hết thì đệm 32 px bảo vệ.
- Hàng MR đang cuộn ngang qua dải 24 px thì bị che tạm. Đây là bản chất của D-T14, không phải lỗi.

## 3. Cách không bị che, theo thứ tự tôi chọn
1. **(a) hoặc không làm gì ở Git**, nếu WKWebView cũng trừ đệm như Chromium: thanh tự hở 8 px, không sửa tệp Git. Cỡ S, chỉ cần test đo.
2. **(c) Git tăng khoảng hở**, nếu WebKit không trừ đệm. Sửa một dòng ở `git.css:67`: đổi `bottom:0` thành `bottom:var(--s-8)` (24 px). Cách này đúng trên cả hai engine, vì Chromium cộng thêm thì thanh cách đáy 56 px, vẫn ổn. Cũng có thể chỉ đặt khi Frost bật (`html[data-theme="frost"] .gl-bulk{bottom:…}`), nhưng nếu thế cần biết iframe có nhận lớp `jig-tuyet-dong` không. Hiện `theme-dau.js` không được nạp trong `git.html`. Đặt khoảng hở cho mọi theme thì đơn giản hơn và không chạm thứ gì khác. Cỡ S.
3. **(b) postMessage chiều cao thanh cho shell: không nên.** Cần hợp đồng mới giữa iframe và shell (chạm vo, có thể cả lõi vì CSP và cầu), cho một thanh vốn đã hở. Cỡ M, lợi ít.
- Shell tự ẩn hay hạ tuyết theo màn (một dạng của a, do vo làm) chỉ cần nếu Setup hoặc Argo bị che mà không sửa được tại màn đó.

## 4. Góp ý cho AC-677
- **Falsifier «elementFromPoint trả canvas» không bao giờ kích được.** `elementFromPoint` bỏ qua phần tử có `pointer-events:none`, và canvas bắt buộc có `pointer-events:none` theo D-T14. Ngoài ra, gọi từ shell thì nó trả `iframe`, không trả nút trong màn.
- Đề xuất falsifier hình học thay thế, cho mỗi thanh dính:
  - Đo `rect(iframe).top + rect(.gl-bulk).bottom`.
  - Phép đo đó phải ≤ `rect(#view).bottom − 24`, tính khi lớp đọng đầy và danh sách đủ dài để thanh ở thế sticky.
  - Falsifier: chênh lệch nhỏ hơn 24 px, hoặc ảnh chụp lúc đầy cho thấy tuyết đè chữ «Merge n».
- Test Git:
  - Mở rộng `man/git/tests/git_midnight.test.cjs` (gần dòng 186, chỗ đang kiểm `[data-bulk]`) với một ca tĩnh: CSS `.gl-bulk` có `bottom` ≥ 24 px, hoặc đệm `.view` ≥ 24 px khi `bottom:0`.
  - Chạy e2e Git trên Mac (WKWebView) với 30 MR giả (`gia_gitlab.py`), tick 2, cuộn giữa và cuộn cuối, rồi đo như trên.
- Ở Git không cần thêm gì ngoài `docs/stack.md`. Không chạm lõi.

## 5. Cần chủ khác
- jig-svc-vo: falsifier của AC-676/677 dùng phép đo hình học, không dùng elementFromPoint.
- jig-svc-vo: toast cách đáy 20 px chồng dải 4 px, nên xét đưa `.toasts` lên `--s-8`.
- jig-svc-vo: đệm đáy `.drawer-body` 16 px nhỏ hơn 24 px.
