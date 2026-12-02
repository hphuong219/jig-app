# LOCK-2 — quét hàng đợi/relay outbox không claim

**Mức**: nặng · **mode**: warn · **ngôn ngữ**: Go · **luật**: [`K4`](../../luat/GO-KHOA-NHAT-QUAN.md#k4)

**Luật**: hàm lấy lô từ hàng đợi phải **claim** dòng. Hàm lấy lô gồm relay outbox, retry worker, hàng gửi. Có hai cách claim hợp lệ:
1. `SELECT … FOR UPDATE SKIP LOCKED LIMIT n` trong một tx **ngắn**, không gọi mạng trong tx đó.
2. **Lease**: `UPDATE … SET claimed_until = now() + '30s', claimed_by = $pod WHERE id IN (SELECT … FOR UPDATE SKIP LOCKED LIMIT n) RETURNING …`, commit, rồi mới phát. Khi phát xong thì đặt `published_at`.

**Vì sao**:
- SELECT trần thì hai replica (hoặc hai nhịp chồng nhau) cùng lấy một dòng và cùng phát.
- `FOR UPDATE` không có SKIP thì worker thứ hai đứng chờ.
- Giữ tx `SKIP LOCKED` trong lúc XADD/HTTP lại vi phạm K6 (gọi mạng trong tx). Vì vậy relay có gọi mạng nên dùng cách 2.

**Mẫu sai** (hình dạng `integration-data-sync/adapter/postgres/repos.go:587`):
```go
r.db.Where("published_at IS NULL").Order("id").Limit(limit).Find(&rows)
```

**Mẫu đúng**: `governance-trust/adapter/postgres/kho.go:349` (`… FOR UPDATE SKIP LOCKED`). Tốt hơn nữa là một helper `RelayOutbox` dùng chung trong `shared`, theo cách lease.

**Bộ dò**: hàm tên `ListUnpublished|ChoPhat|DenHan|ListDue*|ListPending*|Claim*|Poll*|NextBatch*…` có truy vấn mà không có chuỗi `SKIP LOCKED`.

**Đối chiếu best practice**:
- Postgres: SKIP LOCKED «chỉ hợp cho bảng kiểu hàng đợi» và trả cái nhìn không nhất quán.
- microservices.io: relay outbox phải giữ thứ tự **theo aggregate**. Nhiều relay dùng SKIP LOCKED sẽ mất thứ tự đó, nên phải chia partition theo aggregate, hoặc để consumer tự xếp theo `source_version` (K5).
- Nguồn: postgresql.org/docs/current/sql-select.html, microservices.io/patterns/data/transactional-outbox.html.

**Sinh từ**: review kiến trúc 12/10/2026, inbox–outbox. Đo trên main `e4887f46`: 7 chỗ (IDN, INT ×2, NTF, ORD, STF ×2). INT `ListDueRetry` lấy id bằng `Pluck` rồi `FOR UPDATE` từng dòng ở hàm khác, mà không kiểm lại `next_retry_at` sau khi khoá.

**Giới hạn**: chỉ nhìn theo tên hàm. Một hàm quét hàng đợi đặt tên khác danh sách thì lọt; khi gặp thì thêm tên vào `QUEUE_FN`.
