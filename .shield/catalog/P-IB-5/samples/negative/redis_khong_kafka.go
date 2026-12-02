// Tệp không import kafka-go (Redis stream: thân từ []byte(chuỗi), không bao giờ nil) ⇒ ngoài phạm vi IB-5.
package redisstream

func (r *Reader) saveDeadLetter(ctx context.Context, record Record) error {
	m := Message{Stream: record.Topic, ID: record.ID, Body: record.Value}
	return r.deadLetter(ctx, m, r.failure)
}
