import fp from "fastify-plugin";
import fastifyJwt from "@fastify/jwt";
import fastifyCookie from "@fastify/cookie";
import { eq } from "drizzle-orm";
import { env } from "../config";
import { db } from "../db";
import { providers } from "../db/schema";

export interface JWTPayload {
  sub: string;         // user/provider/admin id
  role: "user" | "provider" | "admin";
  providerId?: string; // only for providers
  iat?: number;
  exp?: number;
}

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (request: import("fastify").FastifyRequest, reply: import("fastify").FastifyReply) => Promise<void>;
    authenticateProvider: (request: import("fastify").FastifyRequest, reply: import("fastify").FastifyReply) => Promise<void>;
    authenticateAdmin: (request: import("fastify").FastifyRequest, reply: import("fastify").FastifyReply) => Promise<void>;
  }
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: JWTPayload;
    user: JWTPayload;
  }
}

export default fp(async (fastify) => {
  await fastify.register(fastifyCookie, { secret: env.COOKIE_SECRET });
  await fastify.register(fastifyJwt, {
    secret: env.JWT_SECRET,
    cookie: { cookieName: "refresh_token", signed: false },
  });

  fastify.decorate("authenticate", async (request, reply) => {
    try {
      await request.jwtVerify();
      if (request.user.role !== "user") throw new Error("Not a user token");
    } catch {
      reply.code(401).send({ error: "Unauthorized" });
    }
  });

  fastify.decorate("authenticateProvider", async (request, reply) => {
    try {
      await request.jwtVerify();
      if (request.user.role !== "provider") throw new Error("Not a provider token");
    } catch {
      reply.code(401).send({ error: "Unauthorized" });
      return;
    }

    // Suspended providers must lose access immediately, even if their JWT is still valid.
    // Cache the status in Redis for 30s so we don't hit Postgres on every authenticated request.
    const providerId = request.user.providerId ?? request.user.sub;
    const cacheKey = `provider_status:${providerId}`;
    let status = await fastify.redis.get(cacheKey);
    if (!status) {
      const [row] = await db.select({ status: providers.status }).from(providers)
        .where(eq(providers.id, providerId)).limit(1);
      status = row?.status ?? "missing";
      await fastify.redis.set(cacheKey, status, "EX", 30);
    }
    if (status !== "approved") {
      reply.code(403).send({ error: "Your shop account is not active. Please contact support." });
      return;
    }
  });

  fastify.decorate("authenticateAdmin", async (request, reply) => {
    try {
      await request.jwtVerify();
      if (request.user.role !== "admin") throw new Error("Not an admin token");
    } catch {
      reply.code(401).send({ error: "Unauthorized" });
    }
  });
});
