# JSONB-1 — so sánh JSONB bằng chuỗi thô

**Mức**: nặng · **mode**: warn (ứng viên, mẫu dương tổng hợp) · **ngôn ngữ**: Go

**Luật**: quyết định "đã đổi" trên cột jsonb phải so cấu trúc, không so chuỗi. Một helper `sameContent` dùng chung cho boundary.

**Vì sao**: Postgres trả `{"a": 2, "b": 1}` có dấu cách, Go marshal trả `{"a":2,"b":1}`. `changed` luôn true, sản phẩm đã duyệt bị kéo về `pending`, mọi hàng rời sàn mỗi lượt đồng bộ. Bản đúng `sameContent()` đã tồn tại cùng boundary sớm hơn 4 ngày, đúng khuôn K1.

**Mẫu sai** (tổng hợp theo `catalog_repos.go:94` viper vòng 4): `changed := string(encodeJSON(p.Detail)) != string(row.Detail)`.

**Mẫu đúng**: `changed := !sameContent(encodeJSON(p.Detail), row.Detail)`.

**Cách sửa một câu**: unmarshal hai vế rồi DeepEqual qua helper chung.

**Bộ dò**: phép so `==`/`!=` mà hai vế đều `string(...)`, hoặc một vế `string(...)` và vế kia có tên gợi json/payload/detail/raw/body. So với literal không tính.

**Vì sao còn warn**: regex chỉ bắt dạng phổ biến; biến trung gian (`a := string(x)` rồi `a != b`) lọt. Snapshot cfm-clean chưa có site thật, mẫu dương là tổng hợp, chưa đủ hai data point để lên block.

**Sinh từ**: TONG-HOP §B.2, §C1.1; D-04 trong sổ nợ vòng 5.
