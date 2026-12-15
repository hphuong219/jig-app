# XÉT 3 jig-svc-vo: công tắc Settled snow (D-T12, AC-670) — 2026-12-15

Bản trước: `xet/jig-svc-vo.md` (AC-668/669). Bản này chỉ nói AC-670 và những gì D-T12 đổi ở AC-668/669.

## AC-670: tệp:dòng sẽ sửa (đều của jig-svc-vo)
Tên khoá `snow_dong`. Mặc định theo Q-T4; bên dưới viết cho TẮT (`=== true`). Nếu Q-T4 chốt BẬT thì đổi thành `!== false` ở cả bốn chỗ, và lớp html đổi sang lớp âm (`jig-dong-tat`).
1. `ui/chung.js:165` (gdSua): thêm `snow_dong:o.snow_dong===true`, đặt ngay sau `snow:` (thứ tự khoá trong JSON lưu không ảnh hưởng gì). Sửa chú thích :158-160 (F-V3/C-ST3) để nhắc thêm khoá này.
2. `ui/theme-dau.js:21`: thêm `dong = g.snow_dong === true`.
   - `:25`: `d.classList.toggle('jig-tuyet-dong', dong)`. Lớp dương, cùng kiểu `jig-set`. Shell đọc lớp này, không đọc localStorage: shell không nạp chung.js, không có gdDoc (bẫy AC-658).
   - `:31`: thêm `dong` vào chuỗi `moi`, ngay sau `snow`. Thiếu bước này thì đổi khoá không phát `jig-theme`: cả shell lẫn Setup (`d.snow_dong` ở dongOn của setup) đều không cập nhật.
   - `:33`: detail thêm `snow_dong: dong`, ngay sau `snow`. Detail thành 10 khoá.
   - Chú thích đầu tệp `:3-8`: liệt kê lớp và khoá mới.
3. `ui/jig.js:293`, nhánh dự phòng của setTheme: thêm `snow_dong: g.snow_dong === true` vào `det`, cùng vị trí. Sửa chú thích :292.
4. shell.html, khi làm AC-670: KHÔNG sửa. Hiện chưa có `.fr-dong` nên «veTuyet đọc khoá» chưa đo được gì. Việc đọc lớp `jig-tuyet-dong` chuyển sang AC-668 (xem bên dưới).

Cỡ AC-670: **S**. Không chạm lõi, không chạm chủ khác, không ra ngoài stack.

## Falsifier cần chỉnh
- **AC-670**: bỏ vế «`snow_dong` tắt mà vẫn có `.fr-dong`» và «veTuyet đọc khoá». Lúc làm AC-670 chưa có `.fr-dong`, nên không làm vế này sai được. Thay bằng:
  - `gdSua({snow_dong:"true"})`, `gdSua({snow_dong:1})` hoặc `gdSua({})` cho kết quả khác mặc định.
  - gdLuu đổi khoá `co` mà `snow_dong:true` mất.
  - theme-dau: đổi riêng `snow_dong` mà không phát `jig-theme`, hoặc phát lại khi không có gì đổi.
  - `html.jig-tuyet-dong` không khớp khoá.
  - `Object.keys(detail)` và `JSON.stringify(detail)` thiếu `snow_dong`, ở cả theme-dau lẫn nhánh dự phòng jig.js.
- **AC-668**: thêm điều kiện `html.jig-tuyet-dong` vào D-T1, cùng các falsifier sau:
  - `snow_dong` tắt mà có `.fr-dong`;
  - bật hay tắt `snow_dong` làm `.fr-tuyet` bị tạo lại (phải giữ nguyên phần tử, hạt không giật);
  - tắt rồi bật lại mà độ dày không về 0 (D-T6).
- Cách cài trong veTuyet (shell.html:371-375): tách hai biến. `bat` giữ nguyên chuỗi mà khung_storm.test.cjs:118 đang ghim, chỉ lo `.fr-tuyet`. `dong = bat && h.classList.contains('jig-tuyet-dong')` lo `.fr-dong`. Thêm luật phòng thủ `html:not(.jig-tuyet-dong) .fr-dong{display:none}` vào khối Frost của shell.
- **AC-669**: không đổi. Nút đã đi theo «có `.fr-dong`», nên tắt Settled snow thì nút tự ẩn. Thêm falsifier: «`snow_dong` tắt mà nút hoặc lệnh bảng lệnh vẫn hiện».

## Test phải sửa, đúng dòng (cùng commit AC-670)
| Dòng | Sửa |
|---|---|
| tests/giao_dien.test.cjs:58 | `MAC` thêm `snow_dong: false` (bẫy AC-653: ca FR-125 so cả gdDoc() với MAC) |
| tests/khung_storm.test.cjs:71 | danh sách khoá thành 10: `[..., 'snow', 'snow_dong', 'rain', ...]` |
| tests/khung_storm.test.cjs:102 | detail của nhánh dự phòng jig.js (`thuong(d)`) thêm `snow_dong: false`. **Lead chưa liệt kê dòng này** |
| tests/khung_storm.test.cjs:516 | ca AC-660 so JSON detail thêm `snow_dong: false`. **Lead chưa liệt kê dòng này** |
| tests/khung_midnight.test.cjs:451 | thêm `snow_dong: false` vào object detail. Đây chính là dòng mà AC-660 (khung_storm:525-527) cho phép khác mốc 09a9a18, nên diff vẫn đúng 2 dòng `-`/`+`. Ca này vẫn xanh |
| tests/khung_storm.test.cjs:70 | không sửa: dòng này chọn khoá cụ thể |

**Bẫy lớn: KHÔNG thêm ca mới vào tests/khung_midnight.test.cjs.** khung_storm.test.cjs:525-527 (AC-660) đòi tệp đó chỉ khác mốc 09a9a18 đúng một dòng. Thêm bất kỳ dòng nào nữa thì AC-660 đỏ. PRD §5 đang ghi «tệp test mới hoặc khung_midnight» là sai, phải sửa thành: ca AC-668/669/670 đặt trong tệp test mới, ví dụ `tests/khung_tuyet_dong.test.cjs`. AC-670 có thể chép khuôn `chayDau` và `s.x('gdSua(...)')` của khung_storm.test.cjs:26-80.

Chạy trước commit: giao_dien, khung_storm, khung_midnight, tệp test mới, kiem_icon.py (cho AC-668/669). Setup (AC-671) cần chạy thêm setup_midnight vì `jig-theme` giờ có khoá mới. Thêm khoá là thay đổi cộng thêm, theo tôi không làm đỏ ca nào của Setup.

## Thứ tự
AC-670 → AC-668 → AC-669 là hợp lý:
- AC-670 không chạm shell.html. Khoá và tên khoá cố định sớm, nên Setup (AC-671) làm song song được ngay sau AC-670.
- AC-668 rồi AC-669 cùng sửa shell.html, phải làm tuần tự.

Phương án khác: gộp AC-670 vào AC-668 thành một commit cỡ M. Cách này gọn hơn nhưng AC-671 phải chờ lâu hơn. Tôi đề nghị giữ tách.

Cỡ: AC-670 S, AC-668 S-M, AC-669 S. Chuỗi ba AC này cỡ M, không đổi so với bản trước.

## Nút trên rail thay cho Setup? Ý kiến: KHÔNG
- Snowfall, Rain, Lightning đều bật/tắt ở Setup › Appearance. Đặt Settled snow chỗ khác sẽ lệch mẫu, và lệch với lời «thêm button để bật» (một công tắc là đủ).
- Rail đã nhận thêm nút «Clear settled snow» (AC-669). Thêm nút bật/tắt nữa thì hai nút tuyết đứng cạnh nhau, và nút bật phải hiện cả khi chưa có lớp đọng, tức phải hiện thường trực ở mọi theme Frost. Điều này tốn chỗ rail, đụng bẫy đếm rail (giao_dien:127, khung_midnight:205) và bẫy LINE = 54.
- Nếu Authority muốn bật/tắt nhanh mà không mở Setup: thêm lệnh bảng lệnh «Turn on settled snow / Turn off settled snow», chỉ có ở Frost khi Snowfall bật. Lệnh ghi khoá qua gdLuu-tương-đương trong shell (đọc, trộn, ghi `jig-giao-dien` rồi `JIG_THEME.ap`). Cỡ S, chủ vo, gộp được vào AC-669. Không bắt buộc. Nên hỏi kèm Q-T4.

## Câu hỏi
- Q-T4 (mặc định) quyết định `=== true` hay `!== false` và tên lớp. Phải chốt trước AC-670.
- Có thêm lệnh bảng lệnh bật/tắt (mục trên) không?
