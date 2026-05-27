import cron from "node-cron";
import { eq, and, isNotNull, isNull } from "drizzle-orm";
import { db } from "../db";
import { subscriptions, providers, services, pets, bookings, notifications } from "../db/schema";
import { generateRefNumber } from "../utils/ref-number";
import type { FastifyInstance } from "fastify";

function phDate(offsetDays = 0): string {
  return new Date(Date.now() + 8 * 60 * 60 * 1000 + offsetDays * 24 * 60 * 60 * 1000)
    .toISOString().split("T")[0];
}

export function startAutoScheduleJob(fastify: FastifyInstance) {
  // Run daily at 08:00 PH time (00:00 UTC).
  // Two-phase: (a) notify 24h before nextBookingDate so the user can skip;
  // (b) on the day-of, actually book unless skip_next_booking is set.
  cron.schedule("0 0 * * *", async () => {
    try {
      const todayPH = phDate(0);
      const tomorrowPH = phDate(1);

      // ── Phase A: pre-booking heads-up ──────────────────────────────────────
      // Anyone whose next cycle lands tomorrow gets a notification today with a "skip" link.
      const upcoming = await db
        .select()
        .from(subscriptions)
        .where(and(
          eq(subscriptions.status, "active"),
          eq(subscriptions.nextBookingDate, tomorrowPH),
          isNotNull(subscriptions.preferredShopSlug),
          isNotNull(subscriptions.preferredServiceId),
          isNotNull(subscriptions.frequencyDays),
        ));

      for (const sub of upcoming) {
        try {
          if (sub.skipNextBooking) continue; // user already skipped, no need to bug them
          const [provider] = await db.select({ name: providers.name }).from(providers)
            .where(eq(providers.slug, sub.preferredShopSlug!)).limit(1);
          await db.insert(notifications).values({
            userId: sub.userId,
            type: "subscription",
            title: "Upcoming Auto-Booking",
            body: `Your recurring appointment at ${provider?.name ?? "your sanctuary"} is scheduled to book for ${tomorrowPH}. Skip this cycle if you'd like.`,
            href: `/subscription?skip=${sub.id}`,
          });
        } catch (err) {
          fastify.log.error({ err, subId: sub.id }, "Failed to send subscription pre-notification");
        }
      }

      // ── Phase B: day-of booking creation ───────────────────────────────────
      const due = await db
        .select()
        .from(subscriptions)
        .where(and(
          eq(subscriptions.status, "active"),
          eq(subscriptions.nextBookingDate, todayPH),
          isNotNull(subscriptions.preferredShopSlug),
          isNotNull(subscriptions.preferredServiceId),
          isNotNull(subscriptions.frequencyDays),
        ));

      for (const sub of due) {
        try {
          // Advance the cycle regardless of whether we book this round.
          const nextDate = phDate(sub.frequencyDays!);

          if (sub.skipNextBooking) {
            await db.update(subscriptions)
              .set({ nextBookingDate: nextDate, skipNextBooking: false })
              .where(eq(subscriptions.id, sub.id));
            await db.insert(notifications).values({
              userId: sub.userId,
              type: "subscription",
              title: "Auto-Booking Skipped",
              body: `This cycle was skipped. Next booking will run on ${nextDate}.`,
              href: "/subscriptions",
            });
            continue;
          }

          const [provider] = await db.select().from(providers)
            .where(and(eq(providers.slug, sub.preferredShopSlug!), eq(providers.status, "approved"))).limit(1);
          const [service] = provider
            ? await db.select().from(services)
                .where(and(eq(services.id, sub.preferredServiceId!), eq(services.active, true), eq(services.providerId, provider.id))).limit(1)
            : [undefined];
          const [pet] = await db.select().from(pets)
            .where(and(eq(pets.userId, sub.userId), isNull(pets.archivedAt))).limit(1);

          if (!provider || !service || !pet) {
            // Preferred shop suspended, service removed, or all pets archived.
            // Don't silently fail — tell the user and skip.
            await db.update(subscriptions)
              .set({ nextBookingDate: nextDate, skipNextBooking: false })
              .where(eq(subscriptions.id, sub.id));
            await db.insert(notifications).values({
              userId: sub.userId,
              type: "subscription",
              title: "Auto-Booking Failed",
              body: !provider ? "Your preferred shop is no longer available."
                : !service ? "Your preferred service is no longer offered."
                : "We couldn't find an active pet to book for. Add one to resume auto-booking.",
              href: "/subscriptions",
            });
            continue;
          }

          const refNumber = await generateRefNumber(fastify.redis);
          const scheduledDate = phDate(1); // book for tomorrow

          await db.insert(bookings).values({
            refNumber,
            userId: sub.userId,
            petId: pet.id,
            providerId: provider.id,
            serviceId: service.id,
            scheduledDate,
            scheduledTime: "09:00",
            durationMins: service.durationMins,
            priceCentavos: service.priceCentavos,
            status: "pending",
            sharesCareRecords: false,
            paymentStatus: "unpaid",
          });

          await db.update(subscriptions)
            .set({ nextBookingDate: nextDate, skipNextBooking: false })
            .where(eq(subscriptions.id, sub.id));

          await db.insert(notifications).values({
            userId: sub.userId,
            type: "booking",
            title: "Auto-Booking Created",
            body: `Your recurring appointment at ${provider.name} has been scheduled for ${scheduledDate}. Please confirm it in your bookings.`,
            href: "/bookings",
          });

          fastify.log.info(`Auto-scheduled booking ${refNumber} for user ${sub.userId}`);
        } catch (err) {
          fastify.log.error({ err, subId: sub.id }, "Failed to auto-schedule booking for subscription");
        }
      }
    } catch (err) {
      fastify.log.error({ err }, "Auto-schedule cron job failed");
    }
  });
}
