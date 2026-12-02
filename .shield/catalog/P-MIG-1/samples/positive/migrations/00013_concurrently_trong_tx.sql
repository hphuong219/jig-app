-- +goose Up
CREATE INDEX CONCURRENTLY orders_buyer_idx ON orders (buyer_email);
