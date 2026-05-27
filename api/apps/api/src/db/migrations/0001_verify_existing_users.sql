-- Mark all existing users as verified so they aren't locked out after email verification is introduced
UPDATE "users" SET "verified" = true WHERE "verified" = false;
