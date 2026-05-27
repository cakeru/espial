import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { eq, and, desc, isNull, count } from "drizzle-orm";
import { db } from "../../../db";
import { pets, petVaccinations, petWeightHistory, petPhotos, careRecords, providers, bookings, services, staff } from "../../../db/schema";
import { badRequest, notFound, forbidden, conflict } from "../../../utils/errors";
import { saveFile, deleteFileByUrl } from "../../../services/local-storage";
import { validateImageUpload, UploadError } from "../../../utils/images";

const createPetBody = z.object({
  name: z.string().min(1),
  breed: z.string().min(1),
  species: z.enum(["dog", "cat", "rabbit", "bird", "reptile", "small_mammal", "other"]),
  gender: z.enum(["male", "female"]),
  ageYears: z.number().min(0).max(100).optional(),
  weightKg: z.number().min(0).max(999).optional(),
  coatType: z.string().optional(),
  traits: z.array(z.string()).optional(),
  birthday: z.string().optional(),
  microchipId: z.string().optional(),
  insurance: z.string().optional(),
  vetClinicName: z.string().optional(),
  vetClinicPhone: z.string().optional(),
  groomingNotes: z.object({
    sensitivity: z.string(),
    preferredStyle: z.string(),
    temperament: z.string(),
    groomerNotes: z.string(),
  }).optional(),
  allergies: z.array(z.string()).optional(),
  medicalConditions: z.array(z.string()).optional(),
  pastSurgeries: z.array(z.string()).optional(),
  dietaryNotes: z.string().optional(),
});

const updatePetBody = createPetBody.partial().extend({
  imageUrl: z.string().url().optional(),
});

const weightBody = z.object({
  weightKg: z.number().positive(),
  recordedAt: z.string().optional(),
});

const vaccinationBody = z.object({
  name: z.string().min(1),
  date: z.string(),
  nextDue: z.string().optional(),
  status: z.enum(["current", "due_soon", "overdue"]),
});

export const consumerPetRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /pets — hides archived pets from the user's active list
  fastify.get("/", { preHandler: [fastify.authenticate] }, async (req) => {
    const rows = await db.select().from(pets)
      .where(and(eq(pets.userId, req.user.sub), isNull(pets.archivedAt)));
    return { pets: rows };
  });

  // POST /pets
  fastify.post("/", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const body = createPetBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const { ageYears, weightKg, ...rest } = body.data;
    const [pet] = await db.insert(pets).values({
      ...rest,
      userId: req.user.sub,
      traits: body.data.traits ?? [],
      allergies: body.data.allergies ?? [],
      medicalConditions: body.data.medicalConditions ?? [],
      pastSurgeries: body.data.pastSurgeries ?? [],
      ageYears: ageYears != null ? String(ageYears) : undefined,
      weightKg: weightKg != null ? String(weightKg) : undefined,
    }).returning();
    return reply.code(201).send({ pet });
  });

  // GET /pets/:id
  fastify.get("/:id", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [pet] = await db.select().from(pets)
      .where(and(eq(pets.id, id), eq(pets.userId, req.user.sub))).limit(1);
    if (!pet) return notFound(reply, "Pet not found");

    const [vaccinations, weightHistory, photos, care, completedBookings] = await Promise.all([
      db.select().from(petVaccinations).where(eq(petVaccinations.petId, id)),
      db.select().from(petWeightHistory).where(eq(petWeightHistory.petId, id)),
      db.select().from(petPhotos).where(eq(petPhotos.petId, id)),
      // Rich care records filed by the provider, with provider name joined
      db.select({
        id: careRecords.id,
        bookingId: careRecords.bookingId,
        petId: careRecords.petId,
        type: careRecords.type,
        summary: careRecords.summary,
        attendantName: careRecords.attendantName,
        attendantRole: careRecords.attendantRole,
        servicesPerformed: careRecords.servicesPerformed,
        productsUsed: careRecords.productsUsed,
        notes: careRecords.notes,
        nextRecommended: careRecords.nextRecommended,
        photoUrls: careRecords.photoUrls,
        weightKg: careRecords.weightKg,
        mood: careRecords.mood,
        healthFlags: careRecords.healthFlags,
        productRecommendations: careRecords.productRecommendations,
        temperature: careRecords.temperature,
        heartRate: careRecords.heartRate,
        respiratoryRate: careRecords.respiratoryRate,
        bcs: careRecords.bcs,
        assessment: careRecords.assessment,
        diagnosis: careRecords.diagnosis,
        medications: careRecords.medications,
        vaccinations: careRecords.vaccinations,
        diagnosticTests: careRecords.diagnosticTests,
        followUp: careRecords.followUp,
        alertNotes: careRecords.alertNotes,
        createdAt: careRecords.createdAt,
        providerName: providers.name,
      })
        .from(careRecords)
        .innerJoin(providers, eq(careRecords.providerId, providers.id))
        .where(eq(careRecords.petId, id))
        .orderBy(desc(careRecords.createdAt)),
      // Completed bookings that have no care record yet — shown as basic entries
      db.select({
        id: bookings.id,
        bookingId: bookings.id,
        petId: bookings.petId,
        scheduledDate: bookings.scheduledDate,
        notes: bookings.notes,
        serviceName: services.name,
        serviceCategory: services.category,
        providerName: providers.name,
        staffName: staff.name,
        staffRole: staff.role,
      })
        .from(bookings)
        .innerJoin(services, eq(bookings.serviceId, services.id))
        .innerJoin(providers, eq(bookings.providerId, providers.id))
        .leftJoin(staff, eq(bookings.staffId, staff.id))
        .leftJoin(careRecords, eq(careRecords.bookingId, bookings.id))
        .where(and(
          eq(bookings.petId, id),
          eq(bookings.status, "completed"),
          isNull(careRecords.id),
        ))
        .orderBy(desc(bookings.scheduledDate)),
    ]);

    // Shape basic booking entries to match the care record response structure
    const bookingEntries = completedBookings.map((b) => ({
      id: b.id,
      bookingId: b.bookingId,
      petId: b.petId,
      type: b.serviceCategory === "vet" ? "vet" : "grooming",
      summary: b.serviceName,
      attendantName: b.staffName ?? null,
      attendantRole: b.staffRole ?? null,
      servicesPerformed: [b.serviceName],
      productsUsed: [] as string[],
      notes: b.notes ?? null,
      nextRecommended: null,
      // Convert date string "YYYY-MM-DD" to a timestamp so the frontend formats it uniformly
      createdAt: new Date(`${b.scheduledDate}T12:00:00.000Z`),
      providerName: b.providerName,
    }));

    // Merge: real care records first, then basic booking entries; sort all by date descending
    const allCareRecords = [...care, ...bookingEntries].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return { pet: { ...pet, vaccinations, weightHistory, photos: photos.map(p => ({ id: p.id, url: p.url })), careRecords: allCareRecords } };
  });

  // PUT /pets/:id
  fastify.put("/:id", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = updatePetBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const [existing] = await db.select().from(pets)
      .where(and(eq(pets.id, id), eq(pets.userId, req.user.sub))).limit(1);
    if (!existing) return notFound(reply, "Pet not found");
    if (existing.archivedAt) return conflict(reply, "This pet has been removed and can't be edited.");

    const { ageYears: updAgeYears, weightKg: updWeightKg, ...restUpdate } = body.data;
    const [pet] = await db.update(pets).set({
      ...restUpdate,
      ageYears: updAgeYears != null ? String(updAgeYears) : undefined,
      weightKg: updWeightKg != null ? String(updWeightKg) : undefined,
      updatedAt: new Date(),
    }).where(and(eq(pets.id, id), eq(pets.userId, req.user.sub))).returning();
    return { pet };
  });

  // DELETE /pets/:id — hard-deletes if the pet has no bookings, otherwise soft-deletes (archives)
  // so the provider's booking history stays intact.
  fastify.delete("/:id", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [existing] = await db.select().from(pets)
      .where(and(eq(pets.id, id), eq(pets.userId, req.user.sub))).limit(1);
    if (!existing) return notFound(reply, "Pet not found");

    const [{ value: bookingCount }] = await db.select({ value: count() }).from(bookings).where(eq(bookings.petId, id));
    if (bookingCount > 0) {
      await db.update(pets).set({ archivedAt: new Date(), updatedAt: new Date() })
        .where(eq(pets.id, id));
    } else {
      await db.delete(pets).where(eq(pets.id, id));
    }
    return reply.code(204).send();
  });

  // POST /pets/:id/weight
  fastify.post("/:id/weight", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = weightBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const [existing] = await db.select().from(pets)
      .where(and(eq(pets.id, id), eq(pets.userId, req.user.sub))).limit(1);
    if (!existing) return notFound(reply, "Pet not found");
    if (existing.archivedAt) return conflict(reply, "This pet has been removed.");

    const [entry] = await db.insert(petWeightHistory).values({
      petId: id,
      weightKg: String(body.data.weightKg),
      recordedAt: body.data.recordedAt ?? new Date().toISOString().slice(0, 10),
    }).returning();
    return reply.code(201).send({ entry });
  });

  // POST /pets/:id/vaccinations
  fastify.post("/:id/vaccinations", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = vaccinationBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const [existing] = await db.select().from(pets)
      .where(and(eq(pets.id, id), eq(pets.userId, req.user.sub))).limit(1);
    if (!existing) return notFound(reply, "Pet not found");
    if (existing.archivedAt) return conflict(reply, "This pet has been removed.");

    const [vaccination] = await db.insert(petVaccinations).values({ petId: id, ...body.data }).returning();
    return reply.code(201).send({ vaccination });
  });

  // POST /pets/:id/photos/upload — direct multipart upload, stored locally
  fastify.post("/:id/photos/upload", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [existing] = await db.select().from(pets)
      .where(and(eq(pets.id, id), eq(pets.userId, req.user.sub))).limit(1);
    if (!existing) return notFound(reply, "Pet not found");
    if (existing.archivedAt) return conflict(reply, "This pet has been removed.");

    let ext: "jpg" | "png" | "webp";
    let buffer: Buffer;
    try {
      ({ ext, buffer } = await validateImageUpload(await req.file()));
    } catch (err) {
      if (err instanceof UploadError) return badRequest(reply, err.message);
      throw err;
    }
    const key = `pets/${id}/${Date.now()}.${ext}`;
    const fileUrl = await saveFile(key, buffer);

    await db.insert(petPhotos).values({ petId: id, url: fileUrl });
    await db.update(pets).set({ imageUrl: fileUrl, updatedAt: new Date() }).where(eq(pets.id, id));

    return { fileUrl };
  });

  // DELETE /pets/:id/photos/:photoId
  fastify.delete("/:id/photos/:photoId", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const { id, photoId } = req.params as { id: string; photoId: string };

    const [existing] = await db.select().from(pets)
      .where(and(eq(pets.id, id), eq(pets.userId, req.user.sub))).limit(1);
    if (!existing) return notFound(reply, "Pet not found");
    if (existing.archivedAt) return conflict(reply, "This pet has been removed.");

    const [photo] = await db.select().from(petPhotos)
      .where(and(eq(petPhotos.id, photoId), eq(petPhotos.petId, id))).limit(1);
    if (!photo) return notFound(reply, "Photo not found");

    await db.delete(petPhotos).where(eq(petPhotos.id, photoId));

    // If this was the pet's profile image, clear it so the page falls back to the placeholder.
    if (existing.imageUrl === photo.url) {
      await db.update(pets).set({ imageUrl: null, updatedAt: new Date() }).where(eq(pets.id, id));
    }

    await deleteFileByUrl(photo.url);

    return reply.code(204).send();
  });
};
