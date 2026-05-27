import type { FastifyPluginAsync } from "fastify";
import { sql } from "drizzle-orm";
import { db } from "../../../db";

export const providerCustomerRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /portal/v1/customers — derived from booking history
  fastify.get("/", { preHandler: [fastify.authenticateProvider] }, async (req) => {
    const providerId = req.user.providerId!;

    // Aggregate one row per customer for this provider
    const rows = await db.execute(sql`
      SELECT
        u.id,
        u.name,
        u.email,
        COUNT(b.id)::int                             AS total_bookings,
        COALESCE(SUM(b.price_centavos), 0)::int      AS total_spent_centavos,
        MAX(b.scheduled_date)                        AS last_visit_date,
        (SELECT s2.name FROM bookings b2
         JOIN services s2 ON b2.service_id = s2.id
         WHERE b2.user_id = u.id AND b2.provider_id = ${providerId}
         ORDER BY b2.scheduled_date DESC LIMIT 1)    AS last_service,
        (SELECT s3.name FROM bookings b3
         JOIN services s3 ON b3.service_id = s3.id
         WHERE b3.user_id = u.id AND b3.provider_id = ${providerId}
           AND b3.status = 'completed'
         GROUP BY s3.name ORDER BY COUNT(*) DESC LIMIT 1) AS favorite_service
      FROM bookings b
      JOIN users u ON b.user_id = u.id
      WHERE b.provider_id = ${providerId}
      GROUP BY u.id, u.name, u.email
      ORDER BY total_bookings DESC
    `);

    if ((rows.rows as any[]).length === 0) return { customers: [] };

    // Pets seen across this provider's bookings, grouped by owner
    const petRows = await db.execute(sql`
      SELECT DISTINCT ON (p.id)
        p.id, p.name, p.species, p.breed, b.user_id
      FROM pets p
      JOIN bookings b ON b.pet_id = p.id
      WHERE b.provider_id = ${providerId}
    `);

    const petsByUser = (petRows.rows as any[]).reduce((acc: Record<string, any[]>, p: any) => {
      acc[p.user_id] = acc[p.user_id] ?? [];
      acc[p.user_id].push({ id: p.id, name: p.name, species: p.species, breed: p.breed });
      return acc;
    }, {});

    // All bookings for these customers, most recent first
    const bookingRows = await db.execute(sql`
      SELECT
        b.id,
        b.user_id,
        b.scheduled_date   AS date,
        b.scheduled_time   AS time,
        b.status,
        b.price_centavos,
        s.name             AS service,
        p.name             AS pet_name,
        p.breed            AS pet_breed
      FROM bookings b
      JOIN services s ON b.service_id = s.id
      JOIN pets     p ON b.pet_id     = p.id
      WHERE b.provider_id = ${providerId}
      ORDER BY b.scheduled_date DESC
    `);

    const bookingsByUser = (bookingRows.rows as any[]).reduce((acc: Record<string, any[]>, b: any) => {
      acc[b.user_id] = acc[b.user_id] ?? [];
      acc[b.user_id].push({
        id: b.id,
        service: b.service,
        date: b.date,
        time: b.time,
        petName: b.pet_name,
        petBreed: b.pet_breed,
        status: b.status,
        price: Math.round((b.price_centavos ?? 0) / 100),
      });
      return acc;
    }, {});

    const customers = (rows.rows as any[]).map((c: any) => ({
      id: c.id,
      name: c.name,
      email: c.email,
      totalBookings: c.total_bookings ?? 0,
      totalSpent: Math.round((c.total_spent_centavos ?? 0) / 100),
      lastVisitDate: c.last_visit_date ?? null,
      lastService: c.last_service ?? null,
      favoriteService: c.favorite_service ?? null,
      status:
        c.last_visit_date &&
        new Date(c.last_visit_date) > new Date(Date.now() - 60 * 24 * 60 * 60 * 1000)
          ? "active"
          : "inactive",
      pets: petsByUser[c.id] ?? [],
      recentBookings: bookingsByUser[c.id] ?? [],
    }));

    return { customers };
  });
};
