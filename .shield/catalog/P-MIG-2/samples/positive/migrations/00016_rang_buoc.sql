-- +goose Up
ALTER TABLE promotions ADD CONSTRAINT promotions_luot_khong_vuot_tran
    CHECK (used_count + held_count <= total_usage_limit);
ALTER TABLE order_lines ADD COLUMN promotion_id uuid REFERENCES promotions (id);
ALTER TABLE orders ADD CONSTRAINT orders_code_uq UNIQUE (code);
ALTER TABLE orders ALTER COLUMN code SET NOT NULL;
