-- +goose Up
-- orders tạo ở 00001: bảng đã có dữ liệu.
CREATE INDEX orders_status_idx ON orders (status, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS order_lines_ref_uq
    ON order_lines (channel_id, line_reference);

-- +goose Down
DROP INDEX orders_status_idx;
