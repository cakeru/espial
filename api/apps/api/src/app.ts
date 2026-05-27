import Fastify from "fastify";
import fastifyStatic from "@fastify/static";
import fastifyMultipart from "@fastify/multipart";
import { env } from "./config";
import { UPLOADS_DIR, ensureDir } from "./services/local-storage";

// Plugins
import redisPlugin from "./plugins/redis";
import authPlugin from "./plugins/auth";
import corsPlugin from "./plugins/cors";
import rateLimitPlugin from "./plugins/ratelimit";
import socketPlugin from "./plugins/socket";

// Route modules
import { consumerAuthRoutes, providerAuthRoutes, adminAuthRoutes } from "./modules/auth/auth.routes";

// Consumer modules
import { consumerPetRoutes } from "./modules/consumer/pets/pets.routes";
import { consumerShopRoutes } from "./modules/consumer/shops/shops.routes";
import { consumerBookingRoutes } from "./modules/consumer/bookings/bookings.routes";
import { consumerMessageRoutes } from "./modules/consumer/messages/messages.routes";
import { consumerReviewRoutes } from "./modules/consumer/reviews/reviews.routes";
import { consumerNotificationRoutes } from "./modules/consumer/notifications/notifications.routes";
import { consumerSubscriptionRoutes } from "./modules/consumer/subscriptions/subscriptions.routes";
import { consumerPaymentRoutes } from "./modules/consumer/payments/payments.routes";
import { consumerChatRoutes } from "./modules/consumer/chat/chat.routes";
import { consumerPricingRoutes } from "./modules/consumer/pricing/pricing.routes";
import { devRoutes } from "./modules/dev/dev.routes";

// Provider modules
import { providerBookingRoutes } from "./modules/provider/bookings/bookings.routes";
import { providerServiceRoutes } from "./modules/provider/services/services.routes";
import { providerStaffRoutes } from "./modules/provider/staff/staff.routes";
import { providerCustomerRoutes } from "./modules/provider/customers/customers.routes";
import { providerAnalyticsRoutes } from "./modules/provider/analytics/analytics.routes";
import { providerMessageRoutes } from "./modules/provider/messages/messages.routes";
import { providerSettingsRoutes } from "./modules/provider/settings/settings.routes";
import { providerPayoutRoutes } from "./modules/provider/payouts/payouts.routes";
import { providerReviewRoutes } from "./modules/provider/reviews/reviews.routes";

// Admin modules
import { startReminderJob } from "./jobs/reminders";
import { startAutoScheduleJob } from "./jobs/auto-schedule";
import { startAutoCancelCashJob } from "./jobs/auto-cancel-cash";
import { startPendingExpiryJob } from "./jobs/expire-pending";
import { adminProviderRoutes } from "./modules/admin/providers/providers.routes";
import { adminConsumerRoutes } from "./modules/admin/consumers/consumers.routes";
import { adminBookingRoutes } from "./modules/admin/bookings/bookings.routes";
import { adminPayoutRoutes } from "./modules/admin/payouts/payouts.routes";
import { adminReviewRoutes } from "./modules/admin/reviews/reviews.routes";
import { adminAnalyticsRoutes } from "./modules/admin/analytics/analytics.routes";
import { adminSettingsRoutes } from "./modules/admin/settings/settings.routes";
import { adminAuditRoutes } from "./modules/admin/audit/audit.routes";

export async function buildApp() {
  const fastify = Fastify({
    logger: {
      level: env.NODE_ENV === "production" ? "info" : "debug",
      transport: env.NODE_ENV !== "production" ? { target: "pino-pretty" } : undefined,
    },
  });

  // Ensure uploads directory exists
  ensureDir(UPLOADS_DIR);

  // Core plugins (order matters)
  await fastify.register(corsPlugin);
  await fastify.register(redisPlugin);
  await fastify.register(authPlugin);
  await fastify.register(rateLimitPlugin);
  await fastify.register(socketPlugin);
  await fastify.register(fastifyMultipart, { limits: { fileSize: 5 * 1024 * 1024 } });
  await fastify.register(fastifyStatic, { root: UPLOADS_DIR, prefix: "/media/" });

  // Health check
  fastify.get("/health", async () => ({ status: "ok", ts: new Date().toISOString() }));

  // ─── Consumer API (/v1) ──────────────────────────────────────────────────────
  await fastify.register(async (consumer) => {
    await consumer.register(consumerAuthRoutes, { prefix: "/auth" });
    await consumer.register(consumerPetRoutes, { prefix: "/pets" });
    await consumer.register(consumerShopRoutes, { prefix: "/shops" });
    await consumer.register(consumerBookingRoutes, { prefix: "/bookings" });
    await consumer.register(consumerMessageRoutes, { prefix: "/messages" });
    await consumer.register(consumerReviewRoutes, { prefix: "/reviews" });
    await consumer.register(consumerNotificationRoutes, { prefix: "/notifications" });
    await consumer.register(consumerSubscriptionRoutes, { prefix: "/subscriptions" });
    await consumer.register(consumerPaymentRoutes, { prefix: "/payments" });
    await consumer.register(consumerChatRoutes, { prefix: "/chat" });
    await consumer.register(consumerPricingRoutes, { prefix: "/pricing" });
    if (env.NODE_ENV !== "production") {
      await consumer.register(devRoutes, { prefix: "/dev" });
    }
  }, { prefix: "/v1" });

  // ─── Provider API (/portal/v1) ───────────────────────────────────────────────
  await fastify.register(async (portal) => {
    await portal.register(providerAuthRoutes, { prefix: "/auth" });
    await portal.register(providerBookingRoutes, { prefix: "/bookings" });
    await portal.register(providerServiceRoutes, { prefix: "/services" });
    await portal.register(providerStaffRoutes, { prefix: "/staff" });
    await portal.register(providerCustomerRoutes, { prefix: "/customers" });
    await portal.register(providerAnalyticsRoutes, { prefix: "/analytics" });
    await portal.register(providerMessageRoutes, { prefix: "/messages" });
    await portal.register(providerSettingsRoutes, { prefix: "/settings" });
    await portal.register(providerPayoutRoutes, { prefix: "/payouts" });
    await portal.register(providerReviewRoutes, { prefix: "/reviews" });
  }, { prefix: "/portal/v1" });

  // ─── Admin API (/admin/v1) ───────────────────────────────────────────────────
  await fastify.register(async (admin) => {
    await admin.register(adminAuthRoutes, { prefix: "/auth" });
    await admin.register(adminProviderRoutes, { prefix: "/providers" });
    await admin.register(adminConsumerRoutes, { prefix: "/consumers" });
    await admin.register(adminBookingRoutes, { prefix: "/bookings" });
    await admin.register(adminPayoutRoutes, { prefix: "/payouts" });
    await admin.register(adminReviewRoutes, { prefix: "/reviews" });
    await admin.register(adminAnalyticsRoutes, { prefix: "/analytics" });
    await admin.register(adminSettingsRoutes, { prefix: "/settings" });
    await admin.register(adminAuditRoutes, { prefix: "/audit" });
  }, { prefix: "/admin/v1" });

  // Background jobs
  startReminderJob(fastify);
  startAutoScheduleJob(fastify);
  startAutoCancelCashJob(fastify);
  startPendingExpiryJob(fastify);

  return fastify;
}
