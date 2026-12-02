// Nguồn: development/boundaries/order-fulfilment @ 7317454 adapter/kafka/consumer.go:150-157.
package kafka

import (
	kafkago "github.com/segmentio/kafka-go"
)

func (c *Consumer) boVaoDLQ(ctx context.Context, msg kafkago.Message, lan int64, cause error) ketCucLuot {
	var g goiTin
	_ = json.Unmarshal(msg.Value, &g)
	k := shareddb.DeadKafka{Topic: msg.Topic, Partition: msg.Partition, Offset: msg.Offset,
		EventType: g.EventType, Key: g.Payload.Ma, Body: msg.Value, Deliveries: lan}
	return c.luu(ctx, k, cause)
}
