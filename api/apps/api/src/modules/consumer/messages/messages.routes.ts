import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { eq, and, desc, sql } from "drizzle-orm";
import { db } from "../../../db";
import { messageThreads, messages, providers, notifications } from "../../../db/schema";
import { badRequest, notFound } from "../../../utils/errors";

const sendBody = z.object({ content: z.string().min(1).max(2000) });

export const consumerMessageRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /messages/threads — all threads for user
  fastify.get("/threads", { preHandler: [fastify.authenticate] }, async (req) => {
    const threads = await db
      .select({
        id: messageThreads.id,
        providerId: messageThreads.providerId,
        providerName: providers.name,
        providerSlug: providers.slug,
        providerImageUrl: providers.imageUrl,
        createdAt: messageThreads.createdAt,
        unreadCount: sql<number>`(
          SELECT COUNT(*) FROM messages m
          WHERE m.thread_id = ${messageThreads.id}
            AND m.sender_type = 'provider'
            AND m.read = false
        )`.mapWith(Number),
        lastMessage: sql<string>`(
          SELECT m.content FROM messages m
          WHERE m.thread_id = ${messageThreads.id}
          ORDER BY m.created_at DESC LIMIT 1
        )`,
        lastMessageAt: sql<string>`(
          SELECT m.created_at FROM messages m
          WHERE m.thread_id = ${messageThreads.id}
          ORDER BY m.created_at DESC LIMIT 1
        )`,
      })
      .from(messageThreads)
      .innerJoin(providers, eq(messageThreads.providerId, providers.id))
      .where(eq(messageThreads.userId, req.user.sub))
      .orderBy(desc(messageThreads.createdAt));

    return { threads };
  });

  // GET /messages/threads/:shopSlug — thread with messages
  fastify.get("/threads/:shopSlug", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const { shopSlug } = req.params as { shopSlug: string };

    const [provider] = await db.select().from(providers)
      .where(and(eq(providers.slug, shopSlug), eq(providers.status, "approved"))).limit(1);
    if (!provider) return notFound(reply, "Shop not found");

    // Get or create thread
    let [thread] = await db.select().from(messageThreads)
      .where(and(eq(messageThreads.userId, req.user.sub), eq(messageThreads.providerId, provider.id)))
      .limit(1);

    if (!thread) {
      [thread] = await db.insert(messageThreads)
        .values({ userId: req.user.sub, providerId: provider.id })
        .returning();
    }

    const msgs = await db.select().from(messages)
      .where(eq(messages.threadId, thread.id))
      .orderBy(messages.createdAt);

    // Mark provider messages as read
    await db.update(messages)
      .set({ read: true })
      .where(and(eq(messages.threadId, thread.id), eq(messages.senderType, "provider")));

    return {
      thread: {
        id: thread.id,
        providerId: provider.id,
        providerName: provider.name,
        providerSlug: provider.slug,
        providerImageUrl: provider.imageUrl,
        messages: msgs,
      },
    };
  });

  // POST /messages/threads/:shopSlug — send message
  fastify.post("/threads/:shopSlug", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const { shopSlug } = req.params as { shopSlug: string };
    const body = sendBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const [provider] = await db.select().from(providers)
      .where(and(eq(providers.slug, shopSlug), eq(providers.status, "approved"))).limit(1);
    if (!provider) return notFound(reply, "Shop not found");

    // Rate limit: max 30 messages per user-provider pair per hour
    const rateLimitKey = `msg_rate:${req.user.sub}:${provider.id}`;
    const count = await fastify.redis.incr(rateLimitKey);
    if (count === 1) await fastify.redis.expire(rateLimitKey, 3600);
    if (count > 30) {
      return reply.code(429).send({ error: "Message limit reached. Please wait before sending more messages." });
    }

    // Upsert thread
    let [thread] = await db.select().from(messageThreads)
      .where(and(eq(messageThreads.userId, req.user.sub), eq(messageThreads.providerId, provider.id)))
      .limit(1);

    if (!thread) {
      [thread] = await db.insert(messageThreads)
        .values({ userId: req.user.sub, providerId: provider.id })
        .returning();
    }

    const [message] = await db.insert(messages).values({
      threadId: thread.id,
      senderType: "user",
      senderId: req.user.sub,
      content: body.data.content,
    }).returning();

    fastify.io.of("/provider").to(`provider:${provider.id}`).emit("message:new", {
      threadId: thread.id,
      message,
    });

    return reply.code(201).send({ message });
  });
};
