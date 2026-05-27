import fp from "fastify-plugin";
import fastifyRateLimit from "@fastify/rate-limit";

export default fp(async (fastify) => {
  await fastify.register(fastifyRateLimit, {
    global: true,
    max: 100,
    timeWindow: "1 minute",
    redis: fastify.redis,
    keyGenerator: (req) =>
      (req.user as { sub?: string } | undefined)?.sub ?? req.ip,
  });
});
