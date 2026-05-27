import fp from "fastify-plugin";
import fastifyCors from "@fastify/cors";
import { corsOrigins } from "../config";

export default fp(async (fastify) => {
  await fastify.register(fastifyCors, {
    origin: corsOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  });
});
