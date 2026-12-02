-- +goose Up
SET lock_timeout = '5s';
ALTER TABLE promotions ADD CONSTRAINT promotions_luot_khong_vuot_tran
    CHECK (used_count + held_count <= total_usage_limit) NOT VALID;
ALTER TABLE orders ADD CONSTRAINT orders_code_uq UNIQUE USING INDEX orders_code_uq_idx;
ALTER TABLE promotions VALIDATE CONSTRAINT promotions_luot_khong_vuot_tran;
CREATE TABLE redemptions (id uuid PRIMARY KEY, promotion_id uuid);
ALTER TABLE redemptions ADD CONSTRAINT redemptions_fk FOREIGN KEY (promotion_id) REFERENCES promotions (id);
