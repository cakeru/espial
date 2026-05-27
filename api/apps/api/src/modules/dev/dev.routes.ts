import type { FastifyPluginAsync } from "fastify";
import { getDevMessages, clearDevMessages } from "../../services/devMailbox";

export const devRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/messages", async () => ({ messages: getDevMessages() }));
  fastify.delete("/messages", async (_, reply) => { clearDevMessages(); return reply.code(204).send(); });
};
