import type { FastifyPluginAsync } from "fastify";
import { sql } from "drizzle-orm";
import { db } from "../../../db";

export const adminAnalyticsRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /admin/v1/analytics?period=6m|12m
  fastify.get("/", { preHandler: [fastify.authenticateAdmin] }, async (req) => {
    const q = req.query as Record<string, string>;
    const months = q.period === "12m" ? 12 : 6;

    const [revenueByMonth, bookingsByMonth, topProviders, platformStats, bookingStats, repeatStats] = await Promise.all([
      db.execute(sql`
        SELECT
          TO_CHAR(DATE_TRUNC('month', scheduled_date::date), 'Mon') AS month,
          DATE_TRUNC('month', scheduled_date::date) AS month_date,
          COUNT(*)::int AS bookings,
          COALESCE(SUM(price_centavos), 0)::int AS revenue_centavos
        FROM bookings
        WHERE status = 'completed'
          AND scheduled_date::date >= NOW() - INTERVAL '${sql.raw(String(months))} months'
        GROUP BY DATE_TRUNC('month', scheduled_date::date)
        ORDER BY month_date ASC
      `),
      db.execute(sql`
        SELECT
          TO_CHAR(DATE_TRUNC('month', scheduled_date::date), 'Mon') AS month,
          DATE_TRUNC('month', scheduled_date::date) AS month_date,
          COUNT(*)::int AS bookings
        FROM bookings
        WHERE scheduled_date::date >= NOW() - INTERVAL '${sql.raw(String(months))} months'
        GROUP BY DATE_TRUNC('month', scheduled_date::date)
        ORDER BY month_date ASC
      `),
      db.execute(sql`
        SELECT
          p.id AS provider_id,
          p.name AS provider_name,
          COUNT(b.id)::int AS booking_count,
          COALESCE(SUM(b.price_centavos), 0)::int AS revenue_centavos
        FROM bookings b
        JOIN providers p ON b.provider_id = p.id
        WHERE b.status = 'completed'
          AND b.scheduled_date::date >= NOW() - INTERVAL '${sql.raw(String(months))} months'
        GROUP BY p.id, p.name
        ORDER BY revenue_centavos DESC
        LIMIT 10
      `),
      db.execute(sql`
        SELECT
          (SELECT COUNT(*) FROM providers WHERE status = 'approved')::int AS total_providers,
          (SELECT COUNT(*) FROM providers WHERE status = 'pending')::int AS pending_providers,
          (SELECT COUNT(*) FROM users WHERE status = 'active')::int AS total_consumers,
          (SELECT COUNT(*) FROM bookings)::int AS total_bookings,
          (SELECT COALESCE(SUM(price_centavos), 0) FROM bookings WHERE status = 'completed' AND payment_status = 'paid')::int AS total_revenue_centavos,
          (SELECT COUNT(*) FROM bookings WHERE scheduled_date::date = (NOW() AT TIME ZONE 'Asia/Manila')::date AND status != 'cancelled')::int AS bookings_today
      `),
      db.execute(sql`
        SELECT
          COALESCE(AVG(price_centavos) FILTER (WHERE status = 'completed' AND payment_status = 'paid'), 0)::int AS avg_booking_value,
          COUNT(*) FILTER (WHERE status = 'cancelled')::float /
            NULLIF(COUNT(*), 0) * 100 AS cancellation_rate
        FROM bookings
        WHERE scheduled_date::date >= NOW() - INTERVAL '${sql.raw(String(months))} months'
      `),
      db.execute(sql`
        SELECT
          COUNT(*) FILTER (WHERE booking_count > 1)::float /
            NULLIF(COUNT(*), 0) * 100 AS repeat_rate
        FROM (
          SELECT user_id, COUNT(*) AS booking_count
          FROM bookings
          WHERE status = 'completed'
            AND payment_status = 'paid'
            AND scheduled_date::date >= NOW() - INTERVAL '${sql.raw(String(months))} months'
          GROUP BY user_id
        ) sub
      `),
    ]);

    const stats = (platformStats.rows[0] as any) ?? {};
    const bs = (bookingStats.rows[0] as any) ?? {};
    const rs = (repeatStats.rows[0] as any) ?? {};

    return {
      period: q.period ?? "6m",
      revenueByMonth: revenueByMonth.rows,
      bookingsByMonth: bookingsByMonth.rows,
      topProviders: topProviders.rows,
      totalProviders: stats.total_providers ?? 0,
      pendingProviders: stats.pending_providers ?? 0,
      totalConsumers: stats.total_consumers ?? 0,
      totalBookings: stats.total_bookings ?? 0,
      totalRevenueCentavos: stats.total_revenue_centavos ?? 0,
      bookingsToday: stats.bookings_today ?? 0,
      avgBookingValueCentavos: bs.avg_booking_value ?? 0,
      cancellationRate: parseFloat(bs.cancellation_rate ?? "0"),
      repeatCustomerRate: parseFloat(rs.repeat_rate ?? "0"),
    };
  });
};
