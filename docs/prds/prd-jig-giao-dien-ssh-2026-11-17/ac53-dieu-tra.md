# Điều tra D-ac53-tab-an: trình soạn mất một phím khi trang ở tab ẩn giành focus

Ngày 17/11/2026, nhánh `jig-ac53`. Trạng thái: **đang dở**. Mã sửa đã có, test đơn vị đã xanh, `shield check` đã xanh. Còn thiếu: biên dịch app thật và ≥ 20 lần e2e đầy đủ, vì Mac rớt tailscale giữa chừng.

## Ca đỏ

`tests/e2e_xem_wk.cjs`, kiểm `AC-53 trang ở tab ẩn không giành được phím của trình soạn`. Trang `cuop-lap100.html` (Run JS bật, đã được bấm) nằm ở tab ẩn. Người dùng gõ `abcdefghijklmnop` vào CodeMirror của `van.txt`, và mất đúng một chữ. Trang ẩn không bắt được chữ nào.

## Dựng lại lỗi

Kịch bản lab ở `ac53-lab/`. Muốn chạy thì chép vào `tests/` của một bản sao trên Mac, rồi chạy `CONG=8501 LAP=30 tests/e2e_thu.sh tests/e2e_a53_do.sh`.

- Lab lặp khối tab ẩn N lần trong một tiến trình.
- Trên `.cm-content` và window của trang SSH, lab ghi `keydown`, `keypress`, `beforeinput`, `input`, `focusin`, `focusout`, `blur` của window, `jigGianh`, các tin `roi`/`tra-phim`/`lay-phim`, và cứ 5 ms ghi `activeElement`/`hasFocus()` một lần.
- `wk_lai_do.swift` ghi giờ Swift gửi từng phím và giờ nhận `xemFocus`. Swift và JS cùng dùng một đồng hồ là `Date.now()`.

Trên mã gốc, khối tab ẩn đỏ 3/30, rồi 2/30 khi thử thêm `inert` (xem phần loại trừ). Hôm nay e2e đầy đủ cũng đỏ 2/5.

## Kết quả đo

- Timer của trang trong tab ẩn bị WebKit hãm còn khoảng 1 lần/giây, dù script đặt 100 ms. Lần giành sau lần bấm vào trình soạn rơi đúng vào lúc đang gõ. Phím cách nhau khoảng 82 ms, còn khe mất phím dài 2–20 ms, nên tỉ lệ đỏ khoảng 10%. Chữ mất là chữ nào tuỳ lúc giành, nên lúc là "a", lúc là "e".
- Ở mọi lần đỏ, phím mất không tới trang ẩn (`tệp bắt ""`). Swift có gửi phím đó.

Có ba khe làm mất phím, khe nào cũng có log.

1. **Phím tới body của trang SSH.** Trang giành gây `focusout` ở trình soạn và `blur` window SSH, với `activeElement` là `IFRAME.md.html`. Phím tới ngay sau đó thì vào `BODY` của trang SSH: `keydown "c" tgt=BODY act=IFRAME.md.html`. Lúc này `jigGianh` chưa chạy, CodeMirror không nhận. Gặp 2 lần trong 60.
2. **Phím vào khung vừa gỡ, trước khi focus được trả.** Ví dụ: `jigGianh` lúc 2 ms, Swift gửi "a" lúc 3 ms, `lay-phim` trả focus lúc 11 ms, và trang SSH không thấy keydown "a" nào. Có hai nguyên nhân:
   - `doiJs` gỡ khung đang giữ focus trước, rồi mới trả focus qua vòng `tra-phim` → top → `lay-phim`, mất 9–20 ms.
   - WKWebView gửi phím theo khung focus mà tiến trình app biết sau cùng. Tiến trình web đã đổi focus nhưng app chưa nghe tin, nên phím vẫn vào khung cũ, mà khung này đã bị gỡ.
3. **Phím trong lúc `doiJs` chạy, khoảng 8 ms.** Đã thử đổi thứ tự: trả focus trước rồi mới gỡ khung. Phím gửi trong 8 ms đó vẫn mất (lab lần 8: đỏ 1/30). Điều này khớp với giả thuyết app chưa biết focus đã đổi.

## Đã loại trừ

- **Harness gõ trước khi focus ổn định.** Không đúng: phím đầu luôn vào trình soạn đúng chỗ, phím mất nằm giữa chuỗi và trùng đúng lúc `w blur act=IFRAME.md.html`.
- **`inert` trên `.trang` ẩn.** WebKit vẫn cho khung khác origin giành focus (28/30), nên đã bỏ.
- **Gọi `focus()` đồng bộ trong handler `blur`.** `activeElement` đổi nhưng phím vẫn vào khung xem trước, và hỏng 30/30, nên đã bỏ.
- **Hoãn bằng `queueMicrotask`/`setTimeout` trong `blur`.** Việc hoãn chạy cùng lúc với tin của app, không sớm hơn, nên không thu hẹp được khe. Đã bỏ.

## Bản sửa hiện tại (WIP, chưa đo trên e2e đầy đủ)

- **`ssh/js/xem.js`**
  - Ghi phần tử vừa mất focus.
  - Khi window SSH `blur` vì focus sang một `iframe.md` nằm ngoài `.trang.hien` thì đánh dấu là bị giành. Tab ẩn không ai bấm được, nên không áp miễn trừ 400 ms của cú bấm.
  - `tatVi` trả focus trước, rồi mới `doiJs`.
  - Thêm đường nhanh: phím đầu tiên tới trang SSH trong lúc dấu còn thì xử lý giành ngay (khe 1). **Đường này chưa thấy kích hoạt trong lab**, nên chưa có bằng chứng WebKit giao chữ cho trình soạn sau khi trả focus trong `keydown`.
  - Có thêm 5 test hành vi `AC-53` trong `tests/ssh_hanh_vi.test.cjs`. Trên `xem.js` cũ, 3 test đỏ; trên `xem.js` mới, cả 5 xanh.
- **`app/main.swift`, đoạn `xem-truoc` dùng chung với harness**
  - Thêm `GiuPhim`: từ lúc nhận `xemFocus` tới lúc `evaluateJavaScript(jigGianh)` trả lời, giữ keyDown/keyUp lại (tối đa 0,3 s), rồi gửi lại đúng thứ tự.
  - App giữ phím bằng local monitor và gửi lại bằng `NSApp.sendEvent`. `tests/wk_lai.swift` đi cùng đường đó.
  - Kiểm nối dây ở `tests/ssh_luu.py AC-53`.

## Kết quả lab sau khi sửa (khối tab ẩn, mỗi đợt 30 lần)

| Bản | Kết quả |
|---|---|
| Chỉ sửa JS, đổi thứ tự trả focus | 30/30 và 29/30. Lần đỏ: phím gửi trong lúc `doiJs` chạy |
| JS + `GiuPhim` | 30/30. Có phím bị giữ rồi gửi lại, vào đúng trình soạn: `swift tha a` → `keydown "a" tgt=cm-content` |

## Bước kế

1. Biên dịch `app/main.swift` thật trên Mac. Hiện mới chỉ biên dịch qua harness, tức là đoạn `xem-truoc` cùng `wk_lai.swift`.
2. Chạy e2e đầy đủ ≥ 20 lần liên tiếp: `CONG=8501 tests/e2e_thu.sh tests/e2e_xem_wk.sh` trong `/tmp/jigA53/src`, rồi chạy một lần qua `mac.py e2e tests/e2e_xem_wk_mac.sh` để ghi biên bản.
3. Xác minh đường nhanh trong `keydown` (khe 1), hoặc bỏ nó nếu không chứng minh được.
4. Quyết định có cần giữ phím cho cả ca nạn nhân là terminal hay không. Hiện AC-53 cho phép rơi một phím ở ca đó. `GiuPhim` thả phím trước khi `lay-phim` tới terminal.
5. Đóng nợ: `python3 .shield/core/shield.py debt close --id D-ac53-tab-an --round 1 --receipt "<lệnh>"`.

## Việc dọn còn treo

- Mac rớt tailscale lúc dừng việc nên chưa dọn được. Khi Mac lên lại:
  - `rm -rf /tmp/jigA53 /tmp/jig-e2e-8501`
  - Kiểm không còn gì nghe ở cổng 8501–8519: `lsof -nP -iTCP:8501-8519 -sTCP:LISTEN`.
- Lúc rớt mạng không có lần chạy nào đang dở. Trên `.203` đã dọn xong.
