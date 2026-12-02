---
description: Sword-Jig — việc Jig đang ở bước nào, bước kế là gì (đọc đầu ra có mặt, không nhận lời tự khai)
---
Chạy `python3 .sas-jig/sword/sj_dau.py $ARGUMENTS` trong thư mục dự án và làm theo dòng «Bước kế».

- Không có đối số: danh mục bước và các đơn vị đang dở trong cây làm việc.
- `AC-n`: bảng bước của đơn vị. Bước ✗ đầu tiên là việc phải làm; chỉ báo xong khi lệnh exit 0.
- Bước `e2e` và `giao` chạy trên Mac qua `python3 .sas-jig/shield/mac.py …` (tailscale), không chạy trình duyệt trên .203.
- Bước `ky` chỉ ghi khi người dùng ĐÃ tự chạy thật trên bản đã giao, kèm tạo tác máy:
  `sj_dau.py ky AC-n --anh <ảnh chụp> --ghi "đã bấm gì, thấy gì"` (hoặc `--log <tệp>`).
- `phat-hanh`: cổng trước khi gọi là phát hành. Chỉ báo đã phát hành khi lệnh exit 0.
- Bộ dò khuôn lỗi: `python3 .sas-jig/shield/do.py .` (đã nằm trong `make check`).
