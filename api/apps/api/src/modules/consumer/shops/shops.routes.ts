import type { FastifyPluginAsync } from "fastify";
import { eq, and, sql } from "drizzle-orm";
import { db } from "../../../db";
import { providers, providerHours, services, savedShops, reviews } from "../../../db/schema";
import { notFound } from "../../../utils/errors";

export const consumerShopRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /shops?service=&species=&amenities=a,b&lat=&lng=&distance=&minPrice=&maxPrice=&page=&limit=
  fastify.get("/", async (req) => {
    const q = req.query as Record<string, string>;
    const lat = q.lat ? parseFloat(q.lat) : null;
    const lng = q.lng ? parseFloat(q.lng) : null;
    const distanceM = q.distance ? parseFloat(q.distance) * 1000 : null;
    const amenityList = q.amenities ? q.amenities.split(",").map((s: string) => s.trim()) : null;
    const minPriceCentavos = q.minPrice ? Math.round(parseFloat(q.minPrice) * 100) : null;
    const maxPriceCentavos = q.maxPrice ? Math.round(parseFloat(q.maxPrice) * 100) : null;
    const page = Math.max(1, parseInt(q.page ?? "1", 10));
    const limit = Math.min(50, parseInt(q.limit ?? "20", 10));
    const offset = (page - 1) * limit;
    // Species filter — accepted_species column not yet implemented on providers, so this is a no-op
    // for now. Will be wired to filter by provider's accepted species when DB schema supports it.
    const species = q.species || null;

    let conditions = sql`p.status = 'approved'`;

    if (q.search) {
      const term = `%${q.search.trim()}%`;
      conditions = sql`${conditions} AND (p.name ILIKE ${term} OR p.address ILIKE ${term})`;
    }

    if (q.service) {
      conditions = sql`${conditions} AND EXISTS (
        SELECT 1 FROM services s2
        WHERE s2.provider_id = p.id
          AND s2.category = ${q.service}
          AND s2.active = true
      )`;
    }

    if (amenityList && amenityList.length > 0) {
      conditions = sql`${conditions} AND p.amenities @> ARRAY[${sql.join(amenityList.map((a: string) => sql`${a}`), sql`, `)}]::text[]`;
    }

    if (lat !== null && lng !== null && distanceM !== null) {
      conditions = sql`${conditions} AND (
        point(p.lng::float8, p.lat::float8) <@> point(${lng}, ${lat}) * 111195 < ${distanceM}
      )`;
    }

    if (minPriceCentavos !== null) {
      conditions = sql`${conditions} AND EXISTS (
        SELECT 1 FROM services s3
        WHERE s3.provider_id = p.id AND s3.active = true AND s3.price_centavos >= ${minPriceCentavos}
      )`;
    }

    if (maxPriceCentavos !== null) {
      conditions = sql`${conditions} AND EXISTS (
        SELECT 1 FROM services s4
        WHERE s4.provider_id = p.id AND s4.active = true AND s4.price_centavos <= ${maxPriceCentavos}
      )`;
    }

    const rows = await db.execute(sql`
      SELECT p.id, p.name, p.slug, p.type, p.owner_name AS "ownerName", p.contact, p.address,
             p.description, p.amenities, p.lat, p.lng, p.status, p.rating,
             p.rating_count AS "ratingCount", p.joined_date AS "joinedDate",
             p.image_url AS "imageUrl", p.gallery_images AS "galleryImages",
             (SELECT MIN(s.price_centavos) FROM services s WHERE s.provider_id = p.id AND s.active = true) AS "minPrice"
      FROM providers p
      WHERE ${conditions}
      ORDER BY p.rating DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    return { shops: rows.rows, page, limit };
  });

  // GET /shops/saved — must come BEFORE /:slug
  fastify.get("/saved", { preHandler: [fastify.authenticate] }, async (req) => {
    const saved = await db
      .select({
        id: providers.id, name: providers.name, slug: providers.slug,
        type: providers.type, contact: providers.contact, address: providers.address,
        description: providers.description, amenities: providers.amenities,
        lat: providers.lat, lng: providers.lng, rating: providers.rating,
        ratingCount: providers.ratingCount, status: providers.status,
        imageUrl: providers.imageUrl,
      })
      .from(savedShops)
      .innerJoin(providers, eq(savedShops.providerId, providers.id))
      .where(eq(savedShops.userId, req.user.sub));
    return { shops: saved };
  });

  // GET /shops/:slug
  fastify.get("/:slug", async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const [provider] = await db.select({
      id: providers.id, name: providers.name, slug: providers.slug,
      type: providers.type, ownerName: providers.ownerName,
      contact: providers.contact, address: providers.address,
      description: providers.description, amenities: providers.amenities,
      lat: providers.lat, lng: providers.lng, rating: providers.rating,
      ratingCount: providers.ratingCount, status: providers.status,
      joinedDate: providers.joinedDate,
      imageUrl: providers.imageUrl,
      galleryImages: providers.galleryImages,
    }).from(providers).where(and(eq(providers.slug, slug), eq(providers.status, "approved"))).limit(1);
    if (!provider) return notFound(reply, "Shop not found");

    const [hours, providerServices] = await Promise.all([
      db.select().from(providerHours).where(eq(providerHours.providerId, provider.id)),
      db.select().from(services)
        .where(and(eq(services.providerId, provider.id), eq(services.active, true))),
    ]);

    return { shop: { ...provider, hours, services: providerServices } };
  });

  // GET /shops/:slug/reviews
  fastify.get("/:slug/reviews", async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const [provider] = await db.select().from(providers)
      .where(and(eq(providers.slug, slug), eq(providers.status, "approved"))).limit(1);
    if (!provider) return notFound(reply, "Shop not found");

    const shopReviews = await db.select().from(reviews)
      .where(eq(reviews.providerId, provider.id));
    return { reviews: shopReviews };
  });

  // POST /shops/:slug/save
  fastify.post("/:slug/save", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const [provider] = await db.select().from(providers)
      .where(eq(providers.slug, slug)).limit(1);
    if (!provider) return notFound(reply, "Shop not found");

    await db.insert(savedShops)
      .values({ userId: req.user.sub, providerId: provider.id })
      .onConflictDoNothing();
    return reply.code(200).send({ saved: true });
  });

  // DELETE /shops/:slug/save
  fastify.delete("/:slug/save", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const [provider] = await db.select().from(providers)
      .where(eq(providers.slug, slug)).limit(1);
    if (!provider) return notFound(reply, "Shop not found");

    await db.delete(savedShops)
      .where(and(eq(savedShops.userId, req.user.sub), eq(savedShops.providerId, provider.id)));
    return reply.code(204).send();
  });
};
