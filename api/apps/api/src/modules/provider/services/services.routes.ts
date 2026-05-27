import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { eq, and } from "drizzle-orm";
import { db } from "../../../db";
import { services } from "../../../db/schema";
import { badRequest, notFound } from "../../../utils/errors";

const createServiceBody = z.object({
  name: z.string().min(1),
  category: z.enum(["grooming", "vet", "boarding", "therapy", "training"]),
  icon: z.string().optional(),
  durationMins: z.number().int().positive(),
  priceCentavos: z.number().int().positive(),
  description: z.string().optional(),
  active: z.boolean().default(true),
});

const updateServiceBody = createServiceBody.partial();

export const providerServiceRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/", { preHandler: [fastify.authenticateProvider] }, async (req) => {
    const rows = await db.select().from(services)
      .where(eq(services.providerId, req.user.providerId!));
    return { services: rows };
  });

  fastify.post("/", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const body = createServiceBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);
    const [service] = await db.insert(services)
      .values({ ...body.data, providerId: req.user.providerId! })
      .returning();
    return reply.code(201).send({ service });
  });

  fastify.patch("/:id", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = updateServiceBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);
    const [existing] = await db.select().from(services)
      .where(and(eq(services.id, id), eq(services.providerId, req.user.providerId!))).limit(1);
    if (!existing) return notFound(reply, "Service not found");
    // Defence-in-depth: also scope the UPDATE by providerId so a forged path can't mutate
    // another provider's service even if the SELECT above somehow returns the wrong row.
    const [updated] = await db.update(services).set(body.data)
      .where(and(eq(services.id, id), eq(services.providerId, req.user.providerId!)))
      .returning();
    return { service: updated };
  });

  fastify.delete("/:id", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [existing] = await db.select().from(services)
      .where(and(eq(services.id, id), eq(services.providerId, req.user.providerId!))).limit(1);
    if (!existing) return notFound(reply, "Service not found");
    await db.delete(services).where(eq(services.id, id));
    return reply.code(204).send();
  });
};
