-- Lets users skip the next auto-booking cycle without cancelling the subscription.
-- The skip flag is reset to false after the cycle advances.
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS skip_next_booking boolean NOT NULL DEFAULT false;
