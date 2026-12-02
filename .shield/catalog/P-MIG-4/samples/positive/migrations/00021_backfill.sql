-- +goose Up
ALTER TABLE orders ADD COLUMN status_code text;
UPDATE orders SET status_code = 'PAID' WHERE paid_at IS NOT NULL;
DELETE FROM outbox_messages WHERE published_at < now() - interval '30 days';
INSERT INTO order_history (order_id, status) SELECT id, status FROM orders;
