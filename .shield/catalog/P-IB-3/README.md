# IB-3 — consumer Kafka `continue` sau lỗi HandleEvent

**Mức**: nặng · **mode**: block · **ngôn ngữ**: Go (segmentio/kafka-go)

**Luật**: nhánh lỗi của `HandleEvent` phải hoặc `return` để process/rebalance đọc lại từ offset chưa commit, hoặc đẩy thông điệp vào DLQ rồi mới commit. Không `continue` trần.

**Vì sao**: `FetchMessage` đẩy con trỏ đọc nội bộ của Reader tiến lên. `continue` quay lại vòng lặp và nhận thông điệp KẾ, không phải thông điệp vừa lỗi. Xử xong thông điệp kế rồi `CommitMessages` là commit offset lớn hơn, nhảy qua thông điệp lỗi vĩnh viễn. Comment "sẽ đọc lại" trong code nói ngược sự thật nên người trực bỏ qua.

**Mẫu sai** (`adapter/kafka/consumer.go:66-76`, cả hai boundary):
```go
}); err != nil {
	c.log.Error("xử event lỗi — sẽ đọc lại", ...)
	select { case <-ctx.Done(): return; case <-time.After(2 * time.Second): }
	continue
}
c.commit(ctx, msg)
```

**Mẫu đúng**: `return fmt.Errorf(...)` để dừng consumer, hoặc `dlq.Publish` rồi `commit` rồi `continue`.

> **Bổ sung 20/10/2026 (sự cố SIT, xem IB-4 · IB-5):** «DLQ rồi commit» chỉ đúng khi **lượt lưu DLQ không thể kẹt mãi**. Lượt lưu phải (1) chuẩn hoá thân nil thành `[]byte{}` (IB-5) và (2) phân loại lỗi — tất định (SQLSTATE 22/23) hoặc quá N lượt thì rơi xuống tầng cuối: log đủ toạ độ + thân, commit, báo động (IB-4). Không có tầng cuối thì «DLQ rồi commit» biến một thông điệp hỏng thành chặn cả partition — hỏng theo chiều ngược với `continue` trần.

**Cách sửa một câu**: nhánh lỗi return hoặc DLQ rồi commit; `continue` chỉ hợp lệ sau khi đã commit.

**Bộ dò**: từ dòng gọi `HandleEvent(`, tìm `err != nil {` trong 12 dòng, đọc thân khối; `continue` xuất hiện trước bất kỳ `commit`/`CommitMessages`/`dlq` nào là phát hiện. Không bắt `continue` sau `json.Unmarshal` lỗi vì khối đó không gọi HandleEvent.

**Sinh từ**: review-techlead §3.1; D-08 trong sổ nợ vòng 5.
