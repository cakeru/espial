ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS preferred_shop_slug text;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS preferred_service_id uuid REFERENCES services(id) ON DELETE SET NULL;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS frequency_days integer;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS next_booking_date date;
