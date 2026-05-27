import fp from "fastify-plugin";
import { Redis } from "ioredis";
import { env } from "../config";

declare module "fastify" {
  interface FastifyInstance {
    redis: Redis;
  }
}

export default fp(async (fastify) => {
  const redis = new Redis(env.REDIS_URL);
  redis.on("error", (err) => fastify.log.error({ err }, "Redis error"));
  fastify.decorate("redis", redis);
  fastify.addHook("onClose", async () => { await redis.quit(); });
});
