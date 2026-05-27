import type { Redis } from "ioredis";

export async function generateRefNumber(redis: Redis): Promise<string> {
  const now = new Date();
  const date = now.toISOString().slice(0, 10).replace(/-/g, "");
  const key = `booking_seq:${date}`;
  const seq = await redis.incr(key);
  await redis.expire(key, 172800); // 48 hours TTL
  return `PB-${date}-${String(seq).padStart(4, "0")}`;
}
