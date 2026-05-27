import type { FastifyPluginAsync } from "fastify";
import { eq, and, desc } from "drizzle-orm";
import { db } from "../../../db";
import { bookings, users, providers, services, pets } from "../../../db/schema";

export const adminBookingRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /admin/v1/bookings?providerId=&status=&date=&page=
  fastify.get("/", { preHandler: [fastify.authenticateAdmin] }, async (req) => {
    const q = req.query as Record<string, string>;
    const page = Math.max(1, parseInt(q.page ?? "1", 10));
    const limit = 30;

    const rows = await db
      .select({
        id: bookings.id,
        refNumber: bookings.refNumber,
        scheduledDate: bookings.scheduledDate,
        scheduledTime: bookings.scheduledTime,
        priceCentavos: bookings.priceCentavos,
        status: bookings.status,
        paymentStatus: bookings.paymentStatus,
        createdAt: bookings.createdAt,
        ownerName: users.name,
        ownerEmail: users.email,
        petName: pets.name,
        petSpecies: pets.species,
        providerName: providers.name,
        providerId: bookings.providerId,
        serviceName: services.name,
      })
      .from(bookings)
      .innerJoin(users, eq(bookings.userId, users.id))
      .innerJoin(providers, eq(bookings.providerId, providers.id))
      .innerJoin(services, eq(bookings.serviceId, services.id))
      .innerJoin(pets, eq(bookings.petId, pets.id))
      .where(
        and(
          q.providerId ? eq(bookings.providerId, q.providerId) : undefined,
          q.status ? eq(bookings.status, q.status) : undefined,
          q.date ? eq(bookings.scheduledDate, q.date) : undefined,
        )
      )
      .orderBy(desc(bookings.scheduledDate))
      .limit(limit).offset((page - 1) * limit);

    return { bookings: rows, page, limit };
  });
};
