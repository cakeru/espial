import { sql } from "drizzle-orm";
import { db } from "../db";

/**
 * Compute the provider's available payout balance in centavos.
 *
 * The balance is: (sum of revenue from completed bookings that were actually paid)
 *               – (sum of payout requests that are pending or approved).
 *
 * Refunded and cancelled bookings are NOT counted as revenue, which matches what the
 * provider has actually earned.
 *
 * This is the single source of truth — analytics and payouts both call it so they can't
 * drift and let a provider request more than they have.
 */
export async function getAvailableBalance(providerId: string): Promise<number> {
  const revenueRow = await db.execute(sql`
    SELECT COALESCE(SUM(price_centavos), 0)::int AS revenue
    FROM bookings
    WHERE provider_id = ${providerId}
      AND status = 'completed'
      AND payment_status = 'paid'
  `);

  const deductionRow = await db.execute(sql`
    SELECT COALESCE(SUM(amount_centavos), 0)::int AS deducted
    FROM payout_requests
    WHERE provider_id = ${providerId}
      AND status IN ('pending', 'approved')
  `);

  const revenue = Number((revenueRow.rows[0] as any)?.revenue ?? 0);
  const deducted = Number((deductionRow.rows[0] as any)?.deducted ?? 0);
  return Math.max(0, revenue - deducted);
}
