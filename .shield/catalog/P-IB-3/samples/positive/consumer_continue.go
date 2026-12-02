// Nguồn: _bmv-trial/cfm-clean/srcroot/boundaries/storefront-catalog/adapter/kafka/consumer.go:35-79
// (integration-data-sync/adapter/kafka/consumer.go chỉ khác dòng import)
package kafka

func (c *Consumer) Run(ctx context.Context) {
	for {
		msg, err := c.r.FetchMessage(ctx)
		if err != nil {
			if errors.Is(err, context.Canceled) {
				return
			}
			c.log.Warn("đọc Kafka lỗi", "err", err)
			select {
			case <-ctx.Done():
				return
			case <-time.After(2 * time.Second):
			}
			continue
		}

		var env wireEnvelope
		if err := json.Unmarshal(msg.Value, &env); err != nil {
			// Thông điệp hỏng: không chặn cả partition — ghi vết rồi bỏ qua.
			c.log.Error("thông điệp Kafka hỏng, bỏ qua",
				"offset", msg.Offset, "err", err)
			c.commit(ctx, msg)
			continue
		}

		if err := c.svc.HandleEvent(ctx, port.Envelope{
			EventID: env.EventID, EventType: env.EventType,
			OccurredAt: env.OccurredAt, Producer: env.Producer,
			SchemaVersion: env.SchemaVersion, CorrelationID: env.CorrelationID,
			ChannelID: env.ChannelID, SourceID: env.SourceID,
			SourceVersion: env.SourceVersion, Payload: env.Payload,
		}); err != nil {
			// KHÔNG commit: lượt sau đọc lại chính thông điệp này.
			c.log.Error("xử event lỗi — sẽ đọc lại",
				"event_id", env.EventID, "type", env.EventType, "err", err)
			select {
			case <-ctx.Done():
				return
			case <-time.After(2 * time.Second):
			}
			continue
		}
		c.commit(ctx, msg)
	}
}
