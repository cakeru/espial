ALTER TABLE "providers" ADD COLUMN IF NOT EXISTS "image_url" text;
ALTER TABLE "providers" ADD COLUMN IF NOT EXISTS "gallery_images" text[] NOT NULL DEFAULT '{}';
