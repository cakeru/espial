import type { FastifyPluginAsync } from "fastify";
import { eq, desc, ilike, or } from "drizzle-orm";
import { db } from "../../../db";
import { providers, providerHours, services, staff } from "../../../db/schema";
import { notFound } from "../../../utils/errors";
import { logAdminAction } from "../../../utils/audit";

export const adminProviderRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /admin/v1/providers?status=&search=&page=
  fastify.get("/", { preHandler: [fastify.authenticateAdmin] }, async (req) => {
    const q = req.query as Record<string, string>;
    const page = Math.max(1, parseInt(q.page ?? "1", 10));
    const limit = 20;
    const offset = (page - 1) * limit;

    const rows = await db.select({
      id: providers.id, name: providers.name, slug: providers.slug,
      type: providers.type, ownerName: providers.ownerName, email: providers.email,
      contact: providers.contact, address: providers.address, status: providers.status,
      rating: providers.rating, ratingCount: providers.ratingCount,
      joinedDate: providers.joinedDate,
    }).from(providers)
      .where(
        q.status ? eq(providers.status, q.status)
        : q.search ? or(ilike(providers.name, `%${q.search}%`), ilike(providers.email, `%${q.search}%`))
        : undefined
      )
      .orderBy(desc(providers.joinedDate))
      .limit(limit).offset(offset);

    return { providers: rows, page, limit };
  });

  // GET /admin/v1/providers/:id
  fastify.get("/:id", { preHandler: [fastify.authenticateAdmin] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [provider] = await db.select().from(providers).where(eq(providers.id, id)).limit(1);
    if (!provider) return notFound(reply, "Provider not found");

    const [hours, svcList, staffList] = await Promise.all([
      db.select().from(providerHours).where(eq(providerHours.providerId, id)),
      db.select().from(services).where(eq(services.providerId, id)),
      db.select().from(staff).where(eq(staff.providerId, id)),
    ]);

    const { passwordHash, ...safeProvider } = provider;
    return { provider: { ...safeProvider, hours, services: svcList, staff: staffList } };
  });

  // POST /admin/v1/providers/:id/approve
  fastify.post("/:id/approve", { preHandler: [fastify.authenticateAdmin] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [p] = await db.select().from(providers).where(eq(providers.id, id)).limit(1);
    if (!p) return notFound(reply, "Provider not found");
    const [updated] = await db.update(providers).set({ status: "approved" })
      .where(eq(providers.id, id)).returning();
    await fastify.redis.del(`provider_status:${id}`);
    await logAdminAction(fastify, req, "provider.approve", "provider", id, { status: p.status }, { status: "approved" });
    const { passwordHash, ...safe } = updated;
    return { provider: safe };
  });

  // POST /admin/v1/providers/:id/reject — only valid on pending applications;
  // distinct from /suspend so rejected applicants don't pollute the suspended bucket.
  fastify.post("/:id/reject", { preHandler: [fastify.authenticateAdmin] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [p] = await db.select().from(providers).where(eq(providers.id, id)).limit(1);
    if (!p) return notFound(reply, "Provider not found");
    if (p.status !== "pending") {
      return reply.code(400).send({ error: "Only pending applications can be rejected." });
    }
    const [updated] = await db.update(providers).set({ status: "rejected" })
      .where(eq(providers.id, id)).returning();
    await fastify.redis.del(`provider_status:${id}`);
    await logAdminAction(fastify, req, "provider.reject", "provider", id, { status: p.status }, { status: "rejected" });
    const { passwordHash, ...safe } = updated;
    return { provider: safe };
  });

  // POST /admin/v1/providers/:id/suspend
  fastify.post("/:id/suspend", { preHandler: [fastify.authenticateAdmin] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [p] = await db.select().from(providers).where(eq(providers.id, id)).limit(1);
    if (!p) return notFound(reply, "Provider not found");
    const [updated] = await db.update(providers).set({ status: "suspended" })
      .where(eq(providers.id, id)).returning();
    await fastify.redis.del(`provider_status:${id}`);
    await logAdminAction(fastify, req, "provider.suspend", "provider", id, { status: p.status }, { status: "suspended" });
    const { passwordHash, ...safe } = updated;
    return { provider: safe };
  });

  // POST /admin/v1/providers/:id/reinstate
  fastify.post("/:id/reinstate", { preHandler: [fastify.authenticateAdmin] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [p] = await db.select().from(providers).where(eq(providers.id, id)).limit(1);
    if (!p) return notFound(reply, "Provider not found");
    const [updated] = await db.update(providers).set({ status: "approved" })
      .where(eq(providers.id, id)).returning();
    await fastify.redis.del(`provider_status:${id}`);
    await logAdminAction(fastify, req, "provider.reinstate", "provider", id, { status: p.status }, { status: "approved" });
    const { passwordHash, ...safe } = updated;
    return { provider: safe };
  });
};
