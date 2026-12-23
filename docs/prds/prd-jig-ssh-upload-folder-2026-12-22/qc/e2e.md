# e2e Upload Folder trên Mac (jig-svc-qc, 2026-12-22)

## Lượt 2: theo PRD thu hẹp (tệp ẩn không còn bắt buộc, AC-763)

Mã: cây làm việc trên HEAD `2103e4d`, chưa commit. `/bin/bash tests/e2e_ssh_len_thu_muc_wk.sh`, ≈ 79 s: **22 ok, 1 HONG**.

- **AC-752, AC-753: ĐẠT.** 255 tệp thường, sha256 khớp, cả hai đường. AC-755, 757, 760, 761, 762 vẫn ok.
- **AC-763: KHÔNG ĐẠT ở một ca.** Bảng chọn, thư mục chỉ có `.env`: màn im lặng, vì WebKit bắn `cancel` như khi người dùng bấm Cancel. Chi tiết và hai cách xử lý: `AC-763.md`.
- Các ca AC-763 còn lại ok: tệp ẩn không lên và toast nói rõ, ở cả bảng chọn lẫn kéo thả; kéo thả thư mục chỉ có `.env` cũng nói rõ.
- 500 tệp nhỏ qua loopback: 10,8 / 10,8 / 10,7 s.
- Chưa có biên bản `mac.py e2e`; biên bản sẽ đỏ tới khi ca trên được xử lý.

## Lượt 1: trước khi thu hẹp

Mã: HEAD `2103e4d`; `man/`, `app/`, `cau/` không có diff. Test: `tests/e2e_ssh_len_thu_muc_wk.sh` (WebKit thật, ssh thật, sshd thử trên 127.0.0.1, HOME của cầu và Host là thư mục tạm).

### Kết luận lúc đó: AC-752 KHÔNG ĐẠT (đã thay bằng lượt 2)

**Mọi tệp và thư mục có tên bắt đầu bằng dấu chấm bị bỏ, không báo gì.** Hàng vẫn ghi «Done · 255 files». Mức nặng: cao, vì người dùng tin là đã lên đủ.

- Mẫu có `.env`, `.git/config`, `b/c/.sau`: không tệp nào lên Host, cả qua bảng chọn lẫn kéo thả. FR-319 (prd.md) và AC-752 đòi có tệp ẩn; AC-753 kéo thả cũng dính.
- Tệp mất trước mã của Jig: `input.files` của WebKit không có chúng, và `readEntries` ở gốc A trả `a'b $(id) "q".txt, b, co dau cach, nhieu, rong, x`, không có `.env`, `.git`.
- Chỗ Jig nhận danh sách: `man/ssh/trang/sh.js:720` (bảng chọn), `sh.js:830-831` (kéo thả), `sh-lib.js` `pickedFolders`, `walkEntry`. Lọc `isJunk` không phải nguyên nhân.
- Test node xanh vì danh sách tệp và Entries ở đó là giả, có `.env`. Trang không tự biết được có tệp ẩn bị thiếu.
- Tái hiện: `/bin/bash tests/e2e_ssh_len_thu_muc_wk.sh` (≈ 45 s), hai dòng HONG «tệp ẩn lên đủ».

Symlink trên Mac (đo qua bảng chọn): link tới tệp và link tới thư mục cũng bị bỏ, không báo. Thư mục gói `.app` lên như thư mục thường.

### Kết quả

| Ca | Kết quả |
|---|---|
| AC-752 bảng chọn: 255 tệp thường, đúng đường, sha256 khớp (0 byte, NFD, dấu cách, dấu nháy) | ok |
| AC-752 bảng chọn: tệp ẩn | **HONG** |
| AC-753 kéo thả: 255 tệp thường, sha256 khớp; thư mục rỗng được tạo | ok |
| AC-753 kéo thả: tệp ẩn | **HONG** |
| AC-755 đích có `b` là symlink: trang kể tên `b`, không ghi gì qua link hay cạnh nó | ok |
| AC-757 Cancel giữa tệp 1 GB (3/24 tệp đã xong): 0 yêu cầu mới, chỉ còn 3 tệp, không `.fa-len.*`, không lệnh ghi treo | ok |
| AC-760 lô bị Cancel: một dòng nhật ký | ok |
| AC-761 `.DS_Store`, `._*` không lên | ok, nhưng WebKit đã bỏ sẵn nên ca này không chứng minh bộ lọc của Jig (test node chứng minh) |
| AC-762 khối `MARK: bang-chon` áp lên NSOpenPanel với tham số thật của WebKit | ok |

### Số đo (cho do.md)

500 tệp 1–4 KB trong 10 thư mục, từ lúc bấm mục menu tới Done: 10,6 / 11,0 / 10,5 / 10,7 s (bốn lượt chạy riêng), khoảng 21 ms mỗi tệp. Đây là sshd **loopback, không phải LAN**; T = 60 s trên LAN vẫn phải đo tay.

### Falsifier (cây nháp, `scratchpad/ac752e2e/db.py`)

Bản gốc đỏ đúng hai ca tệp ẩn; cột dưới chỉ kể phần đỏ thêm.

| Bản | Đỏ thêm |
|---|---|
| F1 làm phẳng `X-Fa-Duong` | AC-752, AC-753 |
| F2 cầu bỏ qua dấu link | AC-755 (trang không báo). Vẫn không ghi gì, vì luồng dừng trước bước `tao`; lớp chặn khi ghi không được thử ở đây, `ssh_len_thu_muc.py` giữ |
| F3 vòng gửi không dừng khi Cancel | AC-757: 19 yêu cầu sau Cancel |
| F4 bỏ `trap` dọn tệp tạm | AC-757: sót `.fa-len.70775` |
| F5 bảng chọn như trước AC-762 | AC-762, AC-752 |
| F6 `readEntries` gọi một lần | không đỏ: macOS này trả cả 250 tệp trong một lô. Test node giữ ca này |
| G1 viết lại `isJunk`, giữ hành vi | không đỏ thêm |

F5, F6, G1 chạy lại dưới `caffeinate` vì máy ngủ giữa lượt đầu; vỏ của test nay tự gọi `caffeinate`.

### Chưa phủ

- Kéo thả ở đây đi qua `NSDraggingInfo` giả vào WKWebView thật. Kéo từ Finder thật và bấm NSOpenPanel thật vẫn thử tay.
- Host thử là macOS với zsh. Chưa thử Host Linux qua ssh thật.
- Chưa chạy qua `mac.py e2e` nên chưa có biên bản; cổng `sj_dau.py phat-hanh` sẽ đòi, và biên bản sẽ đỏ tới khi xử lý tệp ẩn.

### Test đã thêm, sửa

- Mới: `tests/e2e_ssh_len_thu_muc_wk.sh` (tầng phát hành, Mac), khai trong `man/ssh/tests/TESTS`.
- `tests/wk_tab.swift`: lệnh `cho`, `chay`; `chon`, `tha` khi dựng với `-D CHON`; `WK_HET`. Dựng không có CHON vẫn được; chưa chạy lại các e2e khác dùng bộ lái này.
