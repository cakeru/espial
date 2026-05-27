-- Queue of refunds that need to be settled out-of-band (PayMongo refund API not yet wired up).
-- Admins clear these manually; the booking already shows as refunded to the user.
CREATE TABLE IF NOT EXISTS refunds_pending (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES bookings(id),
  payment_id uuid REFERENCES payments(id),
  user_id uuid NOT NULL REFERENCES users(id),
  amount_centavos integer NOT NULL,
  reason text,
  status text NOT NULL DEFAULT 'queued', -- 'queued' | 'settled' | 'rejected'
  created_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz,
  settled_by uuid REFERENCES admin_accounts(id)
);

CREATE INDEX IF NOT EXISTS refunds_pending_status_idx ON refunds_pending (status);
CREATE INDEX IF NOT EXISTS refunds_pending_booking_idx ON refunds_pending (booking_id);
