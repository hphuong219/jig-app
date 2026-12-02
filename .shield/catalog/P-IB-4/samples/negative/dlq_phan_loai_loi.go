// Mẫu đúng: lỗi tất định (SQLSTATE 22/23) hoặc quá toiDa lượt ⇒ tầng cuối (log đủ toạ độ + thân, commit, báo động).
package kafka

func (c *Consumer) boVaoDLQ(ctx context.Context, msg kafkago.Message, lan int64, cause error) ketCucLuot {
	k := dungDeadKafka(msg, lan)
	for lanThu := 1; ; lanThu++ {
		err := c.dlq(ctx, k, cause)
		if err == nil {
			return luotXongOffset
		}
		var pg *pgconn.PgError
		if errors.As(err, &pg) && (strings.HasPrefix(pg.Code, "22") || strings.HasPrefix(pg.Code, "23")) || lanThu >= toiDaLuuDLQ {
			c.tangCuoi(ctx, msg, cause, err) // log ERROR + base64 thân + partition/offset, metric consumer.stuck
			return luotXongOffset
		}
		if c.nghiRoiThuLai(ctx) == luotDung {
			return luotDung
		}
	}
}

// vòng đọc chính: không gọi DLQ trực tiếp ⇒ ngoài phạm vi IB-4
func (c *Consumer) Run(ctx context.Context) {
	for {
		msg, err := c.r.FetchMessage(ctx)
		if err != nil {
			select {
			case <-ctx.Done():
				return
			case <-time.After(2 * time.Second):
			}
			continue
		}
		c.xuLyMot(ctx, msg)
	}
}
