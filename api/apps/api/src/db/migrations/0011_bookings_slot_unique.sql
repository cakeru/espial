-- Prevent two non-cancelled bookings from occupying the same provider/date/time.
-- Enforced at the DB level so both consumer and provider walk-in paths are safe.
CREATE UNIQUE INDEX IF NOT EXISTS bookings_slot_unique
ON bookings (provider_id, scheduled_date, scheduled_time)
WHERE status != 'cancelled';
