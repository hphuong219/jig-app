# XÉT jig-svc-vo — PRD Argo theo lô (2026-12-02)

Chỉ đọc mã, chưa thử tay. Mã AC đề xuất AC-329..AC-332 là tạm, jig-lead đánh lại.

## AC chạm khung app
- AC-327 (phiên PROD hết giữa lô): bọc `fetch` và `ppTuChoi` ở `ui/chung.js:223-225`; đồng hồ nghỉ `ui/chung.js:228-232`.
- AC-319, AC-320, AC-321 (ô chọn, thanh action): `.check` `ui/ui.css:127-130`, `.row.sel` `ui/ui.css:113`, `[data-tip]` `ui/ui.css:177-178`.
- AC-322 (hộp xác nhận lô): `JIG.confirm`/`JIG.modal` `ui/jig.js:227-256`, `.modal.danger`, `.callout.err` `ui/ui.css:139-148`.
- AC-326 (toast tổng, «bấm vào xem từng app»): `JIG.toast` `ui/jig.js:213-221`, `.toast` `ui/ui.css:157-160`.

## Điểm 1 — `ui/chung.js:225`: nhiều lần `can_phien_prod` có thành nhiều hộp không?
**Không thành nhiều hộp, mà ở màn Argo hiện không hiện gì cả. Lỗ hổng nằm ở đó.**
- Bọc fetch (`:225`) không mở hộp. Nó chỉ gọi `ppTuChoi(k.loi)` sau `setTimeout 0`.
- `ppTuChoi` (`:223-224`) tìm phần tử *cuối cùng* trong DOM có chứa chữ lỗi, rồi chèn nút `.pp-nut` «Sign in to PROD…» ngay sau phần tử đó. Nếu ngay sau đã có `.pp-nut` thì bỏ qua.
  Ở trang cũ, ba lần gọi liền nhau đều trúng cùng một phần tử nên chỉ ra một nút: đã có chặn lặp.
- Argo (Midnight) cố ý không hiện toast khi gặp `can_phien_prod` (`man/argo/trang/argo.js:465,471,542,556`). Nhờ vậy chữ lỗi không có trong DOM, nên `ppTuChoi` không tìm thấy gì.
  `ppVe` cũng chỉ khoá form có `input[data-ma]` (`:199`), mà Argo không có ô này. Kết quả: hôm nay bấm ghi ở PROD khi chưa có phiên PROD thì không thấy gì, ngoài chip ở shell.
- Lô Sync song song gặp hết phiên sẽ chịu đúng lỗi này 3 lần, vẫn không hiện gì. Falsifier của AC-327 («chỉ một hộp phiên PROD») vì vậy đang đo một thứ chưa tồn tại.

**AC-329 đề xuất (cỡ S; `ui/chung.js:223-225`, cần AC-331):**
- Nếu không tìm thấy phần tử chứa chữ lỗi và trang có `window.JIG` (Midnight), hiện **một** toast lỗi với chữ `k.loi` và nút «Sign in to PROD…» (gọi `ppDangNhap`).
- Toast này còn hiện hoặc đang đăng nhập thì không tạo toast thứ hai.
- Falsifier (thêm vào `tests/phien_prod.test.cjs`, DOM giả):
  - trang Midnight, 3 POST cùng lúc đều trả `can_phien_prod` → đúng 1 toast có nút Sign in;
  - trang form cũ → vẫn đúng 1 `.pp-nut` sau `#loi`, không có toast;
  - bấm nút → POST `/phien-prod/dang-nhap`.
- Argo giữ nguyên việc không tự hiện toast. Việc dừng lô và báo «not started» là phần của Argo (đọc `r.can_phien_prod`). Vỏ không dừng gì.

## Điểm 2 — `ui/chung.js:230-231`: «Return to lowest env after 15 min idle on PROD» giữa lô
**Có thật, và nặng hơn điều jig-svc-setup nghi.**
- `ppNghi` chỉ được đặt lại khi có keydown, pointerdown, input hoặc wheel (`:232`). Lô chạy mà người dùng không chạm máy thì vẫn bị tính là nghỉ.
- Mỗi 30 giây, `ppKiemNghi` gọi `chonEnvTay` → `pick(k, true)` (`ui/jig.js:193`). Khi màn bận, `pick` từ chối và hiện toast «… still running. The environment stays PROD.» (`ui/jig.js:182`), rồi trả false.
- Vì thế env **không** bị đổi và lô không mất. Nhưng `ppNghi` không được đặt lại, nên **toast cảnh báo lặp mỗi 30 giây** tới khi xong việc.
  Lỗi này có từ hôm nay với một việc dài. Lô Restart 5 app trên PROD càng dễ gặp.
- Có điều kiện: `busy()` của Argo (`argo.js:78`) phải đúng trong suốt lô, kể cả lúc chuyển giữa hai app và lúc đang mở kế hoạch. Nếu `busy()` rỗng trong vài giây giữa hai app, nhịp 30 giây có thể rơi đúng lúc đó và đổi env giữa lô.

**AC-330 đề xuất (cỡ S; `ui/chung.js:230`):**
- `ppKiemNghi` gặp `window.jigDangDo()` khác rỗng thì đặt lại `ppNghi` và trả false, không gọi `chonEnvTay`. Đồng hồ nghỉ đếm lại từ lúc xong việc.
- Falsifier (`tests/phien_prod.test.cjs`):
  - `ve_thap` bật, env PROD, `jigDangDo` trả 'x', đồng hồ tiến 16 phút → không gọi `chonEnvTay`, không có toast;
  - đặt `jigDangDo` về '', tiến thêm 14 phút → vẫn ở PROD; tiến thêm 2 phút → về env thấp nhất.
- Hợp đồng dùng lại `jigDangDo`, đã có từ trước (`ui/jig.js:477`, shell `:462`), không đặt tên mới.
- **Cần jig-svc-argo:** `busy()` trả khác rỗng từ lúc bấm chạy lô tới khi có toast tổng (kể cả lúc mở kế hoạch và lúc chuyển app).

## Design system: thứ đã có và thứ còn thiếu
| Cần | Đã có | Thiếu |
|---|---|---|
| Ô chọn dòng và ô chọn tất cả | `.check` có `:checked` và `:indeterminate` (`ui.css:127-130`); dòng chọn `.row.sel` (`:113`). Waiting dùng như vậy (`man/cho/trang/cho.js:345`) | `.check:disabled` chưa có kiểu. Vì `appearance:none`, ô thứ 6 bị khoá ở PROD trông y như ô bật, con trỏ vẫn là pointer |
| Thanh action khi chọn nhiều | Chỉ có bản riêng của từng màn: `.ch-bar` (`man/cho/trang/cho.css:14`), Jenkins `.jk-sonarbar`. Nút tắt kèm lý do dùng `data-tip` bọc span (M-K3, `cho.js:343`) | Chưa có lớp chung trong `ui.css` |
| Hộp xác nhận liệt kê nhiều mục | `JIG.confirm` có `typeToConfirm`, `danger`; `JIG.modal` có `width`; `.callout.err` cho PROD; `.tag` cho tag → revision. Đủ dùng | Danh sách là việc của màn (`.ag-plan` đã có ở Argo). Không cần thêm gì |
| Toast tổng có nút xem chi tiết | `JIG.toast(msg, type)`, tự tắt sau 3,2 giây | Không có nút action, không giữ được lâu. Bấm vào xem từng app thì chưa làm được nếu không vá ở màn |

**AC-331 đề xuất (cỡ S; `ui/jig.js:213-221`, `ui/ui.css:157-160`):**
- Đổi thành `JIG.toast(msg, type, {action:{label, onClick}, ms})`. Có `action` thì toast có nút `.btn ghost sm` và chỉ tắt khi bấm nút hoặc nút đóng. Không truyền tham số thứ ba thì giữ nguyên hành vi cũ.
- Falsifier:
  - toast có action vẫn còn sau 3,2 giây; bấm nút thì gọi `onClick` một lần và toast biến mất;
  - toast cũ vẫn tắt sau `TOAST_MS`.
- AC-329 và AC-326 dùng chung thành phần này.

**AC-332 đề xuất (cỡ S; `ui/ui.css`, sau `:130` và mục mới):**
- (a) Thêm `.check:disabled{opacity:.45;cursor:not-allowed}`, cùng khuôn với `.btn:disabled` ở `:67`.
- (b) Thêm lớp `.selbar` (thanh chọn nhiều, dính đầu, glass), chép token của `.ch-bar`. Argo dùng lớp này; Waiting có thể chuyển sang sau, không bắt buộc.
- Ghi là lệch Khung M-K11 so với prototype.
- Falsifier:
  - ô `.check` disabled có opacity 0.45;
  - thanh Argo có lớp `.selbar` và không tự đặt màu hay bóng trong `argo.css`.
- Nếu Authority không muốn thêm lớp chung, phương án khác là Argo tự viết `.ag-bar` bằng đúng các token của `.ch-bar`. Khi đó (a) vẫn cần.

## Xung đột với hành vi đang có
- FR-216 «đổi env bỏ hết lựa chọn»: đổi env bằng tay khi đang bận đã bị `pick` chặn sẵn (`jig.js:182`). Cần ghi vào PRD là trong lúc lô chạy thì không đổi được env, thay vì «bỏ lựa chọn».
- Phím `x` chọn dòng: `phimBang` (`chung.js:170-188`) không dùng phím x, bảng lệnh shell cũng không thấy dùng, nên không đụng nhau. Argo là màn Midnight và tự bắt phím của mình.

## Chạm lõi, chủ khác, stack
- Không chạm lõi, không đổi stack. Mọi thay đổi ở trên nằm trong `ui/**`.
- Cần jig-svc-argo:
  - `busy()` phủ hết thời gian lô chạy;
  - dừng lô khi gặp `can_phien_prod`;
  - dùng `.selbar`, `.check` và toast có action.
- Thứ tự làm: AC-331, AC-332 làm trước, rồi tới AC-329, AC-330. Sau đó Argo mới làm AC-326, AC-327.
