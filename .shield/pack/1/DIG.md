# DIG — khảo cổ đơn vị · vòng 1

| Loại | Số đơn vị | Từ đâu | Biên lai chạy được ngay? |
|---|---:|---|---|
| AD | 3 | UNIQUE, CHECK, TRIGGER trong migration | lớp 1 có (cần SHIELD_DSN); lớp 2 đua điền tay |
| C | 0 | route, GraphQL, event | curl có (cần SHIELD_BASE_URL); tham số đường dẫn điền tay |
| AC | 149 | file test cũ | có, chạy đúng file test; test có fake chỉ là nguồn thứ hai |

## Bước kế

1. Rà `units.dig.toml`, bỏ đơn vị vô nghĩa, chép phần giữ sang `units.toml`.
2. Đặt `SHIELD_DSN`, `SHIELD_BASE_URL`, chạy `shield next` để thấy biên lai thiếu.
3. Sự cố chưa có bộ dò → mỗi cái một mục catalog ứng viên với mẫu dương là file đã lưu ở `.shield/dig/incidents/`.
