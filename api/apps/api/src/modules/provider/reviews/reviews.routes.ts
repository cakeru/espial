import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { eq, and, desc } from "drizzle-orm";
import { db } from "../../../db";
import { reviews, users, bookings, services, pets, staff } from "../../../db/schema";
import { badRequest, notFound } from "../../../utils/errors";

export const providerReviewRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/", { preHandler: [fastify.authenticateProvider] }, async (req) => {
    const rows = await db
      .select({
        id: reviews.id,
        bookingId: reviews.bookingId,
        rating: reviews.rating,
        body: reviews.body,
        flagged: reviews.flagged,
        providerReply: reviews.providerReply,
        createdAt: reviews.createdAt,
        consumerName: users.name,
        petName: pets.name,
        petSpecies: pets.species,
        serviceName: services.name,
        staffName: staff.name,
      })
      .from(reviews)
      .innerJoin(bookings, eq(reviews.bookingId, bookings.id))
      .innerJoin(users, eq(reviews.userId, users.id))
      .innerJoin(services, eq(bookings.serviceId, services.id))
      .innerJoin(pets, eq(bookings.petId, pets.id))
      .leftJoin(staff, eq(bookings.staffId, staff.id))
      .where(eq(reviews.providerId, req.user.providerId!))
      .orderBy(desc(reviews.createdAt));
    return { reviews: rows };
  });

  fastify.patch("/:id/reply", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = z.object({ reply: z.string().min(1) }).safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);
    const [existing] = await db.select().from(reviews)
      .where(and(eq(reviews.id, id), eq(reviews.providerId, req.user.providerId!))).limit(1);
    if (!existing) return notFound(reply, "Review not found");
    const [updated] = await db.update(reviews)
      .set({ providerReply: body.data.reply })
      .where(eq(reviews.id, id)).returning();
    return { review: updated };
  });
};
