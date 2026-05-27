import { pgTable, uuid, text, numeric, integer, boolean, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const providers = pgTable("providers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").unique().notNull(),
  type: text("type").notNull(),          // 'Salon' | 'Vet' | 'Studio'
  ownerName: text("owner_name").notNull(),
  email: text("email").unique().notNull(),
  passwordHash: text("password_hash").notNull(),
  contact: text("contact"),
  address: text("address"),
  description: text("description"),
  amenities: text("amenities").array().default(sql`'{}'`).notNull(),
  lat: numeric("lat", { precision: 10, scale: 7 }),
  lng: numeric("lng", { precision: 10, scale: 7 }),
  imageUrl: text("image_url"),
  galleryImages: text("gallery_images").array().default(sql`'{}'`).notNull(),
  status: text("status").default("pending").notNull(), // 'pending' | 'approved' | 'rejected' | 'suspended'
  rating: numeric("rating", { precision: 3, scale: 2 }).default("0").notNull(),
  ratingCount: integer("rating_count").default(0).notNull(),
  joinedDate: timestamp("joined_date", { withTimezone: true }).defaultNow().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const providerHours = pgTable("provider_hours", {
  id: uuid("id").primaryKey().defaultRandom(),
  providerId: uuid("provider_id").references(() => providers.id, { onDelete: "cascade" }).notNull(),
  dayOfWeek: integer("day_of_week").notNull(), // 0=Monday … 6=Sunday
  open: boolean("open").default(true).notNull(),
  openTime: text("open_time").notNull(),  // "09:00"
  closeTime: text("close_time").notNull(), // "19:00"
});

export const providerPayoutSettings = pgTable("provider_payout_settings", {
  providerId: uuid("provider_id").primaryKey().references(() => providers.id, { onDelete: "cascade" }),
  method: text("method").notNull(),      // 'gcash' | 'maya' | 'bank_transfer' | 'cash'
  schedule: text("schedule").default("weekly").notNull(),
  mobileNumber: text("mobile_number"),
  bankName: text("bank_name"),
  accountNumber: text("account_number"),
  accountName: text("account_name"),
});

export const providerNotificationPrefs = pgTable("provider_notification_prefs", {
  providerId: uuid("provider_id").primaryKey().references(() => providers.id, { onDelete: "cascade" }),
  newBookings: boolean("new_bookings").default(true).notNull(),
  cancellations: boolean("cancellations").default(true).notNull(),
  dailyDigest: boolean("daily_digest").default(false).notNull(),
  weeklyRevenue: boolean("weekly_revenue").default(true).notNull(),
  staffReminders: boolean("staff_reminders").default(false).notNull(),
});

export const providerRefreshTokens = pgTable("provider_refresh_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  providerId: uuid("provider_id").references(() => providers.id, { onDelete: "cascade" }).notNull(),
  tokenHash: text("token_hash").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
