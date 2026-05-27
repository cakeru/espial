import type { FastifyPluginAsync } from "fastify";
import { sql } from "drizzle-orm";
import { db } from "../../../db";
import { getAvailableBalance } from "../../../utils/payouts";

export const providerAnalyticsRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /portal/v1/analytics?period=6m|12m
  fastify.get("/", { preHandler: [fastify.authenticateProvider] }, async (req) => {
    const providerId = req.user.providerId!;
    const q = req.query as Record<string, string>;
    const months = q.period === "12m" ? 12 : 6;

    // Revenue queries exclude bookings that were refunded — provider's "earned" should reflect
    // what actually settled in their pocket, not gross gross.
    const revenueByMonth = await db.execute(sql`
      SELECT
        TO_CHAR(DATE_TRUNC('month', scheduled_date::date), 'Mon') AS month,
        DATE_TRUNC('month', scheduled_date::date) AS month_date,
        COUNT(*)::int AS bookings,
        COALESCE(SUM(price_centavos), 0)::int AS revenue_centavos
      FROM bookings
      WHERE provider_id = ${providerId}
        AND status = 'completed'
        AND payment_status = 'paid'
        AND scheduled_date::date >= NOW() - INTERVAL '${sql.raw(String(months))} months'
      GROUP BY DATE_TRUNC('month', scheduled_date::date)
      ORDER BY month_date ASC
    `);

    const topServices = await db.execute(sql`
      SELECT
        s.id AS service_id,
        s.name AS service_name,
        COUNT(b.id)::int AS booking_count,
        COALESCE(SUM(b.price_centavos), 0)::int AS revenue_centavos
      FROM bookings b
      JOIN services s ON b.service_id = s.id
      WHERE b.provider_id = ${providerId}
        AND b.status = 'completed'
        AND b.payment_status = 'paid'
        AND b.scheduled_date::date >= NOW() - INTERVAL '${sql.raw(String(months))} months'
      GROUP BY s.id, s.name
      ORDER BY booking_count DESC
      LIMIT 5
    `);

    const stats = await db.execute(sql`
      SELECT
        COALESCE(AVG(price_centavos) FILTER (WHERE status = 'completed' AND payment_status = 'paid'), 0)::int AS avg_booking_value,
        COUNT(DISTINCT user_id)::int AS total_customers,
        COUNT(*)::int AS total_bookings,
        COUNT(*) FILTER (WHERE status = 'cancelled')::float /
          NULLIF(COUNT(*), 0) * 100 AS cancellation_rate
      FROM bookings
      WHERE provider_id = ${providerId}
        AND scheduled_date::date >= NOW() - INTERVAL '${sql.raw(String(months))} months'
    `);

    const repeatStats = await db.execute(sql`
      SELECT
        COUNT(*) FILTER (WHERE booking_count > 1)::float /
          NULLIF(COUNT(*), 0) * 100 AS repeat_rate
      FROM (
        SELECT user_id, COUNT(*) AS booking_count
        FROM bookings
        WHERE provider_id = ${providerId}
          AND status = 'completed'
          AND payment_status = 'paid'
        GROUP BY user_id
      ) sub
    `);

    const totalRevenue = (revenueByMonth.rows as any[]).reduce((s: number, r: any) => s + Number(r.revenue_centavos), 0);
    const topWithPct = (topServices.rows as any[]).map((s: any) => ({
      ...s,
      percentage: totalRevenue > 0 ? Math.round(s.revenue_centavos / totalRevenue * 100) : 0,
    }));

    const s = (stats.rows[0] as any) ?? {};
    const r = (repeatStats.rows[0] as any) ?? {};

    return {
      period: q.period ?? "6m",
      revenueByMonth: revenueByMonth.rows,
      topServices: topWithPct,
      avgBookingValueCentavos: s.avg_booking_value ?? 0,
      totalCustomers: s.total_customers ?? 0,
      totalBookings: s.total_bookings ?? 0,
      cancellationRate: parseFloat(s.cancellation_rate ?? "0"),
      repeatCustomerRate: parseFloat(r.repeat_rate ?? "0"),
      availableBalanceCentavos: await getAvailableBalance(providerId),
    };
  });
};
