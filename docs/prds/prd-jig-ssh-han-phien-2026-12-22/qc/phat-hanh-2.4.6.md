# Lượt test trước phát hành 2.4.6 (jig-svc-qc, 2026-12-22)

Mã: HEAD `efd9fed` (VERSION 2.4.6). Mac của Authority, chạy lần lượt, HOME tạm. So sánh với cây `v2.4.5`.

**`shield check` XANH (lần 2).** Cổng phát hành vẫn còn dòng ✗, xem mục dưới.

| | |
|---|---|
| Lệnh | `caffeinate -i python3 .shield/core/shield.py check` (`make check`) |
| Mã | `4e3c92e`, cây không có thay đổi nào ngoài biên bản e2e trong `.shield/` |
| Kết quả | exit 0, 786 s, xong lúc 17:04:58 ngày 2026-12-22 (10:04:58Z) |
| Tree hash | `f93e379cc6fb3059f76371fb9bef332fd31d0c4cff2c68f02c55340a9242c7f3` |

Lần 1 (16:16, trên `efd9fed`) đỏ ở bước định dạng: `man/ssh/trang/js/phien.js` sai định dạng Biome. Đã sửa ở `4e3c92e`.

Báo cáo này và trí nhớ QC được ghi **sau** check nên cây hiện tại có hash khác. Hash chỉ bỏ qua `.shield/`; phần lệch chỉ gồm tài liệu và trí nhớ, không có mã hay test.

**e2e không thấy lỗi hành vi nào do 2.4.6.** Các bài còn đỏ có kết quả từng dòng giống hệt trên v2.4.5 (riêng `pty_mac` chỉ khác số phím đã gõ trong các dòng ok). Sáu bài có `phien.js` trong scope đã chạy lại trên `4e3c92e`, đều đạt, có biên bản mới: `cong`, `dan_anh`, `tu_noi`, `khong_gian`, `xem_wk_mac`, `ssh_han_tach_wk`.

## Còn ✗ ở cổng phát hành

Chạy `sj_dau.py phat-hanh --khong-chay --tu 0160ced`. Cờ `--khong-chay` làm mọi AC hiện «xanh: bỏ qua»; đó không phải lỗi. Receipt của cả mười AC dưới đây đã chạy riêng, đều exit 0.

| AC | Vì sao còn ✗ |
|---|---|
| AC-751, AC-762, AC-763, AC-764, AC-765, AC-766, AC-768 | Chờ người dùng chạy thật rồi ký (chạm giao diện) |
| AC-767 | Chỉ do cờ `--khong-chay`; không còn việc gì |
| AC-405 | Lệch cách viết: PRD cập nhật GitHub có FR-253 dưới dạng gạch đầu dòng, cổng chỉ nhận tiêu đề `### FR-253` |
| AC-747 | Thiếu nối PRD: `fr = []` trong `.shield/units.toml` và không `prd.md` nào nhắc mã này |
| toàn app | `giao`: mã đã đổi sau lần giao gần nhất; phải giao lại |

Ngoài ra còn 33 dòng ✗ e2e (đầu lượt là 57): 20 của bộ lái cũ, 11 của `capnhat_mang` (chưa có biên bản đủ ca), 1 cần Linux (AC-83), 1 là AC-391. AC-391 lấy chính thư mục biên bản làm scope, nên cứ ghi biên bản mới là nó đòi `e2e_cho_midnight_mac`, `e2e_cmp_mac`, `e2e_vai_mac`; ba bài này chưa chạy trong lượt này.

Chạy mặc định (không `--tu`): mốc là commit bump `efd9fed`, nên chỉ thấy phần đổi ở `4e3c92e`. Còn ✗ `giao`, AC-763, 764, 765, 768 (chờ người dùng chạy thật) và 8 dòng e2e: AC-83, 85, 114, 122, 123, 150, 180, 391.

## Số bài e2e

| Kết quả | Số bài |
|---|---|
| Đạt, có biên bản | 11 |
| Đạt một phần, không có biên bản | 1 |
| Đỏ, hỏng sẵn từ v2.4.5 | 11 |
| Không chạy | 1 |

Chín kịch bản `.sh` khác trong danh sách của cổng là phần ruột của một vỏ đã chạy ở trên, không tính riêng: `e2e_thu`, `dong_phien`, `gon2`, `ma_nho`, `pty_noi_lai`, `su_kien`, `tach`, `tach_ten`, `unicode`.

## Từng bài

| Bài (`tests/e2e_…`) | Kết quả | Lý do | Do bản này? |
|---|---|---|---|
| `ssh_len_thu_muc_wk.sh` | đạt, 23 ok | Ca thư mục chỉ có `.env` nay khẳng định đúng giới hạn đã chấp nhận: WebKit bắn `cancel`, màn im lặng, Host không có gì mới | — |
| `ssh_han_tach_wk.sh` (mới) | đạt, 9 ok | Cửa sổ SSH tách khi Phiên hết giờ thật (AC-764, 765, 768). Trên v2.4.5 bài này đỏ | — |
| `ssh_midnight_wk.sh` | đạt, 26 ok | | — |
| `xem_wk_mac.sh` | đạt, 70 ok | | — |
| `cua_so_ws_mac.sh` | đạt, 120 ok | Trước đó không biên dịch được, cả ở v2.4.5: đồ giả Sparkle và NSWorkspace thiếu API mà app đang dùng. Đã bổ sung | test cũ, đã sửa |
| `cong.sh` | đạt, 12 ok | | — |
| `dan_anh.sh` | đạt, 12 ok | | — |
| `tu_noi.sh` | đạt, 10 ok | | — |
| `khong_gian.sh` | đạt, 39 ok | | — |
| `capnhat.sh` | đạt, 11 ok | | — |
| `pyc_mac.sh` | đạt, 8 ok | | — |
| `capnhat_mang.sh` | đạt một phần, 61 ok | Đã chạy ca 402, 403, 404, 406, 633 (kèm 635), 634, 636, 638. **Không chạy** 400, 625, 628 (đổi danh sách keychain của user; ca 400 còn dựng fork, chạm `~/.config/jig-fork`) và 401 (ghi vào login keychain). Không ghi biên bản, để cổng không tưởng là đã chạy đủ | — |
| `cwd_linux.sh` | không chạy | Cần máy Linux | — |
| `chep_mac.sh` | đỏ | Bộ lái chờ danh sách Host của trang SSH 1.22 | có sẵn, test cũ |
| `tach_mac.sh` | đỏ | Như trên. Phần hết giờ, Extend, Disconnect đã có `ssh_han_tach_wk.sh` thay | có sẵn, test cũ |
| `unicode_mac.sh` | đỏ | Như trên | có sẵn, test cũ |
| `dong_phien_mac.sh` | đỏ | Như trên | có sẵn, test cũ |
| `gon2_mac.sh` | đỏ | Đọc biến `PHIEN` toàn cục của trang 1.22 | có sẵn, test cũ |
| `proto.sh` | đỏ | Tìm `#r-goi`, `.r-dong` của trang 1.22 | có sẵn, test cũ |
| `b2_bam.sh` | đỏ | Phần tử của trang 1.22 không còn | có sẵn, test cũ |
| `su_kien_mac.sh` | đỏ | Chờ trạng thái của trang 1.22 | có sẵn, test cũ |
| `cong_cu.sh` | đỏ | Tìm `#cc-ds` của Setup 1.22; Mac này cũng không có ttyd | có sẵn, test cũ và thiếu ttyd |
| `ma_nho_mac.sh` | đỏ, 26 ok | Chỉ hỏng lượt bấm trên trang Jenkins, Setup 1.22 và phần đếm theo lượt bấm đó. Phần app thật (quên mã khi thoát, khi mở lại) xanh | có sẵn, test cũ |
| `pty_mac.sh` | đỏ, 70 ok | Phần xem trước xanh. `ime_ngoai`, `pty_noi_lai`, `dong_phien`, `tab_goi_y`, `telex` đỏ (trang 1.22; telex còn trỏ `ssh/vendor/xterm.css` đã dời; nhánh ttyd thiếu ttyd) | có sẵn, test cũ |

## Chỗ hở còn lại

Trên màn hiện tại chưa có e2e nào chứng minh: chép chữ bằng ⌘C, bộ gõ ngoài và Telex, terminal nối lại khi cầu khởi động lại, độ rộng emoji và chữ CJK, gợi ý Tab ở Go to Folder. Terminal nay nằm trong module, bộ lái cũ không đọc được, nên phải viết lại chứ không sửa nhỏ được. Đề nghị mở một AC riêng.

## Phát hiện về chính bộ test

- **Ba bài mở bản thử của app từng chạm đồ thật**: `capnhat`, `pyc_mac`, `capnhat_mang`, và phần app của `ma_nho`. Cầu của bản thử xoá trắng `~/Library/Logs/fa-devops-console.err` và dùng chung socket tmux `fa-cau` với Phiên đang mở. Đã chặn trước khi chạy, bằng `tests/co_lap.sh`. Sau lượt chạy, danh sách keychain, `~/.ssh`, `~/.aws` và Phiên tmux của Jig không đổi. Phiên của một Host thật ở jig-fork đóng trong khoảng 15:18–15:53: test không dùng thư mục của jig-fork. Suy ra, chưa xác minh: hết hạn bình thường, vì tệp hẹn giờ ghi lúc 11:47 và nếu Phiên đặt 4 giờ thì hết lúc 15:47.
- Host thử của `cong`, `dan_anh`, `tu_noi`, `khong_gian` nay có nhà tạm, không ghi `~/.zsh_history` thật.
- `pyc_mac`, `capnhat`, `capnhat_mang`, `ma_nho` mở bản thử tên «Jig» nên app dọn `~/Library/Caches/Jig/pyc` chung với Jig thật (chỉ là cache). Cuối lượt, cache của Jig thật còn đủ, cache của bản thử đã xoá.
- **Cổng phát hành mất tác dụng sau commit bump.** `sj_dau.py phat-hanh` lấy chính commit «phát hành Jig 2.4.6» làm mốc nên không còn đòi e2e nào. Phải chạy `--tu 0160ced` (bản 2.4.5) mới thấy danh sách thật.
- Chrome và playwright: dùng Chrome headless riêng với hồ sơ tạm và Keychain giả, playwright-core lấy từ cache npx có sẵn; không cài gì.

## Test đã sửa

Mới: `co_lap.sh`, `e2e_ssh_han_tach_wk.sh`, `e2e_ssh_han_tach.cjs`. Sửa: `wk_cua_so_ws.swift`, `e2e_ssh_len_thu_muc_wk.sh`, `e2e_{capnhat,capnhat_mang,pyc_mac,ma_nho,cong_cu,cong,dan_anh,tu_noi,khong_gian}.sh`, `tests/LOI`, `man/ssh/tests/TESTS`. Không sửa mã màn. `capnhat_mang` nay chỉ tạo keychain thử khi chạy ca cần chứng chỉ.
