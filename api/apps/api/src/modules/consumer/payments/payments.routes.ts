import type { FastifyInstance, FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { eq, and, ne } from "drizzle-orm";
import { db } from "../../../db";
import { payments, bookings, providers, services, pets, users, notifications, platformSettings } from "../../../db/schema";
import { badRequest, notFound } from "../../../utils/errors";
import { createPaymentLink, verifyWebhookSignature } from "../../../services/paymongo";
import { sendBookingConfirmation } from "../../../services/email";
import { sendBookingConfirmationSMS } from "../../../services/sms";
import { env } from "../../../config";

const createPaymentBody = z.object({
  bookingId: z.string().uuid(),
  method: z.enum(["gcash", "maya", "card", "cash"]),
});

// Shared logic: confirm booking as paid, emit sockets, send email + SMS
async function confirmBookingPaid(fastify: FastifyInstance, booking: typeof bookings.$inferSelect) {
  await db.update(bookings)
    .set({ status: "confirmed", paymentStatus: "paid", updatedAt: new Date() })
    .where(eq(bookings.id, booking.id));

  if (booking.paymentId) {
    await db.update(payments)
      .set({ status: "paid", updatedAt: new Date() })
      .where(eq(payments.id, booking.paymentId));
  }

  await db.insert(notifications).values({
    userId: booking.userId,
    type: "booking_confirmed",
    title: "Booking Confirmed",
    body: `Your booking ${booking.refNumber} has been confirmed and payment received.`,
    href: `/bookings/${booking.id}`,
  });

  fastify.io.of("/consumer").to(`user:${booking.userId}`).emit("booking:status_changed", {
    bookingId: booking.id,
    refNumber: booking.refNumber,
    status: "confirmed",
  });
  fastify.io.of("/provider").to(`provider:${booking.providerId}`).emit("booking:new", {
    bookingId: booking.id,
    refNumber: booking.refNumber,
  });

  try {
    const [user] = await db.select().from(users).where(eq(users.id, booking.userId)).limit(1);
    const [provider] = await db.select().from(providers).where(eq(providers.id, booking.providerId)).limit(1);
    const [pet] = await db.select().from(pets).where(eq(pets.id, booking.petId)).limit(1);
    const [service] = await db.select().from(services).where(eq(services.id, booking.serviceId)).limit(1);

    if (user && provider && pet && service) {
      await sendBookingConfirmation({
        to: user.email,
        userName: user.name,
        refNumber: booking.refNumber,
        shopName: provider.name,
        petName: pet.name,
        service: service.name,
        date: booking.scheduledDate,
        time: booking.scheduledTime,
      });
      await sendBookingConfirmationSMS({
        userName: user.name,
        refNumber: booking.refNumber,
        shopName: provider.name,
        date: booking.scheduledDate,
        time: booking.scheduledTime,
      });
    }
  } catch (err) {
    fastify.log.error({ err }, "Failed to send booking confirmation notifications");
  }
}

export const consumerPaymentRoutes: FastifyPluginAsync = async (fastify) => {
  // Capture raw body for webhook HMAC verification — scoped to this plugin only
  fastify.addContentTypeParser("application/json", { parseAs: "buffer" }, (req, body, done) => {
    (req as any).rawBody = body as Buffer;
    try {
      done(null, JSON.parse((body as Buffer).toString("utf8")));
    } catch (err) {
      done(err as Error, undefined);
    }
  });

  // GET /payments/mock-checkout — dev-only simulated PayMongo checkout page
  fastify.get("/mock-checkout", async (req, reply) => {
    if (env.NODE_ENV === "production") return reply.code(404).send();

    const { ref } = req.query as { ref?: string };
    if (!ref) return reply.code(400).send({ error: "Missing ref" });

    const [booking] = await db.select().from(bookings)
      .where(eq(bookings.refNumber, ref)).limit(1);

    if (!booking) {
      return reply.type("text/html").send(errorPage(`Booking not found: ${ref}`));
    }
    if (booking.paymentStatus === "paid") {
      return reply.type("text/html").send(successPage(ref, booking.id, "already paid", env.CONSUMER_APP_URL));
    }

    await confirmBookingPaid(fastify, booking);

    return reply.type("text/html").send(successPage(ref, booking.id, "confirmed", env.CONSUMER_APP_URL));
  });

  // POST /payments — initiate payment for a booking
  fastify.post("/", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const body = createPaymentBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const [booking] = await db.select().from(bookings)
      .where(and(eq(bookings.id, body.data.bookingId), eq(bookings.userId, req.user.sub))).limit(1);
    if (!booking) return notFound(reply, "Booking not found");

    if (booking.paymentStatus === "paid") {
      return badRequest(reply, "Booking is already paid");
    }

    if (body.data.method === "cash") {
      // Cash on arrival — do NOT auto-confirm. The booking stays in "pending" status
      // until the consumer pays the reservation fee via POST /payments/reservation.
      // The reservation fee payment triggers confirmation.
      return { status: "pending", method: "cash" };
    }

    // GCash / Maya / card — create PayMongo Payment Link
    const [payment] = await db.select().from(payments).where(eq(payments.id, booking.paymentId!)).limit(1);

    const link = await createPaymentLink({
      amountCentavos: booking.priceCentavos,
      description: `PurrBook booking ${booking.refNumber}`,
      referenceNumber: booking.refNumber,
    });

    if (payment) {
      await db.update(payments)
        .set({ paymongoPaymentIntentId: link.id, updatedAt: new Date() })
        .where(eq(payments.id, payment.id));
    }

    return {
      status: "pending",
      method: body.data.method,
      bookingId: booking.id,
      amountCentavos: booking.priceCentavos,
      redirectUrl: link.checkoutUrl,
      referenceNumber: link.referenceNumber,
    };
  });

  // POST /payments/reservation — pay reservation fee for cash-on-arrival booking
  fastify.post("/reservation", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const body = z.object({
      bookingId: z.string().uuid(),
      method: z.enum(["gcash", "maya"]),
    }).safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const [booking] = await db.select().from(bookings)
      .where(and(eq(bookings.id, body.data.bookingId), eq(bookings.userId, req.user.sub))).limit(1);
    if (!booking) return notFound(reply, "Booking not found");

    if (booking.status !== "pending" && booking.status !== "confirmed") {
      return badRequest(reply, "Booking cannot accept reservation payment");
    }
    if (booking.reservationPaid) {
      return badRequest(reply, "Reservation fee already paid");
    }
    // Verify the booking's payment method is cash
    const [paymentRec] = await db.select().from(payments)
      .where(eq(payments.id, booking.paymentId!)).limit(1);
    if (!paymentRec || paymentRec.method !== "cash") {
      return badRequest(reply, "Reservation fee only applies to cash-on-arrival bookings");
    }

    // Fetch the reservation fee from platform settings
    const [settings] = await db.select({ fee: platformSettings.reservationFeeCentavos })
      .from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
    const feeCentavos = settings?.fee ?? 10000; // fallback ₱100

    // Create a PayMongo Payment Link for the reservation fee
    // Use a distinct reference prefix so the webhook can distinguish reservation payments
    const refKey = `RES-${booking.refNumber}`;
    const link = await createPaymentLink({
      amountCentavos: feeCentavos,
      description: `PurrBook reservation fee — ${booking.refNumber}`,
      referenceNumber: refKey,
    });

    return {
      status: "pending",
      method: body.data.method,
      bookingId: booking.id,
      amountCentavos: feeCentavos,
      redirectUrl: link.checkoutUrl,
      referenceNumber: refKey,
    };
  });

  // POST /payments/webhook — PayMongo HMAC-verified webhook
  fastify.post("/webhook", async (req, reply) => {
    const rawBody: Buffer | undefined = (req as any).rawBody;
    const signature = req.headers["paymongo-signature"] as string | undefined;

    if (env.PAYMONGO_WEBHOOK_SECRET && signature && rawBody) {
      const valid = verifyWebhookSignature(rawBody, signature, env.PAYMONGO_WEBHOOK_SECRET);
      if (!valid) {
        fastify.log.warn("PayMongo webhook signature verification failed");
        return reply.code(401).send({ error: "Invalid signature" });
      }
    }

    const event = req.body as any;
    const eventType: string = event?.data?.attributes?.type ?? "";

    fastify.log.info({ eventType }, "PayMongo webhook received");

    if (eventType === "link.payment.paid") {
      const attrs = event.data.attributes.data?.attributes ?? {};
      const refNumber: string = attrs.remarks ?? attrs.reference_number ?? "";

      if (refNumber) {
        // Check if this is a reservation fee payment (prefixed with "RES-")
        const isReservation = refNumber.startsWith("RES-");
        const actualRef = isReservation ? refNumber.slice(4) : refNumber;

        if (isReservation) {
          // Reservation fee payment — mark as reservation_paid and confirm the booking
          const [claimed] = await db.update(bookings)
            .set({
              reservationPaid: true,
              status: "confirmed",
              paymentStatus: "unpaid",
              updatedAt: new Date(),
            })
            .where(and(
              eq(bookings.refNumber, actualRef),
              ne(bookings.status, "cancelled"),
            ))
            .returning();

          if (claimed) {
            // Send notification about reservation payment + confirmation
            await db.insert(notifications).values({
              userId: claimed.userId,
              type: "booking_confirmed",
              title: "Booking Confirmed — Reservation Fee Paid",
              body: `Your booking ${actualRef} is confirmed. The ₱100 reservation fee has been paid. Pay the remaining balance on arrival.`,
              href: `/bookings/${claimed.id}`,
            });

            fastify.io.of("/consumer").to(`user:${claimed.userId}`).emit("booking:status_changed", {
              bookingId: claimed.id,
              refNumber: actualRef,
              status: "confirmed",
            });
            fastify.io.of("/provider").to(`provider:${claimed.providerId}`).emit("booking:new", {
              bookingId: claimed.id,
              refNumber: actualRef,
            });

            fastify.log.info({ refNumber: actualRef }, "Reservation fee paid — booking confirmed");
          } else {
            fastify.log.info({ refNumber: actualRef }, "Reservation webhook ignored — already confirmed or cancelled");
          }
        } else {
          // Full payment — existing logic (GCash/Maya/Card full payment)
          const [claimed] = await db.update(bookings)
            .set({ paymentStatus: "paid", status: "confirmed", updatedAt: new Date() })
            .where(and(
              eq(bookings.refNumber, refNumber),
              eq(bookings.paymentStatus, "unpaid"),
              ne(bookings.status, "cancelled"),
            ))
            .returning();

          if (claimed) {
            await confirmBookingPaid(fastify, claimed);
          } else {
            fastify.log.info({ refNumber }, "Webhook ignored — booking already settled or cancelled");
          }
        }
      }
    } else if (eventType === "link.payment.failed" || eventType === "payment.failed") {
      // Payment failed (declined card, expired link, etc.). We don't auto-cancel the booking
      // here — the pending-expiry job will sweep it after 15 min if the user doesn't retry.
      // We just notify the user so they can pick a different method.
      const attrs = event.data.attributes.data?.attributes ?? {};
      const refNumber: string = attrs.remarks ?? attrs.reference_number ?? "";

      if (refNumber) {
        const isReservation = refNumber.startsWith("RES-");
        const actualRef = isReservation ? refNumber.slice(4) : refNumber;

        const [booking] = await db.select().from(bookings)
          .where(eq(bookings.refNumber, actualRef)).limit(1);
        if (booking && (isReservation ? !booking.reservationPaid : booking.paymentStatus !== "paid")) {
          const label = isReservation ? "reservation fee" : "payment";
          await db.insert(notifications).values({
            userId: booking.userId,
            type: "payment_failed",
            title: "Payment didn't go through",
            body: `Your ${label} for booking ${actualRef} didn't complete. Try a different payment method to confirm your slot.`,
            href: `/bookings/${booking.id}`,
          });
          fastify.io.of("/consumer").to(`user:${booking.userId}`).emit("payment:failed", {
            bookingId: booking.id,
            refNumber: booking.refNumber,
          });
        }
      }
    }

    return reply.code(200).send({ received: true });
  });
};

function successPage(ref: string, bookingId: string, state: string, consumerAppUrl: string) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Payment Simulated — PurrBook Dev</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #faf9f6; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; }
    .card { background: white; border-radius: 16px; padding: 48px; max-width: 480px; width: 100%; box-shadow: 0 4px 24px rgba(0,0,0,.08); text-align: center; }
    .badge { display: inline-block; background: #f59e0b; color: white; font-size: 11px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; padding: 4px 12px; border-radius: 999px; margin-bottom: 24px; }
    h1 { color: #914d00; font-size: 28px; margin: 0 0 8px; }
    p { color: #5d605c; font-size: 15px; margin: 0 0 8px; }
    .ref { font-family: monospace; font-size: 18px; font-weight: 700; color: #303330; margin: 16px 0; }
    a { display: inline-block; margin-top: 32px; background: #914d00; color: white; text-decoration: none; padding: 12px 32px; border-radius: 999px; font-weight: 700; font-size: 14px; }
    a:hover { background: #804300; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">⚠ Dev / Test Mode</div>
    <div style="font-size:56px;margin-bottom:16px">✅</div>
    <h1>Payment Simulated</h1>
    <p>This is a <strong>simulated</strong> PayMongo checkout for development and testing.</p>
    <div class="ref">${ref}</div>
    <p>Booking is now <strong>${state}</strong> and marked as paid.<br>Email and SMS simulations have been sent to the Dev Mailbox.</p>
    <a href="${consumerAppUrl}/bookings/${bookingId}">View Booking →</a>
  </div>
</body>
</html>`;
}

function errorPage(message: string) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Error — PurrBook Dev</title>
<style>body{font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#faf9f6}.card{background:white;border-radius:16px;padding:48px;max-width:480px;text-align:center;box-shadow:0 4px 24px rgba(0,0,0,.08)}h1{color:#b91c1c}p{color:#5d605c}</style>
</head>
<body><div class="card"><div style="font-size:48px">❌</div><h1>Error</h1><p>${message}</p></div></body>
</html>`;
}
