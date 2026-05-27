ALTER TABLE bookings ADD COLUMN IF NOT EXISTS service_ids uuid[] NOT NULL DEFAULT '{}';
