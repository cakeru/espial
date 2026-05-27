import type { FastifyInstance } from "fastify";

const MAX_ATTEMPTS = 5;
const WINDOW_SECONDS = 15 * 60; // 15 min

function key(scope: string, identifier: string) {
  return `login_attempts:${scope}:${identifier.toLowerCase()}`;
}

/**
 * Throws if the identifier has exceeded the failed-login threshold within the window.
 * Stops attackers from rotating IPs to brute-force a single account (global rate limit is
 * IP-keyed; this is account-keyed).
 */
export async function assertLoginAllowed(fastify: FastifyInstance, scope: string, identifier: string) {
  const k = key(scope, identifier);
  const raw = await fastify.redis.get(k);
  const count = raw ? parseInt(raw, 10) : 0;
  if (count >= MAX_ATTEMPTS) {
    const ttl = await fastify.redis.ttl(k);
    const minutes = Math.max(1, Math.ceil(ttl / 60));
    throw Object.assign(new Error("TOO_MANY_ATTEMPTS"), { retryMinutes: minutes });
  }
}

export async function recordFailedLogin(fastify: FastifyInstance, scope: string, identifier: string) {
  const k = key(scope, identifier);
  const next = await fastify.redis.incr(k);
  if (next === 1) {
    await fastify.redis.expire(k, WINDOW_SECONDS);
  }
}

export async function clearLoginAttempts(fastify: FastifyInstance, scope: string, identifier: string) {
  await fastify.redis.del(key(scope, identifier));
}
