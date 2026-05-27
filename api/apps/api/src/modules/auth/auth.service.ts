import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "../../db";
import { users, providers, adminAccounts, refreshTokens, providerRefreshTokens } from "../../db/schema";
import type { FastifyInstance } from "fastify";
import type { JWTPayload } from "../../plugins/auth";
import { env } from "../../config";
import { sendVerificationEmail } from "../../services/email";

// ─── OTP helpers ──────────────────────────────────────────────────────────────

const OTP_TTL = 600; // 10 minutes

function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export async function generateAndStoreOTP(fastify: FastifyInstance, userId: string, userEmail: string, userName: string) {
  const code = generateOTP();
  await fastify.redis.set(`email_verify:${userId}`, JSON.stringify({ code, attempts: 0 }), "EX", OTP_TTL);
  await sendVerificationEmail({ to: userEmail, name: userName, code }).catch((err) =>
    fastify.log.error({ err }, "Failed to send verification email")
  );
  return code;
}

export async function verifyEmailOTP(fastify: FastifyInstance, userId: string, inputCode: string) {
  const raw = await fastify.redis.get(`email_verify:${userId}`);
  if (!raw) throw new Error("OTP_EXPIRED");

  const data = JSON.parse(raw) as { code: string; attempts: number };
  data.attempts += 1;

  if (data.attempts >= 5) {
    await fastify.redis.del(`email_verify:${userId}`);
    throw new Error("OTP_TOO_MANY_ATTEMPTS");
  }

  if (data.code !== inputCode) {
    const ttl = await fastify.redis.ttl(`email_verify:${userId}`);
    await fastify.redis.set(`email_verify:${userId}`, JSON.stringify(data), "EX", Math.max(ttl, 1));
    throw new Error("OTP_INVALID");
  }

  await fastify.redis.del(`email_verify:${userId}`);
  await db.update(users).set({ verified: true }).where(eq(users.id, userId));
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) throw new Error("USER_NOT_FOUND");
  return user;
}

const SALT_ROUNDS = 12;

// ─── Token helpers ────────────────────────────────────────────────────────────

export function signAccessToken(fastify: FastifyInstance, payload: JWTPayload): string {
  return fastify.jwt.sign(payload, { expiresIn: env.JWT_ACCESS_EXPIRES_IN });
}

export function signRefreshToken(fastify: FastifyInstance, payload: JWTPayload): string {
  return fastify.jwt.sign(payload, { expiresIn: env.JWT_REFRESH_EXPIRES_IN });
}

// 30 days in ms
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

// ─── Consumer auth ────────────────────────────────────────────────────────────

export async function signupUser(name: string, email: string, password: string) {
  const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing.length > 0) throw new Error("EMAIL_TAKEN");

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const [user] = await db.insert(users).values({ name, email, passwordHash }).returning();
  return user;
}

export async function loginUser(email: string, password: string) {
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user) throw new Error("INVALID_CREDENTIALS");
  if (user.status === "suspended") throw new Error("ACCOUNT_SUSPENDED");

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) throw new Error("INVALID_CREDENTIALS");
  if (!user.verified) throw Object.assign(new Error("EMAIL_NOT_VERIFIED"), { userId: user.id, email: user.email, name: user.name });
  return user;
}

export async function storeUserRefreshToken(userId: string, rawToken: string) {
  const tokenHash = await bcrypt.hash(rawToken, 8);
  const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);
  await db.insert(refreshTokens).values({ userId, tokenHash, expiresAt });
}

export async function rotateUserRefreshToken(fastify: FastifyInstance, rawToken: string) {
  let decoded: JWTPayload;
  try {
    decoded = fastify.jwt.verify<JWTPayload>(rawToken);
  } catch {
    throw new Error("INVALID_TOKEN");
  }
  if (!decoded || decoded.role !== "user") throw new Error("INVALID_TOKEN");

  const stored = await db.select().from(refreshTokens)
    .where(eq(refreshTokens.userId, decoded.sub))
    .orderBy(refreshTokens.createdAt);

  for (const t of stored) {
    if (await bcrypt.compare(rawToken, t.tokenHash)) {
      await db.delete(refreshTokens).where(eq(refreshTokens.id, t.id));
      const [user] = await db.select().from(users).where(eq(users.id, decoded.sub)).limit(1);
      if (!user || user.status === "suspended") throw new Error("INVALID_TOKEN");
      return user;
    }
  }
  throw new Error("INVALID_TOKEN");
}

export async function deleteUserRefreshToken(userId: string, rawToken: string) {
  const stored = await db.select().from(refreshTokens).where(eq(refreshTokens.userId, userId));
  for (const t of stored) {
    if (await bcrypt.compare(rawToken, t.tokenHash)) {
      await db.delete(refreshTokens).where(eq(refreshTokens.id, t.id));
      return;
    }
  }
}

// ─── Provider auth ────────────────────────────────────────────────────────────

export async function loginProvider(email: string, password: string) {
  const [provider] = await db.select().from(providers).where(eq(providers.email, email)).limit(1);
  if (!provider) throw new Error("INVALID_CREDENTIALS");
  if (provider.status === "suspended" || provider.status === "rejected") throw new Error("ACCOUNT_SUSPENDED");

  const valid = await bcrypt.compare(password, provider.passwordHash);
  if (!valid) throw new Error("INVALID_CREDENTIALS");
  return provider;
}

export async function storeProviderRefreshToken(providerId: string, rawToken: string) {
  const tokenHash = await bcrypt.hash(rawToken, 8);
  const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);
  await db.insert(providerRefreshTokens).values({ providerId, tokenHash, expiresAt });
}

export async function rotateProviderRefreshToken(fastify: FastifyInstance, rawToken: string) {
  let decoded: JWTPayload;
  try {
    decoded = fastify.jwt.verify<JWTPayload>(rawToken);
  } catch {
    throw new Error("INVALID_TOKEN");
  }
  if (!decoded || decoded.role !== "provider") throw new Error("INVALID_TOKEN");

  const stored = await db.select().from(providerRefreshTokens)
    .where(eq(providerRefreshTokens.providerId, decoded.sub));

  for (const t of stored) {
    if (await bcrypt.compare(rawToken, t.tokenHash)) {
      await db.delete(providerRefreshTokens).where(eq(providerRefreshTokens.id, t.id));
      const [provider] = await db.select().from(providers).where(eq(providers.id, decoded.sub)).limit(1);
      if (!provider || provider.status === "suspended" || provider.status === "rejected") throw new Error("INVALID_TOKEN");
      return provider;
    }
  }
  throw new Error("INVALID_TOKEN");
}

export async function deleteProviderRefreshToken(providerId: string, rawToken: string) {
  const stored = await db.select().from(providerRefreshTokens).where(eq(providerRefreshTokens.providerId, providerId));
  for (const t of stored) {
    if (await bcrypt.compare(rawToken, t.tokenHash)) {
      await db.delete(providerRefreshTokens).where(eq(providerRefreshTokens.id, t.id));
      return;
    }
  }
}

// ─── Admin auth ───────────────────────────────────────────────────────────────

const ADMIN_REFRESH_TTL = 7 * 24 * 60 * 60; // 7 days in seconds

export async function loginAdmin(email: string, password: string) {
  const [admin] = await db.select().from(adminAccounts).where(eq(adminAccounts.email, email)).limit(1);
  if (!admin) throw new Error("INVALID_CREDENTIALS");

  const valid = await bcrypt.compare(password, admin.passwordHash);
  if (!valid) throw new Error("INVALID_CREDENTIALS");
  return admin;
}

export async function storeAdminRefreshToken(fastify: FastifyInstance, adminId: string, rawToken: string) {
  const tokenHash = await bcrypt.hash(rawToken, 8);
  await fastify.redis.set(`admin_refresh:${adminId}`, tokenHash, "EX", ADMIN_REFRESH_TTL);
}

export async function verifyAndRotateAdminRefreshToken(fastify: FastifyInstance, rawToken: string) {
  let decoded: { sub: string; role: string };
  try {
    decoded = fastify.jwt.verify<{ sub: string; role: string }>(rawToken);
  } catch {
    throw new Error("INVALID_TOKEN");
  }
  if (!decoded || decoded.role !== "admin") throw new Error("INVALID_TOKEN");

  const tokenHash = await fastify.redis.get(`admin_refresh:${decoded.sub}`);
  if (!tokenHash) throw new Error("INVALID_TOKEN");
  const valid = await bcrypt.compare(rawToken, tokenHash);
  if (!valid) throw new Error("INVALID_TOKEN");

  const [admin] = await db.select().from(adminAccounts).where(eq(adminAccounts.id, decoded.sub)).limit(1);
  if (!admin) throw new Error("INVALID_TOKEN");

  // Invalidate old token immediately
  await fastify.redis.del(`admin_refresh:${decoded.sub}`);
  return admin;
}

export async function deleteAdminRefreshToken(fastify: FastifyInstance, adminId: string) {
  await fastify.redis.del(`admin_refresh:${adminId}`);
}
