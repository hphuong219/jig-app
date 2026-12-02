-- +goose Up
CREATE TABLE promotions (id uuid PRIMARY KEY, code text NOT NULL);
CREATE INDEX promotions_code_idx ON promotions (code);
-- +goose Down
DROP TABLE promotions;
CREATE INDEX khong_tinh_o_down ON orders (x);
