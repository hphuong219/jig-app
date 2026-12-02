# IB-4 — vòng thử lại lưu DLQ không có lối thoát cho lỗi tất định

**Mức**: nặng · **mode**: warn (ứng viên, đã khớp 1/1 chỗ thật ở cả hai repo) · **ngôn ngữ**: Go

**Luật**: vòng thử lại quanh lượt lưu DLQ/inbox phải **phân loại lỗi**. Lỗi tạm thời (mất kết nối, timeout — SQLSTATE `08`/`40`/`53`/`57`) thì thử lại có backoff. Lỗi tất định (`22` dữ liệu, `23` ràng buộc) hoặc quá N lượt thì rơi xuống **tầng cuối không thể hỏng**: log ERROR đủ topic/partition/offset/key/độ dài/thân base64 cắt ngắn, commit, phát báo động `consumer.stuck`. Mất một bản ghi DLQ thì chấp nhận được; chặn cả partition thì không.

**Vì sao**: IB-3 dạy «đẩy DLQ rồi mới commit» và ngầm coi lượt lưu DLQ luôn thành công. Khi chính lượt lưu hỏng vì dữ liệu (thân nil ⇒ NULL vào cột NOT NULL — xem IB-5), `for {}` thử lại mãi, offset không bao giờ commit, mọi thông điệp sau bị chặn. Log lặp mỗi 2 s lại dùng chung event với ba tình huống khác nên người trực không thấy lý do gốc.

**Mẫu sai** (`order-fulfilment/adapter/kafka/consumer.go:158-167`, SIT 20/10/2026 offset 405):
```go
for {
	err := c.dlq(ctx, k, cause)
	if err == nil { return luotXongOffset }
	c.log.ErrorContext(ctx, "lưu DLQ lỗi — chưa commit, thử lại", ...)
	if c.nghiRoiThuLai(ctx) == luotDung { return luotDung }
}
```

**Mẫu đúng**: xem `samples/negative/dlq_phan_loai_loi.go` — `errors.As(err, &pg)` lớp 22/23 hoặc `lanThu >= toiDa` ⇒ `tangCuoi(...)` rồi commit.

**Cách sửa một câu**: phân loại SQLSTATE + trần số lượt; tầng cuối log đủ toạ độ và commit.

**Bộ dò**: khối `for {` trần có lời gọi lưu DLQ (`c.dlq(`, `.SaveKafka(`, `deadLetter(`…) và chờ thử lại (`time.After`/`Sleep`/`nghiRoiThuLai`/`backoff`) mà KHÔNG có `break`, đếm lượt (`lan >= …`), hay phân loại lỗi (`PgError`, `.Code`, `SQLSTATE`, `tatDinh`, `maxRetry`). Vòng đọc chính (không gọi DLQ trực tiếp) ngoài phạm vi.

**Giới hạn**: dò theo văn bản trong một khối; vòng thử lại tách qua nhiều hàm (gọi `c.thuLuu()` trong `for {}`) sẽ lọt.

**Sinh từ**: sự cố SIT 20/10/2026 (`improve-suggest/2026-10-20-ord-kafka-message-rong-chan-consumer.md`).
