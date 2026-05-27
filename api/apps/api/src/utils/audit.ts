import { sql } from "drizzle-orm";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { db } from "../db";

/**
 * Record an admin action for compliance and forensic review.
 * Writes never block or throw on the calling path — audit must not break the action itself.
 */
export async function logAdminAction(
  fastify: FastifyInstance,
  req: FastifyRequest,
  action: string,
  entityType: string,
  entityId: string | null,
  before: unknown,
  after: unknown,
  reason: string | null = null,
): Promise<void> {
  try {
    const adminId = (req.user as any)?.sub ?? null;
    const ip = req.ip ?? null;
    await db.execute(sql`
      INSERT INTO admin_audit_log (admin_id, action, entity_type, entity_id, before_state, after_state, reason, ip_address)
      VALUES (${adminId}, ${action}, ${entityType}, ${entityId}, ${JSON.stringify(before)}::jsonb, ${JSON.stringify(after)}::jsonb, ${reason}, ${ip})
    `);
  } catch (err) {
    fastify.log.error({ err, action, entityType, entityId }, "Failed to write admin audit log");
  }
}
