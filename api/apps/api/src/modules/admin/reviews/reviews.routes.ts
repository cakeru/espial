import type { FastifyPluginAsync } from "fastify";
import { eq, desc } from "drizzle-orm";
import { db } from "../../../db";
import { reviews, users, providers, bookings, services, pets } from "../../../db/schema";
import { notFound } from "../../../utils/errors";
import { logAdminAction } from "../../../utils/audit";

export const adminReviewRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /admin/v1/reviews?flagged=true&page=
  fastify.get("/", { preHandler: [fastify.authenticateAdmin] }, async (req) => {
    const q = req.query as Record<string, string>;
    const page = Math.max(1, parseInt(q.page ?? "1", 10));
    const limit = 20;

    const rows = await db
      .select({
        id: reviews.id,
        bookingId: reviews.bookingId,
        rating: reviews.rating,
        body: reviews.body,
        flagged: reviews.flagged,
        createdAt: reviews.createdAt,
        consumerName: users.name,
        consumerEmail: users.email,
        providerName: providers.name,
        petName: pets.name,
        serviceName: services.name,
      })
      .from(reviews)
      .innerJoin(users, eq(reviews.userId, users.id))
      .innerJoin(providers, eq(reviews.providerId, providers.id))
      .innerJoin(bookings, eq(reviews.bookingId, bookings.id))
      .innerJoin(services, eq(bookings.serviceId, services.id))
      .innerJoin(pets, eq(bookings.petId, pets.id))
      .where(q.flagged === "true" ? eq(reviews.flagged, true) : undefined)
      .orderBy(desc(reviews.createdAt))
      .limit(limit).offset((page - 1) * limit);

    return { reviews: rows, page, limit };
  });

  // POST /admin/v1/reviews/:id/flag
  fastify.post("/:id/flag", { preHandler: [fastify.authenticateAdmin] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [review] = await db.select().from(reviews).where(eq(reviews.id, id)).limit(1);
    if (!review) return notFound(reply, "Review not found");
    const [updated] = await db.update(reviews).set({ flagged: true })
      .where(eq(reviews.id, id)).returning();
    await logAdminAction(fastify, req, "review.flag", "review", id, { flagged: review.flagged }, { flagged: true });
    return { review: updated };
  });

  // DELETE /admin/v1/reviews/:id
  fastify.delete("/:id", { preHandler: [fastify.authenticateAdmin] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [review] = await db.select().from(reviews).where(eq(reviews.id, id)).limit(1);
    if (!review) return notFound(reply, "Review not found");
    await db.delete(reviews).where(eq(reviews.id, id));
    await logAdminAction(fastify, req, "review.delete", "review", id, review, null);
    return reply.code(204).send();
  });
};
