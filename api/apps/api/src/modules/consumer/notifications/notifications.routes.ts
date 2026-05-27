import type { FastifyPluginAsync } from "fastify";
import { eq, and, desc } from "drizzle-orm";
import { db } from "../../../db";
import { notifications } from "../../../db/schema";
import { notFound } from "../../../utils/errors";

export const consumerNotificationRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /notifications
  fastify.get("/", { preHandler: [fastify.authenticate] }, async (req) => {
    const rows = await db.select().from(notifications)
      .where(eq(notifications.userId, req.user.sub))
      .orderBy(desc(notifications.createdAt))
      .limit(50);
    return { notifications: rows };
  });

  // PATCH /notifications/:id/read
  fastify.patch("/:id/read", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [n] = await db.select().from(notifications)
      .where(and(eq(notifications.id, id), eq(notifications.userId, req.user.sub))).limit(1);
    if (!n) return notFound(reply, "Notification not found");

    const [updated] = await db.update(notifications).set({ read: true })
      .where(eq(notifications.id, id)).returning();
    return { notification: updated };
  });

  // PATCH /notifications/read-all
  fastify.patch("/read-all", { preHandler: [fastify.authenticate] }, async (req) => {
    await db.update(notifications).set({ read: true })
      .where(eq(notifications.userId, req.user.sub));
    return { ok: true };
  });
};
