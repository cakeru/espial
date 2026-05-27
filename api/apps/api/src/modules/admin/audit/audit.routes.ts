import type { FastifyPluginAsync } from "fastify";
import { sql } from "drizzle-orm";
import { db } from "../../../db";

export const adminAuditRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /admin/v1/audit?entityType=&action=&adminId=&from=&to=&page=
  fastify.get("/", { preHandler: [fastify.authenticateAdmin] }, async (req) => {
    const q = req.query as Record<string, string>;
    const page = Math.max(1, parseInt(q.page ?? "1", 10));
    const limit = 30;
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: Record<string, string> = { limit: String(limit), offset: String(offset) };

    if (q.entityType) {
      conditions.push("a.entity_type = :entityType");
      params.entityType = q.entityType;
    }
    if (q.action) {
      conditions.push("a.action ILIKE :action");
      params.action = `%${q.action}%`;
    }
    if (q.adminId) {
      conditions.push("a.admin_id = :adminId");
      params.adminId = q.adminId;
    }
    if (q.from) {
      conditions.push("a.created_at >= :fromDate");
      params.fromDate = q.from;
    }
    if (q.to) {
      conditions.push("a.created_at <= :toDate");
      params.toDate = q.to;
    }

    const whereClause = conditions.length > 0 ? "WHERE " + conditions.join(" AND ") : "";

    const countResult = await db.execute(sql`
      SELECT COUNT(*)::int AS total
      FROM admin_audit_log a
      ${sql.raw(whereClause)}
    `);
    const total = (countResult.rows[0] as any)?.total ?? 0;

    const rows = await db.execute(sql`
      SELECT
        a.id,
        a.action,
        a.entity_type,
        a.entity_id,
        a.before_state,
        a.after_state,
        a.reason,
        a.ip_address,
        a.created_at,
        adm.name AS admin_name,
        adm.email AS admin_email
      FROM admin_audit_log a
      LEFT JOIN admin_accounts adm ON a.admin_id = adm.id
      ${sql.raw(whereClause)}
      ORDER BY a.created_at DESC
      LIMIT ${sql.raw(String(limit))}
      OFFSET ${sql.raw(String(offset))}
    `);

    return {
      entries: rows.rows,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  });

  // GET /admin/v1/audit/filters — return distinct entity_types and actions for filter dropdowns
  fastify.get("/filters", { preHandler: [fastify.authenticateAdmin] }, async () => {
    const [entityTypes, actions, admins] = await Promise.all([
      db.execute(sql`SELECT DISTINCT entity_type FROM admin_audit_log ORDER BY entity_type`),
      db.execute(sql`SELECT DISTINCT action FROM admin_audit_log ORDER BY action`),
      db.execute(sql`SELECT id, name, email FROM admin_accounts ORDER BY name`),
    ]);

    return {
      entityTypes: entityTypes.rows.map((r: any) => r.entity_type),
      actions: actions.rows.map((r: any) => r.action),
      admins: admins.rows,
    };
  });
};
