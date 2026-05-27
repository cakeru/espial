import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "../../../db";
import { subscriptions, users } from "../../../db/schema";
import { badRequest } from "../../../utils/errors";

const setSubBody = z.object({ plan: z.enum(["flexible", "annual"]) });

export const consumerSubscriptionRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /subscriptions
  fastify.get("/", { preHandler: [fastify.authenticate] }, async (req) => {
    const [sub] = await db.select().from(subscriptions)
      .where(eq(subscriptions.userId, req.user.sub)).limit(1);
    return { subscription: sub ?? null };
  });

  // POST /subscriptions — set plan
  fastify.post("/", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const body = setSubBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const expiresAt = body.data.plan === "annual"
      ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
      : null;

    // Both writes must succeed together — wrap in a transaction to keep
    // subscriptions.plan and users.plan in sync at all times.
    const sub = await db.transaction(async (tx) => {
      const [row] = await tx.insert(subscriptions)
        .values({ userId: req.user.sub, plan: body.data.plan, expiresAt })
        .onConflictDoUpdate({
          target: subscriptions.userId,
          set: { plan: body.data.plan, status: "active", expiresAt, startedAt: new Date() },
        })
        .returning();

      await tx.update(users).set({ plan: body.data.plan })
        .where(eq(users.id, req.user.sub));

      return row;
    });

    return reply.code(201).send({ subscription: sub });
  });

  // DELETE /subscriptions — cancel
  fastify.delete("/", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    await db.transaction(async (tx) => {
      await tx.update(subscriptions).set({ status: "cancelled" })
        .where(eq(subscriptions.userId, req.user.sub));
      await tx.update(users).set({ plan: null })
        .where(eq(users.id, req.user.sub));
    });
    return reply.code(204).send();
  });

  // PATCH /subscriptions/preferences — set auto-scheduling preferences
  fastify.patch("/preferences", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const body = z.object({
      preferredShopSlug: z.string().min(1).nullable(),
      preferredServiceId: z.string().uuid().nullable(),
      frequencyDays: z.number().int().min(7).max(365).nullable(),
      // Optional: user-picked date for the very first auto-booking. Must be YYYY-MM-DD
      // and in the future. If omitted we fall back to today + frequencyDays.
      firstBookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    }).safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const [existing] = await db.select().from(subscriptions)
      .where(eq(subscriptions.userId, req.user.sub)).limit(1);
    if (!existing) return reply.code(404).send({ error: "No active subscription found" });

    // Compute the next booking date:
    //  - if user supplied firstBookingDate → use it (validated to be in the future, PH time)
    //  - else if frequencyDays is set → fall back to today + frequencyDays (legacy default)
    //  - else → null (auto-scheduling disabled)
    let nextBookingDate: string | null = null;
    if (body.data.frequencyDays) {
      if (body.data.firstBookingDate) {
        const todayPH = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().split("T")[0];
        if (body.data.firstBookingDate <= todayPH) {
          return badRequest(reply, "First booking date must be in the future.");
        }
        nextBookingDate = body.data.firstBookingDate;
      } else {
        nextBookingDate = new Date(Date.now() + body.data.frequencyDays * 24 * 60 * 60 * 1000)
          .toISOString().split("T")[0];
      }
    }

    const [updated] = await db.update(subscriptions).set({
      preferredShopSlug: body.data.preferredShopSlug,
      preferredServiceId: body.data.preferredServiceId,
      frequencyDays: body.data.frequencyDays,
      nextBookingDate,
      // Always clear any pending skip when the cycle changes — a fresh schedule is a fresh start.
      skipNextBooking: false,
    }).where(eq(subscriptions.userId, req.user.sub)).returning();

    return { subscription: updated };
  });

  // POST /subscriptions/skip-next — opt out of the upcoming auto-booking cycle
  fastify.post("/skip-next", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const [existing] = await db.select().from(subscriptions)
      .where(eq(subscriptions.userId, req.user.sub)).limit(1);
    if (!existing) return reply.code(404).send({ error: "No active subscription found" });

    const [updated] = await db.update(subscriptions)
      .set({ skipNextBooking: true })
      .where(eq(subscriptions.userId, req.user.sub))
      .returning();
    return { subscription: updated };
  });
};
