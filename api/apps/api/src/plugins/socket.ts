import fp from "fastify-plugin";
import type { FastifyPluginAsync } from "fastify";
import socketioPlugin from "fastify-socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import { Redis } from "ioredis";
import { env, corsOrigins } from "../config";

const socketPlugin: FastifyPluginAsync = fp(async (fastify) => {
  await fastify.register(socketioPlugin, {
    cors: { origin: corsOrigins, credentials: true },
  });

  // Redis pub/sub clients for Socket.IO adapter
  const pubClient = new Redis(env.REDIS_URL);
  const subClient = pubClient.duplicate();
  fastify.io.adapter(createAdapter(pubClient, subClient));

  // /consumer namespace — consumers join room user:{userId}
  fastify.io.of("/consumer").use(async (socket, next) => {
    try {
      const token = (socket.handshake.auth?.token as string | undefined)?.replace("Bearer ", "");
      if (!token) return next(new Error("unauthorized"));
      const payload = fastify.jwt.verify<{ sub: string; role: string }>(token);
      if (payload.role !== "user") return next(new Error("unauthorized"));
      socket.data.userId = payload.sub;
      next();
    } catch {
      next(new Error("unauthorized"));
    }
  });

  fastify.io.of("/consumer").on("connection", (socket) => {
    socket.join(`user:${socket.data.userId}`);
    fastify.log.debug({ userId: socket.data.userId }, "consumer socket connected");
    socket.on("disconnect", () => {
      fastify.log.debug({ userId: socket.data.userId }, "consumer socket disconnected");
    });
  });

  // /provider namespace — providers join room provider:{providerId}
  fastify.io.of("/provider").use(async (socket, next) => {
    try {
      const token = (socket.handshake.auth?.token as string | undefined)?.replace("Bearer ", "");
      if (!token) return next(new Error("unauthorized"));
      const payload = fastify.jwt.verify<{ sub: string; role: string; providerId?: string }>(token);
      if (payload.role !== "provider" || !payload.providerId) return next(new Error("unauthorized"));
      socket.data.providerId = payload.providerId;
      next();
    } catch {
      next(new Error("unauthorized"));
    }
  });

  fastify.io.of("/provider").on("connection", (socket) => {
    socket.join(`provider:${socket.data.providerId}`);
    fastify.log.debug({ providerId: socket.data.providerId }, "provider socket connected");
    socket.on("disconnect", () => {
      fastify.log.debug({ providerId: socket.data.providerId }, "provider socket disconnected");
    });
  });

  fastify.addHook("onClose", async () => {
    pubClient.disconnect();
    subClient.disconnect();
  });
});

export default socketPlugin;
