# CHẠY CHECK — FR-319 Upload Folder (AC-751..762)

- Nhánh release/2.4.4, HEAD 0c74a4a (AC-751..761), 2f9fb31 (AC-762). Máy: Mac, cây chính /Users/phuonglh/jig-app.
- Lệnh: `python3 .shield/core/shield.py check` (gọi `make check`).
- Trước khi chạy: cây chỉ khác HEAD ở .shield/pack/1/OPEN.md, TOUCHED.md (máy sinh); không thấy tiến trình test sót.
  Sau đó QC ghi thêm tệp này và trí nhớ của mình.
- Khối unit AC-751..762: đủ type, fr, round_born, scope, receipt_cmd, falsifier; scope phủ mọi tệp mã và test của hai commit.
  `python3 .sas-jig/shield/do.py .` chạy lẻ trước check: exit 0.

## Kết quả
Tệp này ghi TRƯỚC khi chạy: hash cây gồm cả docs/ và trí nhớ agent, ghi sau thì hash lệch.
Mã thoát, thời gian, hash cây nằm ở `.shield/pack/1/CHECK.json` (ts phải sau commit 0c74a4a, 2026-12-22T04:22:14Z).
Nếu đỏ, mục «Lần 1» được thêm bên dưới kèm phân loại, và phải chạy lại check. Không có mục đó thì đọc CHECK.json.

## Chưa phủ
- e2e WebKit `tests/e2e_ssh_len_thu_muc_wk.sh` chưa viết: chưa có test nào chọn và kéo thả thư mục qua WebKit thật
  tới Host. Test trang dùng Entries API và input giả; test cầu dùng ssh giả chạy script Host tại chỗ.
- Bộ lái `tests/wk_cua_so_ws.swift` (AC-208) hỏng sẵn ở SPUUpdater giả, ngoài check.
- Check không chạy e2e trên Mac và không chạy tầng phát hành.

## Lần 1 — 2026-12-22 11:22 (+07), HEAD 0c74a4a — ĐỎ, do máy ngủ
- `make check` exit 2, 337 s, ts 2026-12-22T04:28:27Z, tree c030a16d…
- Phần tĩnh xanh. Đỏ một ca ở test đầu tiên: `man/secret/tests/sm_midnight.py:728`, AC-355 «session_ok: session còn hạn»,
  nhận [true, 125], đòi 128..130. Make dừng ở đó: 131 test còn lại CHƯA chạy trong lần này.
- Nguyên nhân: `pmset -g log` ghi máy Idle Sleep 292 s, 11:22:56 đến 11:27:48, giữa lúc test chạy. Hạn phiên giả 130,5 phút
  đặt ở đầu tệp (put_cache "aeh"), nên 5 phút ngủ làm còn 125. Chạy lẻ lại 3 lần: 3 lần exit 0.
- Không do FR-319 (hai commit không chạm man/secret, nguon/aws). Ca có từ trước. Tệp test thuộc QC, màn Secrets.
- Đề xuất, chưa làm: đặt lại put_cache("aeh", 130.5) ngay trước dòng 728 để ca không phụ thuộc thời gian chạy cả tệp.

## Lần 2 — cùng HEAD, chạy dưới `caffeinate -i` để máy không ngủ
- Lệnh: `caffeinate -i python3 .shield/core/shield.py check`. Kết quả ở `.shield/pack/1/CHECK.json` (ts sau 04:28:27Z).
  Đỏ thì có mục phân loại thêm bên dưới; không có mục đó thì đọc CHECK.json.
