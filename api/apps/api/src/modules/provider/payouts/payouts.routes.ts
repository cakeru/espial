import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { eq, desc } from "drizzle-orm";
import { db } from "../../../db";
import { payoutRequests } from "../../../db/schema";
import { badRequest } from "../../../utils/errors";
import { getAvailableBalance } from "../../../utils/payouts";

const requestPayoutBody = z.object({
  amountCentavos: z.number().int().positive(),
  method: z.enum(["gcash", "maya", "bank_transfer", "cash"]),
  destination: z.string().min(1),
});

export const providerPayoutRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/", { preHandler: [fastify.authenticateProvider] }, async (req) => {
    const rows = await db.select().from(payoutRequests)
      .where(eq(payoutRequests.providerId, req.user.providerId!))
      .orderBy(desc(payoutRequests.requestedAt));
    return { payouts: rows };
  });

  fastify.post("/request", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const body = requestPayoutBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const providerId = req.user.providerId!;

    // Idempotency: if the client supplied an Idempotency-Key and we've seen it recently,
    // return the prior payout instead of inserting again (network-retry safety).
    const idempotencyKey = req.headers["idempotency-key"] as string | undefined;
    if (idempotencyKey) {
      const cached = await fastify.redis.get(`payout_idempotency:${providerId}:${idempotencyKey}`);
      if (cached) {
        return reply.code(200).send({ payout: JSON.parse(cached) });
      }
    }

    const balance = await getAvailableBalance(providerId);
    if (body.data.amountCentavos > balance) {
      return badRequest(reply, `Requested amount exceeds available balance of ₱${(balance / 100).toLocaleString()}.`);
    }

    const [payout] = await db.insert(payoutRequests)
      .values({ providerId, ...body.data })
      .returning();

    if (idempotencyKey) {
      await fastify.redis.set(
        `payout_idempotency:${providerId}:${idempotencyKey}`,
        JSON.stringify(payout),
        "EX",
        3600,
      );
    }

    return reply.code(201).send({ payout });
  });
};
