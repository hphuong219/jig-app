-- +goose Up
CREATE TABLE classrooms (id uuid PRIMARY KEY, ref text);
ALTER TABLE classrooms ADD CONSTRAINT classrooms_ref_uq UNIQUE (ref);
CREATE INDEX classrooms_ref_idx ON classrooms (ref);
