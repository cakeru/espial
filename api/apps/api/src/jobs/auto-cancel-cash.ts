import cron from "node-cron";
import { sql, eq, and, isNull } from "drizzle-orm";
import { db } from "../db";
import { bookings, payments, notifications } from "../db/schema";
import type { FastifyInstance } from "fastify";

// Auto-cancel cash bookings that are confirmed, not checked in, and past their scheduled time
// Runs every 10 minutes
export function startAutoCancelCashJob(fastify: FastifyInstance) {
  cron.schedule("*/10 * * * *", async () => {
    try {
      const now = new Date();
      const today = now.toISOString().split("T")[0];
      const phNow = new Date(Date.now() + 8 * 60 * 60 * 1000);
      const phTimeMins = phNow.getUTCHours() * 60 + phNow.getUTCMinutes();

      const expiredBookings = await db
        .select({
          id: bookings.id,
          refNumber: bookings.refNumber,
          userId: bookings.userId,
          providerId: bookings.providerId,
          scheduledDate: bookings.scheduledDate,
          scheduledTime: bookings.scheduledTime,
        })
        .from(bookings)
        .innerJoin(payments, eq(bookings.paymentId, payments.id))
        .where(and(
          eq(bookings.status, "confirmed"),
          eq(payments.method, "cash"),
          isNull(bookings.checkedInAt),
        ));

      const toCancel = expiredBookings.filter((b) => {
        const [h, m] = b.scheduledTime.split(":").map(Number);
        const slotEndMins = h * 60 + m + 30;
        if (b.scheduledDate < today) return true;
        if (b.scheduledDate === today && slotEndMins < phTimeMins) return true;
        return false;
      });

      for (const b of toCancel) {
        await db.update(bookings)
          .set({ status: "cancelled", updatedAt: new Date() })
          .where(eq(bookings.id, b.id));

        await db.insert(notifications).values({
          userId: b.userId,
          type: "booking",
          title: "Booking Auto-Cancelled",
          body: `Your booking ${b.refNumber} was automatically cancelled because you didn't check in on time. Please book again if you still need the service.`,
          href: "/bookings",
        });
      }

      if (toCancel.length > 0) {
        fastify.log.info({ count: toCancel.length, refs: toCancel.map((b) => b.refNumber) }, "Auto-cancelled expired cash bookings");
      }
    } catch (err) {
      fastify.log.error({ err }, "Auto-cancel cash booking job failed");
    }
  });
}
