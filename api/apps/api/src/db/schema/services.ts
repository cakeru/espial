import { pgTable, uuid, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { providers } from "./providers";

export const services = pgTable("services", {
  id: uuid("id").primaryKey().defaultRandom(),
  providerId: uuid("provider_id").references(() => providers.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  category: text("category").notNull(), // 'grooming' | 'vet' | 'boarding'
  icon: text("icon"),
  durationMins: integer("duration_mins").notNull(),
  priceCentavos: integer("price_centavos").notNull(),
  active: boolean("active").default(true).notNull(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const staff = pgTable("staff", {
  id: uuid("id").primaryKey().defaultRandom(),
  providerId: uuid("provider_id").references(() => providers.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  specializations: text("specializations").array().notNull(),
  status: text("status").default("available").notNull(), // 'available' | 'on_break' | 'off_today'
  joinedDate: text("joined_date"), // ISO date string
  avatarUrl: text("avatar_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
