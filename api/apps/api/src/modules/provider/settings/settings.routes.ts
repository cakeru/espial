import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { eq, sql, and, ne } from "drizzle-orm";
import { db } from "../../../db";
import { providers, providerHours, providerPayoutSettings, providerNotificationPrefs, providerBlockedDates } from "../../../db/schema";
import { badRequest, notFound } from "../../../utils/errors";
import { saveFile } from "../../../services/local-storage";
import { validateImageUpload, UploadError } from "../../../utils/images";

const profileBody = z.object({
  name: z.string().min(1).optional(),
  slug: z.string().min(3).max(60).regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers and hyphens").optional(),
  contact: z.string().optional(),
  address: z.string().optional(),
  description: z.string().optional(),
  type: z.enum(["Grooming", "Boarding", "Therapy", "Training", "Veterinary"]).optional(),
  amenities: z.array(z.string()).optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
});

const hoursBody = z.object({
  hours: z.array(z.object({
    dayOfWeek: z.number().int().min(0).max(6),
    open: z.boolean(),
    openTime: z.string(),
    closeTime: z.string(),
  })),
});

const payoutBody = z.object({
  method: z.enum(["gcash", "maya", "bank_transfer", "cash"]),
  schedule: z.enum(["weekly", "bimonthly", "monthly"]).optional(),
  mobileNumber: z.string().optional(),
  bankName: z.string().optional(),
  accountNumber: z.string().optional(),
  accountName: z.string().optional(),
});

const notifBody = z.object({
  newBookings: z.boolean().optional(),
  cancellations: z.boolean().optional(),
  dailyDigest: z.boolean().optional(),
  weeklyRevenue: z.boolean().optional(),
  staffReminders: z.boolean().optional(),
});

export const providerSettingsRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /portal/v1/settings — all settings combined
  fastify.get("/", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const providerId = req.user.providerId!;
    const [provider] = await db.select().from(providers).where(eq(providers.id, providerId)).limit(1);
    if (!provider) return notFound(reply, "Provider not found");

    const [hours, payout, notifs] = await Promise.all([
      db.select().from(providerHours).where(eq(providerHours.providerId, providerId)),
      db.select().from(providerPayoutSettings).where(eq(providerPayoutSettings.providerId, providerId)).limit(1),
      db.select().from(providerNotificationPrefs).where(eq(providerNotificationPrefs.providerId, providerId)).limit(1),
    ]);

    return {
      profile: {
        id: provider.id, name: provider.name, slug: provider.slug, type: provider.type,
        ownerName: provider.ownerName, email: provider.email,
        contact: provider.contact, address: provider.address, description: provider.description,
        imageUrl: provider.imageUrl ?? null,
        galleryImages: provider.galleryImages ?? [],
        lat: provider.lat ?? null,
        lng: provider.lng ?? null,
      },
      hours,
      payoutSettings: payout[0] ?? null,
      notifications: notifs[0] ?? null,
    };
  });

  // PATCH /portal/v1/settings/profile
  fastify.patch("/profile", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const body = profileBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);
    const { lat, lng, ...rest } = body.data;
    if (rest.slug) {
      const [taken] = await db.select({ id: providers.id })
        .from(providers)
        .where(and(eq(providers.slug, rest.slug), ne(providers.id, req.user.providerId!)))
        .limit(1);
      if (taken) return reply.code(409).send({ error: "This shop URL is already taken" });
    }
    const [updated] = await db.update(providers).set({
      ...rest,
      ...(lat !== undefined ? { lat: String(lat) } : {}),
      ...(lng !== undefined ? { lng: String(lng) } : {}),
    }).where(eq(providers.id, req.user.providerId!)).returning();
    return { profile: updated };
  });

  // PATCH /portal/v1/settings/hours
  fastify.patch("/hours", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const body = hoursBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);
    const providerId = req.user.providerId!;

    // Replace all hours
    await db.delete(providerHours).where(eq(providerHours.providerId, providerId));
    const rows = await db.insert(providerHours)
      .values(body.data.hours.map(h => ({ ...h, providerId }))).returning();
    return { hours: rows };
  });

  // PATCH /portal/v1/settings/payout
  fastify.patch("/payout", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const body = payoutBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);
    const [updated] = await db.insert(providerPayoutSettings)
      .values({ providerId: req.user.providerId!, ...body.data })
      .onConflictDoUpdate({ target: providerPayoutSettings.providerId, set: body.data })
      .returning();
    return { payoutSettings: updated };
  });

  // PATCH /portal/v1/settings/notifications
  fastify.patch("/notifications", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const body = notifBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);
    const [updated] = await db.insert(providerNotificationPrefs)
      .values({ providerId: req.user.providerId!, ...body.data })
      .onConflictDoUpdate({ target: providerNotificationPrefs.providerId, set: body.data })
      .returning();
    return { notifications: updated };
  });

  // POST /portal/v1/settings/logo — upload shop logo
  fastify.post("/logo", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const providerId = req.user.providerId!;
    let ext: "jpg" | "png" | "webp";
    let buffer: Buffer;
    try {
      ({ ext, buffer } = await validateImageUpload(await req.file()));
    } catch (err) {
      if (err instanceof UploadError) return badRequest(reply, err.message);
      throw err;
    }
    const key = `providers/${providerId}/logo.${ext}`;
    const imageUrl = await saveFile(key, buffer);
    await db.update(providers).set({ imageUrl }).where(eq(providers.id, providerId));
    return { imageUrl };
  });

  // POST /portal/v1/settings/gallery — add a gallery image (max 12)
  fastify.post("/gallery", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const providerId = req.user.providerId!;
    const [current] = await db.select({ galleryImages: providers.galleryImages })
      .from(providers).where(eq(providers.id, providerId)).limit(1);
    if ((current?.galleryImages ?? []).length >= 12) {
      return badRequest(reply, "Gallery limit reached (12 images maximum). Remove an image first.");
    }
    let ext: "jpg" | "png" | "webp";
    let buffer: Buffer;
    try {
      ({ ext, buffer } = await validateImageUpload(await req.file()));
    } catch (err) {
      if (err instanceof UploadError) return badRequest(reply, err.message);
      throw err;
    }
    const key = `providers/${providerId}/gallery/${Date.now()}.${ext}`;
    const imageUrl = await saveFile(key, buffer);
    const [updated] = await db.update(providers)
      .set({ galleryImages: sql`array_append(${providers.galleryImages}, ${imageUrl})` })
      .where(eq(providers.id, providerId))
      .returning({ galleryImages: providers.galleryImages });
    return { imageUrl, galleryImages: updated.galleryImages };
  });

  // PATCH /portal/v1/settings/gallery/remove — remove gallery image by index (body: { removeIndex })
  fastify.patch("/gallery/remove", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const providerId = req.user.providerId!;
    const body = z.object({ removeIndex: z.number().int().min(0) }).safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);
    const [provider] = await db.select({ galleryImages: providers.galleryImages })
      .from(providers).where(eq(providers.id, providerId)).limit(1);
    if (!provider) return notFound(reply, "Provider not found");
    const gallery = provider.galleryImages ?? [];
    if (body.data.removeIndex >= gallery.length) return badRequest(reply, "Invalid image index");
    const updated = gallery.filter((_, i) => i !== body.data.removeIndex);
    await db.update(providers).set({ galleryImages: updated }).where(eq(providers.id, providerId));
    return { galleryImages: updated };
  });

  // GET /portal/v1/settings/blocked-dates
  fastify.get("/blocked-dates", { preHandler: [fastify.authenticateProvider] }, async (req) => {
    const providerId = req.user.providerId!;
    const rows = await db.select().from(providerBlockedDates)
      .where(eq(providerBlockedDates.providerId, providerId))
      .orderBy(providerBlockedDates.date);
    return { blockedDates: rows };
  });

  // POST /portal/v1/settings/blocked-dates
  fastify.post("/blocked-dates", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const body = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), reason: z.string().optional() }).safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);
    const providerId = req.user.providerId!;
    const [row] = await db.insert(providerBlockedDates)
      .values({ providerId, date: body.data.date, reason: body.data.reason ?? null })
      .onConflictDoUpdate({ target: [providerBlockedDates.providerId, providerBlockedDates.date], set: { reason: body.data.reason ?? null } })
      .returning();
    return reply.code(201).send({ blockedDate: row });
  });

  // DELETE /portal/v1/settings/blocked-dates/:date
  fastify.delete("/blocked-dates/:date", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const { date } = req.params as { date: string };
    const providerId = req.user.providerId!;
    await db.delete(providerBlockedDates)
      .where(and(eq(providerBlockedDates.providerId, providerId), eq(providerBlockedDates.date, date)));
    return reply.code(204).send();
  });
};
