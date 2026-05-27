-- BPS discount applied to bookings made by users on the annual plan.
-- 1000 bps = 10% off every grooming/service fee.
ALTER TABLE platform_settings ADD COLUMN IF NOT EXISTS annual_discount_bps integer NOT NULL DEFAULT 1000;
