import cron from "node-cron";
import { sql, eq, inArray } from "drizzle-orm";
import { db } from "../db";
import { bookings, payments } from "../db/schema";
import type { FastifyInstance } from "fastify";

// Cash bookings start as "confirmed", so any booking still in "pending" is awaiting
// online payment. If the user never completes checkout the slot stays locked forever,
// so we sweep abandoned ones every few minutes.
const EXPIRY_MINUTES = 15;

export function startPendingExpiryJob(fastify: FastifyInstance) {
  // Every 5 minutes
  cron.schedule("*/5 * * * *", async () => {
    try {
      const expired = await db.update(bookings)
        .set({ status: "cancelled", updatedAt: new Date() })
        .where(sql`status = 'pending' AND created_at < now() - interval '${sql.raw(String(EXPIRY_MINUTES))} minutes'`)
        .returning({ id: bookings.id, paymentId: bookings.paymentId, refNumber: bookings.refNumber });

      if (expired.length === 0) return;

      const paymentIds = expired.map((b) => b.paymentId).filter((id): id is string => !!id);
      if (paymentIds.length > 0) {
        await db.update(payments)
          .set({ status: "cancelled", updatedAt: new Date() })
          .where(inArray(payments.id, paymentIds));
      }

      fastify.log.info({ count: expired.length, refs: expired.map((b) => b.refNumber) }, "Expired abandoned pending bookings");
    } catch (err) {
      fastify.log.error({ err }, "Pending booking expiry job failed");
    }
  });
}
