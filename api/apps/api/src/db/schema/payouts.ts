import { pgTable, uuid, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { providers } from "./providers";
import { adminAccounts } from "./users";

export const payoutRequests = pgTable("payout_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  providerId: uuid("provider_id").references(() => providers.id).notNull(),
  amountCentavos: integer("amount_centavos").notNull(),
  method: text("method").notNull(),
  destination: text("destination").notNull(),
  status: text("status").default("pending").notNull(), // 'pending' | 'approved' | 'rejected'
  requestedAt: timestamp("requested_at", { withTimezone: true }).defaultNow().notNull(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
  processedBy: uuid("processed_by").references(() => adminAccounts.id),
  rejectionReason: text("rejection_reason"),
});

export const platformSettings = pgTable("platform_settings", {
  id: integer("id").primaryKey().default(1),
  commissionRateBps: integer("commission_rate_bps").default(1200).notNull(), // 12%
  flexibleFeeCentavos: integer("flexible_fee_centavos").default(0).notNull(),
  annualPriceCentavos: integer("annual_price_centavos").default(240000).notNull(), // ₱2,400
  annualDiscountBps: integer("annual_discount_bps").default(1000).notNull(), // 10%
  reservationFeeCentavos: integer("reservation_fee_centavos").default(10000).notNull(),
  cancellationFeeBps: integer("cancellation_fee_bps").default(500).notNull(), // 5% processing fee on cancellations // ₱100
  supportEmail: text("support_email").default("support@purrbook.ph").notNull(),
  maintenanceMode: boolean("maintenance_mode").default(false).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

