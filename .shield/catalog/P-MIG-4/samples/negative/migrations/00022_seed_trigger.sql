-- +goose Up
CREATE TABLE policies (code text PRIMARY KEY);
INSERT INTO policies (code) VALUES ('otp'), ('order');
UPDATE policies SET code = lower(code);
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION chot_luot() RETURNS trigger AS $$
BEGIN
  UPDATE promotions SET used_count = used_count + 1 WHERE id = NEW.promotion_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
-- +goose StatementEnd
-- +goose Down
UPDATE orders SET status_code = NULL;
