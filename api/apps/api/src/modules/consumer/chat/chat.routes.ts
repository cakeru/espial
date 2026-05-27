import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { db } from "../../../db";
import { pets, bookings, savedShops, providers, services } from "../../../db/schema";
import { eq, and, desc, inArray, isNull } from "drizzle-orm";
import { chatWithDeepSeek } from "../../../services/deepseek";
import { badRequest } from "../../../utils/errors";

const messageBody = z.object({
  message: z.string().min(1).max(1000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(2000),
      })
    )
    .max(10)
    .default([]),
});

export const consumerChatRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post(
    "/message",
    {
      preHandler: [fastify.authenticate],
      config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
    },
    async (req, reply) => {
      const body = messageBody.safeParse(req.body);
      if (!body.success) return badRequest(reply, body.error.message);

      const userId = req.user.sub;

      // Fetch all three data sources in parallel
      const [userPets, recentBookings, userSavedShops] = await Promise.all([
        db.select().from(pets).where(and(eq(pets.userId, userId), isNull(pets.archivedAt))),

        db
          .select({
            petName: pets.name,
            providerName: providers.name,
            serviceName: services.name,
            scheduledDate: bookings.scheduledDate,
            status: bookings.status,
          })
          .from(bookings)
          .innerJoin(pets, eq(bookings.petId, pets.id))
          .innerJoin(providers, eq(bookings.providerId, providers.id))
          .innerJoin(services, eq(bookings.serviceId, services.id))
          .where(
            and(
              eq(bookings.userId, userId),
              inArray(bookings.status, ["completed", "confirmed"])
            )
          )
          .orderBy(desc(bookings.scheduledDate))
          .limit(5),

        db
          .select({ providerName: providers.name })
          .from(savedShops)
          .innerJoin(providers, eq(savedShops.providerId, providers.id))
          .where(eq(savedShops.userId, userId)),
      ]);

      // Build context sections
      const petContext =
        userPets.length > 0
          ? `The user's registered pets:\n${userPets.map((p) => `- ${p.name}: ${p.species}, ${p.breed}${p.ageYears ? `, ${p.ageYears} year(s) old` : ""}`).join("\n")}`
          : "The user hasn't registered any pets yet — suggest they visit the Pets section.";

      const bookingContext =
        recentBookings.length > 0
          ? `Recent bookings (last 5):\n${recentBookings.map((b) => `- ${b.petName} at ${b.providerName} — ${b.serviceName} (${b.scheduledDate}, ${b.status})`).join("\n")}`
          : "The user has no recent bookings yet.";

      const savedContext =
        userSavedShops.length > 0
          ? `Saved sanctuaries: ${userSavedShops.map((s) => s.providerName).join(", ")}`
          : "The user has no saved sanctuaries yet.";

      const systemPrompt = `You are PurrBook AI, a friendly and knowledgeable pet care assistant for PurrBook — a premium pet grooming and sanctuary booking platform in Tarlac City, Philippines.

You help users with:
- Grooming schedules and coat care tips tailored to their pet's breed
- Finding and recommending sanctuaries (grooming salons, vets, boarding) in Tarlac City
- Booking guidance and pre-visit preparation
- General pet health and wellness questions

${petContext}

${bookingContext}

${savedContext}

Keep responses concise (under 150 words), warm, and practical. If you don't know something specific, say so honestly. Never make up specific pricing or availability — direct users to the Search page for live data. Always refer to grooming shops as "sanctuaries."`;

      const fullHistory = [
        ...body.data.history,
        { role: "user" as const, content: body.data.message },
      ];

      const aiReply = await chatWithDeepSeek(fullHistory, systemPrompt);
      return { reply: aiReply };
    }
  );
};
