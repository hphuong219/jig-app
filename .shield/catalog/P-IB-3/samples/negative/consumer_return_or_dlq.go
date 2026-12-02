// Mẫu âm: lỗi xử lý → return để Reader không tiến (đọc lại từ offset chưa commit),
// hoặc đẩy DLQ rồi commit. `continue` sau Unmarshal hỏng có commit trước là hợp lệ.
package kafka

func (c *Consumer) Run(ctx context.Context) error {
	for {
		msg, err := c.r.FetchMessage(ctx)
		if err != nil {
			return err
		}
		var env wireEnvelope
		if err := json.Unmarshal(msg.Value, &env); err != nil {
			c.log.Error("thông điệp Kafka hỏng, bỏ qua", "offset", msg.Offset, "err", err)
			c.commit(ctx, msg)
			continue
		}
		if err := c.svc.HandleEvent(ctx, toEnvelope(env)); err != nil {
			if errors.Is(err, port.ErrPoison) {
				c.dlq.Publish(ctx, msg, err)
				c.commit(ctx, msg)
				continue
			}
			return fmt.Errorf("xử event %s lỗi, dừng consumer để đọc lại: %w", env.EventID, err)
		}
		c.commit(ctx, msg)
	}
}
