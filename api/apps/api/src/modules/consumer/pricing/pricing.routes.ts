import type { FastifyPluginAsync } from "fastify";
import { eq } from "drizzle-orm";
import { db } from "../../../db";
import { platformSettings } from "../../../db/schema";

/**
 * Public read-only endpoint exposing user-facing pricing so the marketing pages
 * (subscription cards, booking summaries) can render real numbers instead of
 * hardcoding them in the frontend.
 */
export const consumerPricingRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /v1/pricing — no auth, cacheable
  fastify.get("/", async (_req, reply) => {
    const [settings] = await db.select().from(platformSettings)
      .where(eq(platformSettings.id, 1)).limit(1);

    reply.header("Cache-Control", "public, max-age=300"); // 5 min CDN cache
    return {
      flexibleFeeCentavos: settings?.flexibleFeeCentavos ?? 0,
      annualPriceCentavos: settings?.annualPriceCentavos ?? 240000,
      annualDiscountBps: settings?.annualDiscountBps ?? 1000,
    };
  });
};
