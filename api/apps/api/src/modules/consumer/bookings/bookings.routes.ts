import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { eq, and, desc, ne, inArray, isNull } from "drizzle-orm";
import { db } from "../../../db";
import { bookings, payments, pets, providers, services, staff, careRecords, notifications, providerHours, providerBlockedDates, staffHours, refundsPending, users, platformSettings } from "../../../db/schema";
import { badRequest, notFound, forbidden } from "../../../utils/errors";
import { generateRefNumber } from "../../../utils/ref-number";

const createBookingBody = z.object({
  shopSlug: z.string(),
  serviceId: z.string().uuid().optional(),
  serviceIds: z.array(z.string().uuid()).min(1).optional(),
  petId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  staffId: z.string().uuid().optional(),
  notes: z.string().optional(),
  sharesCareRecords: z.boolean().default(false),
  paymentMethod: z.enum(["gcash", "maya", "card", "cash"]),
}).refine((d) => d.serviceId || (d.serviceIds && d.serviceIds.length > 0), {
  message: "Either serviceId or serviceIds must be provided",
});

const createBatchBookingBody = z.object({
  shopSlug: z.string(),
  serviceId: z.string().uuid().optional(),
  serviceIds: z.array(z.string().uuid()).min(1).optional(),
  petIds: z.array(z.string().uuid()).min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  staffId: z.string().uuid().optional(),
  notes: z.string().optional(),
  sharesCareRecords: z.boolean().default(false),
  paymentMethod: z.enum(["gcash", "maya", "card", "cash"]),
}).refine((d) => d.serviceId || (d.serviceIds && d.serviceIds.length > 0), {
  message: "Either serviceId or serviceIds must be provided",
});

export const consumerBookingRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /bookings/availability?shopSlug=...&date=YYYY-MM-DD&durationMins=60 — public, no auth needed
  fastify.get("/availability", async (req, reply) => {
    const q = req.query as Record<string, string>;
    const { shopSlug, date } = q;
    if (!shopSlug || !date) return badRequest(reply, "shopSlug and date are required");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return badRequest(reply, "Invalid date format");

    // How long the user's intended booking will run. Defaults to 60 min if the client
    // doesn't tell us (legacy behaviour). Clamped to a sensible range.
    const SLOT_STRIDE_MINS = 60;
    const parsed = parseInt(q.durationMins ?? "", 10);
    const desiredDuration = !isNaN(parsed) && parsed >= 15 && parsed <= 480 ? parsed : 60;

    const [provider] = await db.select({ id: providers.id }).from(providers)
      .where(and(eq(providers.slug, shopSlug), eq(providers.status, "approved"))).limit(1);
    if (!provider) return notFound(reply, "Shop not found");

    const jsDay = new Date(date + "T00:00:00").getDay();
    const dayOfWeek = (jsDay + 6) % 7; // Mon=0 … Sun=6

    const [hours] = await db.select().from(providerHours)
      .where(and(eq(providerHours.providerId, provider.id), eq(providerHours.dayOfWeek, dayOfWeek))).limit(1);

    if (!hours || !hours.open) return reply.send({ slots: [] });

    // Check if the shop blocked this specific date
    const [blocked] = await db.select({ id: providerBlockedDates.id }).from(providerBlockedDates)
      .where(and(eq(providerBlockedDates.providerId, provider.id), eq(providerBlockedDates.date, date))).limit(1);
    if (blocked) return reply.send({ slots: [] });

    const booked = await db.select({
      scheduledTime: bookings.scheduledTime,
      durationMins: bookings.durationMins,
    }).from(bookings).where(and(
      eq(bookings.providerId, provider.id),
      eq(bookings.scheduledDate, date),
      ne(bookings.status, "cancelled"),
    ));
    // Build [start, end) minute ranges so a 30-min booking at 11:30 correctly conflicts
    // with a 60-min slot at 11:00 — without this, only exact start-time matches blocked a slot.
    const occupied: Array<[number, number]> = booked.map((b) => {
      const [h, m] = b.scheduledTime.split(":").map(Number);
      const start = h * 60 + m;
      return [start, start + b.durationMins];
    });

    // If the requested date is today (PH time), exclude any slot whose start time
    // is earlier than now + a small lead window, so users can't book a slot they
    // can't physically make it to.
    const phNow = new Date(Date.now() + 8 * 60 * 60 * 1000);
    const todayPH = phNow.toISOString().split("T")[0];
    const LEAD_TIME_MINS = 60;
    const earliestStartMins = date === todayPH
      ? phNow.getUTCHours() * 60 + phNow.getUTCMinutes() + LEAD_TIME_MINS
      : -1;

    const [openH, openM] = hours.openTime.split(":").map(Number);
    const [closeH, closeM] = hours.closeTime.split(":").map(Number);
    const closeTotal = closeH * 60 + closeM;
    const slots: { time: string; available: boolean }[] = [];
    let totalMins = openH * 60 + openM;
    while (totalMins + desiredDuration <= closeTotal) {
      const h = Math.floor(totalMins / 60);
      const m = totalMins % 60;
      const timeStr = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      const slotEnd = totalMins + desiredDuration;
      const overlaps = occupied.some(([bStart, bEnd]) => totalMins < bEnd && bStart < slotEnd);
      const inPast = totalMins < earliestStartMins;
      slots.push({ time: timeStr, available: !overlaps && !inPast });
      totalMins += SLOT_STRIDE_MINS;
    }

    return { slots };
  });

  // POST /bookings — create booking
  fastify.post("/", {
    preHandler: [fastify.authenticate],
    // Cap booking creates per user — prevents one account from spamming bookings.
    // Keyed by the authenticated user id so global IP-based limit isn't bypassed by NAT.
    config: {
      rateLimit: {
        max: 10,
        timeWindow: "1 minute",
        keyGenerator: (req) => (req as any).user?.sub ?? req.ip,
      },
    },
  }, async (req, reply) => {
    const body = createBookingBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const { shopSlug, petId, date, time, staffId, notes, sharesCareRecords, paymentMethod } = body.data;
    // Normalise: accept either serviceId (legacy) or serviceIds array
    const requestedServiceIds: string[] = body.data.serviceIds ?? (body.data.serviceId ? [body.data.serviceId] : []);

    // Reject past dates and same-day past-time slots (lead time = 1 hour)
    const phNow = new Date(Date.now() + 8 * 60 * 60 * 1000);
    const todayPH = phNow.toISOString().split("T")[0];
    if (date < todayPH) return badRequest(reply, "Booking date must be in the future");
    if (date === todayPH) {
      const [tH, tM] = time.split(":").map(Number);
      const phNowMins = phNow.getUTCHours() * 60 + phNow.getUTCMinutes();
      if (tH * 60 + tM < phNowMins + 60) {
        return badRequest(reply, "Please book at least 1 hour in advance.");
      }
    }

    // Verify pet belongs to user and isn't archived
    const [pet] = await db.select().from(pets)
      .where(and(eq(pets.id, petId), eq(pets.userId, req.user.sub), isNull(pets.archivedAt))).limit(1);
    if (!pet) return notFound(reply, "Pet not found");

    // Resolve provider by slug
    const [provider] = await db.select().from(providers)
      .where(and(eq(providers.slug, shopSlug), eq(providers.status, "approved"))).limit(1);
    if (!provider) return notFound(reply, "Shop not found or not approved");

    // Resolve all requested services — validate they all belong to provider and are active
    const resolvedServices = await db.select().from(services)
      .where(and(inArray(services.id, requestedServiceIds), eq(services.providerId, provider.id), eq(services.active, true)));
    if (resolvedServices.length !== requestedServiceIds.length) return notFound(reply, "One or more services not found");

    const primaryService = resolvedServices[0];
    const totalDurationMins = resolvedServices.reduce((s, svc) => s + svc.durationMins, 0);
    const grossPriceCentavos = resolvedServices.reduce((s, svc) => s + svc.priceCentavos, 0);
    // Keep serviceId pointing to primary service for backwards compat
    const serviceId = primaryService.id;

    // Annual-plan members get a percentage discount applied automatically.
    // We look up the user's current plan + the platform-configured discount BPS.
    const [bookingUser] = await db.select({ plan: users.plan }).from(users)
      .where(eq(users.id, req.user.sub)).limit(1);
    let discountCentavos = 0;
    if (bookingUser?.plan === "annual") {
      const [settings] = await db.select({ bps: platformSettings.annualDiscountBps })
        .from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
      const bps = settings?.bps ?? 0;
      if (bps > 0) {
        discountCentavos = Math.round((grossPriceCentavos * bps) / 10000);
      }
    }
    const totalPriceCentavos = grossPriceCentavos - discountCentavos;

    // Validate staff is working on that day (if staff requested)
    if (staffId) {
      const jsDay2 = new Date(date + "T00:00:00").getDay();
      const dow2 = (jsDay2 + 6) % 7;
      const [sh] = await db.select().from(staffHours)
        .where(and(eq(staffHours.staffId, staffId), eq(staffHours.dayOfWeek, dow2))).limit(1);
      if (sh && !sh.open) return badRequest(reply, "The selected groomer is not working on that day");
    }

    // Validate the requested time is within shop operating hours
    const jsDay = new Date(date + "T00:00:00").getDay();
    const dayOfWeek = (jsDay + 6) % 7; // Convert JS Sun=0 → Mon=0…Sun=6
    const [shopHours] = await db.select().from(providerHours)
      .where(and(eq(providerHours.providerId, provider.id), eq(providerHours.dayOfWeek, dayOfWeek))).limit(1);
    if (!shopHours || !shopHours.open) return badRequest(reply, "The shop is closed on this day");

    // Check provider hasn't blocked this date (holiday/emergency)
    const [dateBlocked] = await db.select({ id: providerBlockedDates.id }).from(providerBlockedDates)
      .where(and(eq(providerBlockedDates.providerId, provider.id), eq(providerBlockedDates.date, date))).limit(1);
    if (dateBlocked) return badRequest(reply, "The shop is not available on this date");
    const [openH, openM] = shopHours.openTime.split(":").map(Number);
    const [closeH, closeM] = shopHours.closeTime.split(":").map(Number);
    const [reqH, reqM] = time.split(":").map(Number);
    const reqTotal = reqH * 60 + reqM;
    const openTotal = openH * 60 + openM;
    const closeTotal = closeH * 60 + closeM;
    if (reqTotal < openTotal || reqTotal + totalDurationMins > closeTotal) {
      return badRequest(reply, "The requested time is outside the shop's operating hours");
    }

    // Fast-path conflict check — gives a clean error without touching the write path.
    // The bookings_slot_unique partial index is the authoritative guarantee against races.
    const [conflict] = await db.select({ id: bookings.id }).from(bookings)
      .where(and(
        eq(bookings.providerId, provider.id),
        eq(bookings.scheduledDate, date),
        eq(bookings.scheduledTime, time),
        ne(bookings.status, "cancelled")
      )).limit(1);
    if (conflict) return badRequest(reply, "That time slot is already taken. Please choose another.");

    const refNumber = await generateRefNumber(fastify.redis);

    // Create booking + payment atomically.
    // Payment is inserted first so the booking can reference it immediately,
    // meaning the booking row always carries a valid paymentId after commit.
    let booking: typeof bookings.$inferSelect;
    let payment: typeof payments.$inferSelect;
    try {
      const result = await db.transaction(async (tx) => {
        // Step 1: Insert payment (bookingId will be back-filled in step 3)
        const [payment] = await tx.insert(payments).values({
          userId: req.user.sub,
          amountCentavos: totalPriceCentavos,
          method: paymentMethod,
          status: "pending",
        }).returning();

        // Step 2: Insert booking with paymentId already set
        const [booking] = await tx.insert(bookings).values({
          refNumber,
          userId: req.user.sub,
          petId,
          providerId: provider.id,
          serviceId,
          serviceIds: requestedServiceIds,
          staffId: staffId ?? null,
          scheduledDate: date,
          scheduledTime: time,
          durationMins: totalDurationMins,
          priceCentavos: totalPriceCentavos,
          status: "pending",
          notes: notes ?? null,
          sharesCareRecords,
          paymentStatus: "unpaid",
          paymentId: payment.id,
        }).returning();

        // Step 3: Back-fill bookingId on the payment record
        await tx.update(payments).set({ bookingId: booking.id }).where(eq(payments.id, payment.id));

        return { booking, payment };
      });
      booking = result.booking;
      payment = result.payment;
    } catch (err: any) {
      // 23505 = unique_violation. Triggered by bookings_slot_unique when a parallel request
      // grabbed the same slot between the fast-path check and our insert.
      if (err?.code === "23505" && err?.constraint === "bookings_slot_unique") {
        return badRequest(reply, "That time slot was just taken. Please choose another.");
      }
      throw err;
    }

    // Notification: booking created
    await db.insert(notifications).values({
      userId: req.user.sub,
      type: "booking",
      title: "Booking Requested",
      body: `Your booking at ${provider.name} (${refNumber}) has been submitted.`,
      href: `/bookings`,
    });

    return reply.code(201).send({
      booking: { ...booking, paymentId: payment.id, grossPriceCentavos, discountCentavos },
      payment: {
        id: payment.id,
        method: paymentMethod,
        amountCentavos: payment.amountCentavos,
        // PayMongo client key would go here (Phase 3)
        paymongoClientKey: null,
      },
    });
  });

  // POST /bookings/batch — create one booking per pet for the same shop/services/date/time.
  // Pets are groomed back-to-back, so pet i is scheduled at startTime + i × perPetDuration.
  // All bookings share a base refNumber with sequential /N suffixes (e.g. PB-20260519-0001/1).
  fastify.post("/batch", {
    preHandler: [fastify.authenticate],
    config: {
      rateLimit: {
        max: 10,
        timeWindow: "1 minute",
        keyGenerator: (req) => (req as any).user?.sub ?? req.ip,
      },
    },
  }, async (req, reply) => {
    const body = createBatchBookingBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const { shopSlug, petIds, date, time, staffId, notes, sharesCareRecords, paymentMethod } = body.data;
    const requestedServiceIds: string[] = body.data.serviceIds ?? (body.data.serviceId ? [body.data.serviceId] : []);

    // Reject past dates and same-day past-time slots (lead time = 1 hour)
    const phNow = new Date(Date.now() + 8 * 60 * 60 * 1000);
    const todayPH = phNow.toISOString().split("T")[0];
    if (date < todayPH) return badRequest(reply, "Booking date must be in the future");
    if (date === todayPH) {
      const [tH, tM] = time.split(":").map(Number);
      const phNowMins = phNow.getUTCHours() * 60 + phNow.getUTCMinutes();
      if (tH * 60 + tM < phNowMins + 60) {
        return badRequest(reply, "Please book at least 1 hour in advance.");
      }
    }

    // Verify all pets belong to the user and aren't archived
    const userPets = await db.select().from(pets)
      .where(and(inArray(pets.id, petIds), eq(pets.userId, req.user.sub), isNull(pets.archivedAt)));
    if (userPets.length !== petIds.length) return notFound(reply, "One or more pets not found");

    // Preserve the order the client passed pets in
    const petsById = new Map(userPets.map((p) => [p.id, p]));
    const orderedPets = petIds.map((id) => petsById.get(id)!).filter(Boolean);

    // Resolve provider by slug
    const [provider] = await db.select().from(providers)
      .where(and(eq(providers.slug, shopSlug), eq(providers.status, "approved"))).limit(1);
    if (!provider) return notFound(reply, "Shop not found or not approved");

    // Resolve all services
    const resolvedServices = await db.select().from(services)
      .where(and(inArray(services.id, requestedServiceIds), eq(services.providerId, provider.id), eq(services.active, true)));
    if (resolvedServices.length !== requestedServiceIds.length) return notFound(reply, "One or more services not found");

    const primaryService = resolvedServices[0];
    const perPetDurationMins = resolvedServices.reduce((s, svc) => s + svc.durationMins, 0);
    const perPetGrossCentavos = resolvedServices.reduce((s, svc) => s + svc.priceCentavos, 0);
    const serviceId = primaryService.id;
    const petCount = orderedPets.length;
    const totalRunMins = perPetDurationMins * petCount;

    // Annual-plan discount applies per pet
    const [bookingUser] = await db.select({ plan: users.plan }).from(users)
      .where(eq(users.id, req.user.sub)).limit(1);
    let perPetDiscountCentavos = 0;
    if (bookingUser?.plan === "annual") {
      const [settings] = await db.select({ bps: platformSettings.annualDiscountBps })
        .from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
      const bps = settings?.bps ?? 0;
      if (bps > 0) {
        perPetDiscountCentavos = Math.round((perPetGrossCentavos * bps) / 10000);
      }
    }
    const perPetTotalCentavos = perPetGrossCentavos - perPetDiscountCentavos;

    // Validate staff is working on that day (if requested)
    if (staffId) {
      const jsDay2 = new Date(date + "T00:00:00").getDay();
      const dow2 = (jsDay2 + 6) % 7;
      const [sh] = await db.select().from(staffHours)
        .where(and(eq(staffHours.staffId, staffId), eq(staffHours.dayOfWeek, dow2))).limit(1);
      if (sh && !sh.open) return badRequest(reply, "The selected groomer is not working on that day");
    }

    // Validate the full back-to-back window fits in shop operating hours
    const jsDay = new Date(date + "T00:00:00").getDay();
    const dayOfWeek = (jsDay + 6) % 7;
    const [shopHours] = await db.select().from(providerHours)
      .where(and(eq(providerHours.providerId, provider.id), eq(providerHours.dayOfWeek, dayOfWeek))).limit(1);
    if (!shopHours || !shopHours.open) return badRequest(reply, "The shop is closed on this day");

    const [dateBlocked] = await db.select({ id: providerBlockedDates.id }).from(providerBlockedDates)
      .where(and(eq(providerBlockedDates.providerId, provider.id), eq(providerBlockedDates.date, date))).limit(1);
    if (dateBlocked) return badRequest(reply, "The shop is not available on this date");

    const [openH, openM] = shopHours.openTime.split(":").map(Number);
    const [closeH, closeM] = shopHours.closeTime.split(":").map(Number);
    const [reqH, reqM] = time.split(":").map(Number);
    const startMins = reqH * 60 + reqM;
    const endMins = startMins + totalRunMins;
    const openTotal = openH * 60 + openM;
    const closeTotal = closeH * 60 + closeM;
    if (startMins < openTotal || endMins > closeTotal) {
      return badRequest(reply, "The requested time window is outside the shop's operating hours");
    }

    // Single conflict check across the entire back-to-back window for this provider.
    // Fetch all non-cancelled bookings for the date once, then test overlap in-process.
    const existingBookings = await db.select({
      scheduledTime: bookings.scheduledTime,
      durationMins: bookings.durationMins,
    }).from(bookings).where(and(
      eq(bookings.providerId, provider.id),
      eq(bookings.scheduledDate, date),
      ne(bookings.status, "cancelled"),
    ));
    const conflict = existingBookings.some((b) => {
      const [h, m] = b.scheduledTime.split(":").map(Number);
      const bStart = h * 60 + m;
      const bEnd = bStart + b.durationMins;
      return startMins < bEnd && bStart < endMins;
    });
    if (conflict) return badRequest(reply, "That time slot is already taken. Please choose another.");

    // Build per-pet scheduled times (back-to-back) and a base refNumber + suffixes
    const baseRefNumber = await generateRefNumber(fastify.redis);
    const fmtTime = (mins: number) => {
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    };

    type BookingRow = typeof bookings.$inferSelect;
    type PaymentRow = typeof payments.$inferSelect;
    let createdRows: { booking: BookingRow; payment: PaymentRow }[] = [];
    try {
      createdRows = await db.transaction(async (tx) => {
        const out: { booking: BookingRow; payment: PaymentRow }[] = [];
        for (let i = 0; i < orderedPets.length; i++) {
          const pet = orderedPets[i];
          const slotTime = fmtTime(startMins + i * perPetDurationMins);
          const refNumber = `${baseRefNumber}/${i + 1}`;

          const [payment] = await tx.insert(payments).values({
            userId: req.user.sub,
            amountCentavos: perPetTotalCentavos,
            method: paymentMethod,
            status: "pending",
          }).returning();

          const [booking] = await tx.insert(bookings).values({
            refNumber,
            userId: req.user.sub,
            petId: pet.id,
            providerId: provider.id,
            serviceId,
            serviceIds: requestedServiceIds,
            staffId: staffId ?? null,
            scheduledDate: date,
            scheduledTime: slotTime,
            durationMins: perPetDurationMins,
            priceCentavos: perPetTotalCentavos,
            status: "pending",
            notes: notes ?? null,
            sharesCareRecords,
            paymentStatus: "unpaid",
            paymentId: payment.id,
          }).returning();

          await tx.update(payments).set({ bookingId: booking.id }).where(eq(payments.id, payment.id));
          out.push({ booking, payment });
        }
        return out;
      });
    } catch (err: any) {
      if (err?.code === "23505" && err?.constraint === "bookings_slot_unique") {
        return badRequest(reply, "That time slot was just taken. Please choose another.");
      }
      throw err;
    }

    // One aggregate notification covering the whole batch
    await db.insert(notifications).values({
      userId: req.user.sub,
      type: "booking",
      title: "Booking Requested",
      body: `Your booking at ${provider.name} (${baseRefNumber}) for ${petCount} ${petCount === 1 ? "pet" : "pets"} has been submitted.`,
      href: `/bookings`,
    });

    return reply.code(201).send({
      bookings: createdRows.map(({ booking, payment }) => ({
        booking: {
          ...booking,
          paymentId: payment.id,
          grossPriceCentavos: perPetGrossCentavos,
          discountCentavos: perPetDiscountCentavos,
        },
        payment: {
          id: payment.id,
          method: paymentMethod,
          amountCentavos: payment.amountCentavos,
          paymongoClientKey: null,
        },
      })),
      baseRefNumber,
    });
  });

  // GET /bookings?status=upcoming|completed|cancelled
  fastify.get("/", { preHandler: [fastify.authenticate] }, async (req) => {
    // Run auto-cancel for expired cash bookings before returning results

    const q = req.query as Record<string, string>;

    let statusFilter: string | undefined;
    if (q.status === "upcoming") statusFilter = "confirmed";
    else if (q.status === "completed") statusFilter = "completed";
    else if (q.status === "cancelled") statusFilter = "cancelled";

    const rows = await db
      .select({
        id: bookings.id,
        refNumber: bookings.refNumber,
        scheduledDate: bookings.scheduledDate,
        scheduledTime: bookings.scheduledTime,
        durationMins: bookings.durationMins,
        priceCentavos: bookings.priceCentavos,
        status: bookings.status,
        paymentStatus: bookings.paymentStatus,
        checkedInAt: bookings.checkedInAt,
        reservationPaid: bookings.reservationPaid,
        notes: bookings.notes,
        sharesCareRecords: bookings.sharesCareRecords,
        createdAt: bookings.createdAt,
        petName: pets.name,
        petSpecies: pets.species,
        providerName: providers.name,
        providerSlug: providers.slug,
        providerAddress: providers.address,
        serviceName: services.name,
        serviceCategory: services.category,
        staffName: staff.name,
      })
      .from(bookings)
      .innerJoin(pets, eq(bookings.petId, pets.id))
      .innerJoin(providers, eq(bookings.providerId, providers.id))
      .innerJoin(services, eq(bookings.serviceId, services.id))
      .leftJoin(staff, eq(bookings.staffId, staff.id))
      .where(
        statusFilter
          ? and(eq(bookings.userId, req.user.sub), eq(bookings.status, statusFilter))
          : eq(bookings.userId, req.user.sub)
      )
      .orderBy(desc(bookings.scheduledDate));

    return { bookings: rows };
  });

  // GET /bookings/:id
  fastify.get("/:id", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const { id } = req.params as { id: string };

    const [row] = await db
      .select({
        id: bookings.id,
        refNumber: bookings.refNumber,
        scheduledDate: bookings.scheduledDate,
        scheduledTime: bookings.scheduledTime,
        durationMins: bookings.durationMins,
        priceCentavos: bookings.priceCentavos,
        status: bookings.status,
        paymentStatus: bookings.paymentStatus,
        checkedInAt: bookings.checkedInAt,
        reservationPaid: bookings.reservationPaid,
        notes: bookings.notes,
        sharesCareRecords: bookings.sharesCareRecords,
        createdAt: bookings.createdAt,
        petName: pets.name,
        petSpecies: pets.species,
        petBreed: pets.breed,
        providerName: providers.name,
        providerSlug: providers.slug,
        providerAddress: providers.address,
        serviceName: services.name,
        serviceCategory: services.category,
        staffName: staff.name,
      })
      .from(bookings)
      .innerJoin(pets, eq(bookings.petId, pets.id))
      .innerJoin(providers, eq(bookings.providerId, providers.id))
      .innerJoin(services, eq(bookings.serviceId, services.id))
      .leftJoin(staff, eq(bookings.staffId, staff.id))
      .where(and(eq(bookings.id, id), eq(bookings.userId, req.user.sub)))
      .limit(1);

    if (!row) return notFound(reply, "Booking not found");

    // Attach shared care records if enabled
    let sharedCareRecords: typeof careRecords.$inferSelect[] = [];
    if (row.sharesCareRecords) {
      sharedCareRecords = await db.select().from(careRecords)
        .where(eq(careRecords.petId, (await db.select({ petId: bookings.petId }).from(bookings).where(eq(bookings.id, id)).limit(1))[0].petId))
        .orderBy(desc(careRecords.createdAt));
    }

    return { booking: { ...row, sharedCareRecords } };
  });

  // PATCH /bookings/:id/reschedule
  fastify.patch("/:id/reschedule", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      time: z.string().regex(/^\d{2}:\d{2}$/),
    }).safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const [booking] = await db.select().from(bookings)
      .where(and(eq(bookings.id, id), eq(bookings.userId, req.user.sub))).limit(1);
    if (!booking) return notFound(reply, "Booking not found");
    if (booking.status !== "confirmed") return forbidden(reply, "Only confirmed bookings can be rescheduled");

    const bookingDateTime = new Date(`${booking.scheduledDate}T${booking.scheduledTime}:00`);
    const hoursUntil = (bookingDateTime.getTime() - Date.now()) / (1000 * 60 * 60);
    if (hoursUntil < 24) return forbidden(reply, "Bookings cannot be rescheduled within 24 hours of the appointment");

    const newDate = new Date(body.data.date + "T00:00:00");
    const today = new Date(); today.setHours(0, 0, 0, 0);
    if (newDate < today) return badRequest(reply, "Reschedule date must be in the future");

    // Validate new slot is within shop hours
    const jsDay = new Date(body.data.date + "T00:00:00").getDay();
    const dayOfWeek = (jsDay + 6) % 7;
    const [shopHours] = await db.select().from(providerHours)
      .where(and(eq(providerHours.providerId, booking.providerId), eq(providerHours.dayOfWeek, dayOfWeek))).limit(1);
    if (!shopHours || !shopHours.open) return badRequest(reply, "The shop is closed on that day");

    const [blockedDate] = await db.select({ id: providerBlockedDates.id }).from(providerBlockedDates)
      .where(and(eq(providerBlockedDates.providerId, booking.providerId), eq(providerBlockedDates.date, body.data.date))).limit(1);
    if (blockedDate) return badRequest(reply, "The shop is not available on that date");

    const [openH, openM] = shopHours.openTime.split(":").map(Number);
    const [closeH, closeM] = shopHours.closeTime.split(":").map(Number);
    const [reqH, reqM] = body.data.time.split(":").map(Number);
    const reqTotal = reqH * 60 + reqM;
    if (reqTotal < openH * 60 + openM || reqTotal + booking.durationMins > closeH * 60 + closeM) {
      return badRequest(reply, "Requested time is outside the shop's operating hours");
    }

    // Check for conflicts at new slot (excluding this booking)
    const [conflict] = await db.select({ id: bookings.id }).from(bookings)
      .where(and(
        eq(bookings.providerId, booking.providerId),
        eq(bookings.scheduledDate, body.data.date),
        eq(bookings.scheduledTime, body.data.time),
        ne(bookings.status, "cancelled"),
        ne(bookings.id, id),
      )).limit(1);
    if (conflict) return badRequest(reply, "That time slot is already taken");

    let updated: typeof bookings.$inferSelect;
    try {
      [updated] = await db.update(bookings)
        .set({ scheduledDate: body.data.date, scheduledTime: body.data.time, updatedAt: new Date() })
        .where(eq(bookings.id, id))
        .returning();
    } catch (err: any) {
      if (err?.code === "23505" && err?.constraint === "bookings_slot_unique") {
        return badRequest(reply, "That time slot was just taken. Please choose another.");
      }
      throw err;
    }

    const [provider] = await db.select({ name: providers.name }).from(providers)
      .where(eq(providers.id, booking.providerId)).limit(1);
    await db.insert(notifications).values({
      userId: req.user.sub,
      type: "booking",
      title: "Booking Rescheduled",
      body: `Your booking at ${provider?.name ?? "the shop"} (${booking.refNumber}) has been moved to ${body.data.date} at ${body.data.time}.`,
      href: `/bookings`,
    });

    // Realtime ping to the provider so their schedule view updates without a refresh.
    // (No provider-side notifications table yet — socket-only for now.)
    fastify.io.of("/provider").to(`provider:${booking.providerId}`).emit("booking:rescheduled", {
      bookingId: booking.id,
      refNumber: booking.refNumber,
      from: { date: booking.scheduledDate, time: booking.scheduledTime },
      to: { date: body.data.date, time: body.data.time },
    });

    return { booking: updated };
  });

  // PATCH /bookings/:id/cancel
  fastify.patch("/:id/cancel", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const { id } = req.params as { id: string };

    // Parse optional cancellation reason from body
    const cancelBody = z.object({ cancellationReason: z.string().optional() }).safeParse(req.body);
    if (!cancelBody.success) return badRequest(reply, cancelBody.error.message);

    const [booking] = await db.select().from(bookings)
      .where(and(eq(bookings.id, id), eq(bookings.userId, req.user.sub))).limit(1);
    if (!booking) return notFound(reply, "Booking not found");
    if (booking.status === "completed") return forbidden(reply, "Cannot cancel a completed booking");
    if (booking.status === "cancelled") return badRequest(reply, "Booking already cancelled");

    // Enforce 24-hour cancellation window
    const bookingDateTime = new Date(`${booking.scheduledDate}T${booking.scheduledTime}:00`);
    const hoursUntilBooking = (bookingDateTime.getTime() - Date.now()) / (1000 * 60 * 60);
    if (hoursUntilBooking < 24) return forbidden(reply, "Bookings cannot be cancelled within 24 hours of the appointment");

    const wasPaid = booking.paymentStatus === "paid";
    const cancellationReason = cancelBody.data.cancellationReason ?? null;

    // Determine refund amount: full price minus a processing fee (configured via platform_settings)
    let refundCentavos = booking.priceCentavos;
    if (wasPaid) {
      const [settings] = await db.select({ feeBps: platformSettings.cancellationFeeBps })
        .from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
      const feeBps = settings?.feeBps ?? 500; // default 5% processing fee
      const feeCentavos = Math.round(booking.priceCentavos * feeBps / 10000);
      refundCentavos = booking.priceCentavos - feeCentavos;
    }

    const [updated] = await db.update(bookings)
      .set({
        status: "cancelled",
        paymentStatus: wasPaid ? "refunded" : booking.paymentStatus,
        updatedAt: new Date(),
      })
      .where(eq(bookings.id, id))
      .returning();

    // Mark payment record as refunded so it shows correctly in history
    if (wasPaid && booking.paymentId) {
      await db.update(payments)
        .set({ status: "refunded", updatedAt: new Date() })
        .where(eq(payments.id, booking.paymentId));

      // Queue a real refund for admin to settle out-of-band. The PayMongo refund API
      // isn't wired up yet — this row is the source of truth for what needs paying back.
      await db.insert(refundsPending).values({
        bookingId: booking.id,
        paymentId: booking.paymentId,
        userId: req.user.sub,
        amountCentavos: refundCentavos,
        reason: cancellationReason
          ? `consumer_cancelled:${cancellationReason}`
          : "consumer_cancelled",
      });
    }

    await db.insert(notifications).values({
      userId: req.user.sub,
      type: "booking",
      title: "Booking Cancelled",
      body: wasPaid
        ? `Your booking ${booking.refNumber} has been cancelled. A refund of \u20b1${(refundCentavos / 100).toLocaleString()} has been initiated.`
        : `Your booking ${booking.refNumber} has been cancelled.`,
      href: `/bookings`,
    });

    fastify.io.of("/provider").to(`provider:${booking.providerId}`).emit("booking:cancelled", {
      bookingId: booking.id,
      refNumber: booking.refNumber,
      reason: cancellationReason,
    });

    return { booking: updated };
  });
};
