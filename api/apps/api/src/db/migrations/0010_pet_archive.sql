ALTER TABLE pets ADD COLUMN IF NOT EXISTS archived_at timestamp with time zone;
CREATE INDEX IF NOT EXISTS pets_archived_at_idx ON pets (archived_at);
