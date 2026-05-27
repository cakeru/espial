import type { FastifyPluginAsync } from "fastify";
import { eq, desc, ilike, or } from "drizzle-orm";
import { db } from "../../../db";
import { users, bookings } from "../../../db/schema";
import { notFound } from "../../../utils/errors";
import { logAdminAction } from "../../../utils/audit";

export const adminConsumerRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /admin/v1/consumers?status=&plan=&search=&page=
  fastify.get("/", { preHandler: [fastify.authenticateAdmin] }, async (req) => {
    const q = req.query as Record<string, string>;
    const page = Math.max(1, parseInt(q.page ?? "1", 10));
    const limit = 20;

    const rows = await db.select({
      id: users.id, name: users.name, email: users.email,
      status: users.status, plan: users.plan, createdAt: users.createdAt,
    }).from(users)
      .where(
        q.search ? or(ilike(users.name, `%${q.search}%`), ilike(users.email, `%${q.search}%`))
        : q.status ? eq(users.status, q.status)
        : q.plan ? eq(users.plan, q.plan)
        : undefined
      )
      .orderBy(desc(users.createdAt))
      .limit(limit).offset((page - 1) * limit);

    return { consumers: rows, page, limit };
  });

  // GET /admin/v1/consumers/:id
  fastify.get("/:id", { preHandler: [fastify.authenticateAdmin] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [user] = await db.select({
      id: users.id, name: users.name, email: users.email,
      status: users.status, plan: users.plan, createdAt: users.createdAt,
    }).from(users).where(eq(users.id, id)).limit(1);
    if (!user) return notFound(reply, "Consumer not found");

    const bookingList = await db.select().from(bookings).where(eq(bookings.userId, id))
      .orderBy(desc(bookings.scheduledDate)).limit(10);

    return { consumer: { ...user, recentBookings: bookingList } };
  });

  // POST /admin/v1/consumers/:id/suspend
  fastify.post("/:id/suspend", { preHandler: [fastify.authenticateAdmin] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [u] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!u) return notFound(reply, "Consumer not found");
    const [updated] = await db.update(users).set({ status: "suspended" })
      .where(eq(users.id, id)).returning();
    await logAdminAction(fastify, req, "consumer.suspend", "consumer", id, { status: u.status }, { status: "suspended" });
    const { passwordHash, ...safe } = updated;
    return { consumer: safe };
  });

  // POST /admin/v1/consumers/:id/reinstate
  fastify.post("/:id/reinstate", { preHandler: [fastify.authenticateAdmin] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [u] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!u) return notFound(reply, "Consumer not found");
    const [updated] = await db.update(users).set({ status: "active" })
      .where(eq(users.id, id)).returning();
    await logAdminAction(fastify, req, "consumer.reinstate", "consumer", id, { status: u.status }, { status: "active" });
    const { passwordHash, ...safe } = updated;
    return { consumer: safe };
  });
};
