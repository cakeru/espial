import cron from "node-cron";
import { eq, and } from "drizzle-orm";
import { db } from "../db";
import { bookings, users, pets, providers, services, notifications } from "../db/schema";
import { sendBookingReminderEmail } from "../services/email";
import type { FastifyInstance } from "fastify";

function to12h(t: string) {
  const [h, m] = t.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${ampm}`;
}

export function startReminderJob(fastify: FastifyInstance) {
  // Run every hour on the hour
  cron.schedule("0 * * * *", async () => {
    try {
      // Compute tomorrow's date in PH time (UTC+8)
      const now = new Date();
      const phOffset = 8 * 60 * 60 * 1000;
      const tomorrowPH = new Date(now.getTime() + phOffset + 24 * 60 * 60 * 1000);
      const tomorrowStr = tomorrowPH.toISOString().split("T")[0];

      const pending = await db
        .select({
          id: bookings.id,
          refNumber: bookings.refNumber,
          scheduledTime: bookings.scheduledTime,
          userId: bookings.userId,
          userName: users.name,
          userEmail: users.email,
          petName: pets.name,
          shopName: providers.name,
          serviceName: services.name,
        })
        .from(bookings)
        .innerJoin(users, eq(bookings.userId, users.id))
        .innerJoin(pets, eq(bookings.petId, pets.id))
        .innerJoin(providers, eq(bookings.providerId, providers.id))
        .innerJoin(services, eq(bookings.serviceId, services.id))
        .where(and(
          eq(bookings.scheduledDate, tomorrowStr),
          eq(bookings.status, "confirmed"),
          eq(bookings.reminderSent, false),
        ));

      for (const b of pending) {
        await sendBookingReminderEmail({
          to: b.userEmail,
          userName: b.userName,
          refNumber: b.refNumber,
          shopName: b.shopName,
          petName: b.petName,
          service: b.serviceName,
          date: tomorrowStr,
          time: to12h(b.scheduledTime),
        }).catch((err) => fastify.log.error({ err }, "Failed to send reminder email"));

        await db.insert(notifications).values({
          userId: b.userId,
          type: "reminder",
          title: "Appointment Tomorrow",
          body: `${b.petName}'s appointment at ${b.shopName} is tomorrow at ${to12h(b.scheduledTime)}.`,
          href: "/bookings",
        });

        await db.update(bookings).set({ reminderSent: true }).where(eq(bookings.id, b.id));
      }

      if (pending.length > 0) {
        fastify.log.info(`Sent ${pending.length} booking reminder(s) for ${tomorrowStr}`);
      }
    } catch (err) {
      fastify.log.error({ err }, "Reminder cron job failed");
    }
  });
}
