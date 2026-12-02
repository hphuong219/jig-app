-- +goose Up
ALTER TABLE orders ADD COLUMN support_amount numeric NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN carried_amount numeric NOT NULL DEFAULT 0;
