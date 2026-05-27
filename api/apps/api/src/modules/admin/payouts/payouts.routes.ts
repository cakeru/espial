import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { eq, desc } from "drizzle-orm";
import { db } from "../../../db";
import { payoutRequests, providers } from "../../../db/schema";
import { badRequest, notFound } from "../../../utils/errors";
import { logAdminAction } from "../../../utils/audit";

const rejectBody = z.object({ reason: z.string().min(1) });

export const adminPayoutRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /admin/v1/payouts?status=&page=
  fastify.get("/", { preHandler: [fastify.authenticateAdmin] }, async (req) => {
    const q = req.query as Record<string, string>;
    const page = Math.max(1, parseInt(q.page ?? "1", 10));
    const limit = 20;

    const rows = await db
      .select({
        id: payoutRequests.id,
        providerId: payoutRequests.providerId,
        providerName: providers.name,
        amountCentavos: payoutRequests.amountCentavos,
        method: payoutRequests.method,
        destination: payoutRequests.destination,
        status: payoutRequests.status,
        requestedAt: payoutRequests.requestedAt,
        processedAt: payoutRequests.processedAt,
        rejectionReason: payoutRequests.rejectionReason,
      })
      .from(payoutRequests)
      .innerJoin(providers, eq(payoutRequests.providerId, providers.id))
      .where(q.status ? eq(payoutRequests.status, q.status) : undefined)
      .orderBy(desc(payoutRequests.requestedAt))
      .limit(limit).offset((page - 1) * limit);

    return { payouts: rows, page, limit };
  });

  // POST /admin/v1/payouts/:id/approve
  fastify.post("/:id/approve", { preHandler: [fastify.authenticateAdmin] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [payout] = await db.select().from(payoutRequests).where(eq(payoutRequests.id, id)).limit(1);
    if (!payout) return notFound(reply, "Payout request not found");

    const [updated] = await db.update(payoutRequests)
      .set({ status: "approved", processedAt: new Date(), processedBy: req.user.sub })
      .where(eq(payoutRequests.id, id))
      .returning();
    await logAdminAction(fastify, req, "payout.approve", "payout", id, payout, updated);
    return { payout: updated };
  });

  // POST /admin/v1/payouts/:id/reject
  fastify.post("/:id/reject", { preHandler: [fastify.authenticateAdmin] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = rejectBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const [payout] = await db.select().from(payoutRequests).where(eq(payoutRequests.id, id)).limit(1);
    if (!payout) return notFound(reply, "Payout request not found");

    const [updated] = await db.update(payoutRequests)
      .set({ status: "rejected", processedAt: new Date(), processedBy: req.user.sub, rejectionReason: body.data.reason })
      .where(eq(payoutRequests.id, id))
      .returning();
    await logAdminAction(fastify, req, "payout.reject", "payout", id, payout, updated, body.data.reason);
    return { payout: updated };
  });
};
