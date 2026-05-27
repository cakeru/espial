import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { eq, and, desc, sql } from "drizzle-orm";
import { db } from "../../../db";
import { messageThreads, messages, users, pets, bookings } from "../../../db/schema";
import { badRequest, notFound } from "../../../utils/errors";

const sendBody = z.object({ content: z.string().min(1).max(2000) });

export const providerMessageRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /portal/v1/messages/threads
  fastify.get("/threads", { preHandler: [fastify.authenticateProvider] }, async (req) => {
    const providerId = req.user.providerId!;

    const threads = await db
      .select({
        id: messageThreads.id,
        userId: messageThreads.userId,
        clientName: users.name,
        clientEmail: users.email,
        clientImageUrl: users.imageUrl,
        createdAt: messageThreads.createdAt,
        unreadCount: sql<number>`(
          SELECT COUNT(*) FROM messages m
          WHERE m.thread_id = ${messageThreads.id}
            AND m.sender_type = 'user'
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
      .innerJoin(users, eq(messageThreads.userId, users.id))
      .where(eq(messageThreads.providerId, providerId))
      .orderBy(desc(messageThreads.createdAt));

    return { threads };
  });

  // GET /portal/v1/messages/threads/:id
  fastify.get("/threads/:id", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const providerId = req.user.providerId!;

    const [thread] = await db.select().from(messageThreads)
      .where(and(eq(messageThreads.id, id), eq(messageThreads.providerId, providerId))).limit(1);
    if (!thread) return notFound(reply, "Thread not found");

    const [client] = await db.select().from(users).where(eq(users.id, thread.userId)).limit(1);
    const msgs = await db.select().from(messages)
      .where(eq(messages.threadId, id)).orderBy(messages.createdAt);

    // Mark user messages as read
    await db.update(messages).set({ read: true })
      .where(and(eq(messages.threadId, id), eq(messages.senderType, "user")));

    // Get client's pets seen at this provider
    const clientPets = await db.execute(sql`
      SELECT DISTINCT p.name, p.species, p.breed
      FROM pets p JOIN bookings b ON b.pet_id = p.id
      WHERE b.user_id = ${thread.userId} AND b.provider_id = ${providerId}
    `);

    return {
      thread: {
        id: thread.id,
        clientId: client.id,
        clientName: client.name,
        clientEmail: client.email,
        clientImageUrl: client.imageUrl,
        pets: clientPets.rows,
        messages: msgs,
      },
    };
  });

  // POST /portal/v1/messages/threads/:id — provider replies
  fastify.post("/threads/:id", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = sendBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const providerId = req.user.providerId!;
    const [thread] = await db.select().from(messageThreads)
      .where(and(eq(messageThreads.id, id), eq(messageThreads.providerId, providerId))).limit(1);
    if (!thread) return notFound(reply, "Thread not found");

    const [message] = await db.insert(messages).values({
      threadId: id,
      senderType: "provider",
      senderId: providerId,
      content: body.data.content,
    }).returning();

    fastify.io.of("/consumer").to(`user:${thread.userId}`).emit("message:new", {
      threadId: id,
      message,
    });

    return reply.code(201).send({ message });
  });
};
