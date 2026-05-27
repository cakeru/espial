import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { randomBytes } from "crypto";
import * as svc from "./auth.service";
import { badRequest, conflict, unauthorized, notFound } from "../../utils/errors";
import { db } from "../../db";
import { users, providers } from "../../db/schema";
import { eq, and } from "drizzle-orm";
import { saveFile, deleteFileByUrl } from "../../services/local-storage";
import { validateImageUpload, UploadError } from "../../utils/images";
import { assertLoginAllowed, recordFailedLogin, clearLoginAttempts } from "../../utils/login-throttle";
import { sendGuestClaimEmail } from "../../services/email";
import { env } from "../../config";

const verifyEmailBody = z.object({ userId: z.string().uuid(), code: z.string().length(6) });
const resendBody = z.object({ userId: z.string().uuid() });

const signupBody = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
});

const loginBody = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const COOKIE_OPTS = {
  httpOnly: true,
  secure: true,
  sameSite: "none" as const,
  path: "/",
  maxAge: 30 * 24 * 60 * 60, // 30 days in seconds
};

// ─── Consumer auth (/v1/auth/*) ───────────────────────────────────────────────

export const consumerAuthRoutes: FastifyPluginAsync = async (fastify) => {
  // Rate limit auth routes more aggressively
  const authRateLimit = { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } };

  fastify.post("/signup", { ...authRateLimit }, async (req, reply) => {
    const body = signupBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    try {
      const user = await svc.signupUser(body.data.name, body.data.email, body.data.password);
      await svc.generateAndStoreOTP(fastify, user.id, user.email, user.name);
      return reply.code(202).send({ pendingUserId: user.id, email: user.email });
    } catch (err: any) {
      if (err.message === "EMAIL_TAKEN") return conflict(reply, "Email already in use");
      throw err;
    }
  });

  fastify.post("/verify-email", { ...authRateLimit }, async (req, reply) => {
    const body = verifyEmailBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    try {
      const user = await svc.verifyEmailOTP(fastify, body.data.userId, body.data.code);
      const payload = { sub: user.id, role: "user" as const };
      const accessToken = svc.signAccessToken(fastify, payload);
      const refreshToken = svc.signRefreshToken(fastify, payload);
      await svc.storeUserRefreshToken(user.id, refreshToken);
      reply.setCookie("refresh_token", refreshToken, COOKIE_OPTS);
      return { accessToken, user: { id: user.id, name: user.name, email: user.email, plan: user.plan, imageUrl: user.imageUrl ?? null } };
    } catch (err: any) {
      if (err.message === "OTP_EXPIRED") return badRequest(reply, "Code expired. Request a new one.");
      if (err.message === "OTP_INVALID") return badRequest(reply, "Invalid code. Please check and try again.");
      if (err.message === "OTP_TOO_MANY_ATTEMPTS") return reply.code(429).send({ error: "Too many attempts. Request a new code." });
      throw err;
    }
  });

  fastify.post("/resend-verification", { config: { rateLimit: { max: 3, timeWindow: "10 minutes" } } }, async (req, reply) => {
    const body = resendBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const [user] = await db.select().from(users).where(eq(users.id, body.data.userId)).limit(1);
    if (!user || user.verified) return reply.code(200).send({ ok: true }); // silently succeed
    await svc.generateAndStoreOTP(fastify, user.id, user.email, user.name);
    return { ok: true };
  });

  fastify.post("/login", { ...authRateLimit }, async (req, reply) => {
    const body = loginBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    try {
      await assertLoginAllowed(fastify, "user", body.data.email);
    } catch (err: any) {
      if (err.message === "TOO_MANY_ATTEMPTS") {
        return reply.code(429).send({ error: `Too many failed attempts. Try again in ${err.retryMinutes} minute(s).` });
      }
      throw err;
    }

    try {
      const user = await svc.loginUser(body.data.email, body.data.password);
      await clearLoginAttempts(fastify, "user", body.data.email);
      const payload = { sub: user.id, role: "user" as const };
      const accessToken = svc.signAccessToken(fastify, payload);
      const refreshToken = svc.signRefreshToken(fastify, payload);
      await svc.storeUserRefreshToken(user.id, refreshToken);
      reply.setCookie("refresh_token", refreshToken, COOKIE_OPTS);
      return { accessToken, user: { id: user.id, name: user.name, email: user.email, plan: user.plan, imageUrl: user.imageUrl ?? null } };
    } catch (err: any) {
      if (err.message === "INVALID_CREDENTIALS") {
        await recordFailedLogin(fastify, "user", body.data.email);
        return unauthorized(reply, "Invalid email or password");
      }
      if (err.message === "ACCOUNT_SUSPENDED") return unauthorized(reply, "Account suspended");
      if (err.message === "EMAIL_NOT_VERIFIED") {
        await svc.generateAndStoreOTP(fastify, err.userId, err.email, err.name);
        return reply.code(403).send({ error: "EMAIL_NOT_VERIFIED", pendingUserId: err.userId, email: err.email });
      }
      throw err;
    }
  });

  fastify.post("/refresh", async (req, reply) => {
    const rawToken = req.cookies?.refresh_token;
    if (!rawToken) return unauthorized(reply, "Missing refresh token");

    try {
      const user = await svc.rotateUserRefreshToken(fastify, rawToken);
      const payload = { sub: user.id, role: "user" as const };
      const accessToken = svc.signAccessToken(fastify, payload);
      const newRefresh = svc.signRefreshToken(fastify, payload);
      await svc.storeUserRefreshToken(user.id, newRefresh);
      reply.setCookie("refresh_token", newRefresh, COOKIE_OPTS);
      return { accessToken };
    } catch {
      return unauthorized(reply, "Invalid refresh token");
    }
  });

  fastify.post("/logout", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const rawToken = req.cookies?.refresh_token;
    if (rawToken) await svc.deleteUserRefreshToken(req.user.sub, rawToken);
    reply.clearCookie("refresh_token", { path: "/" });
    return reply.code(204).send();
  });

  fastify.get("/me", { preHandler: [fastify.authenticate] }, async (req) => {
    const [user] = await db.select().from(users).where(eq(users.id, req.user.sub)).limit(1);
    return { user: { id: user.id, name: user.name, email: user.email, plan: user.plan, status: user.status, imageUrl: user.imageUrl ?? null } };
  });

  fastify.patch("/me", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const body = z.object({ name: z.string().min(2) }).safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);
    const [updated] = await db.update(users).set({ name: body.data.name }).where(eq(users.id, req.user.sub)).returning();
    return { user: { id: updated.id, name: updated.name, email: updated.email, plan: updated.plan, imageUrl: updated.imageUrl ?? null } };
  });

  // POST /auth/claim-account/init — send claim email to a guest account
  fastify.post("/claim-account/init", { config: { rateLimit: { max: 5, timeWindow: "10 minutes" } } }, async (req, reply) => {
    const body = z.object({ email: z.string().email() }).safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const [user] = await db.select().from(users)
      .where(and(eq(users.email, body.data.email), eq(users.verified, false))).limit(1);
    if (!user) return reply.code(200).send({ ok: true }); // silently succeed — don't reveal if email exists

    const token = randomBytes(32).toString("hex");
    await fastify.redis.set(`claim:${token}`, user.id, "EX", 24 * 60 * 60);
    const claimUrl = `${env.CONSUMER_APP_URL}/claim-account?token=${token}`;
    await sendGuestClaimEmail({ to: user.email, name: user.name, claimUrl }).catch((err) =>
      fastify.log.error({ err }, "Failed to send claim email")
    );
    return { ok: true };
  });

  // POST /auth/claim-account/complete — set password and mark verified
  fastify.post("/claim-account/complete", { config: { rateLimit: { max: 10, timeWindow: "10 minutes" } } }, async (req, reply) => {
    const body = z.object({ token: z.string().min(1), password: z.string().min(6) }).safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    const userId = await fastify.redis.get(`claim:${body.data.token}`);
    if (!userId) return badRequest(reply, "This link has expired or is invalid. Please request a new one.");

    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return notFound(reply, "Account not found");

    const bcrypt = await import("bcryptjs");
    const passwordHash = await bcrypt.default.hash(body.data.password, 12);
    const [updated] = await db.update(users)
      .set({ passwordHash, verified: true })
      .where(eq(users.id, userId))
      .returning();

    await fastify.redis.del(`claim:${body.data.token}`);

    const payload = { sub: updated.id, role: "user" as const };
    const accessToken = svc.signAccessToken(fastify, payload);
    const refreshToken = svc.signRefreshToken(fastify, payload);
    await svc.storeUserRefreshToken(updated.id, refreshToken);
    reply.setCookie("refresh_token", refreshToken, COOKIE_OPTS);
    return { accessToken, user: { id: updated.id, name: updated.name, email: updated.email, plan: updated.plan, imageUrl: updated.imageUrl ?? null } };
  });

  fastify.post("/me/avatar", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    let ext: "jpg" | "png" | "webp";
    let buffer: Buffer;
    try {
      ({ ext, buffer } = await validateImageUpload(await req.file()));
    } catch (err) {
      if (err instanceof UploadError) return badRequest(reply, err.message);
      throw err;
    }
    // Remove old avatar files before saving new one
    const [user] = await db.select({ imageUrl: users.imageUrl }).from(users).where(eq(users.id, req.user.sub)).limit(1);
    if (user?.imageUrl) {
      await deleteFileByUrl(user.imageUrl);
    }
    const key = `users/${req.user.sub}/avatar_${Date.now()}.${ext}`;
    const imageUrl = await saveFile(key, buffer);
    await db.update(users).set({ imageUrl }).where(eq(users.id, req.user.sub));
    return { imageUrl };
  });
};

// ─── Provider auth (/portal/v1/auth/*) ───────────────────────────────────────

export const providerAuthRoutes: FastifyPluginAsync = async (fastify) => {
  const authRateLimit = { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } };

  fastify.post("/login", { ...authRateLimit }, async (req, reply) => {
    const body = loginBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    try {
      await assertLoginAllowed(fastify, "provider", body.data.email);
    } catch (err: any) {
      if (err.message === "TOO_MANY_ATTEMPTS") {
        return reply.code(429).send({ error: `Too many failed attempts. Try again in ${err.retryMinutes} minute(s).` });
      }
      throw err;
    }

    try {
      const provider = await svc.loginProvider(body.data.email, body.data.password);
      await clearLoginAttempts(fastify, "provider", body.data.email);
      const payload = { sub: provider.id, role: "provider" as const, providerId: provider.id };
      const accessToken = svc.signAccessToken(fastify, payload);
      const refreshToken = svc.signRefreshToken(fastify, payload);
      await svc.storeProviderRefreshToken(provider.id, refreshToken);
      reply.setCookie("refresh_token", refreshToken, COOKIE_OPTS);
      return {
        accessToken,
        provider: {
          id: provider.id, name: provider.name, slug: provider.slug,
          type: provider.type, status: provider.status, email: provider.email,
        },
      };
    } catch (err: any) {
      if (err.message === "INVALID_CREDENTIALS") {
        await recordFailedLogin(fastify, "provider", body.data.email);
        return unauthorized(reply, "Invalid email or password");
      }
      if (err.message === "ACCOUNT_SUSPENDED") return unauthorized(reply, "Account suspended");
      throw err;
    }
  });

  fastify.post("/refresh", async (req, reply) => {
    const rawToken = req.cookies?.refresh_token;
    if (!rawToken) return unauthorized(reply, "Missing refresh token");

    try {
      const provider = await svc.rotateProviderRefreshToken(fastify, rawToken);
      const payload = { sub: provider.id, role: "provider" as const, providerId: provider.id };
      const accessToken = svc.signAccessToken(fastify, payload);
      const newRefresh = svc.signRefreshToken(fastify, payload);
      await svc.storeProviderRefreshToken(provider.id, newRefresh);
      reply.setCookie("refresh_token", newRefresh, COOKIE_OPTS);
      return { accessToken };
    } catch {
      return unauthorized(reply, "Invalid refresh token");
    }
  });

  fastify.post("/logout", { preHandler: [fastify.authenticateProvider] }, async (req, reply) => {
    const rawToken = req.cookies?.refresh_token;
    if (rawToken) await svc.deleteProviderRefreshToken(req.user.sub, rawToken);
    reply.clearCookie("refresh_token", { path: "/" });
    return reply.code(204).send();
  });

  fastify.get("/me", { preHandler: [fastify.authenticateProvider] }, async (req) => {
    const [provider] = await db.select().from(providers)
      .where(eq(providers.id, req.user.sub)).limit(1);
    return { provider: { id: provider.id, name: provider.name, slug: provider.slug, type: provider.type, status: provider.status } };
  });
};

// ─── Admin auth (/admin/v1/auth/*) ────────────────────────────────────────────

export const adminAuthRoutes: FastifyPluginAsync = async (fastify) => {
  const authRateLimit = { config: { rateLimit: { max: 5, timeWindow: "1 minute" } } };

  fastify.post("/login", { ...authRateLimit }, async (req, reply) => {
    const body = loginBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error.message);

    try {
      await assertLoginAllowed(fastify, "admin", body.data.email);
    } catch (err: any) {
      if (err.message === "TOO_MANY_ATTEMPTS") {
        return reply.code(429).send({ error: `Too many failed attempts. Try again in ${err.retryMinutes} minute(s).` });
      }
      throw err;
    }

    try {
      const admin = await svc.loginAdmin(body.data.email, body.data.password);
      await clearLoginAttempts(fastify, "admin", body.data.email);
      const payload = { sub: admin.id, role: "admin" as const };
      const accessToken = svc.signAccessToken(fastify, payload);
      const refreshToken = svc.signRefreshToken(fastify, payload);
      await svc.storeAdminRefreshToken(fastify, admin.id, refreshToken);
      reply.setCookie("refresh_token", refreshToken, COOKIE_OPTS);
      return { accessToken, admin: { id: admin.id, name: admin.name, email: admin.email } };
    } catch (err: any) {
      if (err.message === "INVALID_CREDENTIALS") {
        await recordFailedLogin(fastify, "admin", body.data.email);
        return unauthorized(reply, "Invalid credentials");
      }
      throw err;
    }
  });

  fastify.post("/refresh", async (req, reply) => {
    const rawToken = req.cookies?.refresh_token;
    if (!rawToken) return unauthorized(reply, "Missing refresh token");

    try {
      const admin = await svc.verifyAndRotateAdminRefreshToken(fastify, rawToken);
      const payload = { sub: admin.id, role: "admin" as const };
      const accessToken = svc.signAccessToken(fastify, payload);
      const newRefresh = svc.signRefreshToken(fastify, payload);
      await svc.storeAdminRefreshToken(fastify, admin.id, newRefresh);
      reply.setCookie("refresh_token", newRefresh, COOKIE_OPTS);
      return { accessToken };
    } catch {
      return unauthorized(reply, "Invalid refresh token");
    }
  });

  fastify.post("/logout", { preHandler: [fastify.authenticateAdmin] }, async (req, reply) => {
    await svc.deleteAdminRefreshToken(fastify, req.user.sub);
    reply.clearCookie("refresh_token", { path: "/" });
    return reply.code(204).send();
  });
};
