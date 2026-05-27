import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "../../../db";
import { platformSettings } from "../../../db/schema";
import { badRequest } from "../../../utils/errors";
import { logAdminAction } from "../../../utils/audit";

const updateSettingsBody = z.object({
  commissionRateBps: z.number().int().min(0).max(10000).optional(),
  flexibleFeeCentavos: z.number().int().min(0).optional(),
  annualPriceCentavos: z.number().int().min(0).optional(),
  annualDiscountBps: z.number().int().min(0).max(5000).optional(), // cap at 50% to prevent typos
  supportEmail: z.string().email().optional(),
  maintenanceMode: z.boolean().optional(),
});

export const adminSettingsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/", { preHandler: [fastify.authenticateAdmin] }, async () => {
    const [settings] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
    return { settings };
  });

  fastify.put("/", { preHandler: [fastify.authenticateAdmin] }, async (req, reply) => {
    const body = updateSettingsBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);
    const [current] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
    const [updated] = await db.update(platformSettings)
      .set({ ...body.data, updatedAt: new Date() })
      .where(eq(platformSettings.id, 1))
      .returning();
    await logAdminAction(fastify, req, "settings.update", "platform_settings", "1", current, updated);
    return { settings: updated };
  });
};
