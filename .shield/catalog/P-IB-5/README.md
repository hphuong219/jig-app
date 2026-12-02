# IB-5 — thân Kafka thô (`msg.Value`) vào bản ghi DB không chuẩn hoá nil

**Mức**: nặng · **mode**: warn (ứng viên, đã khớp 1/1 chỗ thật ở cả hai repo) · **ngôn ngữ**: Go (segmentio/kafka-go)

**Luật**: trước khi đưa thân thông điệp vào bản ghi lưu DB (DLQ, inbox, sổ nhận), chuẩn hoá `nil` thành `[]byte{}` — hoặc rẽ nhánh riêng cho tombstone/value rỗng. Hàm lưu dùng chung (`SaveKafka`) chặn thêm một lần cho mọi nơi gọi.

**Vì sao**: kafka-go trả `Value == nil` cho cả tombstone (độ dài −1) lẫn value 0 byte (`kafka-go@v0.4.51/read.go:144-163`). pgx mã hoá `[]byte(nil)` thành **NULL**, `[]byte{}` thành bytea rỗng. Cột thân `BYTEA NOT NULL` ⇒ 23502, lỗi tất định — kết hợp IB-4 là chặn cả partition. Topic dùng chung (producer ngoài CFM) thì tombstone là chuyện bình thường, không phải ngoại lệ.

**Mẫu sai** (`order-fulfilment/adapter/kafka/consumer.go:156-157`):
```go
k := shareddb.DeadKafka{..., Body: msg.Value, ...}
```

**Mẫu đúng**:
```go
body := msg.Value
if body == nil { body = []byte{} }
k := shareddb.DeadKafka{..., Body: body, ...}
```

**Bộ dò**: tệp import `github.com/segmentio/kafka-go`; dòng `Body|Than|Payload|Value: <x>.Value` trong một hàm không có `<x>.Value == nil` / `!= nil` / `len(<x>.Value) == 0`. Tệp Redis stream (thân từ `[]byte(chuỗi)`, không bao giờ nil) ngoài phạm vi.

**Sinh từ**: sự cố SIT 20/10/2026, cùng nguồn IB-4.
