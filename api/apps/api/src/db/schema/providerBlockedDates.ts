import { pgTable, uuid, text, date, timestamp } from "drizzle-orm/pg-core";
import { providers } from "./providers";
import { unique } from "drizzle-orm/pg-core";

export const providerBlockedDates = pgTable("provider_blocked_dates", {
  id: uuid("id").primaryKey().defaultRandom(),
  providerId: uuid("provider_id").references(() => providers.id, { onDelete: "cascade" }).notNull(),
  date: date("date").notNull(),
  reason: text("reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [unique().on(t.providerId, t.date)]);
