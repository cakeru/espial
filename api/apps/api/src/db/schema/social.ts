import { pgTable, uuid, text, integer, boolean, timestamp, date, primaryKey } from "drizzle-orm/pg-core";
import { users } from "./users";
import { providers } from "./providers";
import { bookings } from "./bookings";
import { services } from "./services";

export const reviews = pgTable("reviews", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookingId: uuid("booking_id").unique().references(() => bookings.id).notNull(),
  userId: uuid("user_id").references(() => users.id).notNull(),
  providerId: uuid("provider_id").references(() => providers.id).notNull(),
  rating: integer("rating").notNull(),
  body: text("body"),
  flagged: boolean("flagged").default(false).notNull(),
  providerReply: text("provider_reply"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  type: text("type").notNull(), // 'booking' | 'reminder' | 'message'
  title: text("title").notNull(),
  body: text("body").notNull(),
  href: text("href"),
  read: boolean("read").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").unique().references(() => users.id).notNull(),
  plan: text("plan").notNull(), // 'flexible' | 'annual'
  status: text("status").default("active").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  preferredShopSlug: text("preferred_shop_slug"),
  preferredServiceId: uuid("preferred_service_id").references(() => services.id, { onDelete: "set null" }),
  frequencyDays: integer("frequency_days"),
  nextBookingDate: date("next_booking_date"),
  skipNextBooking: boolean("skip_next_booking").default(false).notNull(),
});

export const savedShops = pgTable("saved_shops", {
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  providerId: uuid("provider_id").references(() => providers.id, { onDelete: "cascade" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.providerId] })]);
