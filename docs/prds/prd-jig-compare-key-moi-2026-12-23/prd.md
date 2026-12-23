# PRD: Compare with code thấy key mới

Lời Authority 23/12/2026: «phần compare code lỗi rồi. không phát hiênj được các env mới»; «jig chính thức. sử dụng chức năng compare code with main nhưng không ra các key mới»; «order-fulfilment service key ORD_DOI_SOAT ...»; «làm nhanh giúp tôi» (sau khi nhận đề xuất AC-770..772, đưa vào 2.4.7).

Nguyên nhân: `kiem_env.py` nhận env theo tên hàm (GO_RE dòng 66, lọc ở 311 và 316). Mã vòng 28 đọc cờ bằng `co.Co("TÊN", mặc định)` (`shared.DocCo`, `shared/env.go:73`) nên bị bỏ. Đo trên 12 repo main: sót 28 tên ở 10 service Go; 22 lượt key bị báo nhầm «In the secret, not read by code». Có sẵn từ 2.4.0.

### FR-326 Compare with code nhận đủ key mã đang đọc và cho thấy key mới

**AC-770** (jig-svc-secret, S) Nhận env đọc qua `shared.DocCo().Co("X", mặc định)` và qua hàm cục bộ chuyển tham số tên vào `Getenv`/`LookupEnv` (vd `doc("SHUTDOWN_GRACE", …)`), lấy đúng mặc định và kiểu bool. `DocCo` chỉ nhận đúng `true`/`false`: giá trị khác báo «Invalid value».
Falsifier: `co.Co("X", false)`, X không có trong tệp mà không ra «Has a default»; X có trong tệp mà ra «not read by code»; X=`1` mà không báo sai giá trị; một hàm `Co("Y")` không đọc env mà Y bị tính là env.

**AC-771** (jig-svc-secret, S) Web nhận bí danh `const e = import.meta.env` và `const e = process.env`, rồi `e.VITE_X`.
Falsifier: `e.VITE_X` có trong tệp mà vẫn ghi «not read by code»; `e.X` với `e` là đối tượng khác mà bị tính là env.

**AC-772** (jig-svc-secret, S–M) Bảng kết quả Compare hiện ngay TÊN các key mã đọc mà secret chưa có, gồm cả key đã có mặc định, không phải bấm View từng service. Key bắt buộc và key có mặc định phân biệt được. Danh sách dài thì rút gọn kèm số còn lại; không hiện giá trị secret.
Falsifier: thêm key có mặc định vào mã, so với main, mà không thấy tên nó trên bảng kết quả; key bắt buộc trông giống key có mặc định; service không thiếu gì mà vẫn hiện dòng thừa.

## Plan, Stack
Một chủ, một phiên, tuần tự 770 → 771 → 772; QC kiểm một lượt. Không chạm lõi, không đổi stack.
