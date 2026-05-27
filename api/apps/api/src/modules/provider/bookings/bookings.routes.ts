import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { eq, and, desc } from "drizzle-orm";
import { randomBytes } from "crypto";
import { db } from "../../../db";
import { bookings, pets, users, services, staff, careRecords, providers, notifications, payments, refundsPending } from "../../../db/schema";
import { badRequest, notFound, forbidden } from "../../../utils/errors";
import { generateRefNumber } from "../../../utils/ref-number";
import { chatWithDeepSeek } from "../../../services/deepseek";

const updateBody = z.object({
  status: z.enum(["confirmed", "completed", "cancelled", "rejected"]).optional(),
  staffId: z.string().uuid().nullable().optional(),
  cancellationReason: z.string().optional(),
});

const careRecordBody = z.object({
  type: z.enum(["grooming", "vet"]),
  summary: z.string().min(1),
  attendantName: z.string().min(1),
  attendantRole: z.string().min(1),
  servicesPerformed: z.array(z.string()),
  productsUsed: z.array(z.string()).default([]),
  notes: z.string().optional(),
  nextRecommended: z.string().optional(),
  photoUrls: z.array(z.string()).optional(),
  weightKg: z.string().optional(),
  mood: z.string().optional(),
  healthFlags: z.any().optional(),
  productRecommendations: z.array(z.string()).optional(),
  temperature: z.string().optional(),
  heartRate: z.string().optional(),
  respiratoryRate: z.string().optional(),
  bcs: z.string().optional(),
  assessment: z.string().optional(),
  diagnosis: z.string().optional(),
  medications: z.any().optional(),
  vaccinations: z.any().optional(),
  diagnosticTests: z.any().optional(),
  followUp: z.string().optional(),
  alertNotes: z.string().optional(),
});

const careRecordPatchBody = careRecordBody.partial();

const createBookingBody = z.object({
  petName: z.string().min(1),
  petSpecies: z.enum(["dog", "cat"]),
  petBreed: z.string(),
  petGender: z.enum(["male", "female"]),
  petAge: z.string(),
  petWeight: z.string(),
  ownerName: z.string().min(1),
  ownerPhone: z.string().min(1),
  ownerEmail: z.string().email(),
  serviceId: z.string().uuid(),
  staffId: z.string().uuid().optional(),
  date: z.string(),
  time: z.string(),
  notes: z.string().optional(),
  // "cash" = pay on arrival (booking confirmed immediately, marked unpaid).
  // "invoice" = customer will be sent a payment link (booking sits as pending until paid).
  paymentMethod: z.enum(["cash", "invoice"]).default("cash"),
});

export const providerBookingRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /portal/v1/bookings?status=&date=&staffId=
  fastify.get("/", { preHandler: [fastify.authenticateProvider] }, async (req) => {
    const q = req.query as Record<string, string>;
    const providerId = req.user.providerId!;

    let query = db
      .select({
        id: bookings.id,
        refNumber: bookings.refNumber,
        scheduledDate: bookings.scheduledDate,
        scheduledTime: bookings.scheduledTime,
        durationMins: bookings.durationMins,
        priceCentavos: bookings.priceCentavos,
        status: bookings.status,
        paymentStatus: bookings.paymentStatus,
        notes: bookings.notes,
        sharesCareRecords: bookings.sharesCareRecords,
        createdAt: bookings.createdAt,
        petName: pets.name,
        petSpecies: pets.species,
        petBreed: pets.breed,
        ownerName: users.name,
        ownerPhone: users.email, // phone not on users table yet — use email as placeholder
        serviceName: services.name,
        serviceCategory: services.category,
        staffName: staff.name,
        staffId: bookings.staffId,
      })
      .from(bookings)
      .innerJoin(pets, eq(bookings.petId, pets.id))
      .innerJoin(users, eq(bookings.userId, users.id))
      .innerJoin(services, eq(bookings.serviceId, services.id))
      .leftJoin(staff, eq(bookings.staffId, staff.id))
      .where(
        and(
          eq(bookings.providerId, providerId),
          q.status ? eq(bookings.status, q.status) : undefined,
          q.date ? eq(bookings.scheduledDate, q.date) : undefined,
          q.staffId ? eq(bookings.staffId, q.staffId) : undefined,
        )
      )
      .orderBy(desc(bookings.scheduledDate));

    return { bookings: await query };
  });

  // POST /portal/v1/bookings — manual booking entry
  fastify.post("/", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const body = createBookingBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const providerId = req.user.providerId!;
    const [service] = await db.select().from(services)
      .where(and(eq(services.id, body.data.serviceId), eq(services.providerId, providerId))).limit(1);
    if (!service) return notFound(reply, "Service not found");

    const d = body.data;
    const refNumber = await generateRefNumber(fastify.redis);

    // Find or create a guest user record for the walk-in client
    const [existingUser] = await db.select().from(users)
      .where(eq(users.email, d.ownerEmail)).limit(1);

    let clientUser = existingUser;
    if (!clientUser) {
      // Guest accounts get a random placeholder hash — they cannot log in until they claim the account
      const [newUser] = await db.insert(users).values({
        name: d.ownerName,
        email: d.ownerEmail,
        passwordHash: randomBytes(32).toString("hex"),
        verified: false,
      }).returning();
      clientUser = newUser;
    }

    // Fast-path conflict check before creating a pet for nothing.
    const [slotConflict] = await db.select({ id: bookings.id }).from(bookings)
      .where(and(
        eq(bookings.providerId, providerId),
        eq(bookings.scheduledDate, d.date),
        eq(bookings.scheduledTime, d.time),
      )).limit(1);
    if (slotConflict) return badRequest(reply, "That time slot is already taken");

    // Create a pet record linked to this client
    const [pet] = await db.insert(pets).values({
      userId: clientUser.id,
      name: d.petName,
      species: d.petSpecies,
      breed: d.petBreed,
      gender: d.petGender,
      ageYears: d.petAge || null,
      weightKg: d.petWeight || null,
    }).returning();

    let booking: typeof bookings.$inferSelect;
    try {
      [booking] = await db.insert(bookings).values({
        refNumber,
        userId: clientUser.id,
        petId: pet.id,
        providerId,
        serviceId: d.serviceId,
        staffId: d.staffId ?? null,
        scheduledDate: d.date,
        scheduledTime: d.time,
        durationMins: service.durationMins,
        priceCentavos: service.priceCentavos,
        // Cash bookings are confirmed immediately (provider will collect on arrival).
        // Invoice bookings remain "pending" until the customer pays the link, matching
        // how consumer-side non-cash bookings flow.
        status: d.paymentMethod === "cash" ? "confirmed" : "pending",
        notes: d.notes ?? null,
        sharesCareRecords: false,
        paymentStatus: "unpaid",
      }).returning();
    } catch (err: any) {
      if (err?.code === "23505" && err?.constraint === "bookings_slot_unique") {
        return badRequest(reply, "That time slot was just taken. Please choose another.");
      }
      throw err;
    }

    return reply.code(201).send({ booking });
  });

  // GET /portal/v1/bookings/:id
  fastify.get("/:id", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const providerId = req.user.providerId!;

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
        notes: bookings.notes,
        sharesCareRecords: bookings.sharesCareRecords,
        petName: pets.name,
        petSpecies: pets.species,
        petBreed: pets.breed,
        petGender: pets.gender,
        petAge: pets.ageYears,
        petWeight: pets.weightKg,
        petCoatType: pets.coatType,
        petGroomingNotes: pets.groomingNotes,
        ownerName: users.name,
        ownerEmail: users.email,
        serviceName: services.name,
        serviceCategory: services.category,
        staffName: staff.name,
        staffRole: staff.role,
        staffId: bookings.staffId,
        petId: bookings.petId,
      })
      .from(bookings)
      .innerJoin(pets, eq(bookings.petId, pets.id))
      .innerJoin(users, eq(bookings.userId, users.id))
      .innerJoin(services, eq(bookings.serviceId, services.id))
      .leftJoin(staff, eq(bookings.staffId, staff.id))
      .where(and(eq(bookings.id, id), eq(bookings.providerId, providerId)))
      .limit(1);

    if (!row) return notFound(reply, "Booking not found");

    // Check if a care record has already been filed for this booking
    const [existingCareRecord] = await db.select()
      .from(careRecords)
      .where(eq(careRecords.bookingId, id))
      .limit(1);

    // Shared care records from pet history (other providers)
    let sharedCareRecords: typeof careRecords.$inferSelect[] = [];
    if (row.sharesCareRecords) {
      sharedCareRecords = await db.select().from(careRecords)
        .where(eq(careRecords.petId, row.petId))
        .orderBy(desc(careRecords.createdAt));
    }

    return { booking: { ...row, hasCareRecord: !!existingCareRecord, careRecord: existingCareRecord ?? null, sharedCareRecords } };
  });

  // PATCH /portal/v1/bookings/:id — update status and/or staff assignment
  fastify.patch("/:id", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = updateBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const providerId = req.user.providerId!;
    const [booking] = await db.select().from(bookings)
      .where(and(eq(bookings.id, id), eq(bookings.providerId, providerId))).limit(1);
    if (!booking) return notFound(reply, "Booking not found");

    // Verify assigned staff belongs to this provider (prevents cross-provider staff assignment)
    if (body.data.staffId) {
      const [member] = await db.select({ id: staff.id }).from(staff)
        .where(and(eq(staff.id, body.data.staffId), eq(staff.providerId, providerId))).limit(1);
      if (!member) return badRequest(reply, "Staff member not found");
    }

    // If the provider is cancelling/rejecting a paid booking, queue a refund and flip
    // the payment record to refunded — the customer expects their money back.
    const isTerminating = body.data.status === "cancelled" || body.data.status === "rejected";
    const wasPaid = booking.paymentStatus === "paid";
    const setBlock: Partial<typeof bookings.$inferInsert> = {
      ...(body.data.status ? { status: body.data.status } : {}),
      ...("staffId" in body.data ? { staffId: body.data.staffId } : {}),
      updatedAt: new Date(),
    };
    if (isTerminating && wasPaid) {
      setBlock.paymentStatus = "refunded";
    }

    const [updated] = await db.update(bookings)
      .set(setBlock)
      .where(and(eq(bookings.id, id), eq(bookings.providerId, providerId)))
      .returning();

    if (isTerminating && wasPaid && booking.paymentId) {
      await db.update(payments)
        .set({ status: "refunded", updatedAt: new Date() })
        .where(eq(payments.id, booking.paymentId));
      await db.insert(refundsPending).values({
        bookingId: booking.id,
        paymentId: booking.paymentId,
        userId: booking.userId,
        amountCentavos: booking.priceCentavos,
        reason: body.data.status === "rejected"
          ? `provider_rejected${body.data.cancellationReason ? `:${body.data.cancellationReason}` : ""}`
          : `provider_cancelled${body.data.cancellationReason ? `:${body.data.cancellationReason}` : ""}`,
      });
    }

    // Notify consumer on rejection/cancellation
    if (isTerminating) {
      const [provider] = await db.select({ name: providers.name }).from(providers)
        .where(eq(providers.id, providerId)).limit(1);
      const action = body.data.status === "rejected" ? "rejected" : "cancelled";
      await db.insert(notifications).values({
        userId: booking.userId,
        type: "booking",
        title: action === "rejected" ? "Booking Rejected" : "Booking Cancelled",
        body: wasPaid
          ? `Your booking ${booking.refNumber} at ${provider?.name ?? "the shop"} was ${action}. A refund has been initiated.`
          : `Your booking ${booking.refNumber} at ${provider?.name ?? "the shop"} was ${action}. Please choose another time or sanctuary.`,
        href: `/bookings`,
      });
    }

    return { booking: updated };
  });

  // POST /portal/v1/bookings/:id/care-record
  fastify.post("/:id/care-record", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = careRecordBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const providerId = req.user.providerId!;
    const [booking] = await db.select().from(bookings)
      .where(and(eq(bookings.id, id), eq(bookings.providerId, providerId))).limit(1);
    if (!booking) return notFound(reply, "Booking not found");
    if (booking.status !== "confirmed" && booking.status !== "completed")
      return forbidden(reply, "Booking must be confirmed or completed to log a care record");

    const careRecordValues = {
      bookingId: id,
      petId: booking.petId,
      providerId,
      type: body.data.type,
      summary: body.data.summary,
      attendantName: body.data.attendantName,
      attendantRole: body.data.attendantRole,
      servicesPerformed: body.data.servicesPerformed,
      productsUsed: body.data.productsUsed,
      notes: body.data.notes ?? null,
      nextRecommended: body.data.nextRecommended ?? null,
      photoUrls: body.data.photoUrls ?? [],
      weightKg: body.data.weightKg ?? null,
      mood: body.data.mood ?? null,
      healthFlags: body.data.healthFlags ?? {},
      productRecommendations: body.data.productRecommendations ?? [],
      temperature: body.data.temperature ?? null,
      heartRate: body.data.heartRate ?? null,
      respiratoryRate: body.data.respiratoryRate ?? null,
      bcs: body.data.bcs ?? null,
      assessment: body.data.assessment ?? null,
      diagnosis: body.data.diagnosis ?? null,
      medications: body.data.medications ?? [],
      vaccinations: body.data.vaccinations ?? [],
      diagnosticTests: body.data.diagnosticTests ?? [],
      followUp: body.data.followUp ?? null,
      alertNotes: body.data.alertNotes ?? null,
    };

    let record: typeof careRecords.$inferSelect;

    if (booking.status === "confirmed") {
      // Mark as completed and file the care record atomically
      await db.transaction(async (tx) => {
        await tx.update(bookings)
          .set({ status: "completed", updatedAt: new Date() })
          .where(eq(bookings.id, id));
        [record] = await tx.insert(careRecords).values(careRecordValues).returning();
      });
    } else {
      [record] = await db.insert(careRecords).values(careRecordValues).returning();
    }

    return reply.code(201).send({ careRecord: record! });
  });

  // PATCH /portal/v1/bookings/:id/care-record — edit an existing care record
  fastify.patch("/:id/care-record", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = careRecordPatchBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const providerId = req.user.providerId!;
    const [existing] = await db.select({ id: careRecords.id })
      .from(careRecords)
      .innerJoin(bookings, eq(careRecords.bookingId, bookings.id))
      .where(and(eq(careRecords.bookingId, id), eq(bookings.providerId, providerId)))
      .limit(1);
    if (!existing) return notFound(reply, "Care record not found");

    const [updated] = await db.update(careRecords)
      .set({
        ...(body.data.type !== undefined ? { type: body.data.type } : {}),
        ...(body.data.summary !== undefined ? { summary: body.data.summary } : {}),
        ...(body.data.attendantName !== undefined ? { attendantName: body.data.attendantName } : {}),
        ...(body.data.attendantRole !== undefined ? { attendantRole: body.data.attendantRole } : {}),
        ...(body.data.servicesPerformed !== undefined ? { servicesPerformed: body.data.servicesPerformed } : {}),
        ...(body.data.productsUsed !== undefined ? { productsUsed: body.data.productsUsed } : {}),
        ...(body.data.notes !== undefined ? { notes: body.data.notes || null } : {}),
        ...(body.data.nextRecommended !== undefined ? { nextRecommended: body.data.nextRecommended || null } : {}),
        ...(body.data.photoUrls !== undefined ? { photoUrls: body.data.photoUrls || [] } : {}),
        ...(body.data.weightKg !== undefined ? { weightKg: body.data.weightKg || null } : {}),
        ...(body.data.mood !== undefined ? { mood: body.data.mood || null } : {}),
        ...(body.data.healthFlags !== undefined ? { healthFlags: body.data.healthFlags || {} } : {}),
        ...(body.data.productRecommendations !== undefined ? { productRecommendations: body.data.productRecommendations || [] } : {}),
        ...(body.data.temperature !== undefined ? { temperature: body.data.temperature || null } : {}),
        ...(body.data.heartRate !== undefined ? { heartRate: body.data.heartRate || null } : {}),
        ...(body.data.respiratoryRate !== undefined ? { respiratoryRate: body.data.respiratoryRate || null } : {}),
        ...(body.data.bcs !== undefined ? { bcs: body.data.bcs || null } : {}),
        ...(body.data.assessment !== undefined ? { assessment: body.data.assessment || null } : {}),
        ...(body.data.diagnosis !== undefined ? { diagnosis: body.data.diagnosis || null } : {}),
        ...(body.data.medications !== undefined ? { medications: body.data.medications || [] } : {}),
        ...(body.data.vaccinations !== undefined ? { vaccinations: body.data.vaccinations || [] } : {}),
        ...(body.data.diagnosticTests !== undefined ? { diagnosticTests: body.data.diagnosticTests || [] } : {}),
        ...(body.data.followUp !== undefined ? { followUp: body.data.followUp || null } : {}),
        ...(body.data.alertNotes !== undefined ? { alertNotes: body.data.alertNotes || null } : {}),
      })
      .where(eq(careRecords.id, existing.id))
      .returning();

    return { careRecord: updated };
  });

  // POST /portal/v1/bookings/:id/suggestions — AI-powered care suggestions
  fastify.post("/:id/suggestions", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const providerId = req.user.providerId!;

    const [row] = await db.select({
      id: bookings.id,
      petName: pets.name,
      petSpecies: pets.species,
      petBreed: pets.breed,
      serviceName: services.name,
      serviceCategory: services.category,
      sharesCareRecords: bookings.sharesCareRecords,
    })
      .from(bookings)
      .innerJoin(pets, eq(bookings.petId, pets.id))
      .innerJoin(services, eq(bookings.serviceId, services.id))
      .where(and(eq(bookings.id, id), eq(bookings.providerId, providerId)))
      .limit(1);

    if (!row) return notFound(reply, "Booking not found");

    // Fetch shared care records
    let history: typeof careRecords.$inferSelect[] = [];
    if (row.sharesCareRecords) {
      history = await db.select().from(careRecords)
        .where(eq(careRecords.petId, (await db.select({ petId: bookings.petId }).from(bookings).where(eq(bookings.id, id)).limit(1))[0].petId))
        .orderBy(desc(careRecords.createdAt));
    }

    const systemPrompt = `You are a pet care expert assistant helping a professional groomer or veterinarian prepare for an appointment.
Based on the pet's care history and the current service being booked, provide:
1. A brief summary of the pet's care patterns
2. Key things to watch for or prepare before the visit
3. Specific recommendations tailored to this visit
4. Any red flags or health concerns from the history

Keep it concise, actionable, and professional. Use bullet points.`;

    const historyText = history.length > 0
      ? history.map((r) =>
          `- ${(String(r.createdAt).split("T")[0] || "Unknown date") ?? "Unknown date"}: ${r.summary} (${r.attendantName}, ${r.attendantRole}). Services: ${r.servicesPerformed?.join(", ") ?? "none"}. Products: ${r.productsUsed?.join(", ") ?? "none"}. Notes: ${r.notes ?? "none"}. Next recommended: ${r.nextRecommended ?? "none"}.`
        ).join("\n")
      : "No previous care records available.";

    const prompt = `Pet: ${row.petName} (${row.petSpecies}, ${row.petBreed ?? "unknown breed"})
Current Service: ${row.serviceName} (${row.serviceCategory ?? "general"})

Care History:
${historyText}

Based on the above, what should the provider know and prepare for this visit?`;

    const suggestions = await chatWithDeepSeek(
      [{ role: "user", content: prompt }],
      systemPrompt
    );

    return { suggestions };
  });
};
