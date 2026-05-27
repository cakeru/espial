import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { eq, and } from "drizzle-orm";
import { db } from "../../../db";
import { staff, staffHours } from "../../../db/schema";
import { badRequest, notFound } from "../../../utils/errors";
import { saveFile } from "../../../services/local-storage";
import { validateImageUpload, UploadError } from "../../../utils/images";

const createStaffBody = z.object({
  name: z.string().min(1),
  role: z.string().min(1),
  specializations: z.array(z.string()).default([]),
  joinedDate: z.string().optional(),
});

const updateStaffBody = z.object({
  name: z.string().min(1).optional(),
  role: z.string().optional(),
  specializations: z.array(z.string()).optional(),
  status: z.enum(["available", "on_break", "off_today"]).optional(),
});

export const providerStaffRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/", { preHandler: [fastify.authenticateProvider] }, async (req) => {
    const rows = await db.select().from(staff)
      .where(eq(staff.providerId, req.user.providerId!));
    return { staff: rows };
  });

  fastify.post("/", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const body = createStaffBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);
    const [member] = await db.insert(staff)
      .values({ ...body.data, providerId: req.user.providerId! })
      .returning();
    return reply.code(201).send({ staff: member });
  });

  fastify.patch("/:id", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = updateStaffBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);
    const [existing] = await db.select().from(staff)
      .where(and(eq(staff.id, id), eq(staff.providerId, req.user.providerId!))).limit(1);
    if (!existing) return notFound(reply, "Staff member not found");
    const [updated] = await db.update(staff).set(body.data)
      .where(eq(staff.id, id)).returning();
    return { staff: updated };
  });

  fastify.delete("/:id", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [existing] = await db.select().from(staff)
      .where(and(eq(staff.id, id), eq(staff.providerId, req.user.providerId!))).limit(1);
    if (!existing) return notFound(reply, "Staff member not found");
    await db.delete(staff).where(eq(staff.id, id));
    return reply.code(204).send();
  });

  // GET /portal/v1/staff/:id/hours
  fastify.get("/:id/hours", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [existing] = await db.select().from(staff)
      .where(and(eq(staff.id, id), eq(staff.providerId, req.user.providerId!))).limit(1);
    if (!existing) return notFound(reply, "Staff member not found");
    const hours = await db.select().from(staffHours).where(eq(staffHours.staffId, id));
    return { hours };
  });

  // PUT /portal/v1/staff/:id/hours — replace all 7 day entries
  fastify.put("/:id/hours", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = z.object({
      hours: z.array(z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        open: z.boolean(),
        openTime: z.string().default("09:00"),
        closeTime: z.string().default("18:00"),
      })),
    }).safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const [existing] = await db.select().from(staff)
      .where(and(eq(staff.id, id), eq(staff.providerId, req.user.providerId!))).limit(1);
    if (!existing) return notFound(reply, "Staff member not found");

    await db.delete(staffHours).where(eq(staffHours.staffId, id));
    const rows = await db.insert(staffHours)
      .values(body.data.hours.map((h) => ({ ...h, staffId: id })))
      .returning();
    return { hours: rows };
  });

  fastify.post("/:id/avatar", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const [existing] = await db.select().from(staff)
      .where(and(eq(staff.id, id), eq(staff.providerId, req.user.providerId!))).limit(1);
    if (!existing) return notFound(reply, "Staff member not found");
    let ext: "jpg" | "png" | "webp";
    let buffer: Buffer;
    try {
      ({ ext, buffer } = await validateImageUpload(await req.file()));
    } catch (err) {
      if (err instanceof UploadError) return badRequest(reply, err.message);
      throw err;
    }
    const key = `providers/${req.user.providerId}/staff/${id}.${ext}`;
    const avatarUrl = await saveFile(key, buffer);
    const [updated] = await db.update(staff).set({ avatarUrl }).where(eq(staff.id, id)).returning();
    return { staff: updated };
  });
};
