// Nguồn: development/boundaries/order-fulfilment @ 7317454 adapter/kafka/consumer.go:145-168
// (classforme-viper loop-21 cùng hàm). SIT 20/10/2026: offset 405 kẹt vô hạn vì DLQ trả 23502.
package kafka

func (c *Consumer) boVaoDLQ(ctx context.Context, msg kafkago.Message, lan int64, cause error) ketCucLuot {
	if c.dlq == nil {
		c.log.ErrorContext(ctx, "chưa cấu hình DLQ — thông điệp bị bỏ", "offset", msg.Offset)
		return luotXongOffset
	}
	var g goiTin
	_ = json.Unmarshal(msg.Value, &g)
	k := shareddb.DeadKafka{Topic: msg.Topic, Partition: msg.Partition, Offset: msg.Offset,
		EventType: g.EventType, Key: g.Payload.Ma, Body: msg.Value, Deliveries: lan}
	for {
		err := c.dlq(ctx, k, cause)
		if err == nil {
			return luotXongOffset
		}
		c.log.ErrorContext(ctx, "lưu DLQ lỗi — chưa commit, thử lại", "offset", msg.Offset, "err", err)
		if c.nghiRoiThuLai(ctx) == luotDung {
			return luotDung
		}
	}
}
