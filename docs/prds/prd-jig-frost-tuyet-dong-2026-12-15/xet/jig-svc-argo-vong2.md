# XÉT jig-svc-argo — Vòng 2, D-T14 / AC-677 (2026-12-15)

Chỉ đọc mã, chưa sửa gì. Số đo lấy theo token Midnight (Frost không đè spacing): s-4 8, s-5 12, s-6 16, s-7 20, s-9 32 px; fs-xs 12 px (Frost) × line-height 1.5 = 18 px; h-btn-sm 26 px.

## Hình học: iframe Argo phủ kín #view
- shell.html:47 `#view iframe{height:100%}` → đáy viewport của trang Argo = đáy #view = đáy dải tuyết 24 px.
- Trang chính: `.view` (ui/ui.css:48) có padding đáy s-9 = 32 px → cuộn hết thì nội dung cuối cách đáy 32 px, không bị che. Lúc cuộn giữa chừng, nội dung trôi qua dưới dải (D-T14 chấp nhận).
- Argo không có thanh `position:fixed/sticky` nào ở đáy trang chính (argo.css không có `fixed`/`sticky`).

## `.ag-jump` (argo.css:171): KHÔNG bị che
- Nằm trong ngăn kéo Pod logs (argo.js:1284), `position:absolute; bottom:12px` trong `.ag-lg-box`, không phải thanh dính đáy trang.
- Chỉ hiện khi đang Live mà cuộn lên (argo.js:1492), ẩn khi bấm Jump / bật Live (argo.js:1375, 1449).
- Ngăn kéo: `.drawer` (ui/ui.css:179) top/bottom 0 của iframe; `.drawer-body` padding 16 (ui.css:184); `.ag-log-drawer .drawer-body` flex cột, gap 8 (argo.css:143).
- Từ đáy lên: padding 16 + `.ag-lg-foot` 18 + gap 8 + bottom 12 = **mép dưới nút ~54 px**, nút trải 54–80 px. Cách dải 24 px ~30 px. Không cần làm gì.

## Thứ THỰC SỰ nằm trong 24 px đáy
1. **`.ag-lg-foot`** (argo.js:1285, argo.css:172): dòng trạng thái + nút chữ «Show full» (`button.ag-lnk[data-l=full]`). Trải **16–34 px** từ đáy; chữ ~19–31 px. Dải 24 px đầy sẽ đè ~5 px chân chữ và nửa dưới nút «Show full». Đây là chỗ duy nhất của Argo đụng D-T14.
2. **Toast** (`.toasts` ui/ui.css:185, bottom 20 px, tạo trong document của trang, ui/jig.js:408): 4 px dưới của toast nằm trong dải, chỉ là padding (Frost padding 8 px, ui.css:292); chữ và nút action không bị che. Thuộc ui.css (không phải tệp Argo), áp cho mọi màn.
3. Modal: `max-height:86vh` căn giữa (ui.css:150) → khe đáy ≥ 7vh (~49 px ở cửa sổ 700 px). Không bị che.
4. Ghi chú hình ảnh: canvas shell ở trên iframe nên vẫn sáng trên lớp tối `.drawer-wrap` (overlay, ui.css:178) khi mở ngăn kéo/modal. Không che gì, chỉ lệch mắt; để vo/Authority quyết.

## Đề xuất: (c), thuần CSS trong argo.css, cỡ S
Trang Argo trong iframe đã có sẵn đủ lớp trên `<html>` (ui/theme-dau.js:3-11, 24: `data-theme="frost"`, `jig-tuyet-dong`, `jig-tuyet-tat`, `jig-calm`, `data-troi`, `jig-trong`), nên Argo tự biết khi nào có dải mà không cần postMessage:
```css
html.jig-trong[data-theme="frost"].jig-tuyet-dong:not([data-troi]):not(.jig-calm):not(.jig-tuyet-tat) .ag-log-drawer .drawer-body{padding-bottom:32px}
@media (prefers-reduced-motion:reduce){html.jig-trong .ag-log-drawer .drawer-body{padding-bottom:var(--s-6)}}
```
→ foot lên 32–50 px, jump lên ~70 px. Điều kiện phải khớp đúng luật ẩn `.fr-dong` của shell (shell.html:67-68); vo đổi điều kiện bật thì phải báo Argo (hợp đồng).
- Thêm một dòng ~1 px chiều cao log khi bật; Midnight và Frost không tuyết không đổi pixel nào.
- Không chọn (a): shell ẩn/hạ tuyết khi ngăn kéo Argo mở cần shell biết trạng thái trong iframe → vẫn cần (b), và tuyết nhảy khi mở/đóng ngăn kéo.
- Không chọn (b): `.ag-jump` không bao giờ vào dải; postMessage chiều cao là hợp đồng mới với lõi/vo cho một dòng chữ. Chỉ đáng nếu lead muốn một cơ chế chung cho Setup/Git; khi đó Argo báo `.ag-lg-foot` (không phải `.ag-jump`).
- Toast: nếu muốn sạch tuyệt đối, chủ ui/ui.css đổi `.toasts` bottom thành ≥ 28 px dưới cùng điều kiện — chung mọi màn, không phải việc Argo.

## Sửa AC-677
- Danh sách «Argo `.ag-jump`» sai đối tượng: thay bằng «Argo `.ag-lg-foot` (Pod logs: dòng trạng thái và nút Show full)»; `.ag-jump` để lại như ca kiểm không hồi quy.
- **Falsifier `elementFromPoint` trả canvas không bao giờ đúng**: canvas có `pointer-events:none` nên elementFromPoint bỏ qua nó; và canvas ở document shell, nút ở document iframe. Đổi thành đo hình học: `innerHeight - rect.bottom` của nút/chữ trong thanh < 24 (hoặc < chiều cao canvas lúc đó) khi dải đang bật, hoặc ảnh chụp tuyết đè chữ.
- Falsifier Argo: Frost + Snowfall + Settled snow bật, mở Pod logs: `innerHeight - foot.getBoundingClientRect().bottom < 28`; hoặc `.ag-jump` (cuộn lên khi Live) có `innerHeight - rect.bottom < 24`; hoặc Midnight / Frost tắt Settled snow mà padding đáy drawer-body ≠ 16 px.

## Test
- Mở rộng tests/e2e_argo_midnight_wk.js khối AC-291 (dòng 164-213, ngăn kéo Pod logs đang mở sẵn): đặt lớp html frost + jig-tuyet-dong + jig-trong trên document trang, đo foot ≥ 28 px và jump ≥ 24 px từ đáy; bỏ lớp → padding 16. Chạy e2e_argo_midnight_wk.sh nền trên Mac.
- Hoặc ca tĩnh rẻ hơn (Chromium .203 theo khuôn QA tĩnh của AC-669) nạp argo.css + ui.css với DOM ngăn kéo giả.

## Chạm ai
- Không chạm lõi, không đổi stack. Argo tự làm, cỡ **S**.
- Phụ thuộc: điều kiện bật dải (shell.html:67-68, chủ vo) — cần vo xác nhận đó là danh sách cuối của Vòng 2 (canvas mới có thể đổi selector).
- Tuỳ chọn: chủ ui/ui.css cho `.toasts`.
