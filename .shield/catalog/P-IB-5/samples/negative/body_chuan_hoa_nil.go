package kafka

import (
	kafkago "github.com/segmentio/kafka-go"
)

// Chuẩn hoá trước: tombstone/value rỗng ⇒ bytea rỗng, không NULL.
func (c *Consumer) boVaoDLQ(ctx context.Context, msg kafkago.Message, lan int64, cause error) ketCucLuot {
	body := msg.Value
	if body == nil {
		body = []byte{}
	}
	k := shareddb.DeadKafka{Topic: msg.Topic, Offset: msg.Offset, Body: body, Deliveries: lan}
	return c.luu(ctx, k, cause)
}

// Nhánh kiểm rỗng ngay trong hàm cũng tính là đã chuẩn hoá.
func (c *Consumer) giuNguyen(ctx context.Context, msg kafkago.Message) ketCucLuot {
	if len(msg.Value) == 0 {
		return c.tombstone(ctx, msg)
	}
	return c.luu(ctx, shareddb.DeadKafka{Body: msg.Value}, nil)
}
