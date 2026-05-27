import { pgTable, uuid, integer, text, timestamp } from "drizzle-orm/pg-core";
import { bookings, payments } from "./bookings";
import { users, adminAccounts } from "./users";

export const refundsPending = pgTable("refunds_pending", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookingId: uuid("booking_id").references(() => bookings.id).notNull(),
  paymentId: uuid("payment_id").references(() => payments.id),
  userId: uuid("user_id").references(() => users.id).notNull(),
  amountCentavos: integer("amount_centavos").notNull(),
  reason: text("reason"),
  status: text("status").default("queued").notNull(), // 'queued' | 'settled' | 'rejected'
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  settledAt: timestamp("settled_at", { withTimezone: true }),
  settledBy: uuid("settled_by").references(() => adminAccounts.id),
});
