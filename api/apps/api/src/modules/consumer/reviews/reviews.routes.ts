import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { eq, and, desc } from "drizzle-orm";
import { db } from "../../../db";
import { reviews, bookings, providers, pets, services, staff } from "../../../db/schema";
import { badRequest, notFound, conflict, forbidden } from "../../../utils/errors";

const createReviewBody = z.object({
  bookingId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  body: z.string().max(1000).optional(),
});

export const consumerReviewRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /reviews — reviews written by user
  fastify.get("/", { preHandler: [fastify.authenticate] }, async (req) => {
    const rows = await db
      .select({
        id: reviews.id,
        bookingId: reviews.bookingId,
        rating: reviews.rating,
        body: reviews.body,
        createdAt: reviews.createdAt,
        providerName: providers.name,
        providerSlug: providers.slug,
        serviceName: services.name,
        petName: pets.name,
        staffName: staff.name,
      })
      .from(reviews)
      .innerJoin(bookings, eq(reviews.bookingId, bookings.id))
      .innerJoin(providers, eq(reviews.providerId, providers.id))
      .innerJoin(services, eq(bookings.serviceId, services.id))
      .innerJoin(pets, eq(bookings.petId, pets.id))
      .leftJoin(staff, eq(bookings.staffId, staff.id))
      .where(eq(reviews.userId, req.user.sub))
      .orderBy(desc(reviews.createdAt));

    return { reviews: rows };
  });

  // POST /reviews
  fastify.post("/", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const body = createReviewBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const [booking] = await db.select().from(bookings)
      .where(and(eq(bookings.id, body.data.bookingId), eq(bookings.userId, req.user.sub))).limit(1);
    if (!booking) return notFound(reply, "Booking not found");
    if (booking.status !== "completed") return forbidden(reply, "Can only review completed bookings");

    // Check for duplicate
    const [existing] = await db.select().from(reviews)
      .where(eq(reviews.bookingId, body.data.bookingId)).limit(1);
    if (existing) return conflict(reply, "Review already submitted for this booking");

    const [review] = await db.insert(reviews).values({
      bookingId: body.data.bookingId,
      userId: req.user.sub,
      providerId: booking.providerId,
      rating: body.data.rating,
      body: body.data.body ?? null,
    }).returning();

    // Update provider rating average
    const allReviews = await db.select({ rating: reviews.rating })
      .from(reviews).where(eq(reviews.providerId, booking.providerId));
    const avg = allReviews.reduce((s, r) => s + r.rating, 0) / allReviews.length;
    await db.update(providers)
      .set({ rating: String(avg.toFixed(2)), ratingCount: allReviews.length })
      .where(eq(providers.id, booking.providerId));

    return reply.code(201).send({ review });
  });

  // PATCH /reviews/:id — edit own review
  fastify.patch("/:id", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = z.object({
      rating: z.number().int().min(1).max(5).optional(),
      body: z.string().max(1000).optional(),
    }).safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const [existing] = await db.select().from(reviews)
      .where(and(eq(reviews.id, id), eq(reviews.userId, req.user.sub))).limit(1);
    if (!existing) return notFound(reply, "Review not found");

    const [updated] = await db.update(reviews)
      .set({ ...(body.data.rating !== undefined ? { rating: body.data.rating } : {}), ...(body.data.body !== undefined ? { body: body.data.body } : {}) })
      .where(eq(reviews.id, id)).returning();

    // Recalculate provider rating
    const allReviews = await db.select({ rating: reviews.rating })
      .from(reviews).where(eq(reviews.providerId, existing.providerId));
    const avg = allReviews.reduce((s, r) => s + r.rating, 0) / allReviews.length;
    await db.update(providers)
      .set({ rating: String(avg.toFixed(2)), ratingCount: allReviews.length })
      .where(eq(providers.id, existing.providerId));

    return { review: updated };
  });

  // DELETE /reviews/:id — delete own review
  fastify.delete("/:id", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const { id } = req.params as { id: string };

    const [existing] = await db.select().from(reviews)
      .where(and(eq(reviews.id, id), eq(reviews.userId, req.user.sub))).limit(1);
    if (!existing) return notFound(reply, "Review not found");

    await db.delete(reviews).where(eq(reviews.id, id));

    // Recalculate provider rating
    const allReviews = await db.select({ rating: reviews.rating })
      .from(reviews).where(eq(reviews.providerId, existing.providerId));
    if (allReviews.length > 0) {
      const avg = allReviews.reduce((s, r) => s + r.rating, 0) / allReviews.length;
      await db.update(providers)
        .set({ rating: String(avg.toFixed(2)), ratingCount: allReviews.length })
        .where(eq(providers.id, existing.providerId));
    } else {
      await db.update(providers)
        .set({ rating: "0", ratingCount: 0 })
        .where(eq(providers.id, existing.providerId));
    }

    return reply.code(204).send();
  });
};
