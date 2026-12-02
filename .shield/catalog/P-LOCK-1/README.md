# LOCK-1 — khoá rộng như khoá bảng

**Mức**: nặng · **mode**: warn · **ngôn ngữ**: Go, SQL · **luật**: [`K7`](../../luat/GO-KHOA-NHAT-QUAN.md#k7)

**Luật**: cấm `LOCK TABLE`. Advisory lock phải chứa **định danh aggregate**. Không dùng khoá hằng; không dùng khoá chỉ có `channel`.

**Vì sao**: `hashtext('pricing_models.overlap')` xếp hàng mọi lượt bật pricing trên cả bảng. Khoá `"order-contract|"+channel` xếp hàng mọi EN1/EC của một kênh. CFM hiện gần như chỉ có kênh ACN, nên khoá này thực chất là khoá toàn cục của luồng hợp đồng ORD.

**Mẫu sai** (nguyên văn `order-fulfilment/adapter/postgres/kho_hop_dong_don.go:20`, main `e4887f46`):
```go
tx.Exec("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))", "order-contract|"+channel)
```

**Mẫu đúng**:
```go
// khoá đúng đơn, sắp thứ tự cố định khi cần nhiều đơn (A trước B) để không deadlock
tx.Exec("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))", "order|"+channel+"|"+orderID)
// hoặc bỏ hẳn advisory: SELECT … FROM orders WHERE id = ? FOR UPDATE
```

**Cách sửa một câu**: khoá theo `order_id`/`change_request_id`/`order_line_id`. Nếu chống chồng khoảng thời gian thì dùng exclusion constraint `EXCLUDE USING gist (scope WITH =, tstzrange(starts, ends) WITH &&)`.

**Bộ dò**:
- `LOCK TABLE` trong SQL, hoặc trong chuỗi SQL của Go.
- Advisory có đối số là hằng: `hashtext('…')`, số.
- Advisory có đối số Go chỉ gồm chuỗi hằng và biến tên `channel`/`kenh`.

**Đối chiếu best practice**:
- Postgres khuyên dùng loại `*_xact_lock` (tự nhả khi kết thúc tx; loại session hỏng khi qua PgBouncer transaction mode).
- `hashtext` cho 32 bit nên có thể va chạm. Va chạm chỉ sinh khoá thừa, không sai dữ liệu.
- Nguồn: postgresql.org/docs/current/explicit-locking.html, functions-admin.html.
- squawk không có luật tương đương, nên bộ dò này được giữ lại.

**Sinh từ**: review kiến trúc 12/10/2026, R1/R2. Đo trên main `e4887f46`: 3 chỗ (ORD ×2, STF pricing).
